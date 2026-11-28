"""Optional direct Wispr Flow Voice Interface API support.

This module ONLY mints short-lived client tokens for the browser, using the
organisation key held in backend env vars. It is never used for the local Wispr
Flow desktop app path (that path is plain text insertion into a focused field).

Docs (checked 2026-11-29): POST {base}/generate_access_token with
`Authorization: Bearer <org key>` and JSON {client_id, duration_secs} returns
{access_token, expires_in}. API access requires organisation approval by Wispr.
"""
import time
from collections import defaultdict, deque

import httpx

from app.core.config import Settings


class VoiceApiNotConfigured(Exception):
    pass


class VoiceRateLimited(Exception):
    pass


class VoiceUpstreamError(Exception):
    pass


class _RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: float = 600) -> None:
        now = time.monotonic()
        hits = self._hits[key]
        while hits and now - hits[0] > window_seconds:
            hits.popleft()
        if len(hits) >= limit:
            raise VoiceRateLimited()
        hits.append(now)


rate_limiter = _RateLimiter()


def websocket_url(settings: Settings) -> str:
    base = settings.wispr_api_base_url.rstrip("/")
    return base.replace("https://", "wss://", 1).replace("http://", "ws://", 1) + "/client_ws"


async def create_client_token(
    settings: Settings, client_id: str, requester_key: str, client: httpx.AsyncClient | None = None
) -> dict:
    if not settings.direct_voice_api_available:
        raise VoiceApiNotConfigured()
    rate_limiter.check(requester_key, settings.voice_token_rate_limit_per_10_minutes)

    own_client = client is None
    client = client or httpx.AsyncClient(timeout=10)
    try:
        resp = await client.post(
            settings.wispr_api_base_url.rstrip("/") + "/generate_access_token",
            headers={"Authorization": f"Bearer {settings.wispr_org_api_key.strip()}"},
            json={"client_id": client_id, "duration_secs": settings.wispr_client_token_ttl_seconds},
        )
        if resp.status_code != 200:
            raise VoiceUpstreamError(f"upstream status {resp.status_code}")
        data = resp.json()
        return {"access_token": str(data["access_token"]), "expires_in": int(data["expires_in"])}
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise VoiceUpstreamError(type(exc).__name__) from exc
    finally:
        if own_client:
            await client.aclose()
