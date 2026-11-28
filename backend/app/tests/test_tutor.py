import asyncio

import httpx
import pytest

from app.core.config import Settings
from app.schemas.models import ExperimentState, TutorRequest
from app.services import tutor_service
from app.services.mission_service import get_mission
from app.services.providers.gemini_provider import GeminiTutorProvider
from app.services.providers.rules_provider import RulesTutorProvider

ON = {"is_complete": True, "switch_on": True, "bulb_on": True}
OFF = {"is_complete": False, "switch_on": True, "bulb_on": False, "missing_connections": ["battery.neg"]}


def ask(client, text, experiment=ON, mission="electricity_01"):
    r = client.post("/api/tutor/feedback", json={"mission_id": mission, "experiment": experiment, "student_explanation": text})
    assert r.status_code == 200
    return r.json()


@pytest.mark.parametrize(
    "text,misconception",
    [
        ("The battery sends electricity to the bulb, so one wire is enough.", "one_wire_enough"),
        ("The bulb uses up all the current so none goes back.", "current_used_up"),
        ("The switch is only decoration, it does not matter here.", "switch_decoration"),
        ("The bulb will glow even if one wire is disconnected.", "open_circuit_glows"),
    ],
)
def test_misconceptions_detected(client, text, misconception):
    body = ask(client, text)
    assert body["misconception"] == misconception
    assert body["understanding"] == "not_yet"
    assert body["provider"] == "rules"


def test_good_explanation_understood(client):
    body = ask(client, "The bulb glows because the battery, wires and bulb form a complete closed path, and closing the switch lets current flow.")
    assert body["understanding"] == "understood"
    assert body["identified_concept"] == "closed_circuit"


def test_tutor_never_claims_glow_when_off(client):
    body = ask(client, "The bulb glows because current flows in a complete loop when the switch is closed.", experiment=OFF)
    assert "off right now" in body["message"]
    assert "so current flows through the bulb's filament and it glows" not in body["message"]


def test_empty_explanation(client):
    assert ask(client, "idk")["understanding"] == "not_yet"


def test_unknown_mission(client):
    r = client.post("/api/tutor/feedback", json={"mission_id": "x", "experiment": ON, "student_explanation": "hello there friend"})
    assert r.status_code == 404


def test_gemini_selected_falls_back_to_rules_without_key():
    s = Settings(llm_provider="gemini", gemini_api_key="")
    assert isinstance(tutor_service.select_provider(s), RulesTutorProvider)


def _request(text="A complete path lets current flow when the switch is closed.", bulb_on=True):
    return TutorRequest(
        mission_id="electricity_01",
        experiment=ExperimentState(is_complete=True, switch_on=True, bulb_on=bulb_on),
        student_explanation=text,
    )


def _gemini_with(handler) -> GeminiTutorProvider:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return GeminiTutorProvider("test-key", "", 2, client=client)


def _gemini_reply(payload: str):
    return lambda req: httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": payload}]}}]})


def test_gemini_valid_structured_output_is_used():
    provider = _gemini_with(_gemini_reply('{"message":"Nice. What does the switch do?","understanding":"developing","encourage_retry":true}'))
    fb = asyncio.run(tutor_service.get_feedback(_request(), get_mission("electricity_01"), Settings(), provider))
    assert fb.provider == "gemini" and fb.understanding == "developing" and not fb.fallback_used


def test_gemini_invalid_output_falls_back():
    provider = _gemini_with(_gemini_reply('{"message": 5}'))
    fb = asyncio.run(tutor_service.get_feedback(_request(), get_mission("electricity_01"), Settings(), provider))
    assert fb.provider == "rules" and fb.fallback_used


def test_gemini_contradicting_simulator_falls_back():
    provider = _gemini_with(_gemini_reply('{"message":"Great, the bulb glows!","understanding":"understood","encourage_retry":false}'))
    fb = asyncio.run(tutor_service.get_feedback(_request(bulb_on=False), get_mission("electricity_01"), Settings(), provider))
    assert fb.provider == "rules" and fb.fallback_used


def test_gemini_timeout_falls_back():
    def boom(req):
        raise httpx.ReadTimeout("slow")

    fb = asyncio.run(tutor_service.get_feedback(_request(), get_mission("electricity_01"), Settings(), _gemini_with(boom)))
    assert fb.provider == "rules" and fb.fallback_used
