"""The reasons behind the consistency band must agree with the model that chose it."""
from __future__ import annotations

import numpy as np
import pytest

from backend.app.services import signal_service
from backend.data import features as user_features
from backend.ml import signal


class _Scaler:
    def transform(self, matrix: np.ndarray) -> np.ndarray:
        return matrix


class _Model:
    """A linear model where only two features matter, pulling opposite ways."""

    coef_ = np.array([[
        {"cash_out_share_of_outflow": 2.0, "income_mean_bdt": -1.0}.get(name, 0.0)
        for name in signal.FEATURE_COLUMNS
    ]])
    intercept_ = np.array([0.0])


def test_direction_follows_the_sign_of_the_contribution() -> None:
    row = {name: 1.0 for name in signal.FEATURE_COLUMNS}
    ranked = signal.shap_explanation(_Model(), _Scaler(), row)["features"]
    assert (ranked[0]["feature"], ranked[0]["direction"]) == ("cash_out_share_of_outflow", "improves")
    assert (ranked[1]["feature"], ranked[1]["direction"]) == ("income_mean_bdt", "weakens")


def test_the_response_reports_the_cutoffs_the_band_was_cut_with() -> None:
    if signal.load() is None:
        pytest.skip("no trained signal artifact")
    body = signal_service.build_signal("rahim", "en")
    everyone = user_features.user_features_cached(user_features.default_db_path())
    bands = signal.bands_for(signal.load_meta(), user_features.feature_row(everyone, "rahim"))
    expected = {name: cutoff for cutoff, name in bands}
    assert body["shap"]["band_cutoffs"] == expected
    probability = 1 / (1 + np.exp(-body["shap"]["log_odds"]))
    assert body["band"] == signal.band_for(probability, bands)


def _people(days: float, cv: float, shift: float) -> np.ndarray:
    """Forty people paid at one rhythm; ``shift`` moves every other input."""
    rng = np.random.default_rng(1)
    matrix = rng.normal(size=(40, len(signal.FEATURE_COLUMNS))) + shift
    matrix[:, signal.FEATURE_COLUMNS.index("income_days_per_month")] = days
    matrix[:, signal.FEATURE_COLUMNS.index("income_cv")] = cv
    return matrix


def test_people_are_scaled_against_others_paid_the_same_way() -> None:
    monthly, daily = _people(1.0, 0.1, 0.0), _people(20.0, 0.1, 50.0)
    scaled = signal.RhythmScaler().fit(np.vstack([monthly, daily])).transform(np.vstack([monthly, daily]))
    np.testing.assert_allclose(scaled[:40], scaled[40:], atol=1e-9)
    assert np.abs(scaled).max() <= signal.RhythmScaler.LIMIT


def test_a_rhythm_with_few_people_uses_everybody() -> None:
    many, few = _people(20.0, 0.1, 0.0), _people(1.0, 0.1, 9.0)[:3]
    scaler = signal.RhythmScaler().fit(np.vstack([many, few]))
    np.testing.assert_allclose(scaler.mean[0], np.vstack([many, few]).mean(axis=0))
