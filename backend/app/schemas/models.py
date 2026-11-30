"""Pydantic request/response models for the public API."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictFloat, StrictInt

TerminalId = Literal["battery.pos", "battery.neg", "bulb.a", "bulb.b", "switch.a", "switch.b"]
Understanding = Literal["not_yet", "developing", "understood"]


class RequestModel(BaseModel):
    """Everything a browser sends: unknown fields are refused, and NaN or Infinity are not numbers."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


Number = StrictFloat | StrictInt


class WireIn(RequestModel):
    from_terminal: TerminalId
    to_terminal: TerminalId


class CircuitSnapshot(RequestModel):
    wires: list[WireIn] = Field(default_factory=list, max_length=30)
    switch_on: bool = False


class StartingCircuit(BaseModel):
    wires: list[WireIn]
    switch_on: bool


class Misconception(BaseModel):
    id: str
    description: str


class Mission(BaseModel):
    id: str
    order: int
    title: str
    objective: str
    intro_text: str
    starting_circuit: StartingCircuit
    success_condition: Literal["bulb_on_with_switch", "explanation_understood"]
    requires_explanation: bool
    hints: list[str]
    concepts: list[str]
    misconceptions: list[Misconception]
    completion_message: str


class ExperimentState(RequestModel):
    is_complete: bool = False
    switch_on: bool = False
    bulb_on: bool = False
    short_circuit: bool = False
    missing_connections: list[TerminalId] = Field(default_factory=list, max_length=6)


class TutorRequest(RequestModel):
    mission_id: str = Field(max_length=64)
    experiment: ExperimentState
    student_explanation: str = Field(default="", max_length=2000)
    #: lets the server remember its own rating, so completion never has to trust the browser's claim
    attempt_id: str | None = Field(default=None, max_length=36)


class TutorResponse(BaseModel):
    message: str = Field(max_length=800)
    understanding: Understanding
    identified_concept: str | None = None
    misconception: str | None = None
    next_hint: str | None = Field(default=None, max_length=400)
    encourage_retry: bool = True


class TutorFeedback(TutorResponse):
    provider: str
    fallback_used: bool = False


class AttemptCreate(RequestModel):
    anonymous_client_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    mission_id: str = Field(max_length=64)


class AttemptOut(BaseModel):
    attempt_id: str
    mission_id: str
    started_at: str


class WorkshopPartIn(RequestModel):
    id: str = Field(max_length=16)
    kind: str = Field(default="", max_length=16)
    value: Number | None = None
    closed: StrictBool | None = None
    reversed: StrictBool | None = None
    blown: StrictBool | None = None


class WorkshopReading(RequestModel):
    volts: Number = 0
    meterV: Number = 0
    meterI: Number = 0
    resistance: Number = 0


class WorkshopObservations(RequestModel):
    saw_series: StrictBool = False
    min_brightness: Number = 1
    max_brightness: Number = 0
    readings: list[WorkshopReading] = Field(default_factory=list, max_length=100)


TerminalName = Annotated[str, Field(max_length=24)]


class WorkshopPayload(RequestModel):
    mission_id: str = Field(max_length=64)
    parts: list[WorkshopPartIn] = Field(default_factory=list, max_length=12)
    wires: list[tuple[TerminalName, TerminalName]] = Field(default_factory=list, max_length=40)
    observations: WorkshopObservations = Field(default_factory=WorkshopObservations)


class GuidePayload(RequestModel):
    visited: list[Annotated[str, Field(max_length=64)]] = Field(default_factory=list, max_length=60)


class AttemptComplete(RequestModel):
    circuit: CircuitSnapshot = Field(default_factory=CircuitSnapshot)
    workshop: WorkshopPayload | None = None
    guide: GuidePayload | None = None
    explanation_text: str | None = Field(default=None, max_length=2000)
    understanding_level: Understanding | None = None
    identified_concept: str | None = Field(default=None, max_length=64)


class AttemptEventIn(RequestModel):
    kind: Literal["visit"] = "visit"
    target: str = Field(min_length=1, max_length=64)


class AttemptEventOut(BaseModel):
    attempt_id: str
    target: str
    recorded: bool
    visited: list[str]


class AttemptResult(BaseModel):
    attempt_id: str
    mission_id: str
    experiment_success: bool
    completed: bool
    reason: str


class MissionProgress(BaseModel):
    mission_id: str
    attempts: int
    completed: bool
    best_understanding: Understanding | None = None


class ProgressOut(BaseModel):
    anonymous_client_id: str
    missions: list[MissionProgress]


class VoiceSessionOut(BaseModel):
    provider: Literal["wispr_api"] = "wispr_api"
    access_token: str
    expires_in: int
    websocket_url: str
    languages: list[str]
    max_session_seconds: int
