"""Abuse and cost limits. In memory and per process: enough for one container, reset on restart.

Two layers:
 - ROUTE_LIMITS: requests per minute per network address and route group; over the limit is a 429. Generous, because a
   whole classroom can share one address.
 - AI_BUDGET: how many paid model calls may be made. Over budget is never an error: the caller uses its built-in rules.
   The budget has a total across all clients, so changing an id or an address cannot raise the bill.
"""
from __future__ import annotations

import math
import time
from collections import OrderedDict, deque

from fastapi import Depends, Request

WINDOW_SECONDS = 60.0

ROUTE_LIMITS: dict[str, int] = {"tutor": 120, "guide": 240, "conversation": 240, "attempts": 240, "events": 900}


class RateLimiter:
    """Sliding window per key. The oldest keys are forgotten first, so memory stays bounded."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()
        self._max_keys = max_keys

    def __len__(self) -> int:
        return len(self._hits)

    def clear(self) -> None:
        self._hits.clear()

    def retry_after(self, key: str, per_minute: int) -> int:
        """0 when the request is allowed (and counted), otherwise the seconds to wait."""
        now = time.monotonic()
        q = self._hits.setdefault(key, deque())
        self._hits.move_to_end(key)
        while len(self._hits) > self._max_keys:
            self._hits.popitem(last=False)
        while q and now - q[0] > WINDOW_SECONDS:
            q.popleft()
        if len(q) >= per_minute:
            return max(1, math.ceil(WINDOW_SECONDS - (now - q[0]))) if q else int(WINDOW_SECONDS)
        q.append(now)
        return 0

    def allow(self, key: str, per_minute: int) -> bool:
        return self.retry_after(key, per_minute) == 0


class AIBudget:
    def __init__(self) -> None:
        self._limiter = RateLimiter()
        self._in_flight = 0

    def take(self, client: str, per_client: int, total: int, concurrent: int) -> bool:
        """Reserve one model call. Every True must be followed by release()."""
        if self._in_flight >= concurrent or not self._limiter.allow(f"client:{client}", per_client) or not self._limiter.allow("total", total):
            return False
        self._in_flight += 1
        return True

    def release(self) -> None:
        self._in_flight = max(0, self._in_flight - 1)

    def clear(self) -> None:
        self._limiter.clear()
        self._in_flight = 0


class RateLimited(Exception):
    def __init__(self, seconds: int) -> None:
        super().__init__("rate limited")
        self.seconds = seconds


def client_address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def limit(group: str):
    """FastAPI dependency: at most ROUTE_LIMITS[group] requests per minute from one address."""

    def check(request: Request) -> None:
        wait = ROUTES.retry_after(f"{group}:{client_address(request)}", ROUTE_LIMITS[group])
        if wait:
            raise RateLimited(wait)

    return Depends(check)


ROUTES = RateLimiter()
AI_BUDGET = AIBudget()
