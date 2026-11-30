"""Deterministic intent classification and topic resolution (runs before, and without, any AI provider).

Rules first, because they are instant, free, testable and work offline, in six languages. An AI provider is only
consulted for general questions and for utterances these rules cannot classify; whatever it proposes is validated again.

Two guards come before every command: a negated request ("don't connect it", "मत जोड़ो") and a question ("what happens if
I close the switch?") never change anything.
"""
from __future__ import annotations

import difflib
import re
import unicodedata
from dataclasses import dataclass, field

from app.content.catalog import AMBIGUOUS, CONTROL_INDEX, CONTROLS, TERMINALS, TOPIC_INDEX, TOPICS, Topic, waypoints_of
from app.services import language_service as L
from app.services.language_service import contains as _contains
from app.services.language_service import detect_language, normalise, phrase_pattern
from app.services.language_service import words as W

__all__ = ["INTENTS", "Classification", "Resolution", "classify", "detect_language", "normalise", "resolve_topic", "resolve_waypoint"]

INTENTS = (
    "GENERAL_QA", "DISCOVER_TOPIC", "START_GUIDED_TOUR", "NAVIGATE_TO_WORLD", "NAVIGATE_TO_WAYPOINT", "INSPECT_OBJECT",
    "CONTROL_EXPERIMENT", "MISSION_HELP", "ANSWER_MISSION", "CHANGE_LANGUAGE", "REPEAT_OR_SLOW", "STOP_OR_PAUSE",
    "TOUR_CONTROL", "CONFIRM", "DECLINE", "UNCLEAR", "START_QUIZ", "ANSWER_QUIZ", "QUIZ_CONTROL", "CLOSE_PANEL", "EXPLAIN_EXPERIMENT",
)

#: Confidence policy (docs/contracts/VOICE_CONTRACTS.md): act, ask, or ask to repeat.
ACT, ASK = 0.82, 0.55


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


def _alias_index() -> list[tuple[str, str, re.Pattern]]:
    pairs = [(normalise(a), t.id) for t in TOPICS for a in (t.title, *t.aliases)]
    pairs.sort(key=lambda p: -len(p[0]))  # longest alias wins ("inside the great pyramid" before "pyramid")
    return [(p, tid, re.compile(phrase_pattern(p))) for p, tid in pairs]


ALIASES = _alias_index()
_AMBIGUOUS = [(normalise(p), ids) for p, ids in sorted(AMBIGUOUS.items(), key=lambda p: -len(p[0]))]


def resolve_topic(text: str) -> Resolution:
    """Exact alias match (longest first), then explicit ambiguity groups, then a cautious fuzzy match (never auto-opened)."""
    t = normalise(text)
    for phrase, topic_ids in _AMBIGUOUS:
        # "indus valley" is ambiguous unless a specific site is also named
        if _contains(t, phrase) and not any(_contains(t, normalise(a)) for tid in topic_ids for a in TOPIC_INDEX[tid].aliases):
            return Resolution(options=[TOPIC_INDEX[i] for i in topic_ids], confidence=0.5, matched=phrase)
    for phrase, tid, pattern in ALIASES:
        if len(phrase) >= 3 and pattern.search(t):
            return Resolution(topic=TOPIC_INDEX[tid], confidence=0.95, matched=phrase)
    # fuzzy: single long words only (speech-to-text variants such as "mohenjodro"); always confirmed by the learner
    words = [w for w in t.split() if len(w) >= 6]
    best: tuple[float, str, str] | None = None
    for w in words:
        for phrase, tid, _pattern in ALIASES:
            if " " in phrase or len(phrase) < 6:
                continue
            r = difflib.SequenceMatcher(None, w, phrase).ratio()
            if r >= 0.82 and (best is None or r > best[0]):
                best = (r, phrase, tid)
    if best:
        return Resolution(topic=TOPIC_INDEX[best[2]], confidence=round(best[0] * 0.8, 2), matched=best[1])
    return Resolution()


def match_waypoint(text: str, world_id: str | None, available: list[str] | None = None) -> tuple[str, str] | None:
    """(waypoint id, the words that named it) in one world."""
    t = normalise(text)
    best: tuple[str, str] | None = None
    for wp in waypoints_of(world_id):
        if available is not None and wp.id not in available:
            continue
        for a in (wp.label, *wp.aliases):
            a = normalise(a)
            if a and _contains(t, a) and (best is None or len(a) > len(best[1])):
                best = (wp.id, a)
    return best


def resolve_waypoint(text: str, world_id: str | None, available: list[str] | None = None) -> str | None:
    """A known waypoint of the *current* world, matched by alias. `available` (from the client) narrows it further."""
    m = match_waypoint(text, world_id, available)
    return m[0] if m else None


# ---------------------------------------------------------------------------------------------------- patterns
def P(*alts: str) -> re.Pattern:
    """Regular expressions over normalised text, so they get the same folding (NFC, no nukta, one nasal sign)."""
    return re.compile(unicodedata.normalize("NFC", "|".join(alts)).replace("़", "").replace("ँ", "ं"))


_POLITE = P(r"^(please|kindly|pls|can you|could you|will you|would you|can we|could we|can i|could i|may i|zara|ab|now|okay|ok|so|कृपया|अब|जरा|ದಯವಿಟ್ಟು|தயவுசெய்து|தயவு செய்து|దయచేసి)\s+",
            r"\s+(please|pls|now|na|plz|right now|thanks|thank you|प्लीज|ना|जी|అండి|ದಯವಿಟ್ಟು|தயவுசெய்து|దయచేసి)$")


def trim(t: str) -> str:
    """Without polite words at either end (the rest is unchanged)."""
    while True:
        out = _POLITE.sub("", t).strip()
        if out == t or not out:
            return t
        t = out


# ------------------------------------------------------------------------------------------- yes, no, negation, questions
_YES = {normalise(x) for x in (
    "yes|yeah|yep|yup|ya|sure|of course|ok|okay|alright|all right|please do|lets go|let's go|take me there|go|go ahead|do it|yes do it|yes please|sounds good|correct|right|that's right|confirm|"
    "haan|ha|han|haanji|haan ji|ji|ji haan|theek hai|thik hai|bilkul|chalo|kar do|haan kar do|haan karo|sahi hai|"
    "हां|हाँ|हां जी|जी|जी हां|जी हाँ|ठीक है|बिल्कुल|चलो|चलिए|कर दो|कर दीजिए|हां करो|हां कर दो|सही है|ओके|"
    "ಹೌದು|ಹೂಂ|ಸರಿ|ಆಯ್ತು|ಆಯಿತು|ಖಂಡಿತ|ಮಾಡಿ|ಮಾಡು|ಹೌದು ಮಾಡಿ|ಹೋಗೋಣ|ಓಕೆ|haudu|sari|aaytu|"
    "ஆம்|ஆமா|ஆமாம்|சரி|செய்|செய்யுங்கள்|ஆம் செய்யுங்கள்|சரி செய்|போகலாம்|கண்டிப்பாக|ஓகே|aama|aamaam|aam|seri|"
    "అవును|ఔను|సరే|చేయి|చేయండి|అవును చేయండి|సరే చేయండి|వెళ్దాం|తప్పకుండా|ఓకే|avunu|sare|sarey").split("|")}
_NO = {normalise(x) for x in (
    "no|nope|nah|not now|no thanks|no thank you|later|maybe later|cancel|cancel it|cancel that|never mind|nevermind|forget it|leave it|wrong|"
    "nahi|nahin|nahi ji|ji nahi|rehne do|rahne do|cancel karo|cancel kar do|abhi nahi|baad mein|mat karo|chhodo|"
    "नहीं|नही|जी नहीं|ना|रहने दो|रहने दीजिए|रद्द करो|रद्द कर दो|रद्द कीजिए|अभी नहीं|बाद में|मत करो|छोड़ो|कैंसल करो|कैंसिल करो|"
    "ಬೇಡ|ಇಲ್ಲ|ಈಗ ಬೇಡ|ಬೇಡ ಬಿಡಿ|ಬಿಡಿ|ರದ್ದು ಮಾಡಿ|ರದ್ದು ಮಾಡು|ಕ್ಯಾನ್ಸಲ್ ಮಾಡಿ|ಆಮೇಲೆ|ನಂತರ|beda|illa|"
    "வேண்டாம்|இல்லை|இப்போது வேண்டாம்|ரத்து செய்|ரத்து செய்யுங்கள்|கேன்சல் செய்|பிறகு|அப்புறம்|விடுங்கள்|venda|vendam|illai|"
    "వద్దు|కాదు|లేదు|ఇప్పుడు వద్దు|రద్దు చేయి|రద్దు చేయండి|క్యాన్సిల్ చేయి|క్యాన్సిల్ చేయండి|తర్వాత|వదిలేయండి|వదిలేయి|vaddu|kaadu|ledu").split("|")}


def _is(t: str, phrases: set[str]) -> bool:
    if t in phrases or trim(t) in phrases:
        return True
    toks = t.split()
    # "yes yes", "yes, go ahead": only phrases from the same list, nothing else
    return 1 < len(toks) <= 6 and any(" ".join(toks[:i]) in phrases and _is(" ".join(toks[i:]), phrases) for i in range(1, len(toks)))


def is_yes(text: str) -> bool:
    return _is(normalise(text), _YES)


def is_no(text: str) -> bool:
    return _is(normalise(text), _NO)


_NEG = P(r"\b(don't|dont|do not|never|shouldn't|should not|must not|mustn't|can't|won't|not|without|no need|stop trying)\b", r"\b(mat|nahi|nahin|na karo|matt)\b",
         r"(?<![ऀ-ॿ])(मत|नहीं|नही|न करो|ना करो)(?![ऀ-ॿ])", r"ಬೇಡ|ಬಾರದು|ಕೂಡದು|ಮಾಡದೆ", r"வேண்டாம்|கூடாது|ாதே(?![஀-௿])|ாதீர்|ாதீங்க|ாமல்",
         r"వద్దు|కూడదు|(?<!్)కండి|కుండా|(చేయ|ెళ్ల|ెళ్ళ|కలప|మూయ|మూసివేయ|తెరవ|మార్చ|వెళ్ల|వెళ్ళ|ఆప|తీయ|చూప|పెట్ట|వేయ|జత చేయ)కు(?![ఀ-౿])")
#: "I don't understand, explain again" is not a refusal.
_NEG_EXEMPT = P(r"\b(don't|dont|do not|can't|cannot) (know|understand|get|remember|follow|hear|see)\b", r"\b(nahi|nahin) (pata|samjha|samjhi|samajh|aata|aaya)\b", r"\bsamajh (mein )?(nahi|nahin)\b",
                r"समझ (में )?(नहीं|नही)|(नहीं|नही) (पता|समझ|आता|आया)|पता (नहीं|नही)")


#: Orders not to do something, even when the verb itself was not recognised.
_PROHIBIT = P(r"^(please )?(do not|don't|dont|never)\b", r"\bmat (karo|karna|kijiye|jodo|kholo|dikhao|hatao|lagao|banao|badlo|jao|chalo)\b|\bmat$", r"(?<![ऀ-ॿ])मत(?![ऀ-ॿ])", r"ಬೇಡ(ಿ|ಿರಿ)?(?![ಀ-೿])",
              r"(ாதே|ாதீர்கள்|ாதீங்க|வேண்டாம்)(?![஀-௿])", r"(?<!్)కండి(?![ఀ-౿])|వద్దు(?![ఀ-౿])")


def prohibited(text: str) -> bool:
    t = normalise(text)
    return _PROHIBIT.search(_NEG_EXEMPT.sub(" ", t)) is not None


def negated(text: str) -> bool:
    t = normalise(text)
    return _NEG.search(_NEG_EXEMPT.sub(" ", t)) is not None


_ASK_YOU = P(r"^(please )?(can|could|will|would) (you|we|i)\b", r"\b(aap|tum)\b.*\b(sakte|sakti|doge|denge)\b", r"(आप|तुम).*(सकते|सकती|देंगे|दोगे)",
             r"முடியுமா", r"ಬಹುದಾ|ಬಹುದೇ|ತ್ತೀರಾ|ಬಲ್ಲಿರಾ", r"గలరా|తారా(?![ఀ-౿])|వచ్చా(?![ఀ-౿])")
QUESTION = P(
    r"^(what|what's|why|how|who|when|where|which|whose|is|are|was|were|am|do(?! not)|does|did|can|could|should|would|will|has|have|explain|describe|tell me|define|if)\b",
    r"\b(what happens|what will happen|what would happen|what if|how (do|does|did|can|to|many|much|long|far)|why)\b",
    r"\b(kya|kyun|kyon|kyu|kaise|kaisa|kaisi|kaun|kab|kahan|kahaan|kitna|kitne|kitni|batao|bataiye|bata do|agar)\b",
    r"(?<![ऀ-ॿ])(क्या|क्यों|कैसे|कैसा|कैसी|कौन|कब|कहां|कितना|कितने|कितनी|किस|किसने|बताओ|बताइए|बता दो|अगर|यदि)(?![ऀ-ॿ])",
    r"(?<![ಀ-೿])(ಏನ|ಯಾಕೆ|ಏಕೆ|ಹೇಗೆ|ಯಾರ|ಯಾವ|ಎಲ್ಲಿ|ಎಷ್ಟ|ಹೇಳಿ|ಹೇಳು|ತಿಳಿಸಿ|ವಿವರಿಸ)",
    r"(?<![஀-௿])(என்ன|ஏன்|எப்படி|யார்|எப்போது|எங்கே|எங்கு|எத்தனை|எவ்வளவு|எது|எந்த|எதற்கு|எதனால்|சொல்லு|சொல்லுங்கள்|விளக்கு|விளக்குங்கள்)",
    r"(?<![ఀ-౿])(ఏమిటి|ఏమి|ఏంటి|ఏం|ఎందుకు|ఎలా|ఎవరు|ఎవరి|ఎప్పుడు|ఎక్కడ|ఎంత|ఎన్ని|ఏది|ఏ|చెప్పు|చెప్పండి|వివరించు|వివరించండి)(?![ఀ-౿])", r"అంటే ఏ|(?<![ఀ-౿])ఏమ")
#: "if I close it ..." and reports ("the switch is open because ...") are not requests.
_STATEMENT = P(r"\b(is|are|was|were|because|if|when|so that|isn't|aren't|kyunki|kyonki|isliye|jab|agar)\b", r"(?<!na )(?<!ni )(?<!ne )\b(hai|hain|tha|thi|hota|hoti)\b",
               r"(?<![ऀ-ॿ])(क्योंकि|इसलिए|जब|अगर)(?![ऀ-ॿ])", r"(?<!ना )(?<!नी )(?<!ने )(?<![ऀ-ॿ])(है|हैं|था|थी|होता|होती)(?![ऀ-ॿ])", r"\b(karne|kholne|jodne|dabane|lagane) (se|par)\b", r"(करने|खोलने|जोड़ने|दबाने) (से|पर)",
               r"ಏಕೆಂದರೆ|ಯಾಕೆಂದರೆ|(ದರೆ|ದಾಗ|ತ್ತದೆ|ತ್ತವೆ|ತ್ತಾರೆ|ದರು|ಯಿತು)(?![ಀ-೿])", r"ஏனென்றால்|ஏனெனில்|(னால்|தால்|டால்|ும்போது|ும் போது|கிறது|கின்றன|கிறார்கள்|ந்தது|த்தது|னார்கள்)(?![஀-௿])",
               r"ఎందుకంటే|(ితే|నప్పుడు|తుంది|తాయి|తారు|ారు|ింది)(?![ఀ-౿])")
_WH_START = P(r"^(what|what's|why|how|who|when|where|which|whose|is|are|was|were|am|do(?! not)|does|did|should|has|have|had|if)\b")
#: "show me how the bath was built", "teach me why ...": asked as requests, but they want an answer
_SHOW_HOW = P(r"\b(show|teach|tell) (me|us) (how|why|what|when|where|who|which)\b", r"\b(dikhao|sikhao|batao)\b.*\b(kaise|kyun|kyon)\b|\b(kaise|kyun|kyon)\b.*\b(dikhao|sikhao|batao)\b",
              r"(दिखाओ|दिखाइए|सिखाओ|सिखाइए).*(कैसे|क्यों)|(कैसे|क्यों).*(दिखाओ|दिखाइए|सिखाओ|सिखाइए)", r"(ಹೇಗೆ|ಯಾಕೆ|ಏಕೆ).*(ತೋರಿಸ|ಕಲಿಸ)", r"(எப்படி|ஏன்).*(காட்டு|காண்பி|கற்பி|சொல்லிக்)", r"(ఎలా|ఎందుకు).*(చూపించ|చూపు|నేర్ప)")
#: English commands start with a verb (after polite or ordering words). "The bulb glows when we close it" does not.
_LEAD = P(r"^((please|kindly|now|next|then|first|and|also|okay|ok|so|just|can you|could you|will you|would you|can we|could we|can i|could i|i want you to|i want to|i wanna|i'd like to|i would like to|i need to|we need to|let's|let us|help me|try to|do not|don't|dont|never) )+")
_VERB_FIRST = P(r"^(add|adjust|attach|begin|boil|bring|change|check|choose|clear|close|connect|convert|cool|cover|decrease|delete|demonstrate|detach|disconnect|display|draw|drop|end|enter|evaporate|examine|exit|find|flip|freeze|get|give|go|grab|halt|heat|hide|highlight|hold|hook|increase|"
                r"inspect|join|keep|lay|lead|leave|let|lift|link|look|lower|make|measure|melt|open|pick|place|play|point|press|put|raise|reduce|release|remove|replace|reset|restart|reveal|run|select|set|show|shut|solidify|start|step|stop|study|swing|switch|take|time|turn|undo|unplug|use|vapou?rise|view|warm|wire|zoom|come|see|trace|walk|teach|explore|visit)\b")


#: romanised Hindi puts the verb last ("bahar niklo", "mass 300 gram karo")
_ROMAN_VERB_LAST = P(r"\b(karo|kardo|kar do|kijiye|rakho|rakh do|niklo|nikalo|jao|chalo|dikhao|hatao|jodo|lagao|uthao|banao|badlo|badhao|ghatao|kholo|roko|chalao|dekho|naapo|napo|pighlao|ubalo|jamao|do)$")


def imperative(text: str) -> bool:
    """Is this phrased as a command? Only English word order tells; the other languages are guarded by endings (_STATEMENT)."""
    t = trim(normalise(text))
    if re.search("[ऀ-೿]", t) or detect_language(text)[0] != "en":
        return True
    return _VERB_FIRST.search(_LEAD.sub("", t)) is not None or _ROMAN_VERB_LAST.search(t) is not None


def is_question(text: str) -> bool:
    t = normalise(text)
    if _ASK_YOU.search(t) and not re.search(r"\b(what|why|how)\b", t):
        return False
    return QUESTION.search(t) is not None or text.rstrip().endswith("?")


#: "Hindi mein kya kehte hain?" asks about a language; it does not change it.
_WHAT_IN_LANGUAGE = P(r"\b(kya|kaise) (kehte|bolte|kahte)\b", "(क्या|कैसे) (कहते|बोलते)", "(ಏನು|ಹೇಗೆ|ಏನಂತ)", "(என்ன|எப்படி)", "(ఏమి|ఏమంటారు|ఎలా|ఏమని)")


# ------------------------------------------------------------------------------------------- global commands
STOP = P(r"^(stop|stop (it|talking|speaking)|be quiet|quiet|shush|shh|chup|chup raho|chup ho jao|bas|bas karo|ruko|ruk jao|cancel|enough)$", r"\b(stop|quit) (speaking|talking)\b", r"\bbe quiet\b", r"\bbolna band karo\b",
         r"^(रुको|रुकिए|रुक जाओ|बस|बस करो|चुप|चुप रहो|चुप हो जाओ|स्टॉप|रद्द करो)$", r"बोलना (बंद|रोक)", r"^(ನಿಲ್ಲಿಸು|ನಿಲ್ಲಿಸಿ|ನಿಲ್ಲು|ನಿಲ್ಲಿ|ಸಾಕು|ಸುಮ್ಮನಿರು|ಸುಮ್ಮನಿರಿ|ಸ್ಟಾಪ್|ರದ್ದು ಮಾಡಿ)$", r"ಮಾತ(ು|ನಾಡುವುದನ್ನು) ನಿಲ್ಲಿಸ",
         r"^(நிறுத்து|நிறுத்துங்கள்|போதும்|நில்|அமைதி|அமைதியாக இரு|ஸ்டாப்|ரத்து செய்)$", r"பேச(ுவதை|்சை) நிறுத்து", r"^(ఆపు|ఆపండి|ఆగు|ఆగండి|చాలు|నిశ్శబ్దం|స్టాప్|రద్దు చేయి)$", r"మాట్లాడ(టం|డం) ఆప")
_TOUR_W = W("tour|walkthrough|guided walk|sair|सैर|टूर|यात्रा|ಪ್ರವಾಸ|ಸುತ್ತಾಟ|ಟೂರ್|சுற்றுப்பயண|பயண|டூர்|டூரை|పర్యటన|టూర్|యాత్ర")
PAUSE_TOUR = P(r"^pause\b", r"\bpause (the |this )?(tour|walkthrough|guide|walk)\b", r"\b(tour|walkthrough|sair) (ko )?(roko|rok do|rokiye|pause karo)\b", r"\bpause kar", r"\bhold on\b", r"\bwait here\b", r"\bthoda ruko\b",
               r"(टूर|सैर|यात्रा) (को )?(रोको|रोक दो|रोकिए|रोक दीजिए)|थोड़ा रुको|पॉज", r"(ಪ್ರವಾಸ|ಸುತ್ತಾಟ|ಟೂರ್)\S* (ನಿಲ್ಲಿಸ|ತಡೆ|ವಿರಾಮ)|ಸ್ವಲ್ಪ ನಿಲ್ಲಿಸ|ವಿರಾಮ ಕೊಡ|ಪಾಸ್ ಮಾಡ",
               r"(பயண|டூர)\S* (நிறுத்|இடைநிறுத்)|இடைநிறுத்த|கொஞ்சம் நிறுத்த|பாஸ் செய்", r"(పర్యటన|టూర్|యాత్ర)\S* (ఆప|నిలిప|విరామ)|కాసేపు ఆప|పాజ్ చేయ")
FREE = P(r"\b(explore|look around|walk) (on my own|by myself|myself|alone|freely)\b", r"\bfree explore\b", r"\bexplore freely\b", r"\bstop guiding\b", r"\bend the tour\b", r"\b(leave|exit|quit) the tour\b", r"\b(let me|i want to) explore\b$",
         r"\bkhud (se )?(dekh|ghoom)", r"\bakele (ghoom|dekh)", r"खुद (से )?(देख|घूम)|अकेले (घूम|देख)", r"ನಾನೇ (ನೋಡ|ಸುತ್ತ|ಅನ್ವೇಷ)|ಸ್ವತಂತ್ರವಾಗಿ", r"நானே (சுற்ற|பார்|ஆராய)|தனியாக(ச்)? சுற்ற|சுதந்திரமாக", r"నేనే (చూ|తిర|అన్వేష)|స్వేచ్ఛగా|ఒంటరిగా (తిర|చూ)")
RESUME_PAUSED = P(r"\b(resume|unpause)\b", r"\b(tour|sair) phir se (shuru|chalu)\b", r"(सैर|टूर|यात्रा) (फिर से|दोबारा) (शुरू|चालू)", r"(ಪ್ರವಾಸ|ಸುತ್ತಾಟ|ಟೂರ್)\S* (ಮತ್ತೆ|ಪುನಃ) (ಶುರು|ಆರಂಭ|ಪ್ರಾರಂಭ)", r"(பயண|டூர)\S* மீண்டும் தொடங்க", r"(పర్యటన|టూర్)\S* (మళ్లీ|మళ్ళీ|తిరిగి) (మొదలు|ప్రారంభ)")
NEXT = P(r"^(continue|resume|go on|carry on|next|next (one|stop|place)|move on|aage|aage chalo|aage badho|chalo aage|agla|agla stop|agli jagah|keep going)$", r"\b(continue|resume) (the |with the )?(tour|walkthrough)\b", r"\bnext (stop|place)\b",
         r"\b(aage (chalo|badho|chaliye)|agle stop|agli jagah|tour (jaari|jari|continue))\b", r"^(आगे|अगला|अगली जगह|जारी रखो|जारी रखिए|कंटिन्यू)$|आगे (चलो|चलिए|बढ़ो|बढ़िए)|अगल(े|ी) (स्टॉप|जगह|पड़ाव)",
         r"^(ಮುಂದೆ|ಮುಂದಿನದು)$|ಮುಂದುವರಿಸ|ಮುಂದುವರೆಸ|ಮುಂದೆ (ಹೋಗ|ನಡೆ|ಸಾಗ)|ಮುಂದಿನ (ಸ್ಥಳ|ನಿಲ್ದಾಣ|ಜಾಗ)", r"^(அடுத்து|அடுத்தது|தொடர்|தொடரவும்|தொடருங்கள்|தொடரு)$|அடுத்த (இடம்|இடத்|நிறுத்த)|(பயண|டூர)\S* தொடர|மேலே (செல்|போ)|முன்னே (செல்|போ)",
         r"^(తర్వాత|తరువాత|తర్వాతిది|కొనసాగించు|కొనసాగించండి|ముందుకు)$|కొనసాగించ|ముందుకు (వెళ్|పద|సాగ)|(తర్వాతి|తరువాతి) (చోటు|స్థల|ప్రదేశ|స్టాప్)")
TOUR_START = P(r"\b(start|begin|restart)( the| a)?( guided)? (tour|walkthrough|walk)\b", r"^(show me around|guide me|give me a tour|tour|start tour)( please)?$", r"\b(tour|sair) (shuru|chalu|start) kar", r"(सैर|टूर|यात्रा) (शुरू|चालू)",
               r"(ಪ್ರವಾಸ|ಸುತ್ತಾಟ|ಟೂರ್)\S* (ಶುರು|ಆರಂಭ|ಪ್ರಾರಂಭ)", r"(பயண|டூர)\S* (தொடங்க|ஆரம்பி)", r"(పర్యటన|టూర్)\S* (మొదలు|ప్రారంభ)")
PREVIOUS = P(r"\b(previous|last|earlier) (stop|place)\b", r"\bgo back( to the (previous|last) (stop|place))?$", r"^(previous|back)$", r"\bpichhe\b", r"\b(peeche|pichle|pichhle|pichhli|pichhla|pichla) (chalo|jao|stop|jagah)\b", r"^(पीछे|पिछला)$|पीछे (चलो|जाओ|चलिए)|पिछल(े|ी) (स्टॉप|जगह|पड़)",
             r"^ಹಿಂದೆ$|ಹಿಂದಿನ (ಸ್ಥಳ|ನಿಲ್ದಾಣ|ಜಾಗ)|ಹಿಂದೆ (ಹೋಗ|ಸಾಗ)|ಹಿಂದಕ್ಕೆ", r"^(முந்தைய|பின்னால்)$|முந்தைய (இட|நிறுத்த)|பின்னால் (செல்|போ)|முந்தின இட", r"^(వెనక్కి|మునుపటిది)$|(మునుపటి|ముందటి|గత) (చోటు|స్థల|ప్రదేశ|స్టాప్)|వెనక్కి (వెళ్|పద)|వెనకకు")
REPEAT = P(r"\b(repeat|say (that|it) again|once more|again please|come again|phir se (bolo|batao|sunao|kaho)|dobara (bolo|batao|sunao|kaho)|fir se (bolo|batao|sunao))\b", r"^(dobara|phir se|fir se)$",
           r"फिर से (बोलो|बताओ|बोलिए|बताइए|कहो|सुनाओ)|(दोबारा|दुबारा) (बोलो|बताओ|बोलिए|बताइए|कहो|सुनाओ)|दोहराओ|दोहराइए|एक बार (और|फिर)", r"(ಮತ್ತೆ|ಮತ್ತೊಮ್ಮೆ|ಇನ್ನೊಮ್ಮೆ) ಹೇಳ|ಪುನರಾವರ್ತ",
           r"(மீண்டும்|மறுபடியும்|மறுபடி|திரும்ப|இன்னொரு முறை)( ஒரு முறை| ஒருமுறை)? சொல்|திரும்பச் சொல்", r"(మళ్లీ|మళ్ళీ|మరోసారి|ఇంకోసారి|తిరిగి) చెప్ప|రిపీట్")
SLOWER = P(r"\b(slower|slowly|more slowly|slow down|dheere|dhire|aaram se)\b", r"धीरे|आराम से|धीमे", r"ನಿಧಾನ", r"மெதுவா", r"నెమ్మది|నిదాన")
HINT = P(r"\b(hint|clue|help me|i'?m stuck|what (should|do) i do|what now|next step|what next|where should i go|what can i do( here)?|kya karun|kya karu|madad)\b", r"(?<![ऀ-ॿ])(संकेत|हिंट|मदद)(?![ऀ-ॿ])|क्या करूं|क्या करना है",
         r"ಸುಳಿವು|ಸಹಾಯ ಮಾಡ|ಏನು ಮಾಡ(ಲಿ|ಬೇಕು)|ಹಿಂಟ್", r"குறிப்பு|உதவி செய்|உதவுங்கள்|என்ன செய்ய(ட்டும்|ணும்| வேண்டும்)|ஹின்ட்", r"సూచన|సహాయం చేయ|ఏం చేయాలి|ఏమి చేయాలి|హింట్")
INSPECT = P(r"\b(what is this|what's this|explain this|what am i looking at|tell me about this|what is that|inspect (this|it)|ye kya hai|yeh kya hai|isko samjhao|is ke baare|iske baare)\b",
            r"^(यह|ये) क्या है|इसे समझाओ|इसको समझाओ|इसके बारे में बताओ", r"^ಇದು ಏನು|ಇದೇನು|ಇದನ್ನು ವಿವರಿಸ|ಇದರ ಬಗ್ಗೆ ಹೇಳ", r"^இது என்ன|இதை விளக்கு|இதைப் பற்றி(ச்)? சொல்", r"^ఇది ఏమిటి|ఇదేమిటి|ఇది ఏంటి|దీన్ని వివరించ|దీని గురించి చెప్ప")
CLOSE_PANEL = P(r"\b(close|hide|dismiss|shut)( the| this| that)? (panel|window|card|popup|pop-up|box|menu|dialog|info|information)\b", r"^(close (it|this|that)|hide (it|this))$", r"\b(panel|window|card|popup) (ko )?(band|hata|close)",
                r"\b(ise|isko|isse) (band|hata)", r"(पैनल|विंडो|कार्ड|खिड़की) (को )?(बंद|हटा)|^(इसे|इसको) (बंद|हटा)", r"(ಪ್ಯಾನೆಲ್|ಪ್ಯಾನಲ್|ಕಿಟಕಿ|ವಿಂಡೋ|ಕಾರ್ಡ್)\S* (ಮುಚ್ಚ|ಕ್ಲೋಸ್)|^ಇದನ್ನು ಮುಚ್ಚ",
                r"(பேனல|பலகை|சாளர|கார்ட)\S* (மூடு|மூடவும்)|^இதை மூடு", r"(ప్యానెల|ప్యానల|కిటికీ|విండో|కార్డ)\S* (మూ|క్లోజ్)|^దీన్ని మూ")
QUIZ = W("quiz|quiz me|test me|mcq|mcqs|ask me questions|ask me a question|practice questions|question me|check my understanding|quiz lo|test lo|mera test lo|sawaal poochho|sawal pucho|sawal poocho|mujhse sawaal poochho",
         "क्विज|क्विज़|प्रश्नोत्तरी|टेस्ट लो|मेरा टेस्ट|परीक्षा लो|मुझसे सवाल पूछो|मुझसे प्रश्न पूछो", "ಕ್ವಿಜ್|ರಸಪ್ರಶ್ನೆ|ನನ್ನನ್ನು ಪರೀಕ್ಷಿಸ|ನನಗೆ ಪ್ರಶ್ನೆ ಕೇಳ", "வினாடி வினா|வினாடிவினா|க்விஸ்|குயிஸ்|என்னைச் சோதி|என்னிடம் கேள்வி கேள்|என்னைக் கேள்வி கேள்",
         "క్విజ్|నన్ను పరీక్షించ|నన్ను ప్రశ్నలు అడుగు|నన్ను ప్రశ్న")
_QUIZ_NEXT = P(r"\bnext question\b|^(next|continue|go on)$", r"\b(agla|agle) (sawaal|sawal|question)|^(agla|aage|aage chalo)$", r"अगल(ा|े) (सवाल|प्रश्न)|^(आगे|अगला)$|आगे (चलो|बढ़ो)", r"ಮುಂದಿನ ಪ್ರಶ್ನೆ|^ಮುಂದೆ$|ಮುಂದಿನದು", r"அடுத்த கேள்வி|^அடுத்து$|^அடுத்தது$",
               r"(తర్వాతి|తరువాతి|తదుపరి) ప్రశ్న|^తర్వాత$|^తర్వాతిది$")
_QUIZ_FINISH = P(r"\b(finish|end|stop|quit|exit|leave|close) (the |this )?(quiz|test)\b", r"\b(quiz|test) (band|khatam|roko|rok|chhod)", r"(क्विज|प्रश्नोत्तरी|टेस्ट) (बंद|खत्म|समाप्त|रोक)", r"(ಕ್ವಿಜ್|ರಸಪ್ರಶ್ನೆ)\S* (ನಿಲ್ಲಿಸ|ಮುಗಿಸ|ಮುಚ್ಚ)",
                 r"(வினாடி வினா|க்விஸ்|குயிஸ்)\S* (நிறுத்து|முடி)", r"క్విజ్\S* (ఆప|ముగించ)")
_QUIZ_REPEAT = P(r"\brepeat( the| that)? (question|options)\b", r"\bread( me)? (the |that )?(question|options|it)( again)?\b", r"\b(sawaal|sawal|question) (phir se|dobara|repeat)", r"(सवाल|प्रश्न) (फिर से|दोबारा|दोहरा)")
_QUIZ_EXPLAIN = P(r"^explain( the| this| that)?( answer| why| it)?$", r"^why$", r"^(samjhao|samjha do)$", r"^(समझाओ|समझाइए)$", r"^ವಿವರಿಸ", r"^விளக்கு", r"^వివరించ")
_QUIZ_AGAIN = P(r"\b(try|play|start|take|do)( the| this| it)?( quiz)? again\b", r"\b(restart|redo) (the )?quiz\b", r"\bquiz (phir se|dobara)", r"क्विज (फिर से|दोबारा)", r"ಕ್ವಿಜ್ ಮತ್ತೆ|ಮತ್ತೆ ಕ್ವಿಜ್", r"மீண்டும் (க்விஸ்|வினாடி வினா)", r"మళ్ల?ీ క్విజ్")
DISCOVER = P(
    r"\b(i (want|would like|wanna|need) to (learn|know|study|explore|see|visit|go|understand)|i('d| would) like to (learn|see|explore|visit|study|go|understand|know))\b", r"\b(learn|study) about\b",
    r"\b(take me|bring me|show me|teach me|let'?s (learn|explore|go|see|visit|study)|can (we|you|i) (explore|see|visit|go|learn|open)|lead me|guide me)\b",
    # bare verbs only at the start, so an explanation like "the switch is open" is never a navigation request
    r"^(please )?(open|go to|go back to|go inside|visit|explore|start|enter|learn|show)\b",
    r"\b(seekhna|sikhna|seekhni|jaanna|janna|samajhna|padhna|padhao|sikhao|le chalo|le chaliye|dikhao|dikhaiye|dikha do|dikha sakte|chalo|chalte|chalein|le jao|kholo|khol do|ghumao|ghoomna|ghumna|dekhna|jaana|jana)\b",
    r"(?<![ऀ-ॿ])(सीखना|सीखनी|जानना|समझना|पढ़ना|पढ़ाओ|पढ़ाइए|सिखाओ|सिखाइए|दिखाओ|दिखाइए|दिखा दो|ले चलो|ले चलिए|ले जाओ|चलो|चलिए|चलें|चलते|खोलो|खोलिए|घुमाओ|घूमना|देखना|देखनी|जाना|दिखा सकते)(?![ऀ-ॿ])",
    r"ಕಲಿಯ|ಕಲಿಸ|ತೋರಿಸ|ಕರೆದುಕೊಂಡು|ಕರೆದೊಯ್|ತೆರೆಯ|ತೆರೆ(?![ಀ-೿])|ನೋಡಬೇಕು|ನೋಡೋಣ|ನೋಡಲು|ಹೋಗೋಣ|ಹೋಗಬೇಕು|ತಿಳಿಯಬೇಕು|ತಿಳಿದುಕೊಳ್ಳಬೇಕು|ಅನ್ವೇಷಿಸ|ಹೋಗಿ|ಹೋಗು",
    r"கற்றுக்கொள்ள|கற்றுக் கொள்ள|கத்துக்க|கற்க|கற்பி|கற்றுக்கொடு|கற்றுத் தா|சொல்லிக்கொடு|சொல்லிக் கொடு|படிக்க|காட்டு|காண்பி|அழைத்து|கூட்டிட்டு|கூட்டிச்|திற|பார்க்க (வேண்டும்|விரும்பு|ணும்|லாம்)|பார்க்கணும்|பார்க்கலா|போகலா|போக வேண்டும்|போகணும்|செல்லலாம்|செல்ல வேண்டும்|செல்ல விரும்பு|அறிய விரும்பு|தெரிந்துகொள்ள",
    r"నేర్చుకో|నేర్ప|చూపించ|చూపు|చూపండి|తీసుకెళ్|తీసుకువెళ్|తీసుకు వెళ్|తెరువు|తెరవండి|తెరవ|చూడాలి|చూడాలన|చూద్దాం|వెళ్దాం|వెళ్లాలి|వెళ్ళాలి|తెలుసుకోవాలి|తెలుసుకోవాలను|ఓపెన్ చేయ",
    r"\b(kaliyabeku|kaliyalu|torisu|torisi|karedukondu hogu|kathukanum|kathukka|kaattu|kaattunga|kootitu po|nerchukovali|nerchukovaali|chupinchu|chupinchandi|teesukellu|teesukellandi)\b",
)
TOUR = P(r"\b(tour|walkthrough|walk me through|take me through|guide me through|show me around|guided)\b")
TELEPORT = P(r"\b(take me|bring me|jump|teleport|le chalo|le chaliye|le jao|directly|seedha)\b", r"ले चलो|ले चलिए|ले जाओ|सीधे", r"ಕರೆದುಕೊಂಡು|ಕರೆದೊಯ್", r"அழைத்து|கூட்டிட்டு|கூட்டிச்", r"తీసుకెళ్|తీసుకువెళ్|తీసుకు వెళ్")
GREETING = P(r"^(hi|hello|hey|namaste|namaskar|namaskara|vanakkam|namaskaram|good (morning|afternoon|evening))( there| chirag)?$", r"^(नमस्ते|नमस्कार|हैलो|हेलो|ನಮಸ್ಕಾರ|ನಮಸ್ತೆ|ಹಲೋ|வணக்கம்|ஹலோ|నమస్కారం|నమస్తే|హలో)$")


# ------------------------------------------------------------------------------------------- wiring terminals
_PARTS = {
    "battery": W("battery|batteries|बैटरी|बैट्री|ಬ್ಯಾಟರಿ|பேட்டரி|பாட்டரி|మేటరీ|బ్యాటరీ|బ్యాటరి"),
    "bulb": W("bulb|lamp|बल्ब|ಬಲ್ಬ್|ಬಲ್ಬಿ|ಬಲ್ಬನ್|ಬಲ್ಬಿನ|பல்ப்|பல்பு|பல்பை|பல்பி|பல்புக்கு|బల్బ్|బల్బు|బల్బ"),
    "switch": W("switch|स्विच|ಸ್ವಿಚ್|ಸ್ವಿಚ|சுவிட்ச்|சுவிட்ச|ஸ்விட்ச்|ஸ்விட்ச|సుయిచ్|స్విచ్|స్విచ"),
}
_SIDES = {
    "pos": W("positive|plus|pos|dhan|प्लस|पॉजिटिव|पॉज़िटिव|पाजिटिव|धन|धनात्मक|ಪ್ಲಸ್|ಪಾಸಿಟಿವ್|ಧನ|பிளஸ்|பாசிட்டிவ்|நேர்மின்|நேர்|ప్లస్|పాజిటివ్|ధన"),
    "neg": W("negative|minus|neg|rin|माइनस|नेगेटिव|निगेटिव|ऋण|ऋणात्मक|ಮೈನಸ್|ನೆಗೆಟಿವ್|ಋಣ|மைனஸ்|நெகட்டிவ்|எதிர்மின்|எதிர்|మైనస్|నెగెటివ్|నెగటివ్|ఋణ|రుణ"),
    "a": P(W("left|baayan|bayan|baya|baayi|baen|baayen|bayen|बाएं|बायां|बायें|बाईं|बाएँ|बायाँ|लेफ्ट|ಎಡ|ಲೆಫ್ಟ್|இடது|இடப்|லெஃப்ட்|లెఫ్ట్|ఎడమ").pattern, r"(?<=\bbulb )a\b|(?<=\bswitch )a\b|(?<=\bterminal )a\b|\ba(?= terminal\b)(?!.*\b(bulb|switch) [ab]\b)"),
    "b": P(W("right|daayan|dayan|daya|daayi|daen|daayen|dayen|दाएं|दायां|दायें|दाईं|दाएँ|दायाँ|राइट|ರೈಟ್|வலது|வலப்|ரைட்|కుడి|రైట్").pattern, r"(?<![ಀ-೿])ಬಲ(?!್)", r"(?<=\bbulb )b\b|(?<=\bswitch )b\b|(?<=\bterminal )b\b|\bb(?= terminal\b)"),
}
_SEPARATOR = P(r"\b(to|with|and|into|ko|se|aur|from|tak)\b", r"(?<![ऀ-ॿ])(को|से|और|तक)(?![ऀ-ॿ])")
_FOREIGN_PART = P(r"\b(resistor|led|motor|fuse|capacitor|ammeter|voltmeter|buzzer|socket|plug|mains|fan|magnet|ground|earth)\b", r"\b(terminal|bulb|switch|battery|point|end) ([c-hj-z]|[3-9])\b")


def _spans(table: dict[str, re.Pattern], t: str) -> list[tuple[int, int, str]]:
    return sorted((m.start(), m.end(), k) for k, pat in table.items() for m in pat.finditer(t))


def _terminal(part: str, side: str) -> str | None:
    """battery + left, or bulb + positive, is not a terminal: None means "ask"."""
    tid = f"{part}.{side}"
    return tid if tid in TERMINALS else None


def parse_terminals(text: str) -> list[tuple[str, str | None]]:
    """Terminals named in a sentence, in order: (part, terminal id, or None when the end is missing or unclear)."""
    t = normalise(text)
    parts, sides = _spans(_PARTS, t), _spans(_SIDES, t)
    if not parts or len(parts) > 2:
        return []
    if len(parts) == 1:
        part = parts[0][2]
        found = [_terminal(part, s[2]) for s in sides]
        return [(part, x) for x in found] if found and len(found) <= 2 and len(set(found)) == len(found) else [(part, None)]
    p1, p2 = parts
    out: list[str | None] = [None, None]
    if len(sides) == 2:
        straight = [_terminal(p1[2], sides[0][2]), _terminal(p2[2], sides[1][2])]
        crossed = [_terminal(p1[2], sides[1][2]), _terminal(p2[2], sides[0][2])]
        out = straight if all(straight) else crossed if all(crossed) else [straight[0], straight[1]]
    elif len(sides) == 1:
        s = sides[0]
        fits = [i for i, p in enumerate(parts) if _terminal(p[2], s[2])]
        if len(fits) == 1:
            out[fits[0]] = _terminal(parts[fits[0]][2], s[2])
        elif len(fits) == 2:
            owner = None
            if s[0] < p1[0]:
                owner = 0
            elif s[0] > p2[0] or _SEPARATOR.search(t, p1[1], s[0]):
                owner = 1
            elif _SEPARATOR.search(t, s[1], p2[0]) or re.search("[஀-೿]", t):  # kn/ta/te: the side follows its part
                owner = 0
            if owner is not None:
                out[owner] = _terminal(parts[owner][2], s[2])
    return [(p1[2], out[0]), (p2[2], out[1])]


def foreign_part(t: str) -> bool:
    """A part or terminal that is not on this bench ("resistor", "terminal c")."""
    return _FOREIGN_PART.search(t) is not None


def parse_side(text: str) -> str | None:
    """Only a side was said ("left", "plus"): useful when the part was asked about a moment ago."""
    found = {s[2] for s in _spans(_SIDES, normalise(text))}
    return found.pop() if len(found) == 1 else None


# ------------------------------------------------------------------------------------------- controls: words
_DEVB = "(?<![ऀ-ॿ])"
_WIRE = W("wire|wires|taar|cable|wiring|तार|तारों|वायर|ತಂತಿ|ವೈರ್|ವೈರನ್|கம்பி|வயர்|ஒயர்|வயரை|తీగ|వైర్|వైరు|వైరు")
_DISCONNECT = P(r"\b(disconnect|remove|delete|unplug|detach|take (off|out|away)|hatao|hata do|nikalo|nikal do)\b", _DEVB + "(हटाओ|हटा|हटाइए|निकालो|निकाल|डिस्कनेक्ट)", "ತೆಗೆ|ಡಿಸ್ಕನೆಕ್ಟ್|ಬೇರ್ಪಡಿಸ", "அகற்ற|நீக்க|எடுத்துவிடு|எடு(?!த்துக்)|துண்டி|டிஸ்கனெக்ட்|கழற்ற", "తీసివేయ|తీసేయ|తొలగించ|డిస్కనెక్ట్|విడదీయ|తీయి|తీయండి")
_CONNECT = P(r"\b(connect|join|attach|link|hook( up)?|jodo|jod do|jodiye|joro|jodna|wire up)\b", r"\b(add|put|draw|make|run|place|use) (a |one |another |the )?(new )?wire\b", r"\b(wire|taar) (lagao|laga do|jodo)\b", r"\bwire the\b",
             _DEVB + "(जोड़ो|जोड़ दो|जोड़िए|जोड़ें|जोड़ना|जोड़ दीजिए|कनेक्ट)", "(तार|वायर) (लगाओ|लगा)", "(?<![ಀ-೿])(ಜೋಡಿಸ|ಸೇರಿಸ|ಕನೆಕ್ಟ್|ಸಂಪರ್ಕಿಸ|ಸಂಪರ್ಕ ಮಾಡ)", "(?<![஀-௿])(இணை|கனெக்ட்|சேர்த்து|சேர்|பொருத்து)", "(?<![ఀ-౿])(కలప|కలుపు|కనెక్ట్|జత చేయ|జతచేయ|జోడించ)")
_LAST = P(r"\b(last|latest|recent|newest|aakhri|akhri|akhiri|pichhla|pichla)\b", "आखिरी|आख़िरी|अंतिम|पिछला", "ಕೊನೆ|ಕಡೆಯ", "கடைசி", "చివరి")
_BETWEEN = P(r"\b(between|beech|from)\b", "बीच", "ನಡುವ|ಮಧ್ಯ", "இடையே|இடையில்|நடுவில்", "మధ్య")
_UNDO = P(r"\b(undo|take that back|undo karo|wapas lo)\b", "अनडू|वापस लो|वापस लीजिए|पिछला बदलाव", "ಅನ್ಡೂ|ಅಂಡೂ|ಹಿಂದಿನ ಬದಲಾವಣೆ", "அன்டூ|செயல்தவிர்|கடைசி மாற்றத்தை", "అన్డూ|అండూ|చివరి మార్పు")
_RESET = P(r"\breset\b", r"\bstart (over|again|afresh)\b", r"\bclear (the |my )?(bench|circuit|experiment)\b", r"\b(shuru se|phir se shuru|fir se shuru|dobara shuru)\b", "रीसेट|रिसेट|शुरू से|फिर से शुरू|दोबारा शुरू", "ರೀಸೆಟ್|ರಿಸೆಟ್|ಮೊದಲಿಂದ|ಮೊದಲಿನಿಂದ|ಮತ್ತೆ ಶುರು", "ரீசெட்|மீட்டமை|முதலில் இருந்து|முதலிலிருந்து|மீண்டும் தொடங்க", "రీసెట్|మొదటి నుంచి|మొదటి నుండి|మళ్లీ మొదలు|మళ్ళీ మొదలు")
_PICK = P(r"\b(pick up|pick|grab|lift|hold|take(?! (me|off|out|away|it))|uthao|utha lo|uthaiye|pakdo)\b", _DEVB + "(उठाओ|उठा|उठाइए|पकड़ो|लो)(?![ऀ-ॿ])", "ಎತ್ತ|ತೆಗೆದುಕೊ|ಹಿಡಿ", "எடுத்துக்|எடு", "తీసుకో|ఎత్త|పట్టుకో")
_PLACE = P(r"\b(place|put (it|this|the \w+) (down|on)|put down|set (it|this) down|drop (it|this)|rakho|rakh do|rakhiye)\b", _DEVB + "(रखो|रख|रखिए)", "(?<![ಀ-೿])(ಇಡು|ಇಡಿ|ಇರಿಸ)", "(?<![஀-௿])(வை|வைக்க)", "పెట్ట|ఉంచ")
_BENCH = P(r"\b(bench|table|it|this|down|here|mez)\b", "बेंच|मेज|टेबल|इसे|इसको", "ಬೆಂಚ್|ಮೇಜ|ಇದನ್ನು|ಟೇಬಲ್", "பெஞ்ச|மேசை|மேஜை|இதை|டேபிள", "బెంచ|బల్ల|టేబుల్|దీన్ని")
#: "on the bench" and "off the shelf" say where a part is. Their "on" and "off" are not "switch it on".
_WHERE = P(r"\b(on|onto|on to|upon|off|off of)( top of)? (the |my |this |that |your )?((lab|electricity|work|wooden|green) ?)?(bench|workbench|table|desk|shelf|mat|counter|board)\b", r"\bon (it|here|there|top)\b")
_SURFACE = P(r"\b(workbench|bench|table|desk|mez)\b", "बेंच|मेज|टेबल", "ಬೆಂಚ್|ಮೇಜ|ಟೇಬಲ್", "பெஞ்ச|மேசை|மேஜை|டேபிள", "బెంచ|బల్ల|టేబుల్")
#: Verbs that put a part down when a surface is named. "போடு" and "వేయి" also mean "switch on", so the surface decides.
_PUT = P(r"\b(put|place|set|lay|keep|drop|leave|move|rakho|rakh do|rakhiye|rakh|laga do)\b", _DEVB + "(रखो|रख|रखिए|रखें)", "ಇಡು|ಇಡಿ|ಇರಿಸ|ಹಾಕ", "வை|வைக்க|போடு|போடவும்", "పెట్ట|ఉంచ|వేయి|వేయండి")
_DEMO = P(r"\bshow me how( (to (do|connect|wire|build|make)\b.*|it'?s done|it is done|you do it))?$", r"\b(demonstrate|do it for me|give me a demo|show (me )?(a |the )?demo(nstration)?|karke dikhao|kar ke dikhao)\b", "करके दिखाओ|कर के दिखाओ|करके दिखाइए", "ಮಾಡಿ ತೋರಿಸ", "செய்து காட்ட", "చేసి చూపించ")
_STATUS = P(r"\bwhy (is|isn't|does|doesn't|won't|is it|are).*\b(not|n't|isn't|doesn't|won't)\b.*\b(glow|glowing|light|lit|working|on|work)\b", r"\bwhy (isn't|doesn't|won't) the (bulb|light|lamp|circuit)\b", r"\bwhat'?s wrong\b|\bwhat is wrong\b",
            r"\bis (my|the|this) circuit (complete|closed|ok|okay|right|correct|working|finished)\b", r"\b(explain|check|describe) (my |the |this )?circuit$", r"\bcircuit (status|state)\b", r"\bbulb kyu?o?n? nahi\b|\bcircuit (check karo|samjhao|kaisa hai)\b",
            "बल्ब क्यों नहीं|(सर्किट|परिपथ) (समझाओ|जांचो|की जांच|पूरा है)", "ಬಲ್ಬ್ (ಯಾಕೆ|ಏಕೆ) (ಉರಿಯ|ಹೊತ್ತ|ಬೆಳಗ)|ಸರ್ಕ್ಯೂಟ್ (ವಿವರಿಸ|ಪರಿಶೀಲಿಸ)", "பல்ப் ஏன் (எரிய|ஒளிர)|ஏன் பல்ப் (எரிய|ஒளிர)|(சுற்றை|சர்க்யூட்டை) விளக்கு", "బల్బు? ఎందుకు (వెలగ|వెలుగ)|సర్క్యూట్\\S* వివరించ")
_ON = P(r"\bon\b", r"\b(chalu|jalao|jala do|dabao)\b", "ऑन|चालू|दबाओ|दबा दो|जलाओ", "ಆನ್|ಒತ್ತ", "ஆன்|போடு|போடவும்|அழுத்து|இயக்கு", "ఆన్|వేయి|వేయండి|నొక్క")
_OFF = P(r"\boff\b", r"\b(bujhao|bujha do)\b", "ऑफ|बुझा", "ಆಫ್|ಆರಿಸ", "ஆஃப்|ஆப்|அணை", "ఆఫ్|ఆర్పు|ఆర్పండి|ఆపు|ఆపండి")
_CLOSE = P(r"\b(close|shut)\b", "क्लोज", "ಮುಚ್ಚಿ|ಮುಚ್ಚು|ಕ್ಲೋಸ್", "மூடு|மூடவும்|க்ளோஸ்|குளோஸ்|கிளோஸ்", "మూయ|మూసి|మూసే|క్లోజ్")
_OPEN = P(r"\b(open|kholo|khol do|kholiye)\b", "खोलो|खोलिए|खोल दो|ओपन", "ತೆರೆ|ಓಪನ್", "திற|ஓபன்", "తెరువు|తెరవ|తెరిచ|తెరు|ఓపెన్")
_BAND = P(r"\bband\b", _DEVB + "बंद")
_LIGHT = P(_PARTS["bulb"].pattern, r"\blight\b", "लाइट|ಲೈಟ್|லைட்|లైట్")
#: "do", "make", "change", "set"
_SETV = P(r"\b(make|set|change|turn|switch|convert|put|increase|decrease|raise|lower|reduce|adjust|keep|karo|kar do|kijiye|banao|bana do|badlo|badal do|rakho|rakh do|badhao|badha do|ghatao|kam karo|lagao|karna)\b",
          _DEVB + "(करो|कर दो|कीजिए|करिए|कर|बनाओ|बना|बदलो|बदल|रखो|रख|बढ़ाओ|बढ़ा|घटाओ|घटा|करना|लगाओ)", "ಮಾಡ|ಬದಲಾಯಿಸ|ಬದಲಿಸ|ಹೆಚ್ಚಿಸ|ಕಡಿಮೆ|ಇಡಿ|ಇಡು|ಇರಿಸ", "மாற்ற|ஆக்கு|ஆக்கவும்|செய்|அதிகரி|குறை|வை", "మార్చ|చేయ|చెయ్|పెంచ|తగ్గించ|పెట్ట|ఉంచ")
_SHOWV = P(r"\b(show|display|reveal|bring up|view|see|open|turn on|switch on|put on|select|highlight|pick|choose|find|point to|zoom (in )?(to|on)|dikhao|dikhaiye|dikha do|chuno|select karo)\b", "दिखाओ|दिखाइए|दिखा|चुनो|चुनिए|खोलो", "ತೋರಿಸ|ಆರಿಸ|ಆಯ್ಕೆ ಮಾಡ|ತೆರೆ", "காட்டு|காட்டவும்|காண்பி|தேர்ந்தெடு|தேர்வு செய்|திற", "చూపించ|చూపు|చూపండి|ఎంచు|ఎంపిక చేయ|తెరు|తెరవ")
_HIDEV = P(r"\b(hide|close|remove|put away|turn off|switch off|take away|clear|chhupao|chupao|hatao|hata do|band)\b", "छुपाओ|छिपाओ|छुपा|हटाओ|हटा|" + _DEVB + "बंद", "ಮರೆಮಾಡ|ಮುಚ್ಚಿ|ಮುಚ್ಚು|ತೆಗೆ|ಅಡಗಿಸ", "மறை|மூடு|அகற்று|நீக்கு", "దాచ|మూసి|మూయ|తీసివేయ|తీసేయ|తొలగించ")
_STARTV = P(r"\b(start|begin|run|play|bring|turn on|switch on|show|shuru|chalu|chalao|lao)\b", "शुरू|चालू|चलाओ|लाओ|दिखाओ", "ಶುರು|ಆರಂಭ|ಪ್ರಾರಂಭ|ತೋರಿಸ", "தொடங்கு|தொடங்கவும்|ஆரம்பி|காட்டு", "మొదలు|ప్రారంభ|చూపించ")
_STOPV = P(r"\b(stop|end|halt|turn off|switch off|roko|rok do|band)\b", "रोको|रोक|" + _DEVB + "बंद", "ನಿಲ್ಲಿಸ", "நிறுத்து|நிறுத்தவும்", "ఆపు|ఆపండి|ఆప|నిలిప")
#: going somewhere or learning: not a control
_GOING = P(r"\b(take me|bring me|guide me|lead me|go to|walk (me )?to|learn|teach|study|about|le chalo|le chaliye|seekhna|sikhna|baare)\b", "ले चलो|ले चलिए|सीखना|सिखाओ|के बारे", "ಕರೆದುಕೊಂಡು|ಕರೆದೊಯ್|ಕಲಿ|ಬಗ್ಗೆ", "அழைத்து|கூட்டி|கற்|பற்றி", "తీసుకె|తీసుకువె|నేర్|గురించి")
_INSPECTV = P(r"\b(inspect|examine|look at|look closely at|check out|study|jaancho|janch karo|jaanch karo|dhyan se dekho|paas se dekho|inspect karo)\b", "जांचो|जांच करो|जांच कीजिए|ध्यान से देखो|ध्यान से देखिए|पास से देखो|निरीक्षण", "ಪರೀಕ್ಷಿಸ|ಪರಿಶೀಲಿಸ|ಹತ್ತಿರದಿಂದ ನೋಡ|ಗಮನಿಸ", "ஆராய|பரிசோதி|உற்றுப் பார்|கூர்ந்து பார்|ஆய்வு செய்", "పరిశీలించ|పరీక్షించ|దగ్గరగా చూ|గమనించ")

_SOLID = P(r"\b(solid|ice|thos|baraf|barf)\b", "ठोस|बर्फ", "ಘನ|ಮಂಜುಗಡ್ಡೆ|ಐಸ್", "திட|திண்ம|பனிக்கட்டி|ஐஸ்", "ఘన|మంచు|ఐస్")
_LIQUID = P(r"\b(liquid|drav|taral)\b", r"\b(to|into|as|make it) (a )?water\b", r"\bpaani (bana|mein badal)", "द्रव(?!्यमान)|तरल|पानी (बना|में बदल)", "ದ್ರವ|ನೀರಾಗಿ", "திரவ|நீராக", "ద్రవ|నీరుగా|నీటిగా")
_GAS = P(r"\b(gas|steam|vapou?r|gais|bhaap|bhap)\b", "गैस|भाप", "ಅನಿಲ|ಗ್ಯಾಸ್|ಆವಿ|ಹಬೆ", "வாயு|நீராவி|ஆவி|கேஸ்", "వాయు|ఆవిరి|గ్యాస్")
_MELT = P(r"\b(melt|pighlao|pighla do)\b", "पिघलाओ|पिघला", "ಕರಗಿಸ", "உருக்கு|உருக்கவும்", "కరిగించ")
_BOIL = P(r"\b(boil|evaporate|vapou?rise|ubalo|ubal do)\b", "उबालो|उबाल", "ಕುದಿಸ", "கொதிக்க", "మరిగించ|ఉడికించ")
_FREEZE = P(r"\b(freeze|solidify|jamao|jama do)\b", "जमाओ|जमा दो", "ಹೆಪ್ಪುಗಟ್ಟಿಸ", "உறைய", "గడ్డకట్టించ")
_TEMP = P(r"\b(temperature|temp|taapmaan|tapmaan|tapman|degrees?|celsius)\b", "तापमान|डिग्री", "ತಾಪಮಾನ|ಉಷ್ಣ|ಡಿಗ್ರಿ", "வெப்பநிலை|டிகிரி", "ఉష్ణోగ్రత|డిగ్రీ")
_HEAT = P(r"(?:^|\bto )(heat|warm|cool)\b|\b(hotter|colder|warmer|cooler|garam|thanda)\b", "गर्म|गरम|ठंडा", "ಬಿಸಿ ಮಾಡ|ತಂಪ", "சூடா|சூடு|குளிர", "వేడి చేయ|వేడిచేయ|చల్ల")
_LENGTH = P(r"\b(length|long|longer|shorter|lambai|lambaai)\b", "लंबाई|लम्बाई", "ಉದ್ದ", "நீள", "పొడవ")
_MASS = P(r"\b(mass|weight|heavier|lighter|bob|dravyaman|wazan|vajan)\b", "द्रव्यमान|वजन|भार", "ದ್ರವ್ಯರಾಶಿ|ತೂಕ", "நிறை|எடை", "ద్రవ్యరాశి|బరువు")
_PENDULUM = P(r"\b(pendulum|string|swing)\b", "लोलक|पेंडुलम", "ಲೋಲಕ|ಪೆಂಡುಲಮ್", "ஊசல|ஊசலின்|பெண்டுலம்", "లోలక|పెండ్యులం")
_TIME = P(r"\btime (one |a |the |this )?(swing|pendulum|oscillation)", r"\bmeasure (the |one )?(time|period|swing)", r"\bstart (the )?(swing|timer|pendulum|stopwatch)", r"\b(swing|release) (it|the pendulum)\b", r"\b(time|samay) (naapo|napo|nikalo)\b|\bpendulum (chalao|chhodo)\b|\bswing shuru karo\b",
          "समय (नापो|मापो)|(लोलक|पेंडुलम) (चलाओ|छोड़ो)|दोलन का समय", "ಸಮಯ ಅಳೆ|ಲೋಲಕ\\S* (ಬಿಡ|ಆಡಿಸ)", "நேரத்தை அள|ஊசல\\S* (ஆட்டு|விடு)", "సమయం కొల|సమయాన్ని కొల|లోలకాన్ని (ఊప|వదల)")
_CM = P(r"\b(cm|centimet(er|re)s?|centi|sentimeter)\b|\dcm\b", "सेंटीमीटर|सेमी", "ಸೆಂಟಿಮೀಟರ್|ಸೆಂ", "சென்டிமீட்டர்|செமீ", "సెంటీమీటర్|సెం")
_GRAMS = P(r"\b(grams?|gm|g|kg|kilos?|kilograms?)\b|\d(g|gm|kg)\b", "ग्राम|किलो", "ಗ್ರಾಂ", "கிராம்", "గ్రాము|గ్రాముల")
_CELL = {
    "wall": W("cell wall|wall|koshika bhitti|deewar|कोशिका भित्ति|ಕೋಶಭಿತ್ತಿ|ಕೋಶ ಭಿತ್ತಿ|செல் சுவர்|செல்சுவர்|కణ కవచ|కణకవచ"),
    "membrane": W("membrane|cell membrane|jhilli|koshika jhilli|झिल्ली|ಕೋಶ ಪೊರೆ|ಕೋಶಪೊರೆ|செல் சவ்வு|కణ త్వచ|కణత్వచ"),
    "nucleus": W("nucleus|kendrak|केंद्रक|केन्द्रक|न्यूक्लियस|ಕೋಶಕೇಂದ್ರ|ನ್ಯೂಕ್ಲಿಯಸ್|உட்கரு|நியூக்ளியஸ்|కేంద్రక|న్యూక్లియస్"),
    "vacuole": W("vacuole|rasdhani|रसधानी|रिक्तिका|ರಸದಾನಿ|வாக்குவோல்|நுண்குமிழ்|రిక్తిక"),
    "chloroplast": W("chloroplast|chloroplasts|harit lavak|हरितलवक|हरित लवक|क्लोरोप्लास्ट|ಕ್ಲೋರೋಪ್ಲಾಸ್ಟ್|ಹರಿದ್ರೇಣು|பசுங்கணிக|குளோரோபிளாஸ்ட்|హరితరేణువు|క్లోరోప్లాస్ట్"),
    "mitochondrion": W("mitochondrion|mitochondria|माइटोकॉन्ड्रिया|माइटोकांड्रिया|ಮೈಟೊಕಾಂಡ್ರಿಯ|மைட்டோகாண்ட்ரியா|మైటోకాండ్రియా"),
}
_MONSOON = P(r"\b(monsoon|rainy|rain|rains|barish|baarish|barsaat)\b", "मानसून|बारिश|बरसात|वर्षा", "ಮಳೆ|ಮುಂಗಾರು|ಮಾನ್ಸೂನ್", "மழை|பருவமழை|மான்சூன்", "వర్ష|వాన|రుతుపవన|మాన్సూన్")
_DRY = P(r"\b(dry|summer|sukha|sookha|garmi)\b", "सूखा|सूखे|गर्मी|शुष्क", "ಬೇಸಿಗೆ|ಒಣ", "கோடை|வறண்ட|வறட்சி", "ఎండాకాల|వేసవి|పొడి")
_SEASON = P(r"\b(season|mausam|ritu)\b", "मौसम|ऋतु", "ಋತು|ಕಾಲ", "காலம்|பருவ|கால", "కాలం|ఋతువు|రుతువు")
_PHASES = {"ashoka": W("ashoka|ashoka's|ashokan|brick stupa|अशोक|ಅಶೋಕ|அசோக|அசோகர்|అశోక"), "shunga": W("shunga|sunga|shungas|शुंग|ಶುಂಗ|சுங்க|శుంగ"),
           "satavahana": W("satavahana|satvahana|satavahanas|सातवाहन|ಶಾತವಾಹನ|ಸಾತವಾಹನ|சாதவாகன|శాతవాహన")}
_PHASE = P(r"\b(phase|period|stage|time|stupa|version|daur|gateways?)\b", "काल|चरण|दौर|स्तूप|समय", "ಕಾಲ|ಹಂತ|ಸ್ತೂಪ", "கால|கட்ட|ஸ்தூப", "కాల|దశ|స్తూప")
_COVER = W("cover|covers|drain cover|lid|lids|slab|slabs|dhakkan|ढक्कन|ಮುಚ್ಚಳ|மூடியை|மூடி|మూత")
_LIFT = P(r"\b(lift|open|remove|raise|take off|uthao|utha do|hatao|hata do|kholo|khol do)\b", "उठाओ|उठा|हटाओ|हटा|खोलो", "ಎತ್ತ|ತೆರೆ|ತೆಗೆ", "தூக்கு|தூக்கவும்|திற|அகற்று|எடு", "ఎత్త|తెర|తెరు|తీయ|తీసివేయ|తీసేయ")
_PUTBACK = P(r"\b(put|replace|close|back|cover (it|the drain)|shut|lagao|laga do|wapas|band|rakho|rakh do)\b", "लगाओ|लगा|रखो|रख|वापस|" + _DEVB + "बंद", "ಮುಚ್ಚಿ(?!ರ)|ಮುಚ್ಚು|ಇಡ|ಹಾಕ|ಮರಳಿ", "மூடு|மூடவும்|வை|போடு|மீண்டும்", "మూయ|మూసి|పెట్ట|తిరిగి|వేయ")
_PLAN = P(r"\b(plan|city plan|map|model|overview|naksha|nakshe)\b", "नक्शा|नक्शे|योजना|मॉडल|प्लान", "ನಕ್ಷೆ|ಯೋಜನೆ|ಮಾದರಿ|ಪ್ಲಾನ್", "வரைபட|திட்ட|மாதிரி|மாதிரியை|பிளான்", "పటం|పటాన్ని|మ్యాప్|ప్రణాళిక|నమూనా|ప్లాన్")
_TODAY = P(r"\b(today|present|present day|modern|aaj|abhi|now|nowadays)\b", _DEVB + "(आज|अभी|वर्तमान)", "ಇಂದು|ಇಂದಿನ|ಈಗಿನ", "இன்று|இன்றைய|தற்போது|தற்போதைய", "ఈరోజు|నేడు|నేటి|ఈనాటి|ప్రస్తుత")
_OLDK = P(r"\b(old kingdom|ancient|long ago|original|past|back then|in the past|purana|puraana|prachin|pracheen)\b", "पुराना|पुराने|प्राचीन|पुराने राज्य", "ಪ್ರಾಚೀನ|ಹಳೆಯ|ಹಿಂದಿನ ಕಾಲ", "பழைய|பண்டைய|பழங்கால", "ప్రాచీన|పాత|పూర్వ")
_PYRAMID = P(r"\bpyramids?\b", "पिरामिड", "ಪಿರಮಿಡ್|ಪಿರಮಿಡ್ಡ", "பிரமிட|பிரமிடு", "పిరమిడ్")
_ENTER = P(r"\b(enter|go in|go inside|step inside|get inside|let me in|andar jao|andar chalo|andar jaana|andar chaliye)\b", "अंदर (जाओ|चलो|चलिए|जाना)|प्रवेश", "ಒಳಗೆ ಹೋಗ|ಪ್ರವೇಶ", "உள்ளே (போ|செல்|நுழை)|நுழை", "లోపలికి (వెళ్|పద|పో)|ప్రవేశించ")
_SECTION = P(r"\b(section|section map|cross[- ]section|map|diagram|naksha)\b", "नक्शा|नक्शे|सेक्शन|अनुभाग", "ನಕ್ಷೆ|ಸೆಕ್ಷನ್|ಅಡ್ಡಕೊಯ್ತ", "வரைபட|குறுக்குவெட்டு|செக்ஷன்", "మ్యాప్|పటం|పటాన్ని|సెక్షన్")
_VOIDS = P(r"\b(voids?|cavity|cavities|detected spaces?|hidden spaces?|khali jagah)\b", "रिक्त|खाली जगह|वॉइड", "ಖಾಲಿ ಜಾಗ|ವಾಯ್ಡ್", "வெற்றிட", "ఖాళీ ప్రదేశ|శూన్య")
_EXIT = P(r"\b(exit|leave|go out|get out|go outside|come out|take me (out|outside)|bahar (niklo|nikalo|jao|chalo|le chalo|jaana))\b", "बाहर (निकलो|निकालो|जाओ|चलो|चलिए|ले चलो|जाना)", "ಹೊರಗೆ (ಹೋಗ|ಬನ್ನಿ|ಕರೆದು)|ಹೊರಬ", "வெளியே (போ|செல்|வா|அழைத்து)|வெளியேறு", "బయటకు|బయటికి")
_NILE = {"akhet": W("akhet|flood|flooding|inundation|flood season|baadh|बाढ़|अखेत|ಪ್ರವಾಹ|வெள்ள|வெள்ளப்|వరద"), "peret": W("peret|growing|sowing|planting|winter|growing season|buai|boai|ugane|बुआई|बोआई|उगने|पेरेत|ಬಿತ್ತನೆ|ಬೆಳೆಯುವ|விதைப்பு|வளரும்|விதைக்கும்|విత్తన|పెరిగే|విత్తే"),
         "shemu": W("shemu|harvest|harvesting|harvest season|katai|kataai|fasal|कटाई|शेमु|ಕೊಯ್ಲು|அறுவடை|పంట కోత|కోత")}
_LAYER_W = P(r"\b(layer|layers|lines?|overlay|parat)\b", "परत|लेयर", "ಪದರ|ಲೇಯರ್", "அடுக்க|லேயர்", "పొర|లేయర్")
_LAYERS = {
    "borders": W("border|borders|country borders|boundaries|boundary|seema|seemayen|सीमा|सीमाएं|बॉर्डर|ಗಡಿ|எல்லை|సరిహద్దు"), "continents": W("continent|continents|mahadweep|महाद्वीप|ಖಂಡ|கண்ட|ఖండ"),
    "rivers": W("rivers|river layer|rivers layer|river lines|nadiyan|nadiyaan|नदियां|नदियाँ|नदियों|ನದಿಗಳ|நதிகள|ஆறுகள|నదుల"), "regions": W("regions|region layer|physical regions|kshetra|क्षेत्र|ಪ್ರದೇಶಗಳ|பகுதிகள|ప్రాంతాల"),
    "monsoon": W("monsoon|monsoon winds|wind|winds|rain layer|rain|monsoon layer|मानसून|हवाएं|ಮುಂಗಾರು|ಮಾನ್ಸೂನ್|பருவமழை|பருவக்காற்று|రుతుపవన"), "graticule": W("graticule|grid|grid lines|latitude|longitude|latitudes|longitudes|अक्षांश|देशांतर|ಅಕ್ಷಾಂಶ|ರೇಖಾಂಶ|அட்சரேகை|தீர்க்கரேகை|అక్షాంశ|రేఖాంశ"),
}
_REGIONS = {
    "himalayas": W("himalaya|himalayas|himalay|हिमालय|ಹಿಮಾಲಯ|இமயமலை|இமய|హిమాలయ"), "plains": W("plains|northern plains|plain|maidan|मैदान|ಬಯಲು|சமவெளி|మైదాన"), "thar": W("thar|thar desert|थार|ಥಾರ್|தார்|థార్"),
    "deccan": W("deccan|deccan plateau|dakkan|दक्कन|दक्षिण का पठार|ದಖನ್|ಡೆಕ್ಕನ್|தக்காண|దక్కన్"), "western-ghats": W("western ghats|western ghat|pashchimi ghat|पश्चिमी घाट|ಪಶ್ಚಿಮ ಘಟ್ಟ|மேற்குத் தொடர்ச்சி|மேற்கு தொடர்ச்சி|పశ్చిమ కనుమ"),
    "eastern-ghats": W("eastern ghats|eastern ghat|poorvi ghat|पूर्वी घाट|ಪೂರ್ವ ಘಟ್ಟ|கிழக்குத் தொடர்ச்சி|கிழக்கு தொடர்ச்சி|తూర్పు కనుమ"),
}
_RIVERS = {
    "ganga": W("ganga|ganges|गंगा|ಗಂಗಾ|கங்கை|గంగా|గంగ"), "yamuna": W("yamuna|jamuna|यमुना|ಯಮುನಾ|யமுனை|యమునా|యమున"), "brahmaputra": W("brahmaputra|ब्रह्मपुत्र|ಬ್ರಹ್ಮಪುತ್ರ|பிரம்மபுத்திரா|బ్రహ్మపుత్ర"), "indus": W("indus|indus river|sindhu|सिंधु|ಸಿಂಧೂ|சிந்து|సింధు"),
    "narmada": W("narmada|नर्मदा|ನರ್ಮದಾ|நர்மதா|నర్మద"), "krishna": W("krishna|कृष्णा|ಕೃಷ್ಣಾ|கிருஷ்ணா|కృష్ణా|కృష్ణ"), "nile": W("nile|नील|ನೈಲ್|நைல்|నైలు"), "amazon": W("amazon|अमेज़न|ಅಮೆಜಾನ್|அமேசான்|అమెజాన్"), "yangtze": W("yangtze|yangtse|यांग्त्ज़ी"),
    "mississippi": W("mississippi|मिसिसिपी"), "congo": W("congo|कांगो"), "danube": W("danube|डेन्यूब"), "volga": W("volga|वोल्गा"), "mekong": W("mekong|मेकांग"), "niger": W("niger|नाइजर"), "murray": W("murray|मरे"), "parana": W("parana|पराना"), "huang-he": W("huang he|huang-he|hwang ho|yellow river|पीली नदी|ह्वांग"),
}
_SOURCE = P(r"\b(source|origin|starts?|begins?|beginning|gaumukh|gangotri|udgam|shuruaat)\b", "उद्गम|शुरुआत|स्रोत", "ಉಗಮ|ಮೂಲ", "பிறப்பிட|தொடக்க|மூல", "మూలం|జన్మస్థాన|పుట్టిన")
_MOUTH = P(r"\b(mouth|end|ends|delta|sea|sundarbans|muhana)\b", "मुहाना|मुहाने|डेल्टा", "ಮುಖಜ|ಸಮುದ್ರ|ಡೆಲ್ಟಾ", "முகத்துவார|கழிமுக|டெல்டா", "ముఖద్వార|డెల్టా")
_TERRAIN = P(r"\b(terrain|relief|3d|elevation|height|heights|unchai|oonchai)\b", "भू-भाग|भूभाग|ऊंचाई|धरातल|टेरेन", "ಭೂಪ್ರದೇಶ|ಎತ್ತರ", "நிலப்பரப்பு|உயரம்|உயர", "భూభాగ|ఎత్తు")
_PROFILE = P(r"\b(profile|cross[- ]section)\b", "प्रोफाइल", "ಪ್ರೊಫೈಲ್", "புரொஃபைல்|சுயவிவர", "ప్రొఫైల్")
_GLOBE = P(r"\b(globe|gola)\b", "ग्लोब", "ಗ್ಲೋಬ್|ಭೂಗೋಳ", "கோள|பூகோள|உருண்டை", "గ్లోబ్|భూగోళ")
_MAP = P(r"\b(map|flat map|naksha|nakshe)\b", "नक्शा|नक्शे|मानचित्र", "ನಕ್ಷೆ", "வரைபட", "పటం|పటాన్ని|మ్యాప్")
_INDIA = P(r"\b(india|bharat)\b", "भारत", "ಭಾರತ", "இந்திய|இந்தியா", "భారత|ఇండియా")
_GHATS = P(r"\b(ghats?|western ghats?)\b", "घाट", "ಘಟ್ಟ", "தொடர்ச்சி", "కనుమ")

_OBJECTS: dict[str, tuple[str, dict[str, re.Pattern]]] = {
    "mohenjo-daro": ("mohenjo.inspect", {
        "drain": W("drain|drains|drainage|nali|naali|नाली|ಚರಂಡಿ|வடிகால்|కాలువ|మురుగు"), "well": W("well|kuan|kuaan|कुआं|कुएं|कुआँ|ಬಾವಿ|கிணறு|கிணற்ற|బావి"), "house": W("house|courtyard|ghar|makaan|घर|मकान|ಮನೆ|வீடு|வீட்ட|ఇల్లు|ఇంటి"),
        "seal": W("seal|seals|muhar|mohar|मुहर|मुहरें|ಮುದ್ರೆ|முத்திரை|ముద్ర"), "weights": W("weights|weight|baat|बाट|ತೂಕ|எடைக்க|தூக்க|తూనికరా|తూకపు"), "beads": W("beads|bead|manke|मनके|ಮಣಿ|மணிக|மணிகள|పూస"),
        "pottery": W("pottery|pot|pots|bartan|बर्तन|मिट्टी के बर्तन|ಮಡಕೆ|மண்பாண்ட|పాత్ర|మట్టిపాత్ర|కుండ"), "citadel": W("citadel|mound|western mound|kila|टीला|ಕೋಟೆ|கோட்டை|కోట"), "bath": W("great bath|bath|snanagar|स्नानागार|ಸ್ನಾನಗೃಹ|குளியல்|స్నాన"),
        "granary": W("granary|great hall|annagar|अन्नागार|ಕಣಜ|களஞ்சிய|ధాన్యాగార"), "stupa": W("stupa|स्तूप|ಸ್ತೂಪ|ஸ்தூப|స్తూప"), "street": W("street|road|main street|sadak|gali|सड़क|गली|ಬೀದಿ|ರಸ್ತೆ|தெரு|வீதி|వీధి")}),
    "dholavira": ("dholavira.inspect", {
        "ground": W("ground|open ground|stadium|maidan|मैदान|ಮೈದಾನ|மைதான|మైదాన"), "castle": W("castle|citadel|kila|किला|ಕೋಟೆ|கோட்டை|కోట"), "signboard": W("signboard|sign board|sign|signs|inscription|नामपट्ट|साइनबोर्ड|ಫಲಕ|பலகை|బోర్డు"),
        "reservoir": W("reservoir|reservoirs|tank|water tank|jalashay|talab|जलाशय|तालाब|ಜಲಾಶಯ|நீர்த்தேக்க|జలాశయ"), "bailey": W("bailey|बेली|ಬೈಲಿ|பெய்லி|బెయిలీ"), "middle-town": W("middle town|मध्य नगर|ಮಧ್ಯ ನಗರ|நடு நகர|మధ్య పట్టణ"),
        "lower-town": W("lower town|निचला नगर|ಕೆಳ ನಗರ|கீழ் நகர|దిగువ పట్టణ"), "stream": W("stream|mansar|nala|नाला|ಹಳ್ಳ|ತೊರೆ|ஓடை|వాగు"), "dam": W("dam|check dam|bandh|बांध|बाँध|ಅಣೆಕಟ್ಟ|அணை|ఆనకట్ట")}),
    "sanchi": ("sanchi.inspect", {
        "torana-south": W("south gateway|southern gateway|south gate|south torana|dakshini toran|दक्षिणी तोरण|ದಕ್ಷಿಣ ತೋರಣ|தெற்கு தோரண|தெற்குத் தோரண|దక్షిణ తోరణ"), "torana-north": W("north gateway|northern gateway|north gate|north torana|uttari toran|उत्तरी तोरण|ಉತ್ತರ ತೋರಣ|வடக்கு தோரண|வடக்குத் தோரண|ఉత్తర తోరణ"),
        "pillar": W("pillar|ashokan pillar|stambh|स्तंभ|स्तम्भ|ಸ್ತಂಭ|தூண்|தூணை|స్తంభ"), "vedika": W("vedika|railing|railings|वेदिका|ವೇದಿಕಾ|வேதிகா|వేదిక"), "anda": W("anda|dome|अंड|अण्ड|गुंबद|ಅಂಡ|ಗುಮ್ಮಟ|அண்ட|குவிமாட|అండ|గుమ్మట"),
        "medhi": W("medhi|terrace|मेधी|ಮೇಧಿ|மேதி|మేధి"), "harmika": W("harmika|हर्मिका|ಹರ್ಮಿಕಾ|ஹர்மிகா|హర్మిక")}),
    "giza": ("giza.inspect", {
        "khafre": W("khafre|second pyramid|pyramid of khafre|खफ़रे|ಖಫ್ರೆ|காஃப்ரே|ఖఫ్రే"), "menkaure": W("menkaure|third pyramid|pyramid of menkaure|मेनकौर|ಮೆನ್ಕೌರೆ|மென்கௌரே|మెన్కౌరే"), "sphinx": W("sphinx|great sphinx|स्फिंक्स|ಸ್ಫಿಂಕ್ಸ್|ஸ்பிங்க்ஸ்|ஸ்பிங்க்ஸ|స్ఫింక్స్"),
        "causeway": W("causeway|valley temple|temple|मंदिर|ದೇವಾಲಯ|கோயில்|கோவில்|దేవాలయ|గుడి"), "cemeteries": W("cemetery|cemeteries|mastaba|mastabas|tombs|कब्र|मस्तबा|ಸಮಾಧಿ|கல்லறை|సమాధ"), "workers": W("workers|workers' town|workers town|मजदूर|ಕಾರ್ಮಿಕ|தொழிலாளர்|కార్మిక"),
        "great": W("great pyramid|khufu|pyramid of khufu|महान पिरामिड|ಮಹಾ ಪಿರಮಿಡ್|பெரிய பிரமிட|గొప్ప పిరమిడ్|గ్రేట్ పిరమిడ్")}),
    "pyramid-interior": ("pyramid.inspect", {
        "descending": W("descending passage|descending|उतरता|ಇಳಿಯುವ|இறங்கு|దిగే"), "plugs": W("granite plugs|plugs|plug|ग्रेनाइट|ಗ್ರಾನೈಟ್|கிரானைட்|గ్రానైట్"), "tunnel": W("tunnel|visitors' route|visitors route|robbers' tunnel|सुरंग|ಸುರಂಗ|சுரங்க|సొరంగ"),
        "subterranean": W("subterranean chamber|subterranean|underground chamber|भूमिगत|ಭೂಗತ|நிலத்தடி|భూగర్భ"), "ascending": W("ascending passage|ascending|चढ़ता|ಏರುವ|ஏறு|ఎక్కే"), "queens": W("queen's chamber|queens chamber|queen's|queen|रानी|ರಾಣಿ|ராணி|రాణి"),
        "gallery": W("grand gallery|gallery|गैलरी|ಗ್ಯಾಲರಿ|காலரி|గ్యాలరీ"), "ante": W("antechamber|ante chamber|ante|पूर्वकक्ष|ಮುಂಗೋಣೆ|முன்னறை|ముందుగది"), "kings": W("king's chamber|kings chamber|king's|king|राजा|ರಾಜ|ராஜா|மன்னர்|రాజు"), "entrance": W("entrance|original entrance|प्रवेश द्वार|ಪ್ರವೇಶದ್ವಾರ|நுழைவாயில்|ప్రవేశద్వార")}),
}


# ------------------------------------------------------------------------------------------- controls: matching
@dataclass
class ControlMatch:
    """A control a sentence asks for. `missing` names the one argument still needed, so it must not run yet."""

    control_id: str
    value: str | None = None
    params: dict[str, str] = field(default_factory=dict)
    missing: str | None = None
    #: why an argument is missing: "out_of_range" (with `number`), "same_terminal", "unknown_terminal" or None
    problem: str | None = None
    number: float | None = None
    #: the part whose end is not known yet
    part: str | None = None


def _one(table: dict[str, re.Pattern], t: str) -> str | None:
    """The one entry named; when several match, only if one of them contains the others' words ("pyramid of khafre")."""
    hits = [(len(m.group()), k) for k, pat in table.items() if (m := pat.search(t))]
    if not hits:
        return None
    hits.sort(reverse=True)
    if len(hits) > 1 and hits[0][0] == hits[1][0]:
        return None
    return hits[0][1]


def wire(control_id: str, value: str | None, terms: list[tuple[str, str | None]], t: str = "") -> ControlMatch:
    """from, then to. An end that was not said clearly is asked for, never guessed."""
    m = ControlMatch(control_id, value)
    foreign = _FOREIGN_PART.search(t) is not None
    for name, (part, tid) in zip(("from", "to"), terms, strict=False):
        if tid:
            m.params[name] = tid
        elif m.missing is None:
            m.missing, m.part = name, part
    if m.missing is None:
        m.missing = next((n for n in ("from", "to") if n not in m.params), None)
    if m.missing and foreign and not m.part:
        m.problem = "unknown_terminal"
    if m.params.get("from") and m.params.get("from") == m.params.get("to"):
        del m.params["to"]
        m.missing, m.problem = "to", "same_terminal"
    return m


def _convert(control_id: str, text: str, v: float) -> float | None:
    """Units said aloud: metres and millimetres to centimetres, kilograms to grams. Fahrenheit is asked about, not converted."""
    t = normalise(text)
    if control_id == "physics.length":
        if P(r"\b(mm|millimet(er|re)s?)\b|\dmm\b").search(t):
            return v / 10
        if not _CM.search(t) and P(r"(?<!\w)(m|met(er|re)s?)\b|\dm\b", "मीटर", "ಮೀಟರ್", "மீட்டர்", "మీటర్").search(t):
            return v * 100
    if control_id == "physics.mass" and P(r"\b(kg|kgs|kilos?|kilograms?)\b|\dkg\b", "किलो", "ಕಿಲೋ|ಕೆಜಿ", "கிலோ", "కిలో|కేజీ").search(t):
        return v * 1000
    if control_id == "chemistry.temperature" and P(r"\bfahrenheit\b", "फारेनहाइट|फ़ारेनहाइट", r"\bkelvin\b").search(t):
        return None
    return v


def numeric(control_id: str, text: str) -> ControlMatch:
    """A number for a control. None, several, or a relative change ("by 10") leaves the value missing."""
    c = CONTROL_INDEX[control_id]
    t = normalise(text)
    nums = L.parse_numbers(text)
    if len(nums) == 2 and re.search(r"\bfrom\b.*\bto\b", t):
        nums = nums[1:]
    relative = re.search(r"\bby\b", t) or (re.search(r"\b(badhao|badha do|ghatao|kam karo)\b", t) and not re.search(r"\b(tak|par|pe)\b", t)) or \
        (re.search("बढा|घटा|कम कर", t) and not re.search("तक|पर", t))
    if len(nums) != 1 or relative or not c.number:
        return ControlMatch(control_id, missing="value")
    v = _convert(control_id, text, nums[0])
    if v is None:
        return ControlMatch(control_id, missing="value")
    if not c.number[0] <= v <= c.number[1]:
        return ControlMatch(control_id, missing="value", problem="out_of_range", number=v)
    return ControlMatch(control_id, value=f"{v:g}")


def _match_lab(t: str, text: str) -> ControlMatch | None:
    going = _GOING.search(t) is not None
    if _UNDO.search(t) and not _TOUR_W.search(t):
        return ControlMatch("lab.undo")
    if _RESET.search(t) and not _TOUR_W.search(t) and not QUIZ.search(t):
        return ControlMatch("lab.reset")
    has_part = any(p.search(t) for p in _PARTS.values())
    has_wire = _WIRE.search(t) is not None
    terms = parse_terminals(text)
    if _DISCONNECT.search(t) and (has_wire or (has_part and not P("ತೆಗೆದುಕೊ", "எடுத்துக்").search(t) and len(terms) == 2) or re.search("disconnect|unplug|डिस्कनेक्ट|ಡಿಸ್ಕನೆಕ್ಟ್|டிஸ்கனெக்ட்|డిస్కనెక్ట్", t)):
        if _LAST.search(t) and not terms:
            return ControlMatch("lab.disconnect", "last")
        if terms or _BETWEEN.search(t):
            return wire("lab.disconnect", "between", terms, t)
        return ControlMatch("lab.disconnect", missing="value")
    if _CONNECT.search(t) and (has_wire or has_part or len(t.split()) <= 3):
        return wire("lab.connect", None, terms, t)
    # ---- chemistry
    boil, melt, freeze = _BOIL.search(t), _MELT.search(t), _FREEZE.search(t)
    if sum(map(bool, (boil, melt, freeze))) == 1 and not going:
        return ControlMatch("chemistry.state", "gas" if boil else "liquid" if melt else "solid")
    if (_TEMP.search(t) or (_HEAT.search(t) and not _LIGHT.search(t))) and (_SETV.search(t) or _HEAT.search(t)) and not going:
        return numeric("chemistry.temperature", text)
    states = sorted((m.start(), s) for s, pat in (("solid", _SOLID), ("liquid", _LIQUID), ("gas", _GAS)) for m in pat.finditer(t))
    if states and (_SETV.search(t) or _SHOWV.search(t)) and not going and not _CELL["wall"].search(t):
        kinds = list(dict.fromkeys(s for _p, s in states))
        if len(kinds) == 1:
            return ControlMatch("chemistry.state", kinds[0])
        if len(kinds) == 2 and " from " not in t:
            return ControlMatch("chemistry.state", states[-1][1])  # "turn ice into gas", "बर्फ को गैस बनाओ"
        return ControlMatch("chemistry.state", missing="value")
    # ---- physics
    if _TIME.search(t):
        return ControlMatch("physics.time")
    swinging = _PENDULUM.search(t) is not None
    if _LENGTH.search(t) and (_SETV.search(t) or (swinging and L.parse_numbers(text))) and not going:
        return numeric("physics.length", text)
    if _MASS.search(t) and _SETV.search(t) and not going:
        return numeric("physics.mass", text)
    if swinging and _SETV.search(t) and not going and (_CM.search(t) or _GRAMS.search(t)):
        return numeric("physics.length" if _CM.search(t) else "physics.mass", text)
    # ---- biology
    part = _one(_CELL, t)
    if part and (_SHOWV.search(t) or _INSPECTV.search(t) or _SETV.search(t)) and not going:
        return ControlMatch("biology.part", part)
    # ---- switch
    picked = [k for k, p in _PARTS.items() if p.search(t)]
    if len(picked) == 1 and not going and _SURFACE.search(t) and _PUT.search(t) and not _PICK.search(t):
        return ControlMatch("lab.place")
    spot = t
    t = " ".join(_WHERE.sub(" ", t).split())
    has_switch = _PARTS["switch"].search(t) is not None
    on_off = has_switch or _LIGHT.search(t) is not None
    if on_off and not going and (has_switch or not _SHOWV.search(t) or _ON.search(t) or _OFF.search(t)):
        close = bool(_ON.search(t)) or (has_switch and bool(_CLOSE.search(t)))
        opened = bool(_OFF.search(t)) or (has_switch and bool(_OPEN.search(t)))
        # "switch band karo" may mean "close it" or "turn it off": ask
        if _BAND.search(t) and not close and not opened:
            return ControlMatch("lab.switch", missing="value") if has_switch else ControlMatch("lab.switch", "open")
        if close != opened:
            return ControlMatch("lab.switch", "close" if close else "open")
        if (close and opened) or (has_switch and P(r"\b(flip|toggle|press|throw)\b").search(t)):
            return ControlMatch("lab.switch", missing="value")
    t = spot
    if _PICK.search(t) and len(picked) == 1 and not going:
        return ControlMatch("lab.pick", picked[0])
    if _PLACE.search(t) and (_BENCH.search(t) or picked) and not going:
        return ControlMatch("lab.place")
    return None


def _show_hide(control_id: str, t: str) -> ControlMatch | None:
    if _HIDEV.search(t):
        return ControlMatch(control_id, "hide")
    if _SHOWV.search(t) or _ON.search(t):
        return ControlMatch(control_id, "show")
    return None


def _match_inspect(world: str, t: str) -> ControlMatch | None:
    control_id, table = _OBJECTS[world]
    obj = _one(table, t)
    return ControlMatch(control_id, obj) if obj and _INSPECTV.search(t) else None


def _match_mohenjo(t: str, _text: str) -> ControlMatch | None:
    if _COVER.search(t) or P(r"\bcover the drains?\b").search(t):
        if P(r"\b(put|replace|back|wapas|cover the drain)\b", "वापस", "ಮರಳಿ", "மீண்டும்", "తిరిగి").search(t):
            return ControlMatch("mohenjo.drain_covers", "replace")
        if _LIFT.search(t):
            return ControlMatch("mohenjo.drain_covers", "lift")
        if _PUTBACK.search(t):
            return ControlMatch("mohenjo.drain_covers", "replace")
    if _PLAN.search(t) and not _GOING.search(t) and (m := _show_hide("mohenjo.plan", t)):
        return m
    return _match_inspect("mohenjo-daro", t)


def _match_dholavira(t: str, _text: str) -> ControlMatch | None:
    if not _GOING.search(t):
        wet, dry = _MONSOON.search(t), _DRY.search(t)
        if bool(wet) != bool(dry) and (_STARTV.search(t) or _SETV.search(t) or _SHOWV.search(t)):
            return ControlMatch("dholavira.season", "monsoon" if wet else "dry")
        if _SEASON.search(t) and not wet and not dry and _SETV.search(t):
            return ControlMatch("dholavira.season", missing="value")
        if _PLAN.search(t) and (m := _show_hide("dholavira.plan", t)):
            return m
    return _match_inspect("dholavira", t)


def _match_sanchi(t: str, _text: str) -> ControlMatch | None:
    m = _match_inspect("sanchi", t)
    phase = _one(_PHASES, t)
    if phase and P(r"^go to\b.*\b(phase|period)\b").search(t):
        return ControlMatch("sanchi.phase", phase)
    if m or _GOING.search(t):
        return m
    pillar = _OBJECTS["sanchi"][1]["pillar"].search(t)
    if not pillar and phase and (_SETV.search(t) or _SHOWV.search(t)):
        return ControlMatch("sanchi.phase", phase)
    if not phase and P(r"\b(gateways? (added|phase))\b").search(t):
        return ControlMatch("sanchi.phase", "satavahana")
    if not phase and P(r"\b(phase|building phase)\b").search(t) and _SETV.search(t):
        return ControlMatch("sanchi.phase", missing="value")
    return _show_hide("sanchi.plan", t) if _PLAN.search(t) else None


def _match_giza(t: str, _text: str) -> ControlMatch | None:
    if m := _match_inspect("giza", t):
        return m
    if _ENTER.search(t) and (_PYRAMID.search(t) or len(t.split()) <= 3):
        return ControlMatch("giza.enter")
    if not _GOING.search(t) or P(r"^go back to\b").search(t):
        now, old = _TODAY.search(t), _OLDK.search(t)
        if bool(now) != bool(old) and (_SHOWV.search(t) or _SETV.search(t) or P(r"\bgo back to\b").search(t)):
            return ControlMatch("giza.view", "today" if now else "old-kingdom")
    return None


def _match_pyramid(t: str, _text: str) -> ControlMatch | None:
    if _VOIDS.search(t) and (m := _show_hide("pyramid.voids", t)):
        return m
    if _SECTION.search(t) and not _GOING.search(t) and (m := _show_hide("pyramid.section", t)):
        return m
    if _EXIT.search(t) and not _TOUR_W.search(t) and not QUIZ.search(t):
        return ControlMatch("pyramid.exit")
    return _match_inspect("pyramid-interior", t)


def _match_nile(t: str, _text: str) -> ControlMatch | None:
    season = _one(_NILE, t)
    if season and not _GOING.search(t) and (_SETV.search(t) or _SHOWV.search(t) or _STARTV.search(t)):
        return ControlMatch("nile.season", season)
    if _SEASON.search(t) and _SETV.search(t):
        return ControlMatch("nile.season", missing="value")
    return None


def _match_field_monsoon(t: str, _text: str) -> ControlMatch | None:
    if _MONSOON.search(t) and not _GOING.search(t):
        if _STOPV.search(t):
            return ControlMatch("geo.monsoon", "stop")
        if _STARTV.search(t) or P(r"\bmake it rain\b").search(t):
            return ControlMatch("geo.monsoon", "start")
    return None


def _match_geo(t: str, _text: str) -> ControlMatch | None:
    ganga = _RIVERS["ganga"].search(t)
    if ganga and (_SHOWV.search(t) or _GOING.search(t)) and not P(r"\b(learn|about|seekhna|baare)\b", "सीखना|के बारे").search(t):
        source, mouth = _SOURCE.search(t), _MOUTH.search(t)
        if bool(source) != bool(mouth):
            return ControlMatch("geo.ganga_point", "source" if source else "mouth")
    if _GOING.search(t):
        return None
    show, hide, on, off = (p.search(t) for p in (_SHOWV, _HIDEV, _ON, _OFF))
    region = _one(_REGIONS, t)
    if _PROFILE.search(t):
        value = "himalaya-ns" if region == "himalayas" else "ghats-ew" if _GHATS.search(t) else "india-ns" if _INDIA.search(t) else None
        return ControlMatch("geo.profile", value, missing=None if value else "value")
    layer = _one(_LAYERS, t)
    named_layer = _LAYER_W.search(t)
    if (layer or named_layer) and (show or hide or on or off):
        value = "off" if (hide or off) else "on"
        if layer:
            return ControlMatch("geo.layer", value, {"layer": layer})
        return ControlMatch("geo.layer", value, missing="layer")
    river = _one(_RIVERS, t)
    if river and (show or _SETV.search(t)) and not hide:
        return ControlMatch("geo.river", river)
    if _TERRAIN.search(t) and (show or _SETV.search(t)) and not hide:
        area = "himalaya" if region == "himalayas" else "western-ghats" if region == "western-ghats" else "india" if _INDIA.search(t) and not region else None
        return ControlMatch("geo.terrain", area) if area else None if region else ControlMatch("geo.view", "terrain")
    if region and show and not hide:
        return ControlMatch("geo.region", region)
    if show or _SETV.search(t):
        if _GLOBE.search(t):
            return ControlMatch("geo.view", "globe")
        if _MAP.search(t):
            return ControlMatch("geo.view", "map")
    return None


_MATCHERS = {"science-lab": _match_lab, "mohenjo-daro": _match_mohenjo, "dholavira": _match_dholavira, "sanchi": _match_sanchi, "giza": _match_giza, "pyramid-interior": _match_pyramid,
             "egypt-nile": _match_nile, "field-monsoon": _match_field_monsoon, "geo-explorer": _match_geo}


def match_control(text: str, world_id: str | None) -> ControlMatch | None:
    """The control this sentence asks for in one world. Negation and questions are the caller's job."""
    matcher = _MATCHERS.get(world_id or "")
    return matcher(trim(normalise(text)), text) if matcher else None


def fill_value(control_id: str, text: str) -> ControlMatch | None:
    """An answer to "which one?" or "how much?" for a control that was waiting for it."""
    c = CONTROL_INDEX[control_id]
    t = normalise(text)
    if c.number:
        return numeric(control_id, text) if L.parse_numbers(text) else None
    tables: dict[str, dict[str, re.Pattern]] = {
        "lab.switch": {"close": P(_CLOSE.pattern, _ON.pattern), "open": P(_OPEN.pattern, _OFF.pattern)},
        "lab.disconnect": {"last": _LAST, "between": _BETWEEN}, "chemistry.state": {"solid": _SOLID, "liquid": P(_LIQUID.pattern, r"^(water|paani)$", "पानी|ನೀರು|தண்ணீர்|నీరు"), "gas": _GAS},
        "dholavira.season": {"monsoon": _MONSOON, "dry": _DRY}, "sanchi.phase": _PHASES, "nile.season": _NILE,
        "geo.profile": {"himalaya-ns": _REGIONS["himalayas"], "ghats-ew": _GHATS, "india-ns": _INDIA},
    }
    table = tables.get(control_id) or {v: W(v.replace("-", " "), v) for v in c.values}
    hits = [v for v, pat in table.items() if pat.search(t)]
    return ControlMatch(control_id, hits[0]) if len(hits) == 1 else None


def fill_layer(text: str) -> str | None:
    return _one(_LAYERS, normalise(text))


# ------------------------------------------------------------------------------------------- quiz answers
_LETTERS = {"a": 0, "b": 1, "c": 2, "d": 3, "e": 4, "f": 5, "ए": 0, "बी": 1, "सी": 2, "डी": 3, "ई": 4, "एफ": 5, "ಎ": 0, "ಬಿ": 1, "ಸಿ": 2, "ಡಿ": 3, "ಇ": 4, "ಎಫ್": 5,
            "ஏ": 0, "பி": 1, "சி": 2, "டி": 3, "இ": 4, "எஃப்": 5, "ఎ": 0, "ఏ": 0, "బి": 1, "సి": 2, "డి": 3, "ఇ": 4, "ఎఫ్": 5}
#: spelled-out letters are only trusted after the word "option"
_SPOKEN_LETTERS = {"ay": 0, "bee": 1, "be": 1, "see": 2, "sea": 2, "cee": 2, "dee": 3}
_ORDINALS = tuple(P(*alts) for alts in (
    (r"\b(first|1st|pehla|pehli|pahla|pahli|pehle|one|ek)\b", _DEVB + "(पहला|पहली|पहले|एक)(?![ऀ-ॿ])", "ಮೊದಲ|ಒಂದನೆ|ಒಂದನೇ", "முதல்|முதலாவது|ஒன்றாவது", "మొదటి|ఒకటో|ఒకటవ"),
    (r"\b(second|2nd|doosra|doosri|dusra|dusri|two)\b", _DEVB + "(दूसरा|दूसरी|दूसरे|दो)(?![ऀ-ॿ])", "ಎರಡನೆ|ಎರಡನೇ", "இரண்டாவது|இரண்டாம்|ரெண்டாவது", "రెండవ|రెండో"),
    (r"\b(third|3rd|teesra|teesri|tisra|tisri|three|teen)\b", _DEVB + "(तीसरा|तीसरी|तीसरे|तीन)(?![ऀ-ॿ])", "ಮೂರನೆ|ಮೂರನೇ", "மூன்றாவது|மூன்றாம்|மூணாவது", "మూడవ|మూడో"),
    (r"\b(fourth|4th|chautha|chauthi|four|chaar|char)\b", _DEVB + "(चौथा|चौथी|चौथे|चार)(?![ऀ-ॿ])", "ನಾಲ್ಕನೆ|ನಾಲ್ಕನೇ", "நான்காவது|நாலாவது|நான்காம்", "నాలుగవ|నాలుగో"),
    (r"\b(fifth|5th|paanchva|five)\b", "पांचवां|पांचवा", "ಐದನೆ|ಐದನೇ", "ஐந்தாவது", "ఐదవ|ఐదో"), (r"\b(sixth|6th|chhatha|six)\b", "छठा", "ಆರನೆ|ಆರನೇ", "ஆறாவது", "ఆరవ|ఆరో")))
_LAST_OPTION = P(r"\b(last|aakhri|akhri|aakhiri)\b", "आखिरी|अंतिम", "ಕೊನೆಯ", "கடைசி", "చివరి")
_OPTION_WORD = P(r"\b(option|choice|letter|number|answer)\b", "विकल्प|ऑप्शन|नंबर", "ಆಯ್ಕೆ|ಆಪ್ಷನ್", "விருப்பம்|ஆப்ஷன்|எண்", "ఎంపిక|ఆప్షన్|నంబర్")
_FILLER = P(r"\b(i (think|guess|choose|pick|select|say)( it's| it is| that)?|my answer is|the answer is|answer is|answer|it's|it is|its|is it|choose|select|pick|go with|i'll go with|option|choice|letter|number|the|one|final|please|mera jawab|jawab|sahi jawab|hai|wala|wali|waala|lagta hai|mujhe|maybe|probably|no|am|going with)\b",
            _DEVB + "(मेरा जवाब|मेरा उत्तर|जवाब|उत्तर|सही|है|वाला|वाली|विकल्प|ऑप्शन|नंबर|मुझे लगता|का|की)(?![ऀ-ॿ])", "ನನ್ನ ಉತ್ತರ|ಉತ್ತರ|ಆಯ್ಕೆಯು|ಆಯ್ಕೆ|ಆಪ್ಷನ್", "என் பதில்|எனது பதில்|பதில்|விருப்பம்|ஆப்ஷன்", "నా సమాధానం|నా జవాబు|సమాధానం|జవాబు|ఎంపిక|ఆప్షన్")
_OR_WORD = P(r"\b(or|ya|and|aur)\b", _DEVB + "(या|और)(?![ऀ-ॿ])", "ಅಥವಾ", "அல்லது", "లేదా")
_IS_IT = P(r"^(is it|is that|could it be|kya)\b", "^क्या", "^ఇది", "ತಾನೆ$", "தானா$")
_TEXT_STOP = set("a an the of in on at to for and or is are it was were by with from that this be as".split())


@dataclass
class OptionMatch:
    index: int | None = None
    ambiguous: bool = False
    #: "is it B?": the learner is asking, so confirm before submitting
    asked: bool = False


def parse_option(text: str, options: list[str]) -> OptionMatch | None:
    """Which displayed option was said: a letter, its position, or its words. None when the sentence is not an answer."""
    t = trim(normalise(text))
    norm = [normalise(o) for o in options]
    n = len(options)
    if not t or not n:
        return None
    if t in norm:
        return OptionMatch(norm.index(t))
    if negated(text):
        return OptionMatch(ambiguous=True) if _OPTION_WORD.search(t) or len(t.split()) <= 3 else None
    core = re.sub(r"\s+", " ", _FILLER.sub(" ", t)).strip()
    toks = core.split()
    asked = _IS_IT.search(t) is not None
    if core in norm:
        return OptionMatch(norm.index(core), asked=asked)
    if not asked and is_question(text):
        return None
    letters = {_LETTERS[w] for w in toks if w in _LETTERS}
    if len(toks) == 1 and _OPTION_WORD.search(t) and toks[0] in _SPOKEN_LETTERS:
        return OptionMatch(_SPOKEN_LETTERS[toks[0]], asked=asked) if _SPOKEN_LETTERS[toks[0]] < n else OptionMatch(ambiguous=True)
    plain = [w for w in toks if w not in _LETTERS and not _OR_WORD.search(w)]
    if letters and (not plain or (_OPTION_WORD.search(t) and len(plain) <= 2 and toks[0] in _LETTERS)):
        if len(letters) > 1:
            return OptionMatch(ambiguous=True)
        i = letters.pop()
        return OptionMatch(i, asked=asked) if i < n else OptionMatch(ambiguous=True)
    found: set[int] = {i for i, o in enumerate(norm) if len(o) >= 2 and re.search(phrase_pattern(o), t)}
    if len(found) > 1:  # one option's text inside another's: the longest one was said
        longest = max(found, key=lambda i: len(norm[i]))
        found = {i for i in found if norm[i] not in norm[longest] or i == longest}
    if not found:
        said = [w for w in toks if w not in _TEXT_STOP]
        if said:
            def has(w: str, o: str) -> bool:
                return any(w == x or (len(w) >= 4 and len(x) >= 4 and (x.startswith(w) or w.startswith(x))) for x in o.split())

            found = {i for i, o in enumerate(norm) if all(has(w, o) for w in said)}
    said_text = t if n else ""
    digits = {int(w) - 1 for w in toks if w.isdigit() and 1 <= int(w) <= n}
    position = {i for i, pat in enumerate(_ORDINALS) if pat.search(said_text)} - ({0} if re.search(r"\b(the|this|that) one$", t) and not re.search(r"\b(first|number one|option one)\b", t) else set())
    if re.search(r"\b(first|second|third|fourth|fifth|sixth|last) one\b", t) and not re.search(r"\bfirst\b", t):
        position -= {0}
    if _LAST_OPTION.search(t):
        position.add(n - 1)
    if any(i >= n for i in position):
        return OptionMatch(ambiguous=True)
    # a position only counts in a short sentence about options, not inside an explanation
    if len(toks) <= 3 or _OPTION_WORD.search(t):
        found |= position | digits
    if len(found) == 1:
        return OptionMatch(found.pop(), asked=asked)
    return OptionMatch(ambiguous=True) if found else None


# ------------------------------------------------------------------------------------------- classification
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
    control: ControlMatch | None = None
    quiz_control: str | None = None  # next | repeat | hint | explain | finish | again
    #: a request that was understood but refused: "negated", "other_world" or "not_here"
    refused: str | None = None


#: Intents that change something. A negated request never becomes one of these.
COMMANDS = {"CONTROL_EXPERIMENT", "DISCOVER_TOPIC", "START_GUIDED_TOUR", "NAVIGATE_TO_WAYPOINT", "TOUR_CONTROL", "START_QUIZ", "QUIZ_CONTROL", "CLOSE_PANEL", "CHANGE_LANGUAGE"}


def topic_of_world(world_id: str | None) -> Topic | None:
    """The available topic a world belongs to (the default subject of "quiz me")."""
    special = {"geo-explorer": "geography.globe", "egypt-nile": "history.egypt.nile"}
    if world_id in special:
        return TOPIC_INDEX[special[world_id]]
    here = [t for t in TOPICS if t.world_id and t.world_id == world_id and t.status == "available"]
    return here[0] if here else None


def topic_for_control(control_id: str) -> Topic | None:
    special = {"chemistry": "science.particles", "physics": "science.pendulum", "biology": "science.plant_cell"}
    prefix = control_id.split(".")[0]
    return TOPIC_INDEX[special[prefix]] if prefix in special else topic_of_world(CONTROL_INDEX[control_id].world_id)


_SAFE_COMMAND = {normalise(x) for x in ("next|previous|back|pause|resume|stop|repeat|slower|undo|hint|close it|a|b|c|d|option a|option b|option c|option d|quiz me|आगे|पीछे|रुको|बस|ಮುಂದೆ|ಹಿಂದೆ|ನಿಲ್ಲಿಸಿ|அடுத்து|நிறுத்து|తర్వాత|ఆపు|"
                                         "aage|pichhe|ruko|bas|continue|pause the tour|close the switch|open the switch|switch on|switch off").split("|")}


def is_short_command(text: str) -> bool:
    """Exact short words: trusted even when the recogniser was unsure."""
    t = normalise(text)
    return t in _SAFE_COMMAND or _is(t, _YES) or _is(t, _NO) or (len(t.split()) <= 3 and (STOP.search(t) is not None or REPEAT.search(t) is not None))


def classify(text: str, *, world_id: str | None = None, mission_id: str | None = None, available_waypoints: list[str] | None = None,
             available_controls: list[str] | None = None, tour_active: bool = False, inspected_object_id: str | None = None,
             pending_confirmation: bool = False, quiz_open: bool = False) -> Classification:
    t = normalise(text)
    if not t:
        return Classification("UNCLEAR", 0.0)
    if pending_confirmation and is_yes(text):
        return Classification("CONFIRM", 0.95)
    if pending_confirmation and is_no(text):
        return Classification("DECLINE", 0.95)
    c = _classify(text, t, world_id, mission_id, available_waypoints, available_controls, tour_active, quiz_open)
    if (c.intent in COMMANDS and negated(text)) or (c.intent in ("GENERAL_QA", "UNCLEAR", "ANSWER_MISSION") and prohibited(text) and not _WH_START.search(t)):
        return Classification("DECLINE", 0.9, refused="negated")
    return c


def _classify(text: str, t: str, world_id: str | None, mission_id: str | None, available_waypoints: list[str] | None,
              available_controls: list[str] | None, tour_active: bool, quiz_open: bool) -> Classification:
    short = trim(t)
    asks = is_question(text)
    if GREETING.search(short):
        return Classification("GREETING", 0.95)
    if STOP.search(short):
        return Classification("STOP_OR_PAUSE", 0.95, speech_control="stop", tour_control="pause" if tour_active else None)
    if is_yes(text):
        return Classification("CONFIRM", 0.9)
    if is_no(text):
        return Classification("DECLINE", 0.9)
    lang = L.language_command(text)
    if lang and not _WH_START.search(t) and not _STATEMENT.search(t) and (_ASK_YOU.search(t) or not _WHAT_IN_LANGUAGE.search(t)):
        return Classification("CHANGE_LANGUAGE", 0.95, language=lang)
    n = len(short.split())
    # ---- quiz
    if not asks or re.search(r"^(explain|why)\b", t) or quiz_open:
        if _QUIZ_AGAIN.search(short) and (quiz_open or QUIZ.search(t)):
            return Classification("QUIZ_CONTROL", 0.9, quiz_control="again")
        if _QUIZ_FINISH.search(short):
            return Classification("QUIZ_CONTROL", 0.9, quiz_control="finish")
        if quiz_open and n <= 6:
            for pat, name in ((_QUIZ_REPEAT, "repeat"), (REPEAT, "repeat"), (_QUIZ_NEXT, "next"), (_QUIZ_EXPLAIN, "explain"), (HINT, "hint")):
                if pat.search(short):
                    return Classification("QUIZ_CONTROL", 0.9, quiz_control=name)
        elif re.search(r"^next question$", short):
            return Classification("QUIZ_CONTROL", 0.9, quiz_control="next")
    if REPEAT.search(t) and n <= 8 and not SLOWER.search(t):
        return Classification("REPEAT_OR_SLOW", 0.9, speech_control="repeat")
    if SLOWER.search(t) and n <= 8:
        return Classification("REPEAT_OR_SLOW", 0.9, speech_control="slower")
    if QUIZ.search(t) and (not asks or _ASK_YOU.search(t) or re.search(r"^ask me", short) or P("पूछो|ಕೇಳ|கேள்|அடு?గు|అడుగు").search(t)):
        rest = QUIZ.sub(" ", t)
        res = resolve_topic(rest)
        if res.ambiguous:
            return Classification("START_QUIZ", 0.5, options=res.options)
        topic = res.topic or topic_of_world(world_id)
        return Classification("START_QUIZ", res.confidence if res.topic else 0.9, topic=topic)
    # ---- tour
    if not asks:
        if FREE.search(t):
            return Classification("TOUR_CONTROL", 0.9, tour_control="free_explore")
        if RESUME_PAUSED.search(short):
            return Classification("TOUR_CONTROL", 0.9, tour_control="resume")
        if PAUSE_TOUR.search(short) and not match_control(text, world_id):
            return Classification("TOUR_CONTROL", 0.9, tour_control="pause")
        if PREVIOUS.search(short) and not (_UNDO.search(t) or _WIRE.search(t)):
            return Classification("TOUR_CONTROL", 0.85, tour_control="previous")
        if NEXT.search(short):
            # a bare "next" or "continue" never starts a tour by itself
            named = _TOUR_W.search(t) is not None
            return Classification("TOUR_CONTROL", 0.85, tour_control="next" if tour_active or not named else "resume")
        if TOUR_START.search(short):
            return Classification("TOUR_CONTROL", 0.85, tour_control="next" if tour_active else "resume")
    # ---- the circuit, read and shown (nothing changes)
    if world_id == "science-lab":
        for pat, cid in ((_STATUS, "lab.status"), (_DEMO, "lab.demo")):
            if pat.search(short) and (available_controls is None or cid in available_controls):
                return Classification("EXPLAIN_EXPERIMENT" if cid == "lab.status" else "CONTROL_EXPERIMENT", 0.9, control_id=cid, control=ControlMatch(cid))
    discover = DISCOVER.search(t) is not None and not _SHOW_HOW.search(t) and not _WH_START.search(t) and not re.search(r"\bwhat (happens|will happen|would happen)\b|\bwhat if\b", t)
    asks = asks or _SHOW_HOW.search(t) is not None
    # ---- controls of this world
    statement = _STATEMENT.search(t) is not None
    if not (asks and not (discover and _ASK_YOU.search(t))) and not statement and imperative(text):
        m = match_control(text, world_id)
        if m and not (available_controls is not None and m.control_id not in available_controls):
            return Classification("CONTROL_EXPERIMENT", 0.9, control_id=m.control_id, value=m.value, control=m)
        if m:
            return Classification("CONTROL_EXPERIMENT", 0.9, control_id=m.control_id, control=m, refused="not_here")
        if CLOSE_PANEL.search(short):
            return Classification("CLOSE_PANEL", 0.9)
    if INSPECT.search(t):
        return Classification("INSPECT_OBJECT", 0.85)
    if HINT.search(t) and n <= 10:
        return Classification("MISSION_HELP", 0.85)

    wants_tour = TOUR.search(t) is not None
    res = resolve_topic(t)
    # A place inside the current world ("take me to the Great Bath" while in Mohenjo-daro).
    wp = match_waypoint(t, world_id, available_waypoints) if (discover or wants_tour) and world_id and not statement else None
    if wp:
        # ... unless another world was named outright ("take me to the citadel of Dholavira").
        elsewhere = res.topic if res.topic and res.confidence >= ACT and res.topic.world_id != world_id and res.matched not in wp[1] and wp[1] not in res.matched else None
        if not elsewhere:
            return Classification("NAVIGATE_TO_WAYPOINT", 0.9, waypoint_id=wp[0])
    if res.ambiguous:
        return Classification("DISCOVER_TOPIC" if discover else "GENERAL_QA", 0.5, options=res.options)
    learner_statement = mission_id and statement and not re.search(r"\b(take|show|want|teach)\b", t)
    if res.topic and (discover or wants_tour) and not learner_statement:
        # a waypoint of the destination world, e.g. "take me to the Great Bath" from the home page
        target_wp = resolve_waypoint(t, res.topic.world_id)
        if target_wp == res.topic.start_waypoint:
            target_wp = None
        intent = "START_GUIDED_TOUR" if wants_tour else "DISCOVER_TOPIC"
        return Classification(intent, res.confidence, topic=res.topic, waypoint_id=target_wp, wants_tour=wants_tour or discover)
    # A command that exists, but in another world: say so, never run it here.
    if not asks and not statement and imperative(text) and not mission_id_answers(t, mission_id):
        for other in _MATCHERS:
            if other != world_id and (m := match_control(text, other)) and (not m.missing or m.missing in ("from", "to")):
                return Classification("UNCLEAR", 0.9, control_id=m.control_id, refused="other_world")
    if asks or not mission_id:
        return Classification("GENERAL_QA", 0.8 if asks else 0.5, topic=res.topic)
    # In a mission, a statement that is not a command is the learner's explanation.
    return Classification("ANSWER_MISSION", 0.7, topic=res.topic)


def mission_id_answers(t: str, mission_id: str | None) -> bool:
    """Long sentences in a mission are explanations, even when they contain a word like "connect"."""
    return bool(mission_id) and len(t.split()) > 7


assert set(CONTROL_INDEX) == {c.id for c in CONTROLS}  # noqa: S101
