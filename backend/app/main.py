import logging
import re
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.quiz import router as quiz_router
from app.api.routes import router
from app.api.speech import router as speech_router
from app.core import limits
from app.core.config import Settings, get_settings
from app.core.http import RequestGuard
from app.db.database import init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("seekhscape")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    init_db()
    # Log feature availability only - never secret values.
    log.info(
        "Starting %s | env=%s | tutor=%s | wispr_desktop_help=%s | wispr_direct_api=%s | cors_origins=%d",
        settings.app_name,
        settings.app_env,
        "gemini" if settings.gemini_configured else "rules",
        settings.wispr_desktop_mode_enabled,
        settings.direct_voice_api_available,
        len(settings.cors_origin_list),
    )
    yield


app = FastAPI(title="SEEKHSCAPE API", version="0.1.0", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json")


def cors_options(settings: Settings) -> dict:
    """Central CORS policy: explicit allowlist (CORS_ORIGINS) + optional preview regex. No "*", no cookies."""
    regex = settings.cors_origin_regex.strip() or None
    if regex:
        try:
            re.compile(regex)
        except re.error:
            log.warning("CORS_ORIGIN_REGEX is not a valid regular expression; ignoring it")
            regex = None
    return {
        "allow_origins": settings.cors_origin_list,
        "allow_origin_regex": regex,
        "allow_credentials": False,
        "allow_methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"],
        "max_age": 600,
    }


app.add_middleware(CORSMiddleware, **cors_options(get_settings()))
app.add_middleware(RequestGuard)  # outermost: every response, including CORS and errors, gets its headers
app.include_router(router)
app.include_router(quiz_router)
app.include_router(speech_router)


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"error": {"code": "INVALID_REQUEST", "message": "Request data is invalid"}})


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = {404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}.get(exc.status_code, "HTTP_ERROR")
    return JSONResponse(status_code=exc.status_code, content={"error": {"code": code, "message": "That address or method is not available"}}, headers=exc.headers)


@app.exception_handler(limits.RateLimited)
async def rate_limited_handler(_: Request, exc: limits.RateLimited) -> JSONResponse:
    return JSONResponse(status_code=429, headers={"Retry-After": str(exc.seconds)},
                        content={"error": {"code": "RATE_LIMITED", "message": "Too many requests. Please wait a moment and try again."}})


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled error")
    return JSONResponse(status_code=500, content={"error": {"code": "INTERNAL_ERROR", "message": "Something went wrong"}})
