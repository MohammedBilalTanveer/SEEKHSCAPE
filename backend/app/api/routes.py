"""All HTTP routes. Every route lives under /api (Nginx proxies /api/* to this service)."""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.database import get_db
from app.db.models import MissionAttempt
from app.schemas.models import (
    AttemptComplete,
    AttemptCreate,
    AttemptOut,
    AttemptResult,
    Mission,
    MissionProgress,
    ProgressOut,
    TutorFeedback,
    TutorRequest,
    VoiceSessionOut,
)
from app.services import circuit_service, mission_service, tutor_service, wispr_api_service

router = APIRouter(prefix="/api")

UNDERSTANDING_RANK = {"not_yet": 0, "developing": 1, "understood": 2}


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "bolkeseekho-api"}


@router.get("/config/public")
def public_config(settings: Settings = Depends(get_settings)) -> dict:
    """Public feature flags only. Never returns secrets, key prefixes or env values."""
    tutor = "gemini" if settings.gemini_configured else "rules"
    return {
        "app_name": settings.app_name,
        "voice": {
            "desktop_instructions_enabled": settings.wispr_desktop_mode_enabled,
            "desktop_shortcut_label": settings.shortcut_label,
            "desktop_app_detected": None,  # a web page cannot detect desktop apps; never claimed
            "direct_api_available": settings.direct_voice_api_available,
            "typed_input_available": True,
            "default_mode": "typed_or_desktop",
        },
        "tutor": {"provider": tutor, "available": True},
        "lab": {"subject": "electricity", "available": True},
    }


@router.get("/missions", response_model=list[Mission])
def missions() -> list[Mission]:
    return mission_service.list_missions()


@router.get("/missions/{mission_id}", response_model=Mission)
def mission(mission_id: str):
    found = mission_service.get_mission(mission_id)
    return found if found else error(404, "MISSION_NOT_FOUND", "Unknown mission")


@router.post("/tutor/feedback", response_model=TutorFeedback)
async def tutor_feedback(body: TutorRequest, settings: Settings = Depends(get_settings)):
    found = mission_service.get_mission(body.mission_id)
    if not found:
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    return await tutor_service.get_feedback(body, found, settings)


@router.post("/attempts", response_model=AttemptOut, status_code=201)
def create_attempt(body: AttemptCreate, db: Session = Depends(get_db)):
    if not mission_service.get_mission(body.mission_id):
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    try:
        attempt = MissionAttempt(anonymous_client_id=body.anonymous_client_id, mission_id=body.mission_id)
        db.add(attempt)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be saved right now")
    return AttemptOut(attempt_id=attempt.id, mission_id=attempt.mission_id, started_at=attempt.started_at.isoformat())


@router.post("/attempts/{attempt_id}/complete", response_model=AttemptResult)
def complete_attempt(attempt_id: str, body: AttemptComplete, db: Session = Depends(get_db)):
    try:
        attempt = db.get(MissionAttempt, attempt_id)
    except SQLAlchemyError:
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be loaded right now")
    if attempt is None:
        return error(404, "ATTEMPT_NOT_FOUND", "Unknown attempt")
    found = mission_service.get_mission(attempt.mission_id)
    assert found is not None

    # Never trust a client "success" flag: re-evaluate the submitted circuit here.
    result = circuit_service.evaluate(
        [(w.from_terminal, w.to_terminal) for w in body.circuit.wires], body.circuit.switch_on
    )
    experiment_success = result.bulb_on and result.switch_in_series
    if found.success_condition == "explanation_understood":
        completed = result.bulb_on and body.understanding_level == "understood"
        reason = "ok" if completed else "needs_working_circuit_and_understood_explanation"
    else:
        completed = experiment_success
        reason = "ok" if completed else "circuit_not_successful"

    attempt.experiment_success = experiment_success
    attempt.understanding_level = body.understanding_level
    attempt.identified_concept = body.identified_concept
    attempt.explanation_text = (body.explanation_text or None) and body.explanation_text[:2000]
    if completed:
        attempt.completed_at = datetime.now(timezone.utc)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be saved right now")
    return AttemptResult(
        attempt_id=attempt.id, mission_id=attempt.mission_id,
        experiment_success=experiment_success, completed=completed, reason=reason,
    )


@router.get("/progress/{anonymous_client_id}", response_model=ProgressOut)
def progress(anonymous_client_id: str, db: Session = Depends(get_db)):
    try:
        rows = db.scalars(
            select(MissionAttempt).where(MissionAttempt.anonymous_client_id == anonymous_client_id[:64])
        ).all()
    except SQLAlchemyError:
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be loaded right now")
    summary: dict[str, MissionProgress] = {}
    for row in rows:
        item = summary.setdefault(row.mission_id, MissionProgress(mission_id=row.mission_id, attempts=0, completed=False))
        item.attempts += 1
        item.completed = item.completed or row.completed_at is not None
        level = row.understanding_level
        if level and UNDERSTANDING_RANK[level] > UNDERSTANDING_RANK.get(item.best_understanding or "", -1):
            item.best_understanding = level
    return ProgressOut(anonymous_client_id=anonymous_client_id, missions=list(summary.values()))


@router.post("/voice/session", response_model=VoiceSessionOut)
async def voice_session(request: Request, settings: Settings = Depends(get_settings)):
    """Direct Wispr API mode only. Not used by the local Wispr Flow desktop dictation path."""
    try:
        token = await wispr_api_service.create_client_token(
            settings,
            client_id=f"bks-{uuid.uuid4().hex[:12]}",
            requester_key=request.client.host if request.client else "unknown",
        )
    except wispr_api_service.VoiceApiNotConfigured:
        return error(503, "VOICE_API_NOT_CONFIGURED", "Direct Wispr API voice is not configured. Type or use desktop dictation.")
    except wispr_api_service.VoiceRateLimited:
        return error(429, "VOICE_RATE_LIMITED", "Too many voice sessions. Please wait a few minutes.")
    except wispr_api_service.VoiceUpstreamError:
        return error(502, "VOICE_UPSTREAM_ERROR", "The voice service is unavailable. Please type your explanation.")
    return VoiceSessionOut(
        access_token=token["access_token"],
        expires_in=token["expires_in"],
        websocket_url=wispr_api_service.websocket_url(settings),
        languages=settings.languages,
        max_session_seconds=settings.voice_max_session_seconds,
    )
