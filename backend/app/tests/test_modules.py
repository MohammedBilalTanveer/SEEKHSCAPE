"""Tests for the subject platform: content packs, guide tutor, workshop solver and server re-verification."""
import pytest

from app.content.lessons import LESSONS, MISSION_INDEX
from app.services import workshop_solver as ws
from app.services.guide_service import GuideRequest, evaluate

ON = {"is_complete": True, "switch_on": True, "bulb_on": True}


# ---------------------------------------------------------------- content integrity
def test_every_fact_has_a_known_source_and_status():
    for lesson in LESSONS.values():
        sources = {s.id for s in lesson.sources}
        assert lesson.facts, lesson.id
        for fact in lesson.facts:
            assert fact.sources and set(fact.sources) <= sources, (lesson.id, fact.id)
            assert fact.status in {"evidence", "interpretation", "debated", "reconstruction", "approximate", "unknown"}
        for s in lesson.sources:
            assert s.url.startswith("https://") and s.verification


def test_history_lessons_label_uncertainty_and_reconstruction():
    for lid in ("history-india-indus", "history-ancient-egypt"):
        statuses = {f.status for f in LESSONS[lid].facts}
        assert {"interpretation", "debated", "reconstruction"} <= statuses, lid


def test_egypt_interior_names_conventional_labels_and_no_invented_rooms():
    egypt = {f.id: f.text for f in LESSONS["history-ancient-egypt"].facts}
    assert "name was given later" in egypt["queens_name"]
    assert "purpose are unknown" in egypt["bigvoid"]
    assert not any("treasure" in t.lower() or "trap" in t.lower() for t in egypt.values())


def test_content_and_subject_endpoints(client):
    subjects = client.get("/api/subjects").json()
    assert [s["id"] for s in subjects] == ["science", "history", "geography"]
    lesson = client.get("/api/content/history-ancient-egypt").json()
    assert lesson["title"].startswith("Ancient Egypt")
    assert {"id", "title", "prompt", "objective", "required_visits", "allowed_visits"} == set(lesson["missions"][0])
    assert "ideas" not in lesson["missions"][0]  # rubric stays server-side
    assert client.get("/api/content/nope").status_code == 404


# ---------------------------------------------------------------- guide tutor
@pytest.mark.parametrize(
    "mission,text,level",
    [
        ("geo_monsoon", "Moist south-west monsoon winds from the Arabian Sea are forced to rise over the Ghats, so the Deccan beyond is in a rain shadow.", "understood"),
        ("geo_monsoon", "The monsoon winds bring rain.", "developing"),
        ("indus_plan", "The streets form a grid, covered drains run along them and the bricks are a standard size. The excavated remains are evidence.", "understood"),
        ("egypt_interior", "The Grand Gallery climbs above the ascending passage and has a corbelled roof. The purpose of the big void above it is unknown.", "understood"),
        ("egypt_nile", "The yearly flood left fertile black silt, so farmers could grow crops and people settled near the river.", "understood"),
        ("circuits_ohms_law", "When I doubled the voltage the current doubled, and V/I stayed the same, which is the resistance.", "understood"),
        ("geo_world", "Asia, Africa, Europe, North America, South America, Australia and Antarctica; the Pacific is the largest ocean.", "understood"),
        ("geo_world", "Asia and Africa", "not_yet"),
    ],
)
def test_guide_rubric_levels(mission, text, level):
    fb = evaluate(GuideRequest(mission_id=mission, student_text=text))
    assert fb.understanding == level
    assert fb.provider == "rules"
    assert fb.sources


def test_guide_misconceptions_are_specific():
    fb = evaluate(GuideRequest(mission_id="egypt_interior", student_text="The queen was buried in the Queen's Chamber with treasure"))
    assert fb.understanding == "not_yet" and fb.misconception in {"queen_buried", "treasure"}
    fb = evaluate(GuideRequest(mission_id="indus_plan", student_text="We can read their writing so we know everything about the city"))
    assert fb.misconception == "script_read"


def test_guide_does_not_guess_unsupported_questions():
    fb = evaluate(GuideRequest(mission_id="egypt_giza", student_text="Why did people wear sandals?"))
    assert "won't guess" in fb.message and fb.understanding == "not_yet"


def test_guide_never_praises_failed_simulation():
    fb = evaluate(GuideRequest(mission_id="circuits_dimmer", student_text="More resistance means less current so the bulb gets dimmer.", context={"experiment_success": False}))
    assert fb.understanding == "understood"
    assert "not reached the goal" in fb.message


def test_guide_endpoint(client):
    r = client.post("/api/guide/feedback", json={"mission_id": "geo_ganga", "student_text": "It starts at the Gangotri glacier, builds the fertile alluvial plains and ends in a delta in the Bay of Bengal."})
    assert r.status_code == 200 and r.json()["understanding"] == "understood"
    assert client.post("/api/guide/feedback", json={"mission_id": "nope", "student_text": "x"}).status_code == 404


# ---------------------------------------------------------------- Hinglish (electricity rules tutor)
@pytest.mark.parametrize(
    "text,mis",
    [
        ("Bulb saara current kha leta hai isliye wapas kuch nahi jata", "current_used_up"),
        ("Ek wire kaafi hai bulb jalane ke liye", "one_wire_enough"),
        ("Switch ka koi kaam nahi hai yahan", "switch_decoration"),
    ],
)
def test_hinglish_misconceptions(client, text, mis):
    r = client.post("/api/tutor/feedback", json={"mission_id": "electricity_01", "experiment": ON, "student_text": text, "student_explanation": text})
    assert r.json()["misconception"] == mis


# ---------------------------------------------------------------- workshop solver parity
def _w(pairs):
    return [tuple(p) for p in pairs]


def test_solver_single_bulb_and_series_parallel():
    r = ws.solve([ws.Part("bat", "battery", 6), ws.Part("b1", "bulb")], _w([("bat.a", "b1.a"), ("b1.b", "bat.b")]))
    assert r.parts["b1"].current == pytest.approx(6 / 6.5, rel=1e-4)
    parts = ws.MISSION_PARTS["circuits_series_parallel"]
    series = ws.solve(parts, _w([("bat.a", "b1.a"), ("b1.b", "b2.a"), ("b2.b", "bat.b")]))
    parallel = ws.solve(parts, _w([("bat.a", "b1.a"), ("bat.a", "b2.a"), ("b1.b", "bat.b"), ("b2.b", "bat.b")]))
    assert series.parts["b1"].current == pytest.approx(6 / 12.5, rel=1e-4)
    assert parallel.parts["b1"].brightness > 2 * series.parts["b1"].brightness


def test_solver_led_polarity_and_fuse():
    led_wires = _w([("bat.a", "r1.a"), ("r1.b", "led.a"), ("led.b", "bat.b")])
    fwd = ws.solve(ws.MISSION_PARTS["circuits_led"], led_wires)
    assert fwd.parts["led"].lit and not fwd.parts["led"].overcurrent
    rev = ws.solve([ws.Part("bat", "battery", 6), ws.Part("r1", "resistor", 150), ws.Part("led", "led", reversed=True)], led_wires)
    assert not rev.parts["led"].lit
    short = ws.solve(ws.MISSION_PARTS["circuits_short"], _w([("bat.a", "fu.a"), ("fu.b", "sw.a"), ("sw.b", "b1.a"), ("b1.b", "bat.b"), ("sw.b", "bat.b")]))
    assert short.blown_fuses == ["fu"] and not short.parts["b1"].lit


def test_build_parts_rejects_tampering():
    assert ws.build_parts("circuits_ohms_law", [{"id": "bat", "value": 1000}]) is None
    parts = ws.build_parts("circuits_short", [{"id": "fu", "rating": 999, "blown": False}])
    assert next(p for p in parts if p.id == "fu").rating == 2  # client cannot change the rating


# ---------------------------------------------------------------- server re-verification of completion
def _attempt(client, mission_id):
    r = client.post("/api/attempts", json={"anonymous_client_id": "anon-modules-test", "mission_id": mission_id})
    assert r.status_code == 201
    return r.json()["attempt_id"]


def test_workshop_completion_is_reverified(client):
    aid = _attempt(client, "circuits_led")
    good = {"mission_id": "circuits_led", "parts": [{"id": "led", "reversed": False}], "wires": [["bat.a", "r1.a"], ["r1.b", "led.a"], ["led.b", "bat.b"]], "observations": {}}
    bad = {**good, "wires": [["bat.a", "led.a"], ["led.b", "bat.b"]]}  # no resistor -> overcurrent
    r = client.post(f"/api/attempts/{aid}/complete", json={"workshop": bad, "explanation_text": "The LED only conducts one way so polarity matters and the resistor limits current."})
    assert r.json()["completed"] is False
    r = client.post(f"/api/attempts/{aid}/complete", json={"workshop": good, "explanation_text": "The LED only conducts one way so polarity matters and the resistor limits current."})
    assert r.json()["completed"] is True


def test_ohms_law_readings_must_match_ohms_law(client):
    aid = _attempt(client, "circuits_ohms_law")
    wires = [["bat.a", "am.a"], ["am.b", "r1.a"], ["r1.b", "bat.b"], ["vm.a", "r1.a"], ["vm.b", "r1.b"]]
    fake = [{"volts": v, "meterV": v, "meterI": 1.0, "resistance": 20} for v in (1.5, 3, 4.5)]
    real = [{"volts": v, "meterV": v * 20 / 20.55, "meterI": v / 20.55, "resistance": 20} for v in (1.5, 3, 4.5)]
    base = {"mission_id": "circuits_ohms_law", "parts": [], "wires": wires}
    assert client.post(f"/api/attempts/{aid}/complete", json={"workshop": {**base, "observations": {"readings": fake}}}).json()["completed"] is False
    assert client.post(f"/api/attempts/{aid}/complete", json={"workshop": {**base, "observations": {"readings": real}}}).json()["completed"] is True


def test_guide_completion_requires_required_visits(client):
    aid = _attempt(client, "egypt_interior")
    text = "The King's Chamber is above the Grand Gallery, built of granite; the big void's purpose is unknown."
    r = client.post(f"/api/attempts/{aid}/complete", json={"guide": {"visited": ["entrance"]}, "explanation_text": text})
    assert r.json()["completed"] is False and "missing_visits" in r.json()["reason"]
    visits = MISSION_INDEX["egypt_interior"][1].required_visits
    r = client.post(f"/api/attempts/{aid}/complete", json={"guide": {"visited": visits}, "explanation_text": text})
    assert r.json()["completed"] is True
    prog = client.get("/api/progress/anon-modules-test").json()
    assert any(m["mission_id"] == "egypt_interior" and m["completed"] for m in prog["missions"])


def test_existing_electricity_missions_unchanged(client):
    assert [m["id"] for m in client.get("/api/missions").json()] == ["electricity_01", "electricity_02", "electricity_03"]


# ---------------------------------------------------------------- visual-realism upgrade content and contracts
def test_site_specific_indian_lessons_do_not_mix_features():
    dholavira = " ".join(f.text for f in LESSONS["history-india-dholavira"].facts).lower()
    mohenjo = " ".join(f.text for f in LESSONS["history-india-indus"].facts).lower()
    assert "great bath" not in dholavira
    assert "reservoir" in dholavira and "stone" in dholavira
    assert "mohenjo-daro" in mohenjo and "great bath" in mohenjo
    assert LESSONS["history-india-indus"].site == "mohenjo-daro"
    assert LESSONS["history-india-dholavira"].site == "dholavira"


def test_indus_script_never_translated():
    for lid in ("history-india-indus", "history-india-dholavira"):
        texts = " ".join(f.text for f in LESSONS[lid].facts).lower()
        assert "undeciphered" in texts or "not been deciphered" in texts or "cannot read" in texts
        assert "translat" not in texts


def test_sanchi_phases_are_distinguished():
    facts = {f.id: f for f in LESSONS["history-india-sanchi"].facts}
    assert {"ashoka_phase", "shunga_phase", "toranas"} <= set(facts)
    assert facts["ashoka_phase"].period and facts["toranas"].period


def test_unknown_status_used_for_missing_capstone():
    egypt = {f.id: f for f in LESSONS["history-ancient-egypt"].facts}
    assert egypt["capstone"].status == "unknown"
    assert egypt["old_kingdom_view"].status == "reconstruction"


@pytest.mark.parametrize(
    "mission,text",
    [
        ("dholavira_water", "Kachchh is dry and rain is seasonal, so dams on the Mansar and Manhar streams diverted water into reservoirs to store it for the dry season."),
        ("sanchi_phases", "Ashoka first built a smaller brick stupa, later the Shungas enlarged it and cased it in stone, and the Satavahanas added the gateways; inscriptions record donors."),
        ("egypt_materials", "The Grand Gallery is limestone, the King's Chamber is granite and the Subterranean Chamber is rough bedrock, because granite is very hard and strong."),
        ("geo_profile", "The Ganga plain is low and flat at about 100 m, then the land rises steeply in the foothills to peaks over 7,000 m within about 300 km."),
    ],
)
def test_new_missions_understood(mission, text):
    assert evaluate(GuideRequest(mission_id=mission, student_text=text)).understanding == "understood"


def test_dholavira_great_bath_misconception():
    fb = evaluate(GuideRequest(mission_id="dholavira_water", student_text="People bathed in the Great Bath to store water"))
    assert fb.misconception == "mixed_bath"


def test_events_only_accept_mission_locations(client):
    aid = _attempt(client, "egypt_materials")
    assert client.post(f"/api/attempts/{aid}/events", json={"target": "secret-treasure-room"}).status_code == 422
    r = client.post(f"/api/attempts/{aid}/events", json={"target": "kings"})
    assert r.status_code == 200 and r.json()["recorded"] is True
    assert client.post(f"/api/attempts/{aid}/events", json={"target": "kings"}).json()["recorded"] is False  # idempotent
    for t in ("gallery", "subterranean"):
        client.post(f"/api/attempts/{aid}/events", json={"target": t})
    text = "The Grand Gallery is limestone, the King's Chamber is granite and the Subterranean Chamber is rough bedrock, because granite is strong."
    # completion relies on the recorded events, not on a client-supplied list
    r = client.post(f"/api/attempts/{aid}/complete", json={"explanation_text": text})
    assert r.json()["completed"] is True


def test_completion_rejects_unknown_claimed_visits(client):
    aid = _attempt(client, "egypt_interior")
    r = client.post(f"/api/attempts/{aid}/complete", json={"guide": {"visited": ["entrance", "big-void-room"]}, "explanation_text": "x" * 20})
    assert r.status_code == 422 and r.json()["error"]["code"] == "UNKNOWN_VISIT"


def test_events_rejected_for_non_guide_missions(client):
    aid = _attempt(client, "electricity_01")
    assert client.post(f"/api/attempts/{aid}/events", json={"target": "entrance"}).status_code == 422
