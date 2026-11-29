"""Typed content-pack schema. Every fact must cite at least one known source (validated at import)."""
from typing import Literal

from pydantic import BaseModel, Field, model_validator

FactStatus = Literal["evidence", "interpretation", "debated", "reconstruction", "approximate", "unknown"]
Verification = Literal["page read", "search snippet - check before publishing", "dataset licence read", "standard reference - check"]


class Source(BaseModel):
    id: str
    title: str
    publisher: str
    url: str
    accessed: str = "2026-11-29"
    verification: Verification


class Fact(BaseModel):
    id: str
    text: str
    status: FactStatus
    sources: list[str] = Field(min_length=1)
    # Optional metadata (spec section 10.2); older records without it stay valid.
    confidence: Literal["high", "medium", "low"] | None = None
    site: str | None = None
    period: str | None = None
    reconstruction_notes: str | None = None
    last_reviewed: str = "2026-11-29"


class Idea(BaseModel):
    id: str
    label: str
    patterns: list[str]
    #: how many distinct patterns must match (for list-style ideas such as naming continents)
    min_matches: int = 1


class MisconceptionRule(BaseModel):
    id: str
    patterns: list[str]
    response: str


class GuideMission(BaseModel):
    id: str
    title: str
    objective: str
    prompt: str
    ideas: list[Idea]
    required: int
    misconceptions: list[MisconceptionRule] = []
    follow_ups: dict[str, str] = {}
    #: scene items the student must visit before completion (checked on /complete)
    required_visits: list[str] = []
    #: other scene ids the client may report for this mission (anything else is rejected)
    allowed_visits: list[str] = []
    #: facts the feedback cites
    fact_ids: list[str] = []
    praise: str

    @model_validator(mode="after")
    def _check(self):
        if not 1 <= self.required <= len(self.ideas):
            raise ValueError(f"{self.id}: required must be within 1..{len(self.ideas)}")
        missing = set(self.follow_ups) - {i.id for i in self.ideas}
        if missing:
            raise ValueError(f"{self.id}: follow_ups reference unknown ideas {missing}")
        return self


class ObjectPrompt(BaseModel):
    """A question Chirag asks about the object the student is inspecting, with its own small rubric."""
    object_id: str
    question: str
    ideas: list[Idea]
    required: int = 1
    fact_ids: list[str] = []
    praise: str

    def as_mission(self) -> GuideMission:
        return GuideMission(
            id=f"object:{self.object_id}", title=self.object_id, objective=self.question, prompt=self.question,
            ideas=self.ideas, required=self.required, fact_ids=self.fact_ids, praise=self.praise,
        )


class Lesson(BaseModel):
    id: str
    site: str | None = None
    subject: Literal["science", "history", "geography"]
    topic: str
    title: str
    grades: str
    briefing: str
    status: Literal["draft", "reviewed", "published"] = "reviewed"
    language: Literal["en"] = "en"
    facts: list[Fact]
    missions: list[GuideMission]
    sources: list[Source]
    object_prompts: list[ObjectPrompt] = []

    @model_validator(mode="after")
    def _refs(self):
        known = {s.id for s in self.sources}
        facts = {f.id for f in self.facts}
        for f in self.facts:
            bad = set(f.sources) - known
            if bad:
                raise ValueError(f"{self.id}/{f.id}: unknown source ids {bad}")
        for m in self.missions:
            bad = set(m.fact_ids) - facts
            if bad:
                raise ValueError(f"{self.id}/{m.id}: unknown fact ids {bad}")
        for p in self.object_prompts:
            bad = set(p.fact_ids) - facts
            if bad:
                raise ValueError(f"{self.id}/{p.object_id}: unknown fact ids {bad}")
        return self
