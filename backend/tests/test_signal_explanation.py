"""The reasons behind the consistency band must agree with the model that chose it."""
from __future__ import annotations

import numpy as np
import pytest

from backend.app.services import signal_service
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
    expected = {name: cutoff for cutoff, name in signal.bands_from_meta(signal.load_meta())}
    assert body["shap"]["band_cutoffs"] == expected
    probability = 1 / (1 + np.exp(-body["shap"]["log_odds"]))
    assert body["band"] == signal.band_for(probability, signal.bands_from_meta(signal.load_meta()))
