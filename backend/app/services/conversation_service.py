"""One conversation pipeline for every input method (typed, Wispr desktop dictation, browser speech, Wispr API).

text -> deterministic intent + topic resolution -> (optional) OpenAI for general questions / unclear requests ->
validated, allow-listed actions + a short reply. Mission explanations are handed back to the world's own tutor
(SUBMIT_MISSION_ANSWER), so lesson evaluation and simulation checks never change.
"""
from __future__ import annotations

import re
from collections import defaultdict
from typing import Annotated, Literal, get_args

from pydantic import BaseModel, Field

from app.content.catalog import ANY_WORLD, CONTROL_INDEX, TOPIC_INDEX, TOPICS, Topic, waypoints_of
from app.content.lessons import LESSONS, MISSION_INDEX
from app.core import limits
from app.core.config import Settings
from app.core.limits import RateLimiter
from app.schemas.models import RequestModel
from app.services import intent_service as I
from app.services import language_service as L
from app.services.language_service import T, reply_language, say
from app.services.providers.openai_provider import OpenAIError, OpenAIProvider

Lang = Literal["en", "hi", "hinglish", "kn", "ta", "te"]
ShortId = Annotated[str, Field(max_length=64)]


class Turn(RequestModel):
    role: Literal["student", "chirag"]
    text: str = Field(max_length=600)


class Action(RequestModel):
    type: Literal["OPEN_TOPIC", "NAVIGATE_TO_WAYPOINT", "TOUR_CONTROL", "SPEECH_CONTROL", "SET_LANGUAGE", "CONTROL_EXPERIMENT", "SHOW_HINT",
                  "EXPLAIN_FOCUS", "SUBMIT_MISSION_ANSWER", "START_QUIZ", "QUIZ_ANSWER", "QUIZ_CONTROL", "CLOSE_PANEL"]
    topic_id: ShortId | None = None
    route: str | None = Field(default=None, max_length=200)
    world_id: ShortId | None = None
    tour_id: ShortId | None = None
    start_tour: bool = False
    waypoint_id: ShortId | None = None
    mode: Literal["guide", "teleport"] | None = None
    control: ShortId | None = None  # tour: next|previous|pause|resume|free_explore ; speech: stop|repeat|slower
    control_id: ShortId | None = None
    value: ShortId | None = None
    #: named arguments of a control, e.g. {"from": "battery.pos", "to": "switch.a"}
    params: dict[ShortId, ShortId] = Field(default_factory=dict, max_length=4)
    #: name of the one argument Chirag has just asked for (a partial action waiting in pending_action)
    missing: ShortId | None = None
    language: Lang | None = None


class QuizOption(RequestModel):
    id: ShortId
    text: str = Field(max_length=300)


class QuizContext(RequestModel):
    topic_id: ShortId
    question_id: ShortId
    question: str = Field(max_length=500)
    options: list[QuizOption] = Field(max_length=6)
    answered: bool = False


class ConversationRequest(RequestModel):
    session_id: str = Field(default="anon", max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    text: str = Field(min_length=1, max_length=1000)
    #: one id per spoken or typed turn: used to drop duplicates and stale answers
    utterance_id: str | None = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    #: recogniser confidence, only when the recogniser gives one
    confidence: float | None = Field(default=None, ge=0, le=1)
    input_method: Literal["typed", "wispr_desktop", "browser_speech", "wispr_api"] = "typed"
    preferred_language: Lang = "en"
    route: str = Field(default="/", max_length=200)
    subject: str | None = Field(default=None, max_length=32)
    world_id: str | None = Field(default=None, max_length=48)
    mission_id: str | None = Field(default=None, max_length=64)
    objective: str | None = Field(default=None, max_length=400)
    inspected_object_id: str | None = Field(default=None, max_length=64)
    available_waypoints: list[ShortId] | None = Field(default=None, max_length=40)
    available_controls: list[ShortId] | None = Field(default=None, max_length=24)
    tour_active: bool = False
    #: deterministic state of the open experiment, as short text values (never used to decide a result)
    experiment: dict[ShortId, Annotated[str, Field(max_length=200)]] = Field(default_factory=dict, max_length=12)
    #: the question on screen, if a quiz is running
    quiz: QuizContext | None = None
    pending_action: Action | None = None
    history: list[Turn] = Field(default_factory=list, max_length=12)


class SourceRef(BaseModel):
    id: str
    title: str
    publisher: str
    url: str


class Option(BaseModel):
    topic_id: str
    title: str


class ConversationResponse(BaseModel):
    message: str
    language: Lang
    input_language: str
    intent: str
    confidence: float
    provider: Literal["rules", "lesson", "openai"]
    provider_status: str
    actions: list[Action] = []
    requires_confirmation: bool = False
    pending_action: Action | None = None
    options: list[Option] = []
    sources: list[SourceRef] = []
    grounded: bool = False
    note: str | None = None
    utterance_id: str | None = None
    #: the one question Chirag needs answered before acting
    clarification: str | None = None


# ------------------------------------------------------------------------------------------- reply text
# Reply templates live in language_service (English reviewed; the others are unreviewed drafts). Lesson facts stay in English
# unless an AI provider translates them.
def name_in(t: Topic, lang: str) -> str:
    """English sentences use the spoken name (\"the inside of the Great Pyramid\"); other languages use the plain title."""
    return t.name if lang == "en" else t.title


_WHAT_IS = re.compile(r"^(what|who|where)\b|^tell me about\b|\b(kahan|kahaan|kya hai|kya tha|kaun|batao|bataiye)\b|क्या|कहां|कौन|बताओ|बताइए|ಏನು|ಎಲ್ಲಿ|ಯಾರು|ಹೇಳಿ|ಹೇಳು|ತಿಳಿಸಿ|என்ன|எங்கே|எங்கு|யார்|சொல்|ఏమిటి|ఏంటి|ఎక్కడ|ఎవరు|చెప్ప")


# ------------------------------------------------------------------------------------------- grounding
_STOP = set("""a an the is are was were be been being of to in on at by for from with and or but not no do does did done doing how why what when where
who whom which whose this that these those it its they them their there here i you we he she me my your our can could should would will shall may
might must about into over under than then so such very more most much many some any all also just only tell explain describe please kya kyun kaise
hai hain ke ki ka mein se ko aur form forms formed make makes made happen happens""".split())


def _stem(w: str) -> str:
    for suf in ("ing", "ies", "es", "ed", "s"):
        if len(w) > 4 and w.endswith(suf):
            return w[: -len(suf)] + ("y" if suf == "ies" else "")
    return w


def _terms(text: str) -> set[str]:
    return {_stem(w) for w in re.findall(r"[a-z]+", text.lower()) if w not in _STOP and len(w) > 2}


def _fact_df() -> tuple[dict[str, int], int]:
    df: dict[str, int] = defaultdict(int)
    n = 0
    for lesson in LESSONS.values():
        for f in lesson.facts:
            n += 1
            for w in _terms(f.text):
                df[w] += 1
    return df, n


_DF, _N = _fact_df()


def _idf(w: str) -> float:
    import math

    return math.log((_N + 1) / (_DF.get(w, 0) + 0.5))


def search_facts(question: str, prefer_lesson: str | None = None, limit: int = 2, ignore: set[str] | None = None) -> list[tuple[float, str, object, object]]:
    """Keyword retrieval over reviewed lesson facts, weighted by rarity (IDF): (score, lesson_id, lesson, fact).
    `ignore` removes topic-name words, so "Ganga nadi ...?" does not match every fact that merely says Ganga."""
    q = _terms(question) - (ignore or set())
    if not q:
        return []
    scored = []
    for lid, lesson in LESSONS.items():
        for f in lesson.facts:
            if f.status == "reconstruction":
                continue  # model notes are not answers to questions about the world
            hits = q & _terms(f.text)
            if not hits:
                continue
            score = sum(_idf(h) for h in hits) + (0.8 if lid == prefer_lesson else 0)
            scored.append((score, lid, lesson, f))
    scored.sort(key=lambda x: -x[0])
    best = [s for s in scored if s[0] >= 3.6][:limit]
    return [s for s in best if s[0] >= best[0][0] * 0.8] if best else []


def _sources(lesson, fact) -> list[SourceRef]:
    out = []
    for sid in fact.sources:
        s = next((x for x in lesson.sources if x.id == sid), None)
        if s:
            out.append(SourceRef(id=s.id, title=s.title, publisher=s.publisher, url=s.url))
    return out


def topic_for_fact(lesson_id: str, fact_text: str, current_world: str | None) -> Topic | None:
    """The available world whose name or aliases best match a retrieved fact (e.g. chloroplasts -> plant cell station)."""
    words = _terms(fact_text)
    best: tuple[int, Topic] | None = None
    for t in TOPICS:
        if t.lesson_id != lesson_id or t.status != "available" or (t.world_id and t.world_id == current_world):
            continue
        score = len(words & set().union(*(_terms(a) for a in (t.title, *t.aliases))))
        if best is None or score > best[0]:
            best = (score, t)
    if best and best[0] > 0:
        return best[1]
    worlds = [t for t in TOPICS if t.lesson_id == lesson_id and t.status == "available" and t.world_id and t.world_id != current_world]
    return worlds[0] if worlds else None


# ------------------------------------------------------------------------------------------- limits
LIMITER = RateLimiter()


# ------------------------------------------------------------------------------------------- validation
def validate_action(a: Action, req: ConversationRequest) -> Action | None:
    """Every action, from rules or model or a pending confirmation, passes through here."""
    if a.type == "OPEN_TOPIC":
        t = TOPIC_INDEX.get(a.topic_id or "")
        if not t or t.status != "available":
            return None
        wp = a.waypoint_id if a.waypoint_id in {w.id for w in waypoints_of(t.world_id)} else None
        return Action(type="OPEN_TOPIC", topic_id=t.id, route=t.route, world_id=t.world_id, tour_id=t.tour_id if a.start_tour else None,
                      start_tour=bool(a.start_tour and t.tour_id), waypoint_id=wp)
    if a.type == "NAVIGATE_TO_WAYPOINT":
        ids = {w.id for w in waypoints_of(req.world_id)}
        if a.waypoint_id not in ids or (req.available_waypoints is not None and a.waypoint_id not in req.available_waypoints):
            return None
        return Action(type="NAVIGATE_TO_WAYPOINT", world_id=req.world_id, waypoint_id=a.waypoint_id, mode=a.mode or "guide")
    if a.type == "CONTROL_EXPERIMENT":
        c = CONTROL_INDEX.get(a.control_id or "")
        if not c or c.world_id not in (req.world_id, ANY_WORLD) or (req.available_controls is not None and c.id not in req.available_controls):
            return None
        if c.number:
            # plain ASCII decimals only: Python's float() also takes "5_0", "1e2" and other scripts' digits
            ok = bool(re.fullmatch(r"-?[0-9]{1,4}(\.[0-9]{1,2})?", a.value or "")) and c.number[0] <= float(a.value) <= c.number[1]
            if not ok and a.missing != "value":
                return None
            value = f"{float(a.value):g}" if ok else None
        elif c.values and a.value not in c.values and a.missing != "value":
            return None
        allowed = dict(c.params)
        if any(k not in allowed or v not in allowed[k] for k, v in a.params.items()):
            return None
        if a.params.get("from") and a.params.get("from") == a.params.get("to"):
            return None
        if a.value == "between" and a.missing is None and len(a.params) < len(allowed):
            return None
        if a.missing == "value" and not (c.values or c.number):
            return None
        # `missing` marks a partial action: it may wait in pending_action, and it never reaches a world.
        if a.missing is None and any(k not in a.params for k in allowed if k not in c.optional):
            return None
        if a.missing is not None and a.missing != "value" and a.missing not in allowed:
            return None
        return Action(type="CONTROL_EXPERIMENT", control_id=c.id, value=value if c.number else a.value if c.values else None, world_id=c.world_id,
                      params=a.params, missing=a.missing)
    if a.type == "TOUR_CONTROL" and a.control in ("next", "previous", "pause", "resume", "free_explore"):
        return Action(type="TOUR_CONTROL", control=a.control)
    if a.type == "SPEECH_CONTROL" and a.control in ("stop", "repeat", "slower"):
        return Action(type="SPEECH_CONTROL", control=a.control)
    if a.type == "SET_LANGUAGE" and a.language in get_args(Lang):
        return Action(type="SET_LANGUAGE", language=a.language)
    if a.type == "START_QUIZ":
        t = TOPIC_INDEX.get(a.topic_id or "")
        return Action(type="START_QUIZ", topic_id=t.id) if t and t.status == "available" else None
    if a.type == "QUIZ_ANSWER":
        ids = {o.id for o in req.quiz.options} if req.quiz else set()
        return Action(type="QUIZ_ANSWER", value=a.value) if a.value in ids else None
    if a.type == "QUIZ_CONTROL" and a.control in ("next", "repeat", "hint", "explain", "finish", "again"):
        return Action(type="QUIZ_CONTROL", control=a.control)
    if a.type in ("SHOW_HINT", "EXPLAIN_FOCUS", "SUBMIT_MISSION_ANSWER", "CLOSE_PANEL"):
        return Action(type=a.type)
    return None


def _topics_for_model() -> list[dict]:
    return [{"id": t.id, "title": t.title, "subject": t.subject} for t in TOPICS if t.status == "available"]


# ------------------------------------------------------------------------------------------- pipeline
_GROUND = ("battery.pos", "battery.neg", "bulb.a", "bulb.b", "switch.a", "switch.b")


def _letters(n: int) -> list[str]:
    return list("ABCDEF"[:n])


def _last_line(req: ConversationRequest) -> str:
    """What Chirag said last, for short follow-ups ("left"). It only selects between fixed answers; it is never executed."""
    return next((h.text for h in reversed(req.history) if h.role == "chirag"), "")


def _end_question(part: str, lang: str) -> str:
    sides = ("pos", "neg") if part == "battery" else ("a", "b")
    return say("which_end", lang, part=L.PART[part][lang], a=L.SIDE[sides[0]][lang], b=L.SIDE[sides[1]][lang])


class ConversationService:
    def __init__(self, settings: Settings, provider: OpenAIProvider | None = None):
        self.s = settings
        self._provider = provider
        self._address = "local"

    @property
    def openai(self) -> OpenAIProvider | None:
        if self.s.openai_status != "configured":
            return None
        if self._provider is None:
            self._provider = OpenAIProvider(self.s.openai_api_key, self.s.openai_model, self.s.openai_timeout_seconds, self.s.openai_max_output_tokens, self.s.openai_base_url)
        return self._provider

    def _may_call_openai(self, client_key: str) -> bool:
        """Per session, per address and in total. True reserves a call that must be released."""
        return LIMITER.allow(f"openai:{client_key}", self.s.openai_max_requests_per_minute) and self.s.take_ai_call(self._address)

    def _resp(self, req: ConversationRequest, intent: str, message: str, *, lang: str, input_lang: str, confidence: float = 0.9,
              provider: str = "rules", status: str | None = None, **kw) -> ConversationResponse:
        proposed = kw.pop("actions", [])
        actions = [v for a in proposed if (v := validate_action(a, req)) and v.missing is None]
        pending = kw.pop("pending_action", None)
        wanted_pending = pending is not None
        pending = validate_action(pending, req) if pending else None
        # The message may only promise what validation kept.
        dropped = {a.type for a in proposed} - {a.type for a in actions}
        if dropped & {"OPEN_TOPIC", "NAVIGATE_TO_WAYPOINT", "CONTROL_EXPERIMENT", "START_QUIZ"} and not actions:
            message = say("no_control", lang)
        if wanted_pending and pending is None and kw.get("clarification"):
            message = say("no_control", lang)
            kw["clarification"] = None
        return ConversationResponse(message=message, language=lang, input_language=input_lang, intent=intent, confidence=round(confidence, 2),
                                    provider=provider, provider_status=status or self.s.openai_status, actions=actions, pending_action=pending,
                                    requires_confirmation=pending is not None and pending.missing is None, utterance_id=req.utterance_id, **kw)

    async def handle(self, req: ConversationRequest, client_key: str = "anon", address: str = "local") -> ConversationResponse:
        self._address = address
        input_lang, _conf = I.detect_language(req.text)
        lang = reply_language(req.preferred_language)
        r = lambda intent, msg, **kw: self._resp(req, intent, msg, lang=kw.pop("lang", lang), input_lang=input_lang, **kw)  # noqa: E731
        pending = req.pending_action
        partial = validate_action(pending, req) if pending and pending.missing else None

        if req.confidence is not None and req.confidence < I.ASK and not I.is_short_command(req.text):
            # Not understood well enough to act on: keep whatever was waiting, so nothing is lost.
            keep = validate_action(pending, req) if pending else None
            return r("UNCLEAR", say("repeat_please", lang), confidence=req.confidence, pending_action=keep, note="low_confidence")

        quiz_open = req.quiz is not None
        if quiz_open and not req.quiz.answered and not (pending and (I.is_yes(req.text) or I.is_no(req.text))):
            found = I.parse_option(req.text, [o.text for o in req.quiz.options])
            if found:
                return self._quiz_answer(req, found, lang, input_lang)

        if pending and pending.missing:
            if partial is None:  # e.g. the learner has left that world: the request has expired
                if I.is_yes(req.text) or I.is_no(req.text):
                    return r("DECLINE", say("cancelled", lang), confidence=0.9)
            else:
                filled = self._fill(req, partial, lang, input_lang)
                if filled:
                    return filled

        c = I.classify(req.text, world_id=req.world_id, mission_id=req.mission_id, available_waypoints=req.available_waypoints,
                       available_controls=req.available_controls, tour_active=req.tour_active, inspected_object_id=req.inspected_object_id,
                       pending_confirmation=pending is not None, quiz_open=quiz_open)
        r = lambda intent, msg, **kw: self._resp(req, intent, msg, lang=kw.pop("lang", lang), input_lang=input_lang, confidence=kw.pop("confidence", c.confidence), **kw)  # noqa: E731

        # "What should the quiz be about?" -> "electricity"
        if c.intent in ("GENERAL_QA", "ANSWER_MISSION", "UNCLEAR", "DISCOVER_TOPIC") and not c.refused and len(req.text.split()) <= 6 and _last_line(req) in T["quiz_topic"].values():
            res = I.resolve_topic(req.text)
            if res.topic and not I.negated(req.text):
                return self._start_quiz(req, I.Classification("START_QUIZ", res.confidence, topic=res.topic), lang, input_lang)

        if c.refused == "negated":
            return r("DECLINE", say("cancelled" if pending else "not_done", lang))
        if c.refused == "other_world":
            return self._other_world(req, c, lang, input_lang)
        if c.refused == "not_here":
            return r("UNCLEAR", say("no_control", lang), note="control_unavailable")
        if c.intent == "GREETING":
            return r("GREETING", say("hello", lang))
        if c.intent == "CONFIRM":
            act = validate_action(pending, req) if pending and not pending.missing else None
            if not act:
                return r("CONFIRM", say("yes_nothing", lang))
            return r("ANSWER_QUIZ" if act.type == "QUIZ_ANSWER" else "CONFIRM", self._confirmed(act, lang), actions=[act])
        if c.intent == "DECLINE":
            return r("DECLINE", say("decline", lang) if not pending or pending.type == "OPEN_TOPIC" else say("cancelled", lang))
        if c.intent == "STOP_OR_PAUSE":
            if pending:
                return r("DECLINE", say("cancelled", lang), actions=[Action(type="SPEECH_CONTROL", control="stop")])
            acts = [Action(type="SPEECH_CONTROL", control="stop")] + ([Action(type="TOUR_CONTROL", control="pause")] if c.tour_control else [])
            return r("STOP_OR_PAUSE", "", actions=acts)
        if c.intent == "REPEAT_OR_SLOW":
            return r("REPEAT_OR_SLOW", "", actions=[Action(type="SPEECH_CONTROL", control=c.speech_control)])
        if c.intent == "CHANGE_LANGUAGE":
            return r("CHANGE_LANGUAGE", say("lang", c.language), lang=c.language, actions=[Action(type="SET_LANGUAGE", language=c.language)])
        if c.intent == "CLOSE_PANEL":
            return r("CLOSE_PANEL", "", actions=[Action(type="CLOSE_PANEL")])
        if c.intent == "START_QUIZ":
            return self._start_quiz(req, c, lang, input_lang)
        if c.intent == "QUIZ_CONTROL":
            if not quiz_open:
                here = I.topic_of_world(req.world_id)
                if c.quiz_control == "again" and here:
                    return self._start_quiz(req, I.Classification("START_QUIZ", 0.9, topic=here), lang, input_lang)
                return r("QUIZ_CONTROL", say("quiz_none", lang))
            return r("QUIZ_CONTROL", "", actions=[Action(type="QUIZ_CONTROL", control=c.quiz_control)])
        if c.intent == "TOUR_CONTROL":
            return self._tour(req, c, lang, input_lang)
        if c.intent in ("CONTROL_EXPERIMENT", "EXPLAIN_EXPERIMENT"):
            return self._control(req, c.control, c.intent, c.confidence, lang, input_lang)
        if c.intent == "MISSION_HELP":
            if req.objective:
                return r("MISSION_HELP", say("hint", lang, objective=req.objective), actions=[Action(type="SHOW_HINT")])
            return r("MISSION_HELP", say("hint_none", lang), actions=[Action(type="SHOW_HINT")])
        if c.intent == "INSPECT_OBJECT":
            if req.inspected_object_id:
                return r("INSPECT_OBJECT", "", actions=[Action(type="EXPLAIN_FOCUS")])
            return r("INSPECT_OBJECT", say("inspect_none", lang))
        if c.intent == "NAVIGATE_TO_WAYPOINT":
            label = next(w.label for w in waypoints_of(req.world_id) if w.id == c.waypoint_id)
            teleport = I.TELEPORT.search(I.normalise(req.text)) is not None
            return r("NAVIGATE_TO_WAYPOINT", say("taking" if teleport else "follow", lang, label=label),
                     actions=[Action(type="NAVIGATE_TO_WAYPOINT", waypoint_id=c.waypoint_id, mode="teleport" if teleport else "guide")])
        if c.intent in ("DISCOVER_TOPIC", "START_GUIDED_TOUR"):
            return self._discover(req, c, lang, input_lang)
        if quiz_open and not req.quiz.answered and c.intent in ("ANSWER_MISSION", "UNCLEAR") or (quiz_open and not req.quiz.answered and c.intent == "GENERAL_QA" and c.confidence < 0.6):
            return self._quiz_answer(req, I.OptionMatch(ambiguous=True), lang, input_lang)
        if c.intent == "ANSWER_MISSION":
            return r("ANSWER_MISSION", "", actions=[Action(type="SUBMIT_MISSION_ANSWER")])
        if c.intent == "GENERAL_QA":
            if c.options:
                return self._discover(req, c, lang, input_lang)
            if c.confidence < 0.6 and not c.topic:  # not a question and nothing recognised
                return await self._unclear(req, lang, input_lang, client_key)
            return await self._answer(req, c, lang, input_lang, client_key)
        return await self._unclear(req, lang, input_lang, client_key)

    # ------------------------------------------------------------------------------------- confirmations, tours
    def _confirmed(self, act: Action, lang: str) -> str:
        if act.type == "OPEN_TOPIC":
            return say("tour" if act.start_tour else "open", lang, title=name_in(TOPIC_INDEX[act.topic_id], lang))
        if act.type == "START_QUIZ":
            return say("quiz_start", lang, title=name_in(TOPIC_INDEX[act.topic_id], lang))
        # The world, or the quiz, reports what really happened.
        return "" if act.type in ("CONTROL_EXPERIMENT", "QUIZ_ANSWER") else say("yes_nothing", lang)

    def _tour(self, req: ConversationRequest, c: I.Classification, lang: str, input_lang: str) -> ConversationResponse:
        r = lambda intent, msg, **kw: self._resp(req, intent, msg, lang=lang, input_lang=input_lang, confidence=c.confidence, **kw)  # noqa: E731
        if req.tour_active:
            msg = say("paused", lang) if c.tour_control == "pause" else say("free", lang) if c.tour_control == "free_explore" else ""
            return r("TOUR_CONTROL", msg, actions=[Action(type="TOUR_CONTROL", control=c.tour_control)])
        here = next((t for t in TOPICS if t.world_id and t.world_id == req.world_id and t.tour_id), None)
        if c.tour_control == "resume" and here:
            return r("START_GUIDED_TOUR", say("here_tour", lang, title=name_in(here, lang)),
                     actions=[Action(type="OPEN_TOPIC", topic_id=here.id, start_tour=True)])
        if c.tour_control == "free_explore":
            return r("TOUR_CONTROL", say("free", lang), actions=[Action(type="TOUR_CONTROL", control="free_explore")])
        return r("TOUR_CONTROL", say("tour_not_running" if here else "no_tour", lang))

    # ------------------------------------------------------------------------------------- controls
    def _ask(self, req: ConversationRequest, question: str, act: Action, confidence: float, lang: str, input_lang: str, **kw) -> ConversationResponse:
        """One focused question; the partial action waits in pending_action and never reaches a world."""
        return self._resp(req, kw.pop("intent", "CONTROL_EXPERIMENT"), question, lang=lang, input_lang=input_lang, confidence=confidence, pending_action=act, clarification=question, **kw)

    def _control(self, req: ConversationRequest, m: I.ControlMatch, intent: str, confidence: float, lang: str, input_lang: str) -> ConversationResponse:
        ctl = CONTROL_INDEX[m.control_id]
        act = Action(type="CONTROL_EXPERIMENT", control_id=ctl.id, value=m.value, params=m.params, missing=m.missing)
        if m.missing:
            return self._ask(req, self._question(m, lang), act, confidence, lang, input_lang, note=m.problem)
        if ctl.confirm:
            label = L.CONTROL_LABELS.get(ctl.id, {}).get(lang, ctl.label)
            return self._resp(req, intent, say("control_confirm", lang, label=label), lang=lang, input_lang=input_lang, confidence=confidence, pending_action=act)
        if confidence < I.ACT:
            what = f"{ctl.label}: {m.value}" if m.value else ctl.label
            return self._resp(req, intent, say("confirm_action", lang, what=what), lang=lang, input_lang=input_lang, confidence=confidence, pending_action=act)
        # The world performs the change and reports the real result (or why it could not), so no message here.
        return self._resp(req, intent, "", lang=lang, input_lang=input_lang, confidence=confidence, actions=[act])

    def _question(self, m: I.ControlMatch, lang: str) -> str:
        c = CONTROL_INDEX[m.control_id]
        if m.missing in ("from", "to"):
            if m.problem == "same_terminal":
                return say("same_terminal", lang)
            ask = _end_question(m.part, lang) if m.part else say(f"missing_{m.missing}", lang)
            return f"{say('unknown_terminal', lang)} {ask}" if m.problem == "unknown_terminal" else ask
        if c.number and m.missing == "value":
            low, high = (f"{n:g}" for n in c.number)
            if m.problem == "out_of_range":
                return say("out_of_range", lang, label=c.label, value=f"{m.number:g}", low=low, high=high, unit=c.unit)
            return say("missing_number", lang, label=c.label, low=low, high=high, unit=c.unit)
        choices = dict(c.params).get(m.missing, c.values)
        return say("missing_choice", lang, label=c.label, choices=L.join_or(list(choices), lang))

    def _fill(self, req: ConversationRequest, partial: Action, lang: str, input_lang: str) -> ConversationResponse | None:
        """The turn after a question: it answers it, cancels it, repeats it, or (None) is a new request that replaces it."""
        ctl = CONTROL_INDEX[partial.control_id]
        have = I.ControlMatch(ctl.id, partial.value, dict(partial.params), partial.missing)
        ask_again = lambda m: self._control(req, m, "CONTROL_EXPERIMENT", 0.9, lang, input_lang)  # noqa: E731
        if I.is_no(req.text):
            return self._resp(req, "DECLINE", say("cancelled", lang), lang=lang, input_lang=input_lang)
        if I.is_yes(req.text):
            return ask_again(have)
        if I.STOP.search(I.trim(I.normalise(req.text))):
            return self._resp(req, "DECLINE", say("cancelled", lang), lang=lang, input_lang=input_lang, actions=[Action(type="SPEECH_CONTROL", control="stop")])
        if I.negated(req.text):
            return self._resp(req, "DECLINE", say("cancelled", lang), lang=lang, input_lang=input_lang)
        new = I.classify(req.text, world_id=req.world_id, mission_id=req.mission_id, available_waypoints=req.available_waypoints,
                         available_controls=req.available_controls, tour_active=req.tour_active, quiz_open=req.quiz is not None)
        wiring = partial.missing in ("from", "to")
        same = new.intent == "CONTROL_EXPERIMENT" and new.control and new.control.control_id == ctl.id and not new.refused
        if same and wiring and len(I.parse_terminals(req.text)) == 2:
            return None  # a complete new wire replaces the unfinished one
        if new.intent not in ("GENERAL_QA", "ANSWER_MISSION", "UNCLEAR") and not same and not (new.intent == "DISCOVER_TOPIC" and new.confidence < I.ACT):
            return None
        if new.intent == "GENERAL_QA" and new.confidence >= 0.8 or I.is_question(req.text) and not same:
            return None  # a question is answered; the unfinished request is dropped
        if wiring:
            return self._fill_wire(req, partial, lang, input_lang)
        if partial.missing == "value":
            if same and not new.control.missing:
                return ask_again(new.control)
            if ctl.id == "lab.disconnect":
                terms = I.parse_terminals(req.text)
                if terms:
                    return ask_again(I.wire(ctl.id, "between", terms, I.normalise(req.text)))
            got = I.fill_value(ctl.id, req.text)
            if got and ctl.id == "lab.disconnect" and got.value == "between":
                got = I.ControlMatch(ctl.id, "between", {}, "from")
            return ask_again(got or have)
        layer = I.fill_layer(req.text) if partial.missing == "layer" else None
        if layer:
            return ask_again(I.ControlMatch(ctl.id, partial.value, {**partial.params, "layer": layer}))
        return ask_again(have)

    def _fill_wire(self, req: ConversationRequest, partial: Action, lang: str, input_lang: str) -> ConversationResponse:
        ctl_id, missing = partial.control_id, partial.missing
        ask = lambda m: self._control(req, m, "CONTROL_EXPERIMENT", 0.9, lang, input_lang)  # noqa: E731
        t = I.normalise(req.text)
        terms = I.parse_terminals(req.text)
        if not terms:
            # "left", answering "Which end of the bulb: left or right?"
            side = I.parse_side(req.text)
            part = next((p for p in L.PART if _last_line(req) and _end_question(p, lang) in _last_line(req)), None)
            tid = f"{part}.{side}" if side and part else None
            if tid not in _GROUND:
                return ask(I.ControlMatch(ctl_id, partial.value, dict(partial.params), missing, "unknown_terminal" if I.foreign_part(t) else None))
            terms = [(part, tid)]
        if len(terms) == 2 and missing == "from":
            m = I.wire(ctl_id, partial.value, terms, t)
            return ask(m)
        if len(terms) == 2:  # two terminals when one was asked for: which one?
            return ask(I.ControlMatch(ctl_id, partial.value, dict(partial.params), missing))
        part, tid = terms[0]
        if tid is None:
            return ask(I.ControlMatch(ctl_id, partial.value, dict(partial.params), missing, part=part))
        params = {**partial.params, missing: tid}
        if params.get("from") == params.get("to"):
            return ask(I.ControlMatch(ctl_id, partial.value, dict(partial.params), missing, "same_terminal"))
        nxt = next((n for n in ("from", "to") if n not in params), None)
        return ask(I.ControlMatch(ctl_id, partial.value, params, nxt))

    def _other_world(self, req: ConversationRequest, c: I.Classification, lang: str, input_lang: str) -> ConversationResponse:
        """A real control, but not in this world: say where it is and offer to go. Nothing runs here."""
        topic = I.topic_for_control(c.control_id)
        offer = self._offer(topic, req)
        if not offer:
            return self._resp(req, "UNCLEAR", say("no_control", lang), lang=lang, input_lang=input_lang, confidence=c.confidence, note="control_unavailable")
        title = name_in(topic, lang)
        return self._resp(req, "UNCLEAR", f"{say('other_world', lang, title=title)} {say('offer', lang, title=title)}", lang=lang, input_lang=input_lang,
                          confidence=c.confidence, pending_action=offer, note="control_elsewhere")

    # ------------------------------------------------------------------------------------- quiz
    def _start_quiz(self, req: ConversationRequest, c: I.Classification, lang: str, input_lang: str) -> ConversationResponse:
        r = lambda msg, **kw: self._resp(req, "START_QUIZ", msg, lang=lang, input_lang=input_lang, confidence=c.confidence, **kw)  # noqa: E731
        if c.options:
            names = [o.title for o in c.options]
            q = say("which", lang, options=L.join_or(names, lang))
            return r(q, clarification=q, options=[Option(topic_id=o.id, title=o.title) for o in c.options])
        t = c.topic
        if not t:
            q = say("quiz_topic", lang)
            return r(q, clarification=q)
        if t.status != "available":
            closest = TOPIC_INDEX.get(t.closest or "")
            act = Action(type="START_QUIZ", topic_id=closest.id) if closest else None
            tail = f" {say('confirm_topic', lang, title=name_in(closest, lang))}" if closest else ""
            return r(say("unavailable", lang, title=t.title) + tail, pending_action=act)
        act = Action(type="START_QUIZ", topic_id=t.id)
        if c.confidence < I.ACT:
            return r(say("confirm_topic", lang, title=name_in(t, lang)), pending_action=act)
        return r(say("quiz_start", lang, title=name_in(t, lang)), actions=[act])

    def _quiz_answer(self, req: ConversationRequest, found: I.OptionMatch, lang: str, input_lang: str) -> ConversationResponse:
        r = lambda msg, **kw: self._resp(req, "ANSWER_QUIZ", msg, lang=lang, input_lang=input_lang, **kw)  # noqa: E731
        letters = _letters(len(req.quiz.options))
        if found.index is None or found.ambiguous:
            q = say("quiz_which", lang, letters=L.join_or(letters, lang))
            return r(q, clarification=q, confidence=0.6)
        act = Action(type="QUIZ_ANSWER", value=req.quiz.options[found.index].id)
        if found.asked:
            return r(say("quiz_confirm", lang, letter=letters[found.index]), pending_action=act, confidence=0.7)
        return r("", actions=[act], confidence=0.95)

    # ------------------------------------------------------------------------------------- topics and questions
    def _discover(self, req: ConversationRequest, c: I.Classification, lang: str, input_lang: str) -> ConversationResponse:
        r = lambda intent, msg, **kw: self._resp(req, intent, msg, lang=lang, input_lang=input_lang, confidence=kw.pop("confidence", c.confidence), **kw)  # noqa: E731
        if c.options:
            names = [o.title for o in c.options]
            msg = say("which", lang, options=L.join_or(names, lang))
            return r("DISCOVER_TOPIC", msg, clarification=msg, options=[Option(topic_id=o.id, title=o.title) for o in c.options])
        t = c.topic
        if t.status != "available":
            closest = TOPIC_INDEX.get(t.closest or "")
            msg = say("unavailable", lang, title=t.title)
            if closest:
                return r("DISCOVER_TOPIC", f"{msg} {say('offer', lang, title=name_in(closest, lang))}", pending_action=Action(type="OPEN_TOPIC", topic_id=closest.id, start_tour=True))
            return r("DISCOVER_TOPIC", msg)
        act = Action(type="OPEN_TOPIC", topic_id=t.id, start_tour=bool(t.tour_id), waypoint_id=c.waypoint_id)
        if c.confidence < I.ASK:
            return r("UNCLEAR", say("repeat_please", lang))
        if c.confidence < I.ACT:  # fuzzy match: never open without the learner saying yes
            return r("DISCOVER_TOPIC", say("confirm_topic", lang, title=name_in(t, lang)), pending_action=act)
        if t.world_id and t.world_id == req.world_id:
            return r("START_GUIDED_TOUR", say("here_tour", lang, title=name_in(t, lang)) if t.tour_id else say("no_tour", lang), actions=[act])
        return r(c.intent, say("tour" if t.tour_id else "open", lang, title=name_in(t, lang)), actions=[act])

    def _offer(self, topic: Topic | None, req: ConversationRequest) -> Action | None:
        if not topic or topic.status != "available" or (topic.world_id and topic.world_id == req.world_id) or topic.route == req.route:
            return None
        return Action(type="OPEN_TOPIC", topic_id=topic.id, start_tour=bool(topic.tour_id))

    async def _answer(self, req: ConversationRequest, c: I.Classification, lang: str, input_lang: str, client_key: str) -> ConversationResponse:
        r = lambda intent, msg, **kw: self._resp(req, intent, msg, lang=lang, input_lang=input_lang, confidence=kw.pop("confidence", c.confidence), **kw)  # noqa: E731
        current_lesson = MISSION_INDEX[req.mission_id][0].id if req.mission_id in MISSION_INDEX else None
        # Ignore only the place's own name, so "Ganga nadi kahan..." is not answered by every fact that says Ganga,
        # while "What is the Great Bath?" still finds the Great Bath fact.
        ignore = _terms(c.topic.title) if c.topic else set()
        # The transcript itself, plus English search words for native-script terms (only used to find reviewed facts).
        hits = search_facts(f"{req.text} {L.english_terms(req.text)}", prefer_lesson=(c.topic.lesson_id if c.topic else None) or current_lesson, ignore=ignore)
        offer_topic = c.topic or (topic_for_fact(hits[0][1], hits[0][3].text, req.world_id) if hits else None)
        status = self.s.openai_status
        provider = self.openai
        if provider is not None:
            if not self._may_call_openai(client_key):
                status = "rate_limited"
            else:
                facts = [{"id": f.id, "text": f.text, "status": f.status} for _s, _l, _lesson, f in hits]
                ctx = {"route": req.route, "world": req.world_id, "mission": req.mission_id, "experiment": req.experiment,
                       "quiz_question_on_screen": req.quiz.question if req.quiz and not req.quiz.answered else None}
                try:
                    out = await provider.answer(req.text, lang, facts, _topics_for_model(), ctx, [t.model_dump() for t in req.history[-self.s.conversation_max_turns:]])
                    if not out["safe"]:
                        return r("GENERAL_QA", say("unsafe", lang), provider="openai", status="used")
                    if req.experiment.get("bulb") in ("off", "not glowing") and L.claims_bulb_on(out["answer"]):
                        raise OpenAIError("invalid_response", "contradicts the circuit")
                    grounded = [(lesson, f) for _s, _l, lesson, f in hits if f.id in out["grounded_fact_ids"]]
                    # A loose word match is not enough to offer a world: the student named it, or the answer used its facts.
                    suggested = TOPIC_INDEX.get(out["suggested_topic_id"] or "") or c.topic or (offer_topic if grounded else None)
                    offer = self._offer(suggested, req)
                    msg = out["answer"] + (f" {say('offer', lang, title=name_in(suggested, lang))}" if offer else "")
                    return r("GENERAL_QA", msg, provider="openai", status="used", pending_action=offer, grounded=bool(grounded),
                             sources=[s for lesson, f in grounded for s in _sources(lesson, f)],
                             note="uncertain" if out["uncertain"] else None)
                except OpenAIError as e:
                    status = f"fallback_{e.kind}"
                finally:
                    limits.AI_BUDGET.release()
        # Rules / lesson answer: curated summary or reviewed facts only. They exist in English; other languages say so.
        offer = self._offer(offer_topic, req)
        tail = f" {say('offer', lang, title=name_in(offer_topic, lang))}" if offer else ""
        note = "lesson_in_english" if lang != "en" else None
        if hits:
            _s, _lid, lesson, fact = hits[0]
            extra = [f for _s2, _l2, _ls2, f in hits[1:] if _l2 == _lid]
            text = " ".join([fact.text, *(f.text for f in extra)])
            return r("GENERAL_QA", say("lesson_lead", lang) + text + tail, provider="lesson", status=status, pending_action=offer, grounded=True,
                     sources=_sources(lesson, fact), note=note)
        if c.topic:
            what_is = _WHAT_IS.search(I.normalise(req.text)) is not None
            msg = c.topic.summary if lang == "en" else say("lesson_lead", lang) + c.topic.summary
            if c.topic.status == "available" and not what_is:
                msg = say("find_out", lang, summary=msg)
            return r("GENERAL_QA", msg + tail, provider="lesson", status=status, pending_action=offer, grounded=True, note=note)
        return r("GENERAL_QA", say("offline_qa", lang), provider="rules", status=status, confidence=0.3)

    async def _unclear(self, req: ConversationRequest, lang: str, input_lang: str, client_key: str) -> ConversationResponse:
        provider = self.openai
        status = self.s.openai_status
        if provider is not None and self._may_call_openai(client_key):
            try:
                wps = [{"id": w.id, "label": w.label} for w in waypoints_of(req.world_id) if req.available_waypoints is None or w.id in req.available_waypoints]
                out = await provider.classify(req.text, ["GENERAL_QA", "DISCOVER_TOPIC", "NAVIGATE_TO_WAYPOINT", "UNCLEAR"], _topics_for_model(), wps)
                conf = out["confidence"]
                refused = I.negated(req.text)
                if out["intent"] == "NAVIGATE_TO_WAYPOINT" and conf >= I.ASK and not refused:
                    act = validate_action(Action(type="NAVIGATE_TO_WAYPOINT", waypoint_id=out["waypoint_id"], mode="guide"), req)
                    label = next((w.label for w in waypoints_of(req.world_id) if act and w.id == act.waypoint_id), None)
                    if label:
                        kw = {"actions": [act]} if conf >= I.ACT else {"pending_action": act}
                        msg = say("follow", lang, label=label) if conf >= I.ACT else say("confirm_topic", lang, title=label)
                        return self._resp(req, "NAVIGATE_TO_WAYPOINT", msg, lang=lang, input_lang=input_lang, confidence=conf, provider="openai", status="used", **kw)
                if out["intent"] == "DISCOVER_TOPIC" and out["topic_id"] in TOPIC_INDEX and conf >= I.ASK and not refused:
                    t = TOPIC_INDEX[out["topic_id"]]
                    # model-suggested destinations are always confirmed by the learner
                    return self._resp(req, "DISCOVER_TOPIC", say("confirm_topic", lang, title=name_in(t, lang)), lang=lang, input_lang=input_lang,
                                      confidence=conf, provider="openai", status="used",
                                      pending_action=Action(type="OPEN_TOPIC", topic_id=t.id, start_tour=bool(t.tour_id)))
                if out["intent"] == "GENERAL_QA":
                    return await self._answer(req, I.Classification("GENERAL_QA", conf), lang, input_lang, client_key)
                status = "used"
            except OpenAIError as e:
                status = f"fallback_{e.kind}"
            finally:
                limits.AI_BUDGET.release()
        return self._resp(req, "UNCLEAR", say("unclear", lang), lang=lang, input_lang=input_lang, confidence=0.2, provider="rules", status=status)
