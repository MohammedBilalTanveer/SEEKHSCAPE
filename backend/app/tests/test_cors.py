from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import cors_options

PREFLIGHT = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}


def test_local_origins_allowed_by_default(client):
    for origin in ("http://localhost:5173", "http://localhost:3000"):
        r = client.get("/api/health", headers={"Origin": origin})
        assert r.headers["access-control-allow-origin"] == origin
        assert "access-control-allow-credentials" not in r.headers


def test_unknown_origin_not_allowed(client):
    r = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert r.status_code == 200  # request served, but browser will block: no ACAO header
    assert "access-control-allow-origin" not in r.headers
    pre = client.options("/api/tutor/feedback", headers={"Origin": "https://evil.example", **PREFLIGHT})
    assert pre.status_code == 400


def test_preflight_for_allowed_origin(client):
    r = client.options("/api/tutor/feedback", headers={"Origin": "http://localhost:5173", **PREFLIGHT})
    assert r.status_code == 200
    assert "POST" in r.headers["access-control-allow-methods"]
    assert "content-type" in r.headers["access-control-allow-headers"].lower()


def test_origin_list_parsing_drops_wildcards_and_trailing_slashes():
    s = Settings(cors_origins=" https://bks.vercel.app/ , *, ,http://localhost:3000")
    assert s.cors_origin_list == ["https://bks.vercel.app", "http://localhost:3000"]


def _app(settings: Settings) -> TestClient:
    app = FastAPI()
    app.add_middleware(CORSMiddleware, **cors_options(settings))

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    return TestClient(app)


def test_configured_production_and_preview_origins():
    c = _app(Settings(cors_origins="https://bolkeseekho.vercel.app", cors_origin_regex=r"^https://bolkeseekho-[a-z0-9-]+-team\.vercel\.app$"))
    ok = ("https://bolkeseekho.vercel.app", "https://bolkeseekho-git-main-team.vercel.app")
    for origin in ok:
        assert c.get("/api/health", headers={"Origin": origin}).headers.get("access-control-allow-origin") == origin
    for bad in ("https://bolkeseekho.vercel.app.evil.com", "https://other-team.vercel.app", "http://localhost:5173"):
        assert "access-control-allow-origin" not in c.get("/api/health", headers={"Origin": bad}).headers


def test_invalid_regex_is_ignored_not_fatal():
    opts = cors_options(Settings(cors_origin_regex="([unclosed"))
    assert opts["allow_origin_regex"] is None
    assert opts["allow_credentials"] is False
