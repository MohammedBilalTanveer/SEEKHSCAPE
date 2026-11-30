"""Quiz routes. The frozen response contract is frontend/src/features/quiz/types.ts. Answer and hint bodies also carry
anonymous_client_id, so a quiz id alone is not enough to answer for someone else."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Path
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.core.limits import ROUTE_LIMITS, limit
from app.schemas.models import RequestModel
from app.services import quiz_service
from app.services.conversation_service import Lang

ROUTE_LIMITS.setdefault("quiz", 240)

router = APIRouter(prefix="/api/quiz", dependencies=[limit("quiz")])

ClientId = Annotated[str, Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")]
ContentId = Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[a-z0-9_.-]+$")]
QuizId = Annotated[str, Path(max_length=32, pattern=r"^[0-9a-f]{32}$")]


class StartIn(RequestModel):
    anonymous_client_id: ClientId
    topic_id: ContentId
    mode: Literal["QUICK_CHECK", "MISSION_CHECK"] = "QUICK_CHECK"
    #: Content is English only for now, whatever is asked for; the page says so.
    language: Lang = "en"


class HintIn(RequestModel):
    anonymous_client_id: ClientId
    question_id: ContentId


class AnswerIn(HintIn):
    option_id: Annotated[str, Field(min_length=1, max_length=8)]


class OptionOut(BaseModel):
    id: str
    text: str


class QuestionOut(BaseModel):
    id: str
    text: str
    options: list[OptionOut]
    hint_available: bool
    object_id: str | None


class StartOut(BaseModel):
    quiz_id: str
    topic_id: str
    title: str
    mode: str
    total: int
    question: QuestionOut


class SourceOut(BaseModel):
    id: str
    title: str
    publisher: str
    url: str


class AnswerOut(BaseModel):
    correct: bool
    correct_option_id: str
    explanation: str
    fact_ids: list[str]
    sources: list[SourceOut]
    next: QuestionOut | None
    finished: bool
    score: int
    answered: int
    total: int
    revise: list[str]
    summary: str | None


class HintOut(BaseModel):
    hint: str


def _refuse(e: quiz_service.QuizError) -> JSONResponse:
    return JSONResponse(status_code=e.status, content={"error": {"code": e.code, "message": e.message}})


@router.post("/start", response_model=StartOut, status_code=201)
def start(body: StartIn):
    try:
        return quiz_service.start(body.anonymous_client_id, body.topic_id, body.mode)
    except quiz_service.QuizError as e:
        return _refuse(e)


@router.post("/{quiz_id}/answer", response_model=AnswerOut)
def answer(quiz_id: QuizId, body: AnswerIn):
    try:
        return quiz_service.answer(quiz_id, body.anonymous_client_id, body.question_id, body.option_id)
    except quiz_service.QuizError as e:
        return _refuse(e)


@router.post("/{quiz_id}/hint", response_model=HintOut)
def hint(quiz_id: QuizId, body: HintIn):
    try:
        return quiz_service.hint(quiz_id, body.anonymous_client_id, body.question_id)
    except quiz_service.QuizError as e:
        return _refuse(e)
