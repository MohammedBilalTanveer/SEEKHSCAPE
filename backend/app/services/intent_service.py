"""Deterministic intent classification and topic resolution (runs before, and without, any AI provider).

Rules first, because they are instant, free, testable and work offline. An AI provider is only consulted for
general questions and for utterances these rules cannot classify; whatever it proposes is validated here again.
"""
from __future__ import annotations

import difflib
import re
from dataclasses import dataclass, field

from app.content.catalog import AMBIGUOUS, CONTROL_INDEX, TOPIC_INDEX, TOPICS, Topic, waypoints_of

INTENTS = (
    "GENERAL_QA", "DISCOVER_TOPIC", "START_GUIDED_TOUR", "NAVIGATE_TO_WORLD", "NAVIGATE_TO_WAYPOINT", "INSPECT_OBJECT",
    "CONTROL_EXPERIMENT", "MISSION_HELP", "ANSWER_MISSION", "CHANGE_LANGUAGE", "REPEAT_OR_SLOW", "STOP_OR_PAUSE",
    "TOUR_CONTROL", "CONFIRM", "DECLINE", "UNCLEAR",
)

LANGUAGES = {"en": "English", "hi": "Hindi", "kn": "Kannada"}

_PUNCT = re.compile(r"[^\w\s'ऀ-ॿಀ-೿-]")
_SPACE = re.compile(r"\s+")


def normalise(text: str) -> str:
    t = text.lower().replace("’", "'").replace("‘", "'")
    t = _PUNCT.sub(" ", t)
    t = _SPACE.sub(" ", t).strip()
    # vocative: "chirag, ..." / "hey chirag ..."
    return re.sub(r"^(hey |hi |ok |okay )?chirag\b ?", "", t).strip()


# Romanised Hindi markers (Hinglish). Script detection handles Devanagari / Kannada text.
_HI_WORDS = {"mujhe", "hai", "hain", "kya", "kyun", "kyon", "kaise", "kahan", "kahaan", "baare", "mein", "chalo", "le", "dikhao", "samjhao",
             "nadi", "batao", "karo", "andar", "seekhna", "sikhna", "jaana", "hota", "hoti", "kaun", "kab", "nahi", "haan", "aap"}


def detect_language(text: str) -> tuple[str, float]:
    """(language, confidence). Short or mixed text is low confidence; callers keep the learner's preference then."""
    if re.search(r"[ಀ-೿]", text):
        return "kn", 0.95
    if re.search(r"[ऀ-ॿ]", text):
        return "hi", 0.95
    words = normalise(text).split()
    if not words:
        return "en", 0.0
    hits = sum(1 for w in words if w in _HI_WORDS)
    if hits >= 2 or (hits == 1 and len(words) <= 3):
        return "hi", min(0.9, 0.5 + hits * 0.15)  # romanised Hindi / Hinglish
    return "en", 0.6 if len(words) >= 3 else 0.3


@dataclass
class Resolution:
    topic: Topic | None = None
    waypoint_id: str | None = None
    world_id: str | None = None
    confidence: float = 0.0
    options: list[Topic] = field(default_factory=list)
    matched: str = ""

    @property
    def ambiguous(self) -> bool:
        return len(self.options) > 1


def _alias_index() -> list[tuple[str, str]]:
    pairs = [(normalise(a), t.id) for t in TOPICS for a in (t.title, *t.aliases)]
    pairs.sort(key=lambda p: -len(p[0]))  # longest alias wins ("inside the great pyramid" before "pyramid")
    return pairs


ALIASES = _alias_index()


def _contains(text: str, phrase: str) -> bool:
    return re.search(rf"(?<![\w]){re.escape(phrase)}(?![\w])", text) is not None


def resolve_topic(text: str) -> Resolution:
    """Exact alias match (longest first), then explicit ambiguity groups, then a cautious fuzzy match (never auto-opened)."""
    t = normalise(text)
    for phrase, topic_ids in sorted(AMBIGUOUS.items(), key=lambda p: -len(p[0])):
        # "indus valley" is ambiguous unless a specific site is also named
        if _contains(t, phrase) and not any(_contains(t, normalise(a)) for tid in topic_ids for a in TOPIC_INDEX[tid].aliases):
            return Resolution(options=[TOPIC_INDEX[i] for i in topic_ids], confidence=0.5, matched=phrase)
    for phrase, tid in ALIASES:
        if len(phrase) >= 3 and _contains(t, phrase):
            return Resolution(topic=TOPIC_INDEX[tid], confidence=0.95, matched=phrase)
    # fuzzy: single long words only (speech-to-text variants such as "mohenjodro"); always confirmed by the learner
    words = [w for w in t.split() if len(w) >= 6]
    best: tuple[float, str, str] | None = None
    for w in words:
        for phrase, tid in ALIASES:
            if " " in phrase or len(phrase) < 6:
                continue
            r = difflib.SequenceMatcher(None, w, phrase).ratio()
            if r >= 0.82 and (best is None or r > best[0]):
                best = (r, phrase, tid)
    if best:
        return Resolution(topic=TOPIC_INDEX[best[2]], confidence=round(best[0] * 0.8, 2), matched=best[1])
    return Resolution()


def resolve_waypoint(text: str, world_id: str | None, available: list[str] | None = None) -> str | None:
    """A known waypoint of the *current* world, matched by alias. `available` (from the client) narrows it further."""
    t = normalise(text)
    best: tuple[int, str] | None = None
    for wp in waypoints_of(world_id):
        if available is not None and wp.id not in available:
            continue
        for a in (wp.label, *wp.aliases):
            a = normalise(a)
            if a and _contains(t, a) and (best is None or len(a) > best[0]):
                best = (len(a), wp.id)
    return best[1] if best else None


# ---------------------------------------------------------------------------------------------------- patterns
P = lambda *alts: re.compile("|".join(alts))  # noqa: E731

STOP = P(r"^(stop|stop (it|talking|speaking)|be quiet|quiet|shush|chup|chup raho|bas|ruko|cancel)$", r"\bstop (speaking|talking)\b", r"\bbe quiet\b")
PAUSE_TOUR = P(r"\bpause( the)?( tour| walkthrough| guide)?\b", r"\b(tour|walkthrough) (roko|rok do)\b")
FREE = P(r"\b(explore|look around) (on my own|by myself|myself|alone|freely)\b", r"\bfree explore\b", r"\bstop guiding\b", r"\b(let me|i want to) explore\b$", r"\bkhud (se )?(dekh|ghoom)")
RESUME = P(r"^(continue|resume|go on|carry on|next|next stop|aage|aage chalo|chalo aage|keep going)$", r"\b(continue|resume) the (tour|walkthrough)\b", r"\bnext stop\b",
           r"\b(start|begin|restart)( the| a)?( guided)? (tour|walkthrough|walk)\b", r"^(show me around|guide me|give me a tour|tour)( please)?$")
PREVIOUS = P(r"\b(previous|last) stop\b", r"\bgo back to the (previous|last) (stop|place)\b", r"\bpichhe\b")
REPEAT = P(r"\b(repeat|say (that|it) again|once more|again please|phir se|dobara|fir se)\b")
SLOWER = P(r"\b(slower|slowly|more slowly|slow down|dheere|dhire)\b")
HINT = P(r"\b(hint|clue|help me|i'?m stuck|what (should|do) i do|what now|next step|what next|where should i go|what can i do( here)?|kya karun|kya karu|madad)\b")
INSPECT = P(r"\b(what is this|what's this|explain this|what am i looking at|tell me about this|what is that|ye kya hai|yeh kya hai|isko samjhao|is ke baare)\b")
YES = P(r"^(yes|yeah|yep|yup|sure|ok|okay|haan|ha|haanji|ji haan|please do|let'?s go|take me there|go|do it|yes please|sounds good|chalo)( please)?$")
NO = P(r"^(no|nope|not now|no thanks|nahi|nahin|later|maybe later)( thanks| thank you)?$")
LANG = P(r"\b(in|into|mein|me|main)\s+(hindi|english|kannada)\b", r"\b(hindi|english|kannada)\s+(please|mein|me|main|bolo|mein samjhao)\b", r"^(hindi|english|kannada)$",
         r"\b(speak|talk|reply|answer|switch( to)?)\s+(in\s+)?(hindi|english|kannada)\b")
DISCOVER = P(
    r"\b(i (want|would like|wanna) to (learn|know|study|explore|see|visit|go)|i('d| would) like to (learn|see|explore|visit))\b",
    r"\b(take me|bring me|show me|teach me|let'?s (learn|explore|go|see|visit)|can (we|you) (explore|see|visit|go|learn)|lead me|guide me)\b",
    # bare verbs only at the start, so an explanation like "the switch is open" is never a navigation request
    r"^(please )?(open|go to|visit|explore|start|enter)\b",
    r"\b(ke baare mein (seekhna|sikhna|jaanna|janna|batao)|le chalo|dikhao|chalo|le jao|kholo|ghumao)\b",
)
TOUR = P(r"\b(tour|walkthrough|walk me through|take me through|guide me through|show me around|guided)\b")
QUESTION = P(r"^(what|why|how|who|when|where|which|whose|is|are|do|does|did|can|could|should|would|will|explain|describe|tell me|define)\b",
             r"\b(kya|kyun|kyon|kaise|kaun|kab|kahan|kahaan|kitna|kitne|batao)\b", r"\?\s*$")
CONTROL_PATTERNS: tuple[tuple[re.Pattern, str, str], ...] = (
    (P(r"\b(close|turn on|switch on|press)\b.*\bswitch\b", r"\bswitch on\b", r"\bturn (the )?(bulb|light) on\b"), "lab.switch", "close"),
    (P(r"\b(open|turn off|switch off)\b.*\bswitch\b", r"\bswitch off\b", r"\bturn (the )?(bulb|light) off\b"), "lab.switch", "open"),
    (P(r"\breset (the )?(experiment|circuit|bench|mission)\b"), "lab.reset", ""),
    (P(r"\b(particles?|chamber|water)\b.*\b(to|into|as)\s+(a\s+)?(solid|ice)\b", r"\bmake (it )?(solid|ice)\b"), "chemistry.state", "solid"),
    (P(r"\b(particles?|chamber|water)\b.*\b(to|into|as)\s+(a\s+)?(liquid|water)\b", r"\bmake (it )?liquid\b", r"\bmelt (it|the ice)\b"), "chemistry.state", "liquid"),
    (P(r"\b(particles?|chamber|water)\b.*\b(to|into|as)\s+(a\s+)?(gas|steam)\b", r"\bmake (it )?(gas|steam)\b", r"\bboil (it|the water)\b"), "chemistry.state", "gas"),
    (P(r"\b(show|switch to|start|bring)\b.*\bmonsoon\b", r"\bmonsoon season\b", r"\bmake it rain\b"), "dholavira.season", "monsoon"),
    (P(r"\bdry season\b", r"\bsummer\b"), "dholavira.season", "dry"),
    (P(r"\bashoka'?s?\b.*\b(phase|stupa|brick)\b", r"\bbrick stupa\b"), "sanchi.phase", "ashoka"),
    (P(r"\bshunga\b"), "sanchi.phase", "shunga"),
    (P(r"\bsatavahana\b", r"\bgateways? (added|phase)\b"), "sanchi.phase", "satavahana"),
    (P(r"\b(lift|open|remove)\b.*\b(drain )?covers?\b"), "mohenjo.drain_covers", "lift"),
    (P(r"\b(put|replace|close)\b.*\b(drain )?covers?\b"), "mohenjo.drain_covers", "replace"),
    (P(r"\bstart (the )?monsoon\b"), "geo.monsoon", "start"),
)


@dataclass
class Classification:
    intent: str
    confidence: float
    topic: Topic | None = None
    options: list[Topic] = field(default_factory=list)
    waypoint_id: str | None = None
    control_id: str | None = None
    value: str | None = None
    language: str | None = None  # CHANGE_LANGUAGE target
    tour_control: str | None = None  # next | previous | pause | resume | free_explore
    speech_control: str | None = None  # stop | repeat | slower
    wants_tour: bool = False


def classify(text: str, *, world_id: str | None = None, mission_id: str | None = None, available_waypoints: list[str] | None = None,
             available_controls: list[str] | None = None, tour_active: bool = False, inspected_object_id: str | None = None,
             pending_confirmation: bool = False) -> Classification:
    t = normalise(text)
    if not t:
        return Classification("UNCLEAR", 0.0)
    if pending_confirmation and YES.search(t):
        return Classification("CONFIRM", 0.95)
    if pending_confirmation and NO.search(t):
        return Classification("DECLINE", 0.95)
    if STOP.search(t):
        return Classification("STOP_OR_PAUSE", 0.95, speech_control="stop", tour_control="pause" if tour_active else None)
    m = LANG.search(t)
    if m:
        lang = next(code for code, name in LANGUAGES.items() if name.lower() in m.group(0))
        return Classification("CHANGE_LANGUAGE", 0.95, language=lang)
    if REPEAT.search(t) and len(t.split()) <= 8:
        return Classification("REPEAT_OR_SLOW", 0.9, speech_control="repeat")
    if SLOWER.search(t) and len(t.split()) <= 8:
        return Classification("REPEAT_OR_SLOW", 0.9, speech_control="slower")
    if FREE.search(t):
        return Classification("TOUR_CONTROL", 0.9, tour_control="free_explore")
    if PAUSE_TOUR.search(t):
        return Classification("TOUR_CONTROL", 0.9, tour_control="pause")
    if PREVIOUS.search(t):
        return Classification("TOUR_CONTROL", 0.85, tour_control="previous")
    if RESUME.search(t):
        return Classification("TOUR_CONTROL", 0.85, tour_control="next" if tour_active else "resume")
    for pat, control_id, value in CONTROL_PATTERNS:
        if pat.search(t):
            control = CONTROL_INDEX[control_id]
            if control.world_id == world_id and (available_controls is None or control_id in available_controls):
                return Classification("CONTROL_EXPERIMENT", 0.9, control_id=control_id, value=value or None)
    if INSPECT.search(t):
        return Classification("INSPECT_OBJECT", 0.85)
    if HINT.search(t) and len(t.split()) <= 10:
        return Classification("MISSION_HELP", 0.85)

    discover = DISCOVER.search(t) is not None
    question = QUESTION.search(t) is not None and not discover
    wants_tour = TOUR.search(t) is not None
    # A place inside the current world ("take me to the Great Bath" while in Mohenjo-daro).
    wp = resolve_waypoint(t, world_id, available_waypoints) if (discover or wants_tour) and world_id else None
    if wp:
        return Classification("NAVIGATE_TO_WAYPOINT", 0.9, waypoint_id=wp)
    res = resolve_topic(t)
    if res.ambiguous:
        return Classification("DISCOVER_TOPIC" if discover else "GENERAL_QA", 0.5, options=res.options)
    if res.topic and (discover or wants_tour):
        # a waypoint of the destination world, e.g. "take me to the Great Bath" from the home page
        target_wp = resolve_waypoint(t, res.topic.world_id)
        if target_wp == res.topic.start_waypoint:
            target_wp = None
        intent = "START_GUIDED_TOUR" if wants_tour else "DISCOVER_TOPIC"
        return Classification(intent, res.confidence, topic=res.topic, waypoint_id=target_wp, wants_tour=wants_tour or discover)
    if question or not mission_id:
        return Classification("GENERAL_QA", 0.8 if question else 0.5, topic=res.topic)
    # In a mission, a statement that is not a command is the learner's explanation.
    return Classification("ANSWER_MISSION", 0.7, topic=res.topic)
