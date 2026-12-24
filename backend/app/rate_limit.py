"""In-process fixed-window rate limits.

The public demo gives every visitor the same token, so limiting by user id alone
lets one visitor lock everybody out. Requests are therefore counted per client
address, with a second, larger cap over all clients together: the address comes
from a proxy header that a caller can forge, and the shared cap is what still
protects the LLM key and the disk when somebody does.

State lives in the process. That is right for the single-worker deployment in
``render.yaml``; several workers would each keep their own count.
"""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field

from fastapi import Depends, HTTPException, Request, status

from .config import Settings, get_settings

WINDOW_SECONDS = 60.0


def client_address(request: Request, trust_proxy_headers: bool) -> str:
    """The caller's address; the proxy header counts only behind a known proxy."""
    if trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded[:64]
    return request.client.host if request.client else "unknown"


@dataclass(eq=False)  # identity equality keeps it hashable, which Depends() needs
class RateLimiter:
    """A FastAPI dependency allowing ``per_client`` and ``total`` calls a minute."""

    per_client: int
    total: int
    _started: float = field(default=float("-inf"), init=False)
    _counts: dict[str, int] = field(default_factory=dict, init=False)
    _lock: threading.Lock = field(default_factory=threading.Lock, init=False)

    def reset(self) -> None:
        with self._lock:
            self._counts.clear()
            self._started = float("-inf")

    def allow(self, client: str, now: float | None = None) -> bool:
        """Count one call. One shared window keeps memory bounded by ``total``."""
        moment = time.monotonic() if now is None else now
        with self._lock:
            if moment - self._started >= WINDOW_SECONDS:
                self._started = moment
                self._counts.clear()
            if self._counts.get(client, 0) >= self.per_client or sum(self._counts.values()) >= self.total:
                return False
            self._counts[client] = self._counts.get(client, 0) + 1
            return True

    def __call__(self, request: Request, settings: Settings = Depends(get_settings)) -> None:
        if not self.allow(client_address(request, settings.trust_proxy_headers)):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="too many requests, please wait a moment",
                headers={"Retry-After": str(int(WINDOW_SECONDS))},
            )


#: Conversation: enough for a real back-and-forth, too little to burn the LLM key.
chat_limiter = RateLimiter(per_client=20, total=120)
#: Feedback and telemetry share one budget because both append to disk.
telemetry_limiter = RateLimiter(per_client=60, total=600)
#: Goal parsing is public and cheap, but still regex work on caller text.
parse_goal_limiter = RateLimiter(per_client=30, total=300)
