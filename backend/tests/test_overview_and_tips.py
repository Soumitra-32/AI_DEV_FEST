"""The two read endpoints behind the home and tips screens."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings, get_settings
from backend.app.main import create_app
from backend.data import features as user_features

HEADERS = {"X-Demo-Token": "t"}


@pytest.fixture()
def client(small_db, tmp_path) -> TestClient:
    settings = Settings(
        demo_auth_token="t",
        database_path=str(small_db),
        request_log_path=str(tmp_path / "requests.jsonl"),
    )
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    return TestClient(app)


def test_the_overview_matches_the_ledger(client: TestClient, small_db) -> None:
    ledger = user_features.load_transactions(small_db, ["rahim"])
    recent = ledger.loc[ledger["timestamp"] >= ledger["timestamp"].max() - user_features.pd.Timedelta(days=30)]
    body = client.get("/overview", headers=HEADERS).json()

    income = recent["type"].eq("income")
    assert body["transactions"] == len(recent)
    assert body["inflow_bdt"] == pytest.approx(recent.loc[income, "amount_bdt"].sum())
    assert body["outflow_bdt"] == pytest.approx(recent.loc[~income, "amount_bdt"].sum())
    assert body["left_over_bdt"] == pytest.approx(body["inflow_bdt"] - body["outflow_bdt"] - body["fee_bdt"])


def test_tips_carry_a_readable_reason_in_both_languages(client: TestClient) -> None:
    tips = client.get("/tips", headers=HEADERS).json()["tips"]
    assert tips
    assert len({tip["id"] for tip in tips}) == len(tips)
    for tip in tips:
        assert "_" not in tip["reason_en"], "a raw feature name reached the user"
        assert not any(char.isascii() and char.isalnum() for char in tip["reason_bn"])


@pytest.mark.parametrize("path", ["/overview", "/tips"])
def test_both_need_a_token(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 401
