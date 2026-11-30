"""Deterministic, rubric-based guide tutor for the Workshop, History and Geography modules.

It only uses the reviewed lesson content (facts + rubric). It never invents facts, never overrides
the simulation/scene state supplied by the client, and cites the sources of the facts it uses.
"""
import re

from pydantic import BaseModel, Field, field_validator

from app.content.lessons import MISSION_INDEX
from app.content.schema import GuideMission, Lesson
from app.schemas.models import RequestModel, Understanding


class GuideRequest(RequestModel):
    mission_id: str = Field(max_length=64)
    student_text: str = Field(default="", max_length=2000)
    language: str = Field(default="en", max_length=8)
    #: the object being inspected: if the lesson has a question about it, that rubric is used
    object_id: str | None = Field(default=None, max_length=64)
    context: dict = Field(default_factory=dict)

    @field_validator("context")
    @classmethod
    def _small(cls, v: dict) -> dict:
        if len(str(v)) > 4000:
            raise ValueError("context is too large")
        return v


class SourceRef(BaseModel):
    id: str
    title: str
    publisher: str
    url: str


class GuideFeedback(BaseModel):
    message: str
    understanding: Understanding
    matched_ideas: list[str]
    missing_ideas: list[str]
    misconception: str | None = None
    follow_up: str | None = None
    provider: str = "rules"
    sources: list[SourceRef]


# Hinglish / code-mixed helpers: common filler is stripped; matching itself is on the original words.
_SPACES = re.compile(r"\s+")


def normalise(text: str) -> str:
    return _SPACES.sub(" ", text.lower().replace("’", "'")).strip()


def matched_ideas(mission: GuideMission, text: str) -> list[str]:
    found = []
    for idea in mission.ideas:
        hits = sum(1 for p in idea.patterns if re.search(p, text))
        if hits >= idea.min_matches:
            found.append(idea.id)
    return found


def _sources(lesson: Lesson, mission: GuideMission) -> list[SourceRef]:
    ids: list[str] = []
    facts = {f.id: f for f in lesson.facts}
    for fid in mission.fact_ids:
        for sid in facts[fid].sources:
            if sid not in ids:
                ids.append(sid)
    by_id = {s.id: s for s in lesson.sources}
    return [SourceRef(id=s, title=by_id[s].title, publisher=by_id[s].publisher, url=by_id[s].url) for s in ids]


def evaluate(req: GuideRequest) -> GuideFeedback | None:
    found = MISSION_INDEX.get(req.mission_id)
    if not found:
        return None
    lesson, mission = found
    prompt = next((p for p in lesson.object_prompts if p.object_id == req.object_id), None) if req.object_id else None
    if prompt:
        mission = prompt.as_mission()
    text = normalise(req.student_text)
    sources = _sources(lesson, mission)
    labels = {i.id: i.label for i in mission.ideas}

    if len(text) < 10:
        return GuideFeedback(
            message="I'd love to hear your thinking. Tell me what you noticed and why you think it happened.",
            understanding="not_yet", matched_ideas=[], missing_ideas=[labels[i.id] for i in mission.ideas],
            follow_up=mission.prompt, sources=sources,
        )

    for rule in mission.misconceptions:
        if any(re.search(p, text) for p in rule.patterns):
            return GuideFeedback(
                message=rule.response, understanding="not_yet", matched_ideas=[], missing_ideas=[],
                misconception=rule.id, follow_up=mission.prompt, sources=sources,
            )

    hits = matched_ideas(mission, text)
    missing = [i.id for i in mission.ideas if i.id not in hits]
    is_question = text.endswith("?") or text.startswith(("why", "how", "what", "who", "when", "where", "kya", "kyun", "kaise"))

    # Scene/simulation state is authoritative: never praise an experiment that has not worked.
    sim_note = ""
    if req.context.get("experiment_success") is False:
        sim_note = " Note: in the simulation the circuit has not reached the goal yet, so test your idea on the bench too."

    if not hits and is_question:
        facts = {f.id: f for f in lesson.facts}
        anchor = facts[mission.fact_ids[0]].text if mission.fact_ids else lesson.briefing
        return GuideFeedback(
            message=f"Good question. This lesson's reviewed sources don't answer it directly, so I won't guess. Here is what the lesson does establish: {anchor}",
            understanding="not_yet", matched_ideas=[], missing_ideas=[labels[m] for m in missing],
            follow_up=mission.prompt, sources=sources,
        )

    level: Understanding
    if len(hits) >= mission.required:
        level = "understood"
        message = f"{mission.praise}{sim_note}"
        follow_up = None
    elif hits:
        level = "developing"
        message = f"Good start: you used {', '.join(labels[h] for h in hits)}.{sim_note}"
        follow_up = next((mission.follow_ups[m] for m in missing if m in mission.follow_ups), f"Can you add: {labels[missing[0]]}?")
    else:
        level = "not_yet"
        message = f"Thanks for explaining. Try to use what you observed in the scene.{sim_note}"
        follow_up = mission.prompt

    return GuideFeedback(
        message=message, understanding=level, matched_ideas=[labels[h] for h in hits],
        missing_ideas=[labels[m] for m in missing], follow_up=follow_up, sources=sources,
    )
