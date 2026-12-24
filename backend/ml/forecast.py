"""LightGBM 14-day cash-flow forecaster (ML layer).

Two small regressors — one for inflow, one for outflow — trained on the daily
feature matrix from ``backend.ml.dataset``. Each regressor predicts the
*average daily flow* over the next 14 days; serving spreads that average
across the horizon with each day's calendar shape (weekday/month-end), so the
API always returns 14 per-day rows.

Net is the two flows minus the user's usual fees, so the figures on the card always
add up. A third model used to predict it directly; once the flow models could see
paydays it was no more accurate (validation users, 14 days: 3,300 taka of error
against 3,239 for the difference) and the two answers could disagree on screen.

Why the average, not 14 separate models: daily flows are noisy (a wage day
next to six quiet days), while the 14-day total is what the savings solver
actually consumes. One robust average plus a calendar spread beats fourteen
noisy day-models, and it trains in seconds on a laptop.

Anti-circularity: trained on ``train`` users, tuned on ``val``, reported on
``test`` (user-level splits from ``backend/data/split.py``). The demo user is
never in any split.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Mapping, Optional, TypedDict

import lightgbm as lgb
import logging
import numpy as np
import pandas as pd

from .dataset import FORECAST_FEATURE_COLUMNS, HORIZON_DAYS, MONEY_COLUMNS

#: Deprecated-kept state used by the serving path to remember *why* a booster
#: was not used so a single bad checkout does not re-raise silently on every
#: row.
_booster_load_failure: dict[str, str] = {}

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
INFLOW_MODEL = "forecast_inflow.txt"
OUTFLOW_MODEL = "forecast_outflow.txt"
META_FILE = "forecast_meta.json"


class LoadedModels(TypedDict, total=False):
    """What :func:`load` returns: boosters keyed by flow, plus ``_meta``.

    ``total=False`` because an artifact directory may be missing a booster, and a
    partially-written one should degrade rather than raise. ``_meta`` is always
    present when ``load`` returns.
    """

    inflow: lgb.Booster
    outflow: lgb.Booster
    _meta: dict[str, Any]

#: The prior each booster corrects. The model is trained on the *residual*
#: from the user's own trailing 4-week mean, not on the raw level.
#:
#: Why: with ~500 users and noisy daily flows, a plain level fit shrinks an
#: individual's prediction toward the population mean. That is invisible in the
#: aggregate metric but wrong for exactly the user we care about — Rahim's own
#: trailing mean says ৳1,433/day of income, the raw model said ৳1,240, and the
#: ৳6k/month difference decides whether his plan is feasible. Boosting on the
#: residual keeps the user's own level as the floor and lets the model add only
#: what it can actually explain (calendar shape, month-to-date budget state).
ANCHOR_COLUMNS: dict[str, str] = {
    "inflow": "roll_28_inflow",
    "outflow": "roll_28_outflow",
}


#: Floor on the taka scale, so a nearly unused wallet still divides safely.
SCALE_FLOOR_BDT = 50.0

#: Absolute error, not squared: a few very large wallets otherwise steer every
#: tree. Chosen by cross-validation on the training and validation users.
PARAMS: dict[str, Any] = {
    "objective": "regression_l1",
    "metric": "mae",
    "verbosity": -1,
    "learning_rate": 0.04,
    "num_leaves": 31,
    "min_data_in_leaf": 40,
    "feature_fraction": 0.6,
    "bagging_fraction": 0.85,
    "bagging_freq": 1,
    "lambda_l1": 0.05,
    "lambda_l2": 0.05,
    "seed": 7,
    "deterministic": True,
    "num_threads": 1,
}

N_BOOST_ROUND = 800
EARLY_STOPPING = 60


def user_scale(features: pd.DataFrame) -> np.ndarray:
    """Each row's own taka scale: the user's long-run daily spending.

    One pattern ("half a month's money arrives next week") then holds for a
    student and a shopkeeper alike, instead of being learned once per size.
    """
    level = features["long_run_outflow"].to_numpy(dtype=float)
    return np.maximum(np.nan_to_num(level, nan=0.0), SCALE_FLOOR_BDT)


def model_matrix(features: pd.DataFrame) -> pd.DataFrame:
    """The exact inputs the boosters read: taka columns in units of the user's scale."""
    matrix = pd.DataFrame(features, columns=FORECAST_FEATURE_COLUMNS, dtype=float)
    matrix[MONEY_COLUMNS] = matrix[MONEY_COLUMNS].to_numpy(dtype=float) / user_scale(features)[:, None]
    return matrix


@dataclass(frozen=True)
class HorizonTargets:
    """14-day mean inflow/outflow/net per feature date (one row per date)."""

    frame: pd.DataFrame


def horizon_targets(daily: pd.DataFrame, horizon_days: int = HORIZON_DAYS) -> HorizonTargets:
    """Mean daily inflow/outflow/net over the next ``horizon_days`` days.

    ``target_net`` is the mean of the realised daily net over the same window,
    *including fees* (``net_bdt = inflow − outflow − fee``): the anchor
    (``roll_28_net``) and the served actuals are fee-inclusive too, so one net
    definition runs through features, targets and scores (GAP-04). The sum of
    each day's net is the sum of its flows minus fees, so totals still agree.
    """
    frame = daily.copy()
    frame["date"] = pd.to_datetime(frame["date"])
    frame = frame.sort_values(["user_id", "date"], kind="stable").reset_index(drop=True)
    grouped = frame.groupby("user_id", sort=False)
    inflow_cols = [f"_fwd_in_{h}" for h in range(1, horizon_days + 1)]
    outflow_cols = [f"_fwd_out_{h}" for h in range(1, horizon_days + 1)]
    fee_cols = [f"_fwd_fee_{h}" for h in range(1, horizon_days + 1)]
    for horizon in range(1, horizon_days + 1):
        frame[f"_fwd_in_{horizon}"] = grouped["inflow_bdt"].shift(-horizon)
        frame[f"_fwd_out_{horizon}"] = grouped["outflow_bdt"].shift(-horizon)
        frame[f"_fwd_fee_{horizon}"] = grouped["fee_bdt"].shift(-horizon)
    frame = frame.dropna(subset=inflow_cols + outflow_cols + fee_cols).reset_index(drop=True)
    frame["target_inflow"] = frame[inflow_cols].mean(axis=1)
    frame["target_outflow"] = frame[outflow_cols].mean(axis=1)
    frame["target_fee"] = frame[fee_cols].mean(axis=1)
    # Subtracted by *position*, not by name: the inflow and lookahead frames
    # carry disjoint column names (_fwd_in_1 vs _fwd_out_1), so a plain
    # frame[cols_a] - frame[cols_b] aligns on the union of names and yields an
    # all-NaN column. That trains a booster on nothing while still "succeeding",
    # which is exactly the silent failure the guard below exists to catch.
    frame["target_net"] = (
        frame[inflow_cols].to_numpy(dtype=float)
        - frame[outflow_cols].to_numpy(dtype=float)
        - frame[fee_cols].to_numpy(dtype=float)
    ).mean(axis=1)
    targets = frame[["target_inflow", "target_outflow", "target_fee", "target_net"]]
    if targets.isna().any().any():
        raise ValueError("horizon_targets produced NaN targets; refusing to train on them")
    return HorizonTargets(frame=frame)


def train(
    featured: pd.DataFrame,
    splits: pd.DataFrame,
    horizon_days: int = HORIZON_DAYS,
    artifact_dir: str | Path = ARTIFACT_DIR,
    params: Optional[Mapping[str, Any]] = None,
) -> dict[str, Any]:
    """Train inflow/outflow regressors; return paths and validation MAE."""
    targets = horizon_targets(featured, horizon_days).frame
    merged = targets.merge(splits, on="user_id", how="inner")
    options = dict(PARAMS)
    if params:
        options.update(params)
    matrix, scale = model_matrix(merged), user_scale(merged)

    def _fit(flow: str, extra: Optional[Mapping[str, Any]] = None) -> tuple[lgb.Booster, float, float]:
        target = f"target_{flow}"
        anchor_column = ANCHOR_COLUMNS[flow]
        anchor = merged[anchor_column].to_numpy(dtype=float)
        residual = (merged[target].to_numpy(dtype=float) - anchor) / scale
        use = dict(options)
        if extra:
            use.update(extra)
        train_rows = merged["split"].eq("train").to_numpy()
        valid_rows = merged["split"].eq("val").to_numpy()
        train_set = lgb.Dataset(matrix.loc[train_rows], label=residual[train_rows], weight=scale[train_rows])
        valid_set = lgb.Dataset(
            matrix.loc[valid_rows], label=residual[valid_rows], weight=scale[valid_rows], reference=train_set
        )
        booster = lgb.train(
            use, train_set, num_boost_round=N_BOOST_ROUND,
            valid_sets=[valid_set],
            callbacks=[lgb.early_stopping(EARLY_STOPPING, verbose=False)],
        )
        # score the *level* the API will serve, not the residual
        valid_labels = merged.loc[valid_rows, target].to_numpy(dtype=float)
        preds = anchor[valid_rows] + scale[valid_rows] * np.asarray(booster.predict(matrix.loc[valid_rows]))
        mae = float(np.mean(np.abs(preds - valid_labels)))
        # Bias correction as a share of the user's scale, measured on the
        # *validation* users only, so ``test`` stays untouched.
        bias = float(np.sum(valid_labels - preds) / np.sum(scale[valid_rows]))
        return booster, mae, bias

    inflow_model, inflow_mae, inflow_bias = _fit("inflow")
    outflow_model, outflow_mae, outflow_bias = _fit("outflow")

    directory = Path(artifact_dir)
    directory.mkdir(parents=True, exist_ok=True)
    inflow_model.save_model(str(directory / INFLOW_MODEL))
    outflow_model.save_model(str(directory / OUTFLOW_MODEL))
    meta = {
        "features": list(FORECAST_FEATURE_COLUMNS),
        "anchor_columns": dict(ANCHOR_COLUMNS),
        "horizon_days": horizon_days,
        "params": options,
        "bias_inflow": inflow_bias,
        "bias_outflow": outflow_bias,
        "val_mae_inflow": inflow_mae,
        "val_mae_outflow": outflow_mae,
    }
    (directory / META_FILE).write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return {
        "artifact_dir": str(directory),
        "val_mae_inflow": inflow_mae,
        "val_mae_outflow": outflow_mae,
        "bias_inflow": inflow_bias,
        "bias_outflow": outflow_bias,
    }


def read_booster_text(path: Path) -> str:
    """Read a booster file and guarantee LF line endings.

    LightGBM's text model format is line-oriented and its parser aborts the
    whole process (``Log::Fatal`` -> exit ``-1073740791``) when a line ends
    with CRLF: it reports ``Model format error, expect a tree here`` and then
    dies. That is a native abort, *not* a Python exception, so no
    ``try/except`` in the serving path can recover from it -- the request
    simply takes the worker down.

    The committed boosters are LF, but git with ``core.autocrlf=true`` rewrites
    them to CRLF on checkout on Windows. ``.gitattributes`` now marks them
    ``-text`` so that rewrite stops happening; this function is the second
    layer, because a corrupted artifact already on disk, a copy made through a
    ZIP, or a Windows editor would otherwise still be fatal.

    Returns the file contents with every CRLF collapsed to LF.
    """
    raw = path.read_bytes()
    if b"\r\n" in raw:
        raw = raw.replace(b"\r\n", b"\n")
    return raw.decode("utf-8", errors="replace")


def _validate_booster(booster: lgb.Booster, flow: str, path: Path) -> None:
    """Halt serving rather than emit NaN: a malformed booster is a safety issue.

    LightGBM trains fast and quietly produces a one-tree model whose predictions
    are 0 with a NaN bias when the training label was all-NaN. ``predict_mean``
    already falls back on the *output* being non-finite, but a booster whose
    internal tree structure is corrupt would be loaded and later score an array
    full of NaN when the caller expected the level of a healthy model. This
    check (a) never raises for a missing booster, (b) rejects a corrupt/empty
    booster on the first row it is asked to score, and (c) is cheap enough to run
    on every ``load()`` call.
    """
    try:
        if booster.num_trees() <= 0:
            raise ValueError(f"{flow} booster has no trees")
        probe = pd.DataFrame({col: [0.0] for col in FORECAST_FEATURE_COLUMNS}, dtype=float)
        _ = booster.predict(probe)
    except Exception as exc:  # pragma: no cover - exercised by the regression test
        _booster_load_failure[flow] = f"invalid booster {path.name}: {exc}"
        raise RuntimeError(f"invalid booster {flow}: {exc}") from exc


def load(artifact_dir: str | Path = ARTIFACT_DIR) -> LoadedModels:
    """Load the trained boosters, keyed by flow, plus their metadata under ``_meta``.

    Callers must go through the mapping (``models["inflow"]``), never unpack it:
    a 3-tuple unpack would silently yield the dict's *keys*.
    """
    directory = Path(artifact_dir)
    boosters: LoadedModels = {}
    for flow, filename in (("inflow", INFLOW_MODEL), ("outflow", OUTFLOW_MODEL)):
        path = directory / filename
        if not path.exists():
            continue
        try:
            booster = lgb.Booster(model_str=read_booster_text(path))
            _validate_booster(booster, flow, path)
        except Exception as exc:
            logging.getLogger(__name__).exception(
                "degrading to anchored fallback because %s", _booster_load_failure.get(flow, str(exc))
            )
            continue
        boosters[flow] = booster
    boosters["_meta"] = json.loads((directory / META_FILE).read_text(encoding="utf-8"))
    return boosters


def predict_mean(
    features: pd.DataFrame,
    artifact_dir: str | Path = ARTIFACT_DIR,
    boosters: Optional[LoadedModels] = None,
) -> pd.DataFrame:
    """Predict the 14-day mean daily inflow/outflow/fee/net for each feature row.

    Each booster predicts a *residual* from the user's own trailing 4-week mean,
    so the served prediction is ``anchor + residual + validation bias``. The
    level can therefore never be shrunk toward the population mean, and
    predictions are clipped at zero because a negative daily flow is not a
    thing.

    ``mean_fee`` is the user's own fee over the last four weeks, and ``mean_net`` is
    what is left of the three. ``source`` is ``"anchor"`` when a booster is missing
    and that flow is only the trailing mean.

    ``boosters`` lets a caller that scores the same artifacts repeatedly (the
    serve-time level backtest in ``app/services/forecast_service.py``) load the
    text models **once** instead of re-parsing three boosters per row.
    """
    if boosters is None:
        boosters = load(artifact_dir)
    # ``_meta`` is written on every successful load, but the TypedDict marks it
    # optional so a partial artifact directory still type-checks; the empty
    # fallback keeps a missing metadata file from turning into a KeyError.
    meta = boosters.get("_meta") or {}
    # Built only when a booster exists: the anchor fallback needs no outlook columns.
    ready = any(flow in boosters for flow in ANCHOR_COLUMNS)
    matrix = model_matrix(features) if ready else None
    scale = user_scale(features) if ready else None
    anchors = meta.get("anchor_columns", ANCHOR_COLUMNS)

    def _level(flow: str) -> np.ndarray:
        booster = boosters.get(flow)
        anchor = features[anchors[flow]].to_numpy(dtype=float)
        if booster is None or matrix is None or scale is None:
            return anchor
        return anchor + scale * (np.asarray(booster.predict(matrix)) + float(meta.get(f"bias_{flow}", 0.0)))

    mean_inflow = _level("inflow")
    mean_outflow = _level("outflow")
    # Money on a fixed cycle is counted, not estimated: it is due in the window or it is not.
    if matrix is not None:
        due = features["cycle_inflow"].to_numpy(dtype=float)
        mean_inflow = np.where(np.isfinite(due), due, mean_inflow)
    inflow = np.clip(mean_inflow, 0.0, None)
    outflow = np.clip(mean_outflow, 0.0, None)
    # The trailing means obey net = in - out - fee, so the usual fee is what is left.
    fee = (features["roll_28_inflow"] - features["roll_28_outflow"] - features["roll_28_net"]).to_numpy(dtype=float)
    fee = np.clip(fee, 0.0, None)
    return pd.DataFrame({
        "mean_inflow": inflow,
        "mean_outflow": outflow,
        "mean_fee": fee,
        # net is deliberately NOT clipped: a day can legitimately lose money
        "mean_net": inflow - outflow - fee,
        "source": "model" if all(flow in boosters for flow in ANCHOR_COLUMNS) else "anchor",
    })
