"""Unusual-payment tests: the rarity model, its rule baseline, and the API.

Three layers are pinned here:

* the **fixed-threshold baseline** — one absolute cutoff for every user, which is
  exactly why it cannot see an anomaly that is small in taka but large for a
  low-spend user (the plan's stated gap between rule and model);
* the **rarity model** — the payer's own context per payment, train/predict round
  trip, and the ``None``-instead-of-raising degradation when no artifact exists;
* the **measured claim** — :func:`anomaly.evaluate` scoring the model and the
  rule on the same held-out rows, so "the model beats the rule" is pinned as
  numbers rather than prose;
* the **service** — which engine actually ranked, surfaced in
  ``provenance.source`` *and* in the assumption text, so the rule fallback can
  never quietly claim per-user behaviour.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from backend.app.services import anomaly_service
from backend.data import features as user_features
from backend.data import generator, split as split_module
from backend.ml import anomaly, baselines

DEMO_USER = "rahim"


@pytest.fixture(scope="module")
def transactions(small_db) -> pd.DataFrame:
    return user_features.load_transactions(small_db)


@pytest.fixture(scope="module")
def features(transactions: pd.DataFrame) -> pd.DataFrame:
    return anomaly.build_features(transactions)


@pytest.fixture(scope="module")
def trained_artifact(tmp_path_factory, small_db, transactions, features) -> str:
    """One trained model shared by the read-only tests below, fitted as production
    fits it: with labels available so the cut is chosen on the validation split.
    """
    directory = tmp_path_factory.mktemp("anomaly_artifacts")
    splits = split_module.load_splits(small_db)
    anomaly.train(
        features,
        splits,
        generator.load_config(),
        artifact_dir=directory,
        anomaly_labels=user_features.load_anomaly_labels(small_db),
    )
    return str(directory)


# ---------------------------------------------------------------------------
# the rule baseline the model has to beat
# ---------------------------------------------------------------------------
def test_the_baseline_is_one_absolute_threshold_for_everyone(transactions: pd.DataFrame) -> None:
    threshold = baselines.fixed_threshold_magnitude(transactions)
    outflow = transactions.loc[~transactions["type"].eq("income"), "amount_bdt"]
    assert threshold == pytest.approx(float(outflow.mean()) * baselines.DEFAULT_THRESHOLD_MULTIPLIER)

    flags = baselines.fixed_threshold_flags(transactions)
    assert flags.dtype == bool
    assert flags.sum() > 0
    # positional, because idxmax() is typed Hashable and .loc[] has no overload
    # accepting that; flags is index-aligned to transactions, so positions match
    amount_column = transactions["amount_bdt"].astype(float)
    peak_pos = int(amount_column.to_numpy().argmax())
    assert bool(flags.to_numpy()[peak_pos]) is True


def test_a_bigger_multiplier_flags_fewer_rows(transactions: pd.DataFrame) -> None:
    loose = baselines.fixed_threshold_flags(transactions, multiplier=2.0).sum()
    strict = baselines.fixed_threshold_flags(transactions, multiplier=10.0).sum()
    assert strict < loose


def _ledger(amounts: list[float], **columns: object) -> pd.DataFrame:
    """One user's payments, one a day at 10:00 unless ``columns`` says otherwise."""
    count = len(amounts)
    return pd.DataFrame(
        {
            "transaction_id": [f"t{index:03d}" for index in range(count)],
            "user_id": ["U-low"] * count,
            "timestamp": pd.date_range("2025-03-01T10:00:00", periods=count, freq="D"),
            "type": ["expense"] * count,
            "channel": ["merchant_payment"] * count,
            "category": ["food"] * count,
            "amount_bdt": amounts,
            **columns,
        }
    )


def test_the_rule_misses_what_is_large_for_one_user_only() -> None:
    """৳600 is under the global cutoff, yet six times what this person usually pays."""
    frame = _ledger([100.0] * 5 + [600.0])
    assert not baselines.fixed_threshold_flags(frame, threshold=1000.0).any()
    assert anomaly.build_features(frame)["size_ratio"].iloc[-1] == pytest.approx(6.0)


def test_size_is_compared_with_the_same_kind_of_payment_only() -> None:
    """A ৳2,000 cash-out is not odd just because mobile top-ups are small."""
    kinds = ["mobile_topup", "cash_out"] * 4
    built = anomaly.build_features(_ledger([50.0, 2000.0] * 4, category=kinds))
    assert built["size_ratio"].iloc[-1] == pytest.approx(1.0)
    assert built["size_ratio"].iloc[-2] == pytest.approx(1.0)


def test_a_repeat_needs_the_same_amount_and_kind() -> None:
    stamps = pd.to_datetime(
        ["2025-03-01T10:00", "2025-03-01T10:05", "2025-03-01T10:12", "2025-03-01T10:15"]
    )
    built = anomaly.build_features(_ledger([300.0, 300.0, 310.0, 300.0], timestamp=stamps))
    gaps = built["repeat_gap_minutes"].tolist()
    assert gaps == [anomaly.MAX_GAP_MINUTES, 5.0, anomaly.MAX_GAP_MINUTES, 10.0]


def test_features_never_read_later_payments(transactions: pd.DataFrame) -> None:
    """Deleting the future must not change how an earlier payment looks."""
    user = transactions["user_id"].iloc[0]
    ledger = transactions.loc[transactions["user_id"].eq(user)]
    cutoff = ledger["timestamp"].sort_values().iloc[len(ledger) // 2]
    known = anomaly.build_features(ledger.loc[ledger["timestamp"].le(cutoff)])
    whole = anomaly.build_features(ledger).head(len(known))
    pd.testing.assert_frame_equal(whole, known)


def test_a_person_who_always_pays_at_night_stops_being_flagged(trained_artifact: str) -> None:
    nights = pd.date_range("2025-03-01T02:00:00", periods=120, freq="D")
    built = anomaly.build_features(_ledger([100.0 + day for day in range(120)], timestamp=nights))
    scores = anomaly.predict(built, trained_artifact)
    assert scores is not None
    assert bool(scores.frame["is_anomaly"].iloc[0]) and scores.frame["driver"].iloc[0] == "hour"
    assert not scores.frame["is_anomaly"].iloc[-30:].any()


def test_the_baseline_score_is_amount_over_the_threshold(transactions: pd.DataFrame) -> None:
    threshold = baselines.fixed_threshold_magnitude(transactions, multiplier=2.0)
    scores = baselines.fixed_threshold_scores(transactions, threshold=threshold)
    expected = transactions["amount_bdt"].astype(float) / threshold
    assert np.allclose(scores.to_numpy(), expected.to_numpy())


# ---------------------------------------------------------------------------
# the model itself: artifact, round trip, and ``None`` degradation
# ---------------------------------------------------------------------------
def test_train_writes_the_artifact_and_predict_round_trips(
    trained_artifact: str, features: pd.DataFrame
) -> None:
    model = anomaly.load(trained_artifact)
    assert model is not None
    assert model["model_name"] == anomaly.MODEL_NAME
    assert model["n_train_transactions"] > 0
    assert model["threshold_source"] == "selected_on_val_f1"

    scores = anomaly.predict(features, trained_artifact)
    assert scores is not None
    assert scores.source == "model"
    assert scores.threshold == pytest.approx(model["threshold"])
    assert len(scores.frame) == len(features)
    score = scores.frame["anomaly_score"]
    assert np.isfinite(score).all()
    assert score.min() < score.max()  # higher = odder
    assert set(scores.frame["driver"]) <= set(anomaly.SIGNALS)


def test_without_labels_the_cut_flags_about_the_expected_share(tmp_path, small_db, features) -> None:
    model = anomaly.train(features, split_module.load_splits(small_db), None, artifact_dir=tmp_path)
    assert model["threshold_source"] == "expected_flag_rate"
    scores = anomaly.predict(features, tmp_path)
    assert scores is not None
    assert 0.0 < float(scores.frame["is_anomaly"].mean()) < 0.10


def test_the_cut_is_the_best_f1_and_never_floods_the_list() -> None:
    truth = np.array([1, 1, 0, 1, 0, 0, 0, 0, 0, 0])
    score = np.array([9.0, 8.0, 7.0, 6.0, 5.0, 4.0, 3.0, 2.0, 1.0, 0.0])
    assert anomaly.select_threshold(truth, score, max_flag_rate=1.0) == 6.0
    assert anomaly.select_threshold(truth, score, max_flag_rate=0.2) == 8.0
    # tied rows are flagged together, so a cut inside the tie is not on offer
    assert anomaly.select_threshold(truth, np.repeat([5.0, 1.0], 5), max_flag_rate=0.3) is None
    assert anomaly.select_threshold(np.zeros(10), score) is None


@pytest.mark.parametrize("content", ["not json", "{}", '{"features": ["log_amount"]}'])
def test_an_unreadable_or_outdated_artifact_counts_as_missing(tmp_path, content: str) -> None:
    (tmp_path / anomaly.MODEL_FILE).write_text(content, encoding="utf-8")
    assert anomaly.load(tmp_path) is None


def test_predict_returns_none_when_the_artifact_is_missing(tmp_path) -> None:
    """Degrade, never raise: a missing artifact must not become a 500."""
    empty = tmp_path / "no_artifacts_here"
    assert anomaly.load(empty) is None
    assert anomaly.predict(pd.DataFrame(), empty) is None


def test_train_uses_train_users_only(trained_artifact: str, small_db, features) -> None:
    """The fit must not see val/test, and never the demo user."""
    splits = split_module.load_splits(small_db)
    train_users = set(splits.loc[splits["split"].eq("train"), "user_id"])
    expected = int(features["user_id"].isin(train_users).sum())
    model = anomaly.load(trained_artifact)
    assert model is not None and model["n_train_transactions"] == expected


# ---------------------------------------------------------------------------
# the measured claim: model vs the rule, on the same held-out rows
# ---------------------------------------------------------------------------
def test_evaluate_scores_model_against_the_rule_on_the_same_rows(
    trained_artifact: str, small_db, features: pd.DataFrame, transactions: pd.DataFrame
) -> None:
    labels = user_features.load_anomaly_labels(small_db)
    splits = split_module.load_splits(small_db)
    report = anomaly.evaluate(
        features,
        transactions,
        labels,
        splits,
        artifact_dir=trained_artifact,
    )

    assert report["model_name"] == anomaly.MODEL_NAME
    assert report["baseline_name"] == baselines.ANOMALY_BASELINE_NAME
    assert report["n_anomalies"] > 0
    assert report["n_test_transactions"] > report["n_anomalies"]

    for side in ("model", "baseline"):
        for metric in ("precision", "recall", "f1"):
            assert 0.0 <= report[side][metric] <= 100.0
        assert report[side]["auc"] is None or 0.0 <= report[side]["auc"] <= 1.0

    # Pin the direction of each measured difference, so a regression in either
    # half is caught.
    assert report["model"]["auc"] > report["baseline"]["auc"]
    assert report["model"]["f1"] > report["baseline"]["f1"]
    assert report["model"]["precision"] > report["baseline"]["precision"]
    assert report["improvement_f1_pct"] > 0
    assert report["improvement_auc_pct"] > 0

    # The rule's specific blind spot: one absolute cutoff cannot see an
    # unusual_time injection, because those rows keep a normal-sized amount.
    by_type = report["by_type"]
    assert by_type
    for kind, row in by_type.items():
        assert row["count"] > 0
        assert 0.0 <= row["model_recall"] <= 100.0
        assert 0.0 <= row["baseline_recall"] <= 100.0
    if "unusual_time" in by_type:
        assert by_type["unusual_time"]["baseline_recall"] < by_type["unusual_time"]["model_recall"]


def test_evaluate_refuses_to_score_without_labels_or_artifact(
    trained_artifact: str, tmp_path, small_db, features: pd.DataFrame, transactions: pd.DataFrame
) -> None:
    splits = split_module.load_splits(small_db)
    labels = user_features.load_anomaly_labels(small_db)

    with pytest.raises(ValueError, match="no anomaly labels"):
        anomaly.evaluate(features, transactions, labels.iloc[0:0], splits, trained_artifact)

    with pytest.raises(ValueError, match="no anomaly artifact"):
        anomaly.evaluate(
            features, transactions, labels, splits, tmp_path / "empty_dir"
        )


# ---------------------------------------------------------------------------
# the service: which engine actually answered must be visible, not implied
# ---------------------------------------------------------------------------
def test_the_service_reports_the_model_when_it_is_trained(
    small_db, trained_artifact: str
) -> None:
    payload = anomaly_service.build_anomalies(
        DEMO_USER, db_path=small_db, artifact_dir=trained_artifact
    )
    assert payload["source"] == "model"
    assert payload["provenance"]["source"] == "model"
    # the per-user assumption is only true of the model, so it must be present
    assert "not a fixed taka amount" in payload["provenance"]["assumption"]


def test_the_service_falls_back_loudly_and_never_claims_the_model(
    small_db, tmp_path
) -> None:
    payload = anomaly_service.build_anomalies(
        DEMO_USER, db_path=small_db, artifact_dir=tmp_path / "no_artifact"
    )
    assert payload["source"] == "rule"
    assert payload["provenance"]["source"] == "rule"
    # The failure mode this pins: claiming per-user behaviour while a single
    # absolute cutoff did the ranking.
    assumption = payload["provenance"]["assumption"]
    assert "not a fixed taka amount" not in assumption
    assert "fallback" in assumption
    assert payload["items"]


def test_the_service_raises_for_a_user_with_no_transactions(small_db) -> None:
    with pytest.raises(KeyError):
        anomaly_service.build_anomalies("nobody-here", db_path=small_db)


def test_anomaly_routes_small_cash_out_to_bangla_qr() -> None:
    """Cash-out <= ৳2,000 routes to 0% Bangla QR merchant payment."""
    row = pd.Series(
        {
            "transaction_id": "tx-small-1",
            "timestamp": "2026-10-02T10:00:00",
            "amount_bdt": 1500.0,
            "channel": "cash_out",
            "category": "groceries",
            "anomaly_score": 0.85,
            "driver": "size",
            "size_ratio": 4.0,
        }
    )
    item = anomaly_service._item(row)
    assert item["suggested_channel"] == "Bangla QR payment"
    assert item["suggested_action"] == "switch"


def _row(**overrides: object) -> pd.Series:
    base = {
        "transaction_id": "tx",
        "timestamp": "2026-10-02T10:00:00",
        "amount_bdt": 500.0,
        "channel": "merchant_payment",
        "category": "food",
        "anomaly_score": 0.7,
        "size_ratio": 1.0,
        "repeat_gap_minutes": 12.0,
    }
    return pd.Series({**base, **overrides})


@pytest.mark.parametrize(
    ("overrides", "code", "phrase"),
    [
        ({"driver": "repeat", "amount_bdt": 1950.0}, "possible_splitting", "Payment & Settlement Systems Act, 2024"),
        ({"driver": "size", "amount_bdt": 12000.0, "size_ratio": 4.5},
         "large_merchant_payment", "unauthorised cash-out review"),
        ({"driver": "repeat"}, "rapid_repeat", "12 minutes earlier"),
        ({"driver": "hour", "timestamp": "2026-10-02T02:30:00"}, "off_hours", "02:30"),
        ({"driver": "size", "channel": "send_money", "size_ratio": 5.0}, "large_amount", "5x"),
        ({"driver": "fixed_limit"}, "above_fixed_limit", "most people"),
    ],
)
def test_each_reason_has_a_code_and_a_sentence_in_both_languages(
    overrides: dict[str, object], code: str, phrase: str
) -> None:
    item = anomaly_service._item(_row(**overrides))
    assert item["reason_code"] == code
    assert phrase in item["reason"]
    assert item["reason_bn"]
    assert not any(char.isascii() and char.isalpha() for char in item["reason_bn"])


def test_only_flagged_spending_is_listed(small_db, trained_artifact: str) -> None:
    """The list used to be the 20 least typical rows, wages included."""
    ledger = user_features.load_transactions(small_db)
    listed = 0
    for user_id in sorted(ledger["user_id"].unique())[:15]:
        payload = anomaly_service.build_anomalies(
            user_id, window_days=90, db_path=small_db, artifact_dir=trained_artifact
        )
        kinds = ledger.set_index("transaction_id")["type"]
        assert payload["flagged_count"] == len(payload["items"]) or len(payload["items"]) == anomaly_service.DEFAULT_LIMIT
        assert payload["reviewed_count"] >= payload["flagged_count"]
        assert all(kinds[item["transaction_id"]] != "income" for item in payload["items"])
        listed += len(payload["items"])
    assert listed > 0
