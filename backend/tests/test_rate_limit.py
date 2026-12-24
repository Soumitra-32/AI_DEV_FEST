"""Rate limits: one visitor must not be able to lock out the others."""
from __future__ import annotations

from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings, get_settings
from backend.app.main import create_app
from backend.app.rate_limit import (
    WINDOW_SECONDS,
    RateLimiter,
    client_address,
    parse_goal_limiter,
    telemetry_limiter,
)


def _request(forwarded: str | None = None, host: str = "10.0.0.1") -> SimpleNamespace:
    headers = {"x-forwarded-for": forwarded} if forwarded else {}
    return SimpleNamespace(headers=headers, client=SimpleNamespace(host=host))


def test_one_client_reaching_its_limit_leaves_others_alone() -> None:
    limiter = RateLimiter(per_client=2, total=100)
    assert [limiter.allow("a", now=0.0) for _ in range(3)] == [True, True, False]
    assert limiter.allow("b", now=0.0) is True


def test_the_shared_cap_holds_against_forged_addresses() -> None:
    limiter = RateLimiter(per_client=2, total=5)
    allowed = [limiter.allow(f"client-{index}", now=0.0) for index in range(10)]
    assert sum(allowed) == 5


def test_the_window_resets() -> None:
    limiter = RateLimiter(per_client=1, total=10)
    assert limiter.allow("a", now=0.0) is True
    assert limiter.allow("a", now=WINDOW_SECONDS - 1) is False
    assert limiter.allow("a", now=WINDOW_SECONDS + 1) is True


def test_the_proxy_header_counts_only_when_trusted() -> None:
    request = _request(forwarded="203.0.113.9, 10.0.0.1")
    assert client_address(request, trust_proxy_headers=False) == "10.0.0.1"
    assert client_address(request, trust_proxy_headers=True) == "203.0.113.9"


@pytest.fixture()
def client(tmp_path) -> TestClient:
    settings = Settings(
        demo_auth_token="t",
        artifact_dir=str(tmp_path),
        request_log_path=str(tmp_path / "requests.jsonl"),
    )
    app = create_app(settings)
    app.dependency_overrides[get_settings] = lambda: settings
    for limiter in (telemetry_limiter, parse_goal_limiter):
        limiter.reset()
    yield TestClient(app)
    for limiter in (telemetry_limiter, parse_goal_limiter):
        limiter.reset()


def test_the_public_goal_parser_is_limited(client: TestClient) -> None:
    codes = [
        client.post("/parse-goal", json={"message": "save 30000 in 6 months"}).status_code
        for _ in range(parse_goal_limiter.per_client + 1)
    ]
    assert codes[0] == 200
    assert codes[-1] == 429


def test_events_are_limited(client: TestClient) -> None:
    replies = [
        client.post("/events", json={"event_type": "forecast_viewed"}, headers={"X-Demo-Token": "t"})
        for _ in range(telemetry_limiter.per_client + 1)
    ]
    assert replies[0].status_code < 300
    assert replies[-1].status_code == 429
    assert replies[-1].headers["Retry-After"]
