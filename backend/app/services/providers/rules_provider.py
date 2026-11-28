"""Deterministic, keyword-based tutor. Always available; the default provider.

It reads the simulator state supplied by the circuit engine and the student's text,
looks for known misconceptions first, then for evidence of target concepts.
It never says the bulb glows unless the experiment state says bulb_on.
"""
import re

from app.schemas.models import Mission, TutorRequest, TutorResponse
from app.services.providers.base import TutorProvider

# (misconception id, regex patterns, response, follow-up hint)
MISCONCEPTION_RULES: list[tuple[str, list[str], str, str]] = [
    (
        "one_wire_enough",
        [r"\b(?:one|single|a) wire is enough\b", r"\b(?:only|just) (?:one|a single) wire\b", r"\bonly need (?:one|a) wire\b",
         r"\bek (?:hi )?wire (?:kaafi|kafi)", r"\bek wire se (?:hi )?(?:jal|glow)"],
        "The battery provides the push (potential difference), but one wire is not enough. "
        "Current needs a complete path that leaves the battery and comes back to it.",
        "Trace a path from the + terminal all the way back to the - terminal. How many wires does it take?",
    ),
    (
        "current_used_up",
        [r"used up", r"uses up", r"use up", r"consum\w* (?:the |all )?current", r"current (?:is |gets )?(?:lost|finished)",
         r"current (?:khatam|kha (?:jata|leta|jaata)|use ho ja)", r"bulb (?:saara |sara )?current (?:kha|le) (?:leta|jata)"],
        "The bulb transfers electrical energy into light and heat, but the current is not used up. "
        "The same current flows all the way round the loop and back to the battery.",
        "If current were used up, what would happen in the wire after the bulb? Let's trace the complete loop.",
    ),
    (
        "switch_decoration",
        [
            r"switch (?:is|was) (?:only |just )?(?:decoration|decorative|useless|not needed|pointless)",
            r"switch (?:does nothing|doesn't (?:do|matter)|does not (?:do anything|matter))",
            r"don'?t need (?:the|a) switch",
            r"switch (?:ka koi kaam nahi|bekaa?r|faltu|ki zaroorat nahi)",
        ],
        "The switch is not decoration. When it is open it makes a gap in the path, so current cannot flow.",
        "Try opening and closing the switch. What changes in the circuit and in the bulb?",
    ),
    (
        "open_circuit_glows",
        [
            r"glow(?:s)? even (?:if|when|with)",
            r"still glow\w* (?:if|when|with|even)",
            r"(?:disconnect|remove|unplug)\w* .{0,30}(?:still|will) glow",
            r"doesn'?t need (?:a )?(?:complete|closed|full) (?:path|circuit|loop)",
            r"wire (?:nikal|hata).{0,30}(?:bhi|phir bhi) (?:jalega|glow kare)",
        ],
        "A bulb cannot glow when one wire is disconnected, because the circuit becomes open and current stops everywhere in the loop.",
        "Try disconnecting one side and observe what happens. What does that tell you about the path?",
    ),
]

CONCEPT_PATTERNS: dict[str, list[str]] = {
    "closed_circuit": [
        r"complete (?:path|circuit|loop)", r"closed (?:path|circuit|loop)", r"full (?:path|loop|circle|circuit)",
        r"\bloop\b", r"round (?:the|a) (?:circuit|loop)", r"back to the (?:battery|negative|- terminal)",
        r"poora rasta", r"pura rasta", r"band circuit", r"poora loop",
    ],
    "current_flow": [r"\bcurrent\b", r"\belectrons?\b", r"\bcharges?\b", r"\bflows?\b", r"\bflowing\b", r"\bbeh(?:ta|ti)\b", r"\bbahta\b"],
    "switch_role": [
        r"switch .{0,40}(?:open|close|closed|break|gap|on|off)",
        r"(?:open|close|closed|break|gap) .{0,30}switch",
    ],
    "energy_transfer": [r"\benergy\b", r"\bheats?\b", r"\blight energy\b", r"\bfilament\b", r"potential difference", r"\bvoltage\b"],
    "open_circuit": [r"open circuit", r"\bgap\b", r"\bbroken (?:path|circuit|wire)\b", r"not (?:complete|closed)"],
}

CLAIMS_GLOW = re.compile(r"\b(?:glow(?:s|ing)?|lights? up|lit|is on)\b")
NEGATION = re.compile(r"\b(?:not|doesn'?t|does not|won'?t|isn'?t|no|never|stops?)\b")


def _matches(text: str, patterns: list[str]) -> bool:
    return any(re.search(p, text) for p in patterns)


def _state_hint(request: TutorRequest) -> str:
    exp = request.experiment
    if exp.short_circuit:
        return "Right now the battery terminals are joined without passing through the bulb (a short circuit). Remove that wire first."
    if exp.bulb_on:
        return "Try opening the switch and predict what will happen before you click."
    if exp.is_complete and not exp.switch_on:
        return "Your path is complete but the switch is open. Close it and watch the bulb."
    if exp.missing_connections:
        return "The path is not complete yet. Look for a terminal with no wire attached."
    return "Trace the path from the battery's + terminal back to its - terminal."


class RulesTutorProvider(TutorProvider):
    name = "rules"

    async def get_feedback(self, request: TutorRequest, mission: Mission) -> TutorResponse:
        text = " ".join(request.student_explanation.lower().split())
        exp = request.experiment

        if len(text) < 12:
            return TutorResponse(
                message="I'd love to hear your thinking! Tell me what you observed and why you think it happened.",
                understanding="not_yet",
                next_hint=_state_hint(request),
                encourage_retry=True,
            )

        for mis_id, patterns, response, hint in MISCONCEPTION_RULES:
            if _matches(text, patterns):
                return TutorResponse(
                    message=response,
                    understanding="not_yet",
                    misconception=mis_id,
                    identified_concept="closed_circuit",
                    next_hint=hint,
                    encourage_retry=True,
                )

        found = [c for c, pats in CONCEPT_PATTERNS.items() if _matches(text, pats)]
        prefix = ""
        says_glow = bool(CLAIMS_GLOW.search(text)) and not NEGATION.search(text)
        if says_glow and not exp.bulb_on:
            prefix = "You describe the bulb glowing, but in the simulator it is off right now. "

        if "closed_circuit" in found and ("switch_role" in found or "current_flow" in found or "energy_transfer" in found):
            if exp.bulb_on:
                message = (
                    "Clear explanation. The battery, switch, wires and bulb form one complete path, "
                    "so current flows through the bulb's filament and it glows."
                )
            else:
                message = prefix + (
                    "Your reasoning about a complete path is correct. Use it to fix the experiment: "
                    "the bulb only glows when the whole loop is closed."
                )
            if "switch_role" not in found:
                message += " Can you also say what the switch does to that path?"
                return TutorResponse(
                    message=message, understanding="developing", identified_concept="closed_circuit",
                    next_hint="Describe what happens to the path when the switch is opened.", encourage_retry=True,
                )
            return TutorResponse(
                message=message,
                understanding="understood",
                identified_concept="closed_circuit",
                next_hint=_state_hint(request),
                encourage_retry=False,
            )

        if found:
            concept = found[0]
            nudges = {
                "current_flow": "You mention current. Where does it go after it leaves the battery, and does it come back?",
                "switch_role": "Good, you noticed the switch matters. How does the switch change the path for the current?",
                "energy_transfer": "You talk about energy, which is good. What has to be true about the path for energy to reach the bulb?",
                "open_circuit": "You spotted a gap. Can you explain what a complete, closed path needs?",
                "closed_circuit": "You mention a complete path. What role does the switch play in it?",
            }
            return TutorResponse(
                message=prefix + nudges[concept],
                understanding="developing",
                identified_concept=concept,
                next_hint=_state_hint(request),
                encourage_retry=True,
            )

        return TutorResponse(
            message=prefix + "Thanks for explaining. Try using what you can see: where does the current start, which parts does it pass through, and where does it end?",
            understanding="not_yet",
            next_hint=_state_hint(request),
            encourage_retry=True,
        )
