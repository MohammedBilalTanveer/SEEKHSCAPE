import asyncio

import httpx
import pytest

from app.core.config import Settings
from app.services import wispr_api_service


def test_voice_session_not_configured(client):
    r = client.post("/api/voice/session")
    assert r.status_code == 503
    assert r.json()["error"]["code"] == "VOICE_API_NOT_CONFIGURED"


def test_token_service_not_called_when_disabled():
    calls = []
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda req: calls.append(req) or httpx.Response(200)))
    # enabled flag false even though a key is present
    s = Settings(wispr_api_enabled=False, wispr_org_api_key="fl-x")
    with pytest.raises(wispr_api_service.VoiceApiNotConfigured):
        asyncio.run(wispr_api_service.create_client_token(s, "c1", "ip", client=client))
    assert calls == []


def test_token_minted_with_org_key_server_side_only():
    seen = {}

    def handler(req: httpx.Request):
        seen["auth"] = req.headers["authorization"]
        seen["url"] = str(req.url)
        return httpx.Response(200, json={"access_token": "short-lived-jwt", "expires_in": 900})

    s = Settings(wispr_api_enabled=True, wispr_org_api_key="fl-org-key")
    out = asyncio.run(
        wispr_api_service.create_client_token(s, "c1", "ip-mint", client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    )
    assert out == {"access_token": "short-lived-jwt", "expires_in": 900}
    assert seen["auth"] == "Bearer fl-org-key"
    assert seen["url"].endswith("/generate_access_token")
    assert "fl-org-key" not in str(out)


def test_token_rate_limited():
    s = Settings(wispr_api_enabled=True, wispr_org_api_key="k", voice_token_rate_limit_per_10_minutes=1)
    ok = httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={"access_token": "t", "expires_in": 60})))
    asyncio.run(wispr_api_service.create_client_token(s, "c", "ip-rl", client=ok))
    with pytest.raises(wispr_api_service.VoiceRateLimited):
        asyncio.run(wispr_api_service.create_client_token(s, "c", "ip-rl", client=ok))


def test_websocket_url_derived_from_base():
    assert wispr_api_service.websocket_url(Settings()) == "wss://platform-api.wisprflow.ai/api/v1/dash/client_ws"


def test_desktop_mode_has_no_backend_voice_endpoint(client):
    """Desktop Wispr dictation is plain text insertion; there is no desktop endpoint to call."""
    routes = set(client.get("/api/openapi.json").json()["paths"])
    assert "/api/voice/session" in routes
    assert not any("desktop" in path for path in routes)
