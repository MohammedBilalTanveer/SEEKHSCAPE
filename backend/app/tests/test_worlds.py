"""Walkable worlds: object questions, new missions, station lesson and the bundled offline copy."""
import json
from pathlib import Path

import pytest

from app.content.lessons import LESSONS, MISSION_INDEX
from app.services.guide_service import GuideRequest, evaluate
from app.services.mission_service import list_missions

HERE = Path(__file__).resolve()


def test_content_lists_object_questions_without_rubrics(client):
    data = client.get("/api/content/history-india-indus").json()
    drain = next(p for p in data["object_prompts"] if p["object_id"] == "drain")
    assert "covered drain" in drain["question"] and set(drain) == {"object_id", "question"}


@pytest.mark.parametrize("mission,obj,text,level", [
    ("indus_water", "drain", "It carries waste water away and the cover lets people walk over it and lift it for cleaning.", "understood"),
    ("egypt_interior", "gallery", "The walls step inward as they go up, that is corbelling.", "understood"),
    ("egypt_interior", "queens", "No, the name was given later so it is not evidence.", "understood"),
    ("geo_field_ganga", "field:devprayag", "After they join the river is called the Ganga and carries more water.", "understood"),
    ("lab_cell", "cell:chloroplast", "They capture sunlight for photosynthesis.", "understood"),
    ("egypt_interior", "gallery", "I really like this place very much", "not_yet"),
])
def test_object_context_uses_its_own_rubric(mission, obj, text, level):
    fb = evaluate(GuideRequest(mission_id=mission, object_id=obj, student_text=text))
    assert fb.understanding == level and fb.sources


def test_unknown_object_falls_back_to_the_mission_rubric():
    fb = evaluate(GuideRequest(mission_id="indus_plan", object_id="nope", student_text="The streets form a grid, covered drains run along them and the bricks are a standard size."))
    assert fb.understanding == "understood"


def test_same_words_get_different_feedback_for_different_objects():
    text = "The walls step inward as they rise."
    a = evaluate(GuideRequest(mission_id="egypt_interior", object_id="gallery", student_text=text))
    b = evaluate(GuideRequest(mission_id="egypt_interior", object_id="kings", student_text=text))
    assert a.understanding == "understood" and b.understanding != "understood"


@pytest.mark.parametrize("mid", ["indus_water", "geo_field_ganga", "geo_field_monsoon", "geo_field_landforms", "lab_pendulum", "lab_states", "lab_cell"])
def test_new_missions_complete_only_with_their_visits(client, mid):
    _, m = MISSION_INDEX[mid]
    a = client.post("/api/attempts", json={"anonymous_client_id": "anon-worlds-test", "mission_id": mid}).json()["attempt_id"]
    body = {"circuit": {"wires": [], "switch_on": False}, "guide": {"visited": m.required_visits[:1]}, "explanation_text": m.praise}
    assert client.post(f"/api/attempts/{a}/complete", json=body).json()["completed"] is False
    for v in m.required_visits:
        assert client.post(f"/api/attempts/{a}/events", json={"kind": "visit", "target": v}).status_code == 200
    assert client.post(f"/api/attempts/{a}/complete", json=body).json()["completed"] is True


@pytest.mark.parametrize("mission,text,level", [
    ("lab_pendulum", "The longer string had a period of 2 seconds. Changing the mass made no difference, the time was the same.", "understood"),
    ("lab_pendulum", "The heavier bob swings faster", "not_yet"),
    ("lab_states", "In ice the particles vibrate, in water they slide past each other, and in steam they spread out. Heat makes them faster.", "understood"),
    ("lab_cell", "It has a cell wall, chloroplasts for photosynthesis and a big vacuole.", "understood"),
    ("geo_field_monsoon", "Moist wind from the Arabian Sea is forced to rise and cools, so rain falls on the west and behind it is a rain shadow.", "understood"),
])
def test_new_mission_rubrics(mission, text, level):
    assert evaluate(GuideRequest(mission_id=mission, student_text=text)).understanding == level


def test_every_object_question_cites_facts():
    for lesson in LESSONS.values():
        ids = [p.object_id for p in lesson.object_prompts]
        assert len(ids) == len(set(ids)), lesson.id
        for p in lesson.object_prompts:
            assert p.fact_ids, p.object_id


def test_offline_copy_matches_the_server_content():
    path = HERE.parents[3] / "frontend" / "src" / "content" / "offline" / "lessons.json" if len(HERE.parents) > 3 else None
    if path is None or not path.exists():
        pytest.skip("frontend sources are not part of this image")
    data = json.loads(path.read_text(encoding="utf-8"))
    want = {"lessons": {k: v.model_dump() for k, v in LESSONS.items()}, "missions": [m.model_dump(mode="json") for m in list_missions()]}
    assert data == json.loads(json.dumps(want)), "run tools/content/export_offline.py"
