"""Calibrated range around the cumulative cash-flow forecast.

A single line hides how unsure a two-week outlook is, and "how low could my
balance go?" is the question a cautious spender actually asks. This module
answers it with conformalized quantile regression (Romano et al., 2019,
https://arxiv.org/abs/1905.03222):

1. two LightGBM quantile models (10% / 90%) predict how far the *cumulative* net
   after ``h`` days lands from the user's own trailing level;
2. each tail is then shifted per horizon by a conformal offset measured on the
   validation users, so the stated coverage does not rest on the quantile models
   being right;
3. the *lowest point of the whole path* gets its own offset. Fourteen edges that
   each hold 90% of the time do not hold together 90% of the time (measured: 78%),
   and safe-to-spend rests on exactly that joint claim.

Calibration is exchangeable across *users* (the splits are per user), which is
the case split-conformal covers. Days inside one user are not exchangeable, so
the coverage is also measured on the held-out test users and published next to
the band instead of being assumed.

Targets are scaled by the user's own volatility and ``sqrt(h)`` so one pair of
models serves a ৳500/day wallet and a ৳50,000/month salary alike.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any, Mapping, Optional

import lightgbm as lgb
import numpy as np
import pandas as pd

from .dataset import FORECAST_FEATURE_COLUMNS, HORIZON_DAYS, LOOKBACK_DAYS, complete_calendar
from .forecast import read_booster_text

LOW_MODEL = "forecast_band_low.txt"
HIGH_MODEL = "forecast_band_high.txt"
BAND_META_FILE = "forecast_band_meta.json"

#: Each tail holds 10%, so the band is an 80% interval and its lower edge is a
#: one-sided "nine times out of ten the balance stays above this".
TAIL = 0.10

#: Days before a month's 28th are ordinary; from the 28th the squeeze window runs.
MONTH_END_START_DAY = 28

#: Volatility floor (taka/day): a wallet that never moved still gets a finite scale.
SCALE_FLOOR_BDT = 50.0

#: Neighbouring origins share 13 of 14 days, so every third one keeps nearly all
#: the information at a third of the rows.
ORIGIN_STRIDE = 3

BAND_FEATURES = [*FORECAST_FEATURE_COLUMNS, "horizon", "month_end_days_ahead", "scale"]

PARAMS: dict[str, Any] = {
    "objective": "quantile",
    "verbosity": -1,
    "num_leaves": 31,
    "min_data_in_leaf": 200,
    "learning_rate": 0.05,
    "feature_fraction": 0.8,
    "bagging_fraction": 0.8,
    "bagging_freq": 1,
    "seed": 7,
    "deterministic": True,
    "num_threads": 1,
}
N_BOOST_ROUND = 400
EARLY_STOPPING = 40


@dataclass(frozen=True)
class BandModel:
    """The two quantile boosters plus their conformal offsets."""

    low: lgb.Booster
    high: lgb.Booster
    offset_low: tuple[float, ...]
    offset_high: tuple[float, ...]
    offset_floor: float


def _scale(net: pd.Series) -> pd.Series:
    """Trailing volatility of the daily net, known at the origin."""
    return net.shift(1).rolling(LOOKBACK_DAYS, min_periods=LOOKBACK_DAYS).std().clip(lower=SCALE_FLOOR_BDT)


def attach_scale(featured: pd.DataFrame, daily: pd.DataFrame) -> pd.DataFrame:
    """Add the user's trailing net volatility to rows from ``add_history``."""
    full = complete_calendar(daily)
    full["scale"] = full.groupby("user_id", sort=False)["net_bdt"].transform(_scale)
    return featured.merge(full[["user_id", "date", "scale"]], on=["user_id", "date"], how="left")


def _month_end_days_ahead(dates: pd.Series, horizon: int) -> np.ndarray:
    """How many of the next ``horizon`` days fall in the month-end window."""
    total = np.zeros(len(dates), dtype=float)
    for step in range(1, horizon + 1):
        total += ((dates + pd.Timedelta(days=step)).dt.day >= MONTH_END_START_DAY).to_numpy(dtype=float)
    return total


def _horizon_matrix(rows: pd.DataFrame, horizon: int) -> pd.DataFrame:
    matrix = rows[[*FORECAST_FEATURE_COLUMNS, "scale"]].copy()
    matrix["horizon"] = float(horizon)
    matrix["month_end_days_ahead"] = _month_end_days_ahead(rows["date"], horizon)
    return matrix[BAND_FEATURES]


def build_rows(
    featured: pd.DataFrame,
    daily: pd.DataFrame,
    splits: pd.DataFrame,
    horizon_days: int = HORIZON_DAYS,
) -> pd.DataFrame:
    """One row per origin with realised cumulative nets ``cum_1 .. cum_H``."""
    rows = attach_scale(featured, daily).sort_values(["user_id", "date"], kind="stable")
    grouped = rows.groupby("user_id", sort=False)["net_bdt"]
    running = pd.Series(0.0, index=rows.index)
    for horizon in range(1, horizon_days + 1):
        running = running + grouped.shift(-horizon)
        rows[f"cum_{horizon}"] = running
    rows = rows.dropna(subset=[f"cum_{horizon_days}"])
    position = rows.groupby("user_id", sort=False).cumcount()
    return rows.loc[position % ORIGIN_STRIDE == 0].merge(splits, on="user_id", how="inner").reset_index(drop=True)


def _target(rows: pd.DataFrame, horizon: int) -> np.ndarray:
    level = rows["roll_28_net"].to_numpy(dtype=float) * horizon
    spread = rows["scale"].to_numpy(dtype=float) * np.sqrt(horizon)
    return (rows[f"cum_{horizon}"].to_numpy(dtype=float) - level) / spread


def _stack(rows: pd.DataFrame, horizon_days: int) -> tuple[pd.DataFrame, np.ndarray]:
    matrices = [_horizon_matrix(rows, horizon) for horizon in range(1, horizon_days + 1)]
    targets = [_target(rows, horizon) for horizon in range(1, horizon_days + 1)]
    return pd.concat(matrices, ignore_index=True), np.concatenate(targets)


def _cumulative(rows: pd.DataFrame, horizon_days: int) -> np.ndarray:
    return rows[[f"cum_{horizon}" for horizon in range(1, horizon_days + 1)]].to_numpy(dtype=float)


def _conformal_offset(scores: np.ndarray, tail: float = TAIL) -> float:
    """The finite-sample ``(1 - tail)`` quantile of one tail's misses."""
    count = len(scores)
    rank = min(int(np.ceil((count + 1) * (1.0 - tail))), count)
    return float(np.sort(scores)[rank - 1])


def _early_stopping_users(train_users: list[str]) -> set[str]:
    """Every sixth training user, so validation users stay untouched for calibration."""
    return set(sorted(train_users)[::6])


def train(
    rows: pd.DataFrame,
    artifact_dir: str | Path,
    horizon_days: int = HORIZON_DAYS,
) -> BandModel:
    """Fit both tails on ``train`` users, calibrate on ``val`` users, save."""
    train_rows = rows.loc[rows["split"].eq("train")]
    held = _early_stopping_users(train_rows["user_id"].unique().tolist())
    is_held = train_rows["user_id"].isin(held)
    fit_x, fit_y = _stack(train_rows.loc[~is_held], horizon_days)
    stop_x, stop_y = _stack(train_rows.loc[is_held], horizon_days)

    def _fit(alpha: float) -> lgb.Booster:
        train_set = lgb.Dataset(fit_x, label=fit_y)
        return lgb.train(
            {**PARAMS, "alpha": alpha},
            train_set,
            num_boost_round=N_BOOST_ROUND,
            valid_sets=[lgb.Dataset(stop_x, label=stop_y, reference=train_set)],
            callbacks=[lgb.early_stopping(EARLY_STOPPING, verbose=False)],
        )

    low, high = _fit(TAIL), _fit(1.0 - TAIL)
    calibration = rows.loc[rows["split"].eq("val")]
    offset_low, offset_high = [], []
    for horizon in range(1, horizon_days + 1):
        matrix, target = _horizon_matrix(calibration, horizon), _target(calibration, horizon)
        offset_low.append(_conformal_offset(np.asarray(low.predict(matrix)) - target))
        offset_high.append(_conformal_offset(target - np.asarray(high.predict(matrix))))

    model = BandModel(low, high, tuple(offset_low), tuple(offset_high), offset_floor=0.0)
    edge, _ = predict(model, calibration, horizon_days)
    lowest = _cumulative(calibration, horizon_days).min(axis=1)
    offset_floor = _conformal_offset((edge.min(axis=1) - lowest) / calibration["scale"].to_numpy(dtype=float))
    model = replace(model, offset_floor=offset_floor)
    directory = Path(artifact_dir)
    directory.mkdir(parents=True, exist_ok=True)
    low.save_model(str(directory / LOW_MODEL))
    high.save_model(str(directory / HIGH_MODEL))
    (directory / BAND_META_FILE).write_text(
        json.dumps(
            {
                "features": BAND_FEATURES,
                "horizon_days": horizon_days,
                "tail": TAIL,
                "offset_low": offset_low,
                "offset_high": offset_high,
                "offset_floor": offset_floor,
                "calibration_users": int(calibration["user_id"].nunique()),
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    return model


def load(artifact_dir: str | Path) -> Optional[BandModel]:
    """The saved band, or ``None`` when it was never trained."""
    directory = Path(artifact_dir)
    if not all((directory / name).exists() for name in (LOW_MODEL, HIGH_MODEL, BAND_META_FILE)):
        return None
    meta = json.loads((directory / BAND_META_FILE).read_text(encoding="utf-8"))
    if meta["features"] != BAND_FEATURES:
        raise ValueError("forecast band was trained on a different feature set; run train_all")
    return BandModel(
        low=lgb.Booster(model_str=read_booster_text(directory / LOW_MODEL)),
        high=lgb.Booster(model_str=read_booster_text(directory / HIGH_MODEL)),
        offset_low=tuple(meta["offset_low"]),
        offset_high=tuple(meta["offset_high"]),
        offset_floor=float(meta["offset_floor"]),
    )


def predict(
    model: BandModel, rows: pd.DataFrame, horizon_days: int = HORIZON_DAYS
) -> tuple[np.ndarray, np.ndarray]:
    """``(low, high)`` cumulative net in taka, shaped ``(rows, horizon_days)``."""
    if horizon_days > len(model.offset_low):
        raise ValueError(f"the band is calibrated for {len(model.offset_low)} days, not {horizon_days}")
    level = rows["roll_28_net"].to_numpy(dtype=float)
    scale = rows["scale"].to_numpy(dtype=float)
    lows, highs = [], []
    for horizon in range(1, horizon_days + 1):
        matrix = _horizon_matrix(rows, horizon)
        spread = scale * np.sqrt(horizon)
        low = np.asarray(model.low.predict(matrix)) - model.offset_low[horizon - 1]
        high = np.asarray(model.high.predict(matrix)) + model.offset_high[horizon - 1]
        lows.append(level * horizon + spread * np.minimum(low, high))
        highs.append(level * horizon + spread * np.maximum(low, high))
    return np.stack(lows, axis=1), np.stack(highs, axis=1)


def floor_margin(model: BandModel, rows: pd.DataFrame) -> np.ndarray:
    """Extra taka below the band's lowest point that makes the floor hold 90%."""
    return np.maximum(model.offset_floor, 0.0) * rows["scale"].to_numpy(dtype=float)


def constant_width_band(
    rows: pd.DataFrame, calibration: pd.DataFrame, horizon_days: int = HORIZON_DAYS
) -> tuple[np.ndarray, np.ndarray]:
    """The no-model rival: trailing level ± a calibrated multiple of volatility."""
    level = rows["roll_28_net"].to_numpy(dtype=float)
    scale = rows["scale"].to_numpy(dtype=float)
    lows, highs = [], []
    for horizon in range(1, horizon_days + 1):
        target = _target(calibration, horizon)
        spread = scale * np.sqrt(horizon)
        lows.append(level * horizon - spread * _conformal_offset(-target))
        highs.append(level * horizon + spread * _conformal_offset(target))
    return np.stack(lows, axis=1), np.stack(highs, axis=1)


def _band_scores(actual: np.ndarray, low: np.ndarray, high: np.ndarray, scale: np.ndarray) -> dict[str, float]:
    """Coverage, width and the interval (Winkler) score — lower is better."""
    level = 2.0 * TAIL
    miss = np.maximum(low - actual, 0.0) + np.maximum(actual - high, 0.0)
    winkler = ((high - low) + 2.0 / level * miss) / scale[:, None]
    return {
        "coverage_pct": round(float(np.mean((actual >= low) & (actual <= high))) * 100.0, 1),
        "coverage_last_day_pct": round(
            float(np.mean((actual[:, -1] >= low[:, -1]) & (actual[:, -1] <= high[:, -1]))) * 100.0, 1
        ),
        "median_width_last_day_bdt": round(float(np.median(high[:, -1] - low[:, -1])), 0),
        "interval_score": round(float(np.mean(winkler)), 3),
    }


def evaluate(model: BandModel, rows: pd.DataFrame, horizon_days: int = HORIZON_DAYS) -> dict[str, Any]:
    """Measured behaviour on test users the band never saw, next to its rival."""
    test = rows.loc[rows["split"].eq("test")].reset_index(drop=True)
    calibration = rows.loc[rows["split"].eq("val")]
    actual = _cumulative(test, horizon_days)
    scale = test["scale"].to_numpy(dtype=float)
    low, high = predict(model, test, horizon_days)
    scores = _band_scores(actual, low, high, scale)
    floor = low.min(axis=1) - floor_margin(model, test)
    rival = _band_scores(actual, *constant_width_band(test, calibration, horizon_days), scale)
    return {
        "target_coverage_pct": round((1.0 - 2.0 * TAIL) * 100.0, 1),
        "target_floor_held_pct": round((1.0 - TAIL) * 100.0, 1),
        # Safe-to-spend's own claim: the wallet never dropped below the floor.
        "floor_held_pct": round(float(np.mean(actual.min(axis=1) >= floor)) * 100.0, 1),
        "test_users": int(test["user_id"].nunique()),
        "windows": int(len(test)),
        "model": scores,
        "constant_width": rival,
    }


def train_and_evaluate(
    featured: pd.DataFrame, daily: pd.DataFrame, splits: pd.DataFrame, artifact_dir: str | Path
) -> Mapping[str, Any]:
    """The training script's entry point: fit, calibrate, save and score."""
    rows = build_rows(featured, daily, splits)
    return evaluate(train(rows, artifact_dir), rows)
