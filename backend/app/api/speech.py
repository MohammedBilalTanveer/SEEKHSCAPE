"""POST /api/speech: one short line of Chirag's as natural speech (audio/mpeg). 503 means: use the browser's voice."""
from __future__ import annotations

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse
from pydantic import Field

from app.core.config import Settings, get_settings
from app.core.limits import ROUTE_LIMITS, client_address, limit
from app.schemas.models import RequestModel
from app.services import speech_service
from app.services.conversation_service import Lang

log = logging.getLogger("seekhscape.speech")
ROUTE_LIMITS.setdefault("speech", 120)
router = APIRouter(prefix="/api", dependencies=[limit("speech")])


class SpeechIn(RequestModel):
    text: Annotated[str, Field(min_length=1, max_length=400, pattern=r"\S")]
    language: Lang = "en"


@router.post("/speech", response_class=Response, responses={200: {"content": {"audio/mpeg": {}}}})
async def speech(body: SpeechIn, request: Request, settings: Settings = Depends(get_settings)) -> Response:
    try:
        audio = await speech_service.synthesise(body.text, body.language, client_address(request), settings)
    except speech_service.SpeechUnavailable as e:
        if settings.natural_voice_available:
            log.warning("Natural voice unavailable (%s); the browser's voice is used", e)  # never the text
        return JSONResponse(status_code=503, content={"error": {"code": "SPEECH_UNAVAILABLE", "message": "The natural voice is not available"}})
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})
