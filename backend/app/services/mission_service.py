"""Electricity mission definitions (single source of truth served at /api/missions)."""
from app.schemas.models import Mission

_MISCONCEPTIONS = [
    {"id": "one_wire_enough", "description": "Thinks a single wire from the battery is enough to light the bulb."},
    {"id": "current_used_up", "description": "Thinks the bulb uses up the current."},
    {"id": "switch_decoration", "description": "Thinks the switch does not affect the circuit."},
    {"id": "open_circuit_glows", "description": "Thinks the bulb can glow with a disconnected wire."},
]

_MISSIONS = [
    {
        "id": "electricity_01",
        "order": 1,
        "title": "Light It Up",
        "objective": "Build a closed circuit with the battery, switch and bulb so the switch controls the bulb.",
        "intro_text": (
            "Welcome to the lab! On the bench you have a battery, a bulb and a switch. "
            "Connect them with wires so that electric current has a complete path, then close the switch."
        ),
        "starting_circuit": {"wires": [], "switch_on": False},
        "success_condition": "bulb_on_with_switch",
        "requires_explanation": True,
        "hints": [
            "Click a metal terminal, then click another terminal to lay a wire between them.",
            "Start at the battery's + terminal. Where should the current go first?",
            "Current must travel out of the battery, through the switch and the bulb, and back to the battery's - terminal.",
            "Every terminal needs exactly one wire in this simple loop. Check which terminal is still empty.",
            "Is the switch lever down? An open switch leaves a gap in the path.",
        ],
        "concepts": ["closed_circuit", "current_flow", "switch_role"],
        "misconceptions": _MISCONCEPTIONS,
        "completion_message": "You built a complete series circuit! The switch now controls the bulb.",
    },
    {
        "id": "electricity_02",
        "order": 2,
        "title": "Find the Fault",
        "objective": "A lab partner wired this circuit but the bulb will not glow. Find the faulty wire and repair it.",
        "intro_text": (
            "Someone has already built most of this circuit and closed the switch, but the bulb stays dark. "
            "Trace the path from + to - and find where it goes wrong."
        ),
        "starting_circuit": {
            "wires": [
                {"from_terminal": "battery.pos", "to_terminal": "switch.a"},
                {"from_terminal": "switch.b", "to_terminal": "bulb.a"},
                {"from_terminal": "bulb.b", "to_terminal": "switch.a"},
            ],
            "switch_on": True,
        },
        "success_condition": "bulb_on_with_switch",
        "requires_explanation": True,
        "hints": [
            "Follow each wire with your finger, starting from the battery's + terminal.",
            "Does any wire ever reach the battery's - terminal?",
            "One wire from the bulb goes back to the switch instead of returning to the battery. Select it and remove it.",
            "Now connect the free bulb terminal to the battery's - terminal.",
        ],
        "concepts": ["closed_circuit", "open_circuit", "current_flow"],
        "misconceptions": _MISCONCEPTIONS,
        "completion_message": "Fault fixed! A circuit only works when the path returns to the battery.",
    },
    {
        "id": "electricity_03",
        "order": 3,
        "title": "Explain the Circuit",
        "objective": "Use the working circuit to explain, in your own words, why the bulb glows and what the switch does.",
        "intro_text": (
            "This circuit already works. Experiment with the switch, observe the bulb, then explain your "
            "reasoning to the lab companion. Speak with Wispr Flow or type your answer."
        ),
        "starting_circuit": {
            "wires": [
                {"from_terminal": "battery.pos", "to_terminal": "switch.a"},
                {"from_terminal": "switch.b", "to_terminal": "bulb.a"},
                {"from_terminal": "bulb.b", "to_terminal": "battery.neg"},
            ],
            "switch_on": True,
        },
        "success_condition": "explanation_understood",
        "requires_explanation": True,
        "hints": [
            "Toggle the switch a few times. What changes, and why?",
            "Use the words 'complete path' or 'closed circuit' in your explanation.",
            "Mention what happens to the path when the switch is opened.",
        ],
        "concepts": ["closed_circuit", "switch_role", "energy_transfer"],
        "misconceptions": _MISCONCEPTIONS,
        "completion_message": "Excellent reasoning! You can explain how a switch controls a closed circuit.",
    },
]

MISSIONS: dict[str, Mission] = {m["id"]: Mission.model_validate(m) for m in _MISSIONS}


def list_missions() -> list[Mission]:
    return sorted(MISSIONS.values(), key=lambda m: m.order)


def get_mission(mission_id: str) -> Mission | None:
    return MISSIONS.get(mission_id)
