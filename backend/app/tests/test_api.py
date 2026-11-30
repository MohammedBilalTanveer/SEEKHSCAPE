from app.core.config import get_settings

SUCCESS_WIRES = [
    {"from_terminal": "battery.pos", "to_terminal": "switch.a"},
    {"from_terminal": "switch.b", "to_terminal": "bulb.a"},
    {"from_terminal": "bulb.b", "to_terminal": "battery.neg"},
]


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_public_config_has_flags_only(client):
    r = client.get("/api/config/public")
    assert r.status_code == 200
    body = r.json()
    assert body["voice"]["direct_api_available"] is False
    assert body["voice"]["typed_input_available"] is True
    assert body["voice"]["desktop_instructions_enabled"] is True
    assert body["voice"]["desktop_app_detected"] is None  # never claims detection
    assert body["voice"]["desktop_shortcut_label"] == "your configured Wispr Flow shortcut"
    assert body["tutor"] == {"provider": "rules", "available": True}
    text = r.text.lower()
    for forbidden in ("api_key", "org_api", "secret", "token", "bearer"):
        assert forbidden not in text


def test_public_config_never_leaks_keys(client, monkeypatch):
    monkeypatch.setenv("WISPR_API_ENABLED", "true")
    monkeypatch.setenv("WISPR_ORG_API_KEY", "fl-supersecret123")
    monkeypatch.setenv("GEMINI_API_KEY", "gm-supersecret456")
    get_settings.cache_clear()
    try:
        r = client.get("/api/config/public")
        assert r.json()["voice"]["direct_api_available"] is True
        assert "supersecret" not in r.text
    finally:
        get_settings.cache_clear()


def test_missions_list_and_detail(client):
    r = client.get("/api/missions")
    assert r.status_code == 200
    ids = [m["id"] for m in r.json()]
    assert ids == ["electricity_01", "electricity_02", "electricity_03"]
    m1 = r.json()[0]
    for field in ("objective", "intro_text", "starting_circuit", "success_condition", "hints", "concepts", "misconceptions", "completion_message"):
        assert field in m1
    assert client.get("/api/missions/electricity_02").json()["title"] == "Find the Fault"
    missing = client.get("/api/missions/nope")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "MISSION_NOT_FOUND"


def test_attempt_completion_is_validated_server_side(client):
    cid = "anon-test-client-1"
    attempt = client.post("/api/attempts", json={"anonymous_client_id": cid, "mission_id": "electricity_01"})
    assert attempt.status_code == 201
    aid = attempt.json()["attempt_id"]

    # Incomplete circuit cannot be marked complete, whatever the client claims.
    bad = client.post(f"/api/attempts/{aid}/complete", json={"circuit": {"wires": SUCCESS_WIRES[:2], "switch_on": True}})
    assert bad.json()["completed"] is False

    # Switch open: not complete.
    open_sw = client.post(f"/api/attempts/{aid}/complete", json={"circuit": {"wires": SUCCESS_WIRES, "switch_on": False}})
    assert open_sw.json()["completed"] is False

    good = client.post(
        f"/api/attempts/{aid}/complete",
        json={"circuit": {"wires": SUCCESS_WIRES, "switch_on": True}, "understanding_level": "not_yet",  # ignored: the server rates the text itself
              "explanation_text": "The closed circuit is a complete path for the current, and the switch opens or closes it."},
    )
    assert good.json()["completed"] is True
    assert good.json()["experiment_success"] is True

    progress = client.get(f"/api/progress/{cid}").json()
    assert progress["missions"][0]["completed"] is True
    assert progress["missions"][0]["best_understanding"] == "understood"


def test_mission_three_requires_understood_explanation(client):
    aid = client.post("/api/attempts", json={"anonymous_client_id": "anon-test-client-3", "mission_id": "electricity_03"}).json()["attempt_id"]
    r = client.post(f"/api/attempts/{aid}/complete", json={"circuit": {"wires": SUCCESS_WIRES, "switch_on": True}, "understanding_level": "developing"})
    assert r.json()["completed"] is False


def test_progress_empty_for_new_client(client):
    r = client.get("/api/progress/brand-new-client")
    assert r.status_code == 200
    assert r.json()["missions"] == []


def test_invalid_attempt_payload_returns_structured_error(client):
    r = client.post("/api/attempts", json={"anonymous_client_id": "x", "mission_id": "electricity_01"})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "INVALID_REQUEST"
