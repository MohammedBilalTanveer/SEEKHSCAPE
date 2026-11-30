"""All HTTP routes. Every route lives under /api (Nginx proxies /api/* to this service)."""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.content import catalog
from app.content.lessons import LESSONS, MISSION_INDEX
from app.core.config import Settings, get_settings
from app.core.limits import client_address, limit
from app.db.database import get_db
from app.db.models import AttemptEvent, MissionAttempt
from app.schemas.models import (
    AttemptComplete,
    AttemptCreate,
    AttemptEventIn,
    AttemptEventOut,
    AttemptOut,
    AttemptResult,
    ExperimentState,
    Mission,
    MissionProgress,
    ProgressOut,
    TutorFeedback,
    TutorRequest,
    VoiceSessionOut,
)
from app.services import circuit_service, conversation_service, guide_service, mission_service, tutor_service, wispr_api_service, workshop_solver
from app.services.providers.rules_provider import RulesTutorProvider
from app.services.subjects import SUBJECTS

router = APIRouter(prefix="/api")

UNDERSTANDING_RANK = {"not_yet": 0, "developing": 1, "understood": 2}


def error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "seekhscape-api"}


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
            "natural_voice": settings.natural_voice_available,
            "typed_input_available": True,
            "default_mode": "typed_or_desktop",
        },
        "tutor": {"provider": tutor, "available": True},
        # Conversation AI: status words only (configured | not_configured | missing_model | disabled). Never the key or model.
        "conversation": {"available": True, "openai": settings.openai_status, "rules_fallback": True, # Typed requests. Speech recognition and spoken voice depend on the browser and have not been verified on devices.
                         "languages": {"en": "supported", "hi": "beta", "hinglish": "beta", "kn": "beta", "ta": "beta", "te": "beta"}},
        "lab": {"subject": "electricity", "available": True},
    }


@router.get("/missions", response_model=list[Mission])
def missions() -> list[Mission]:
    return mission_service.list_missions()


@router.get("/missions/{mission_id}", response_model=Mission)
def mission(mission_id: str):
    found = mission_service.get_mission(mission_id)
    return found if found else error(404, "MISSION_NOT_FOUND", "Unknown mission")


@router.post("/tutor/feedback", response_model=TutorFeedback, dependencies=[limit("tutor")])
async def tutor_feedback(body: TutorRequest, request: Request, settings: Settings = Depends(get_settings), db: Session = Depends(get_db)):
    found = mission_service.get_mission(body.mission_id)
    if not found:
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    feedback = await tutor_service.get_feedback(body, found, settings, client_key=client_address(request))
    if body.attempt_id:
        _remember_rating(db, body, feedback)
    return feedback


def _remember_rating(db: Session, body: TutorRequest, feedback: TutorFeedback) -> None:
    """Keep the server's own rating with the attempt. Losing it only costs a rules re-check at completion."""
    try:
        attempt = db.get(MissionAttempt, body.attempt_id)
        if attempt is None or attempt.mission_id != body.mission_id or attempt.completed_at is not None:
            return
        attempt.explanation_text = body.student_explanation
        attempt.understanding_level = feedback.understanding
        db.commit()
    except SQLAlchemyError:
        db.rollback()


@router.post("/attempts", response_model=AttemptOut, status_code=201, dependencies=[limit("attempts")])
def create_attempt(body: AttemptCreate, db: Session = Depends(get_db)):
    if not mission_service.get_mission(body.mission_id) and body.mission_id not in MISSION_INDEX:
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    try:
        attempt = MissionAttempt(anonymous_client_id=body.anonymous_client_id, mission_id=body.mission_id)
        db.add(attempt)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be saved right now")
    return AttemptOut(attempt_id=attempt.id, mission_id=attempt.mission_id, started_at=attempt.started_at.isoformat())


@router.post("/attempts/{attempt_id}/complete", response_model=AttemptResult, dependencies=[limit("attempts")])
async def complete_attempt(attempt_id: str, body: AttemptComplete, db: Session = Depends(get_db)):
    try:
        attempt = db.get(MissionAttempt, attempt_id)
    except SQLAlchemyError:
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be loaded right now")
    if attempt is None:
        return error(404, "ATTEMPT_NOT_FOUND", "Unknown attempt")
    found = mission_service.get_mission(attempt.mission_id)
    if found is None:
        return _complete_guide_attempt(attempt, body, db)

    # Never trust a client "success" flag: re-evaluate the submitted circuit here.
    result = circuit_service.evaluate(
        [(w.from_terminal, w.to_terminal) for w in body.circuit.wires], body.circuit.switch_on
    )
    experiment_success = result.bulb_on and result.switch_in_series
    # Nor a client "understood" flag: use the rating this server gave this exact text, or rate it now with the rules.
    text = (body.explanation_text or "").strip()
    if text and attempt.explanation_text == text and attempt.understanding_level:
        level = attempt.understanding_level
    elif text:
        state = ExperimentState(is_complete=result.is_complete, switch_on=body.circuit.switch_on, bulb_on=result.bulb_on, short_circuit=result.short_circuit)
        level = (await RulesTutorProvider().get_feedback(TutorRequest(mission_id=found.id, experiment=state, student_explanation=text), found)).understanding
    else:
        level = None
    if found.success_condition == "explanation_understood":
        completed = result.bulb_on and level == "understood"
        reason = "ok" if completed else "needs_working_circuit_and_understood_explanation"
    else:
        completed = experiment_success
        reason = "ok" if completed else "circuit_not_successful"

    attempt.experiment_success = experiment_success
    if completed or attempt.understanding_level is None:  # a refused completion never erases the tutor's own rating
        attempt.understanding_level = level
        attempt.explanation_text = text or None
    attempt.identified_concept = body.identified_concept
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


def _complete_guide_attempt(attempt: MissionAttempt, body: AttemptComplete, db: Session):
    """Circuit Workshop / History / Geography missions: re-verify on the server before storing completion."""
    lesson_mission = MISSION_INDEX.get(attempt.mission_id)
    if lesson_mission is None:
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    _, mission = lesson_mission
    reasons: list[str] = []

    experiment_success = True
    if attempt.mission_id in workshop_solver.MISSION_PARTS:
        parts = workshop_solver.build_parts(attempt.mission_id, [p.model_dump() for p in body.workshop.parts] if body.workshop else [])
        if parts is None:
            return error(422, "INVALID_REQUEST", "Invalid component settings")
        wires = [(a, b) for a, b in (body.workshop.wires if body.workshop else [])]
        experiment_success, reason = workshop_solver.check(attempt.mission_id, parts, wires, body.workshop.observations.model_dump() if body.workshop else {})
        if not experiment_success:
            reasons.append(reason)
    else:
        allowed = set(mission.required_visits) | set(mission.allowed_visits)
        claimed = set(body.guide.visited if body.guide else [])
        unknown = claimed - allowed
        if unknown:
            return error(422, "UNKNOWN_VISIT", "The completion included scene locations that do not belong to this mission")
        try:
            recorded = {e.target for e in db.scalars(select(AttemptEvent).where(AttemptEvent.attempt_id == attempt.id)).all()}
        except SQLAlchemyError:
            recorded = set()
        visited = claimed | recorded
        missing = [v for v in mission.required_visits if v not in visited]
        experiment_success = not missing
        if missing:
            reasons.append("missing_visits")

    # Re-evaluate the explanation on the server with the same deterministic rubric.
    level = None
    if body.explanation_text:
        fb = guide_service.evaluate(guide_service.GuideRequest(mission_id=attempt.mission_id, student_text=body.explanation_text))
        level = fb.understanding if fb else None
    if level is None:
        reasons.append("explanation_not_reviewed")

    completed = experiment_success
    attempt.experiment_success = experiment_success
    attempt.understanding_level = level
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
        attempt_id=attempt.id, mission_id=attempt.mission_id, experiment_success=experiment_success,
        completed=completed, reason="ok" if completed else ",".join(reasons),
    )


@router.get("/subjects")
def subjects() -> list[dict]:
    return SUBJECTS


@router.get("/content/{lesson_id}")
def content(lesson_id: str):
    lesson = LESSONS.get(lesson_id)
    if not lesson:
        return error(404, "CONTENT_NOT_FOUND", "Unknown lesson")
    data = lesson.model_dump()
    data["missions"] = [
        {"id": m.id, "title": m.title, "prompt": m.prompt, "objective": m.objective, "required_visits": m.required_visits, "allowed_visits": m.allowed_visits}
        for m in lesson.missions
    ]
    # Questions only: the rubrics stay on the server.
    data["object_prompts"] = [{"object_id": p.object_id, "question": p.question} for p in lesson.object_prompts]
    return data


@router.post("/guide/feedback", response_model=guide_service.GuideFeedback, dependencies=[limit("guide")])
def guide_feedback(body: guide_service.GuideRequest):
    fb = guide_service.evaluate(body)
    if fb is None:
        return error(404, "MISSION_NOT_FOUND", "Unknown mission")
    return fb


@router.post("/attempts/{attempt_id}/events", response_model=AttemptEventOut, dependencies=[limit("events")])
def record_event(attempt_id: str, body: AttemptEventIn, db: Session = Depends(get_db)):
    """Record a scene visit for a guide mission. Only ids defined for the mission are accepted."""
    try:
        attempt = db.get(MissionAttempt, attempt_id)
    except SQLAlchemyError:
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be loaded right now")
    if attempt is None:
        return error(404, "ATTEMPT_NOT_FOUND", "Unknown attempt")
    found = MISSION_INDEX.get(attempt.mission_id)
    if found is None:
        return error(422, "NOT_A_GUIDE_MISSION", "Events are only recorded for exploration missions")
    _, mission = found
    if body.target not in set(mission.required_visits) | set(mission.allowed_visits):
        return error(422, "UNKNOWN_VISIT", "That location does not belong to this mission")
    try:
        existing = {e.target for e in db.scalars(select(AttemptEvent).where(AttemptEvent.attempt_id == attempt_id)).all()}
        recorded = body.target not in existing
        if recorded:
            db.add(AttemptEvent(attempt_id=attempt_id, kind=body.kind, target=body.target))
            db.commit()
            existing.add(body.target)
    except SQLAlchemyError:
        db.rollback()
        return error(503, "STORAGE_UNAVAILABLE", "Progress could not be saved right now")
    return AttemptEventOut(attempt_id=attempt_id, target=body.target, recorded=recorded, visited=sorted(existing))


# ------------------------------------------------------------------------------------- conversation / discovery
@router.post("/conversation/message", response_model=conversation_service.ConversationResponse, dependencies=[limit("conversation")])
async def conversation_message(body: conversation_service.ConversationRequest, request: Request, settings: Settings = Depends(get_settings)):
    """The single conversation entry point for typed text and every voice provider's transcript."""
    # The address is part of the key: a browser cannot reset its limit by inventing a new session id.
    return await conversation_service.ConversationService(settings).handle(body, client_key=body.session_id, address=client_address(request))


@router.get("/learning/catalog")
def learning_catalog() -> dict:
    return catalog.public_catalog()


@router.get("/learning/topics/{topic_id}")
def learning_topic(topic_id: str):
    t = catalog.TOPIC_INDEX.get(topic_id)
    if not t:
        return error(404, "UNKNOWN_TOPIC", "No such learning topic.")
    return next(x for x in catalog.public_catalog()["topics"] if x["id"] == topic_id)
