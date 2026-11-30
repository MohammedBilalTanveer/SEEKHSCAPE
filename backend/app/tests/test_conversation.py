"""Conversation pipeline: intents, topic resolution, safe actions, grounded answers and the optional OpenAI provider.

OpenAI tests use httpx.MockTransport: they prove request/fallback behaviour, NOT a real account (see BUILD_PROGRESS).
"""
import asyncio
import json
import pathlib

import httpx
import pytest

from app.content import catalog
from app.content.lessons import LESSONS
from app.core.config import Settings, get_settings
from app.services import intent_service as I
from app.services.conversation_service import LIMITER, Action, ConversationRequest, ConversationService, validate_action
from app.services.providers.openai_provider import OpenAIProvider

FRONTEND = pathlib.Path(__file__).resolve().parents[3] / "frontend" / "src"


def ask(text: str, settings: Settings | None = None, provider: OpenAIProvider | None = None, **ctx):
    svc = ConversationService(settings or Settings(), provider)
    return asyncio.run(svc.handle(ConversationRequest(text=text, **ctx), client_key=ctx.get("session_id", "t")))


def open_topic(resp):
    return next((a for a in resp.actions if a.type == "OPEN_TOPIC"), None)


# ------------------------------------------------------------------------------------ catalogue integrity
def test_catalog_ids_point_at_real_lessons_and_unique_ids():
    ids = [t.id for t in catalog.TOPICS]
    assert len(ids) == len(set(ids))
    for t in catalog.TOPICS:
        assert t.lesson_id is None or t.lesson_id in LESSONS, t.id
        if t.start_waypoint:
            assert t.start_waypoint in {w.id for w in catalog.waypoints_of(t.world_id)}, t.id
        if t.closest:
            assert catalog.TOPIC_INDEX[t.closest].status == "available"
        assert t.route.startswith("/") and "://" not in t.route


@pytest.mark.skipif(not FRONTEND.exists(), reason="frontend sources not present (e.g. inside the API image)")
def test_waypoint_ids_match_the_frontend_world_registries():
    import re

    src = "\n".join(p.read_text(encoding="utf-8") for p in (FRONTEND / "worlds").glob("*.tsx"))
    for world, wps in catalog.WORLD_WAYPOINTS.items():
        block = re.search(rf'id: "{re.escape(world)}",[\s\S]*?waypoints: \[([\s\S]*?)\n  \]', src)
        assert block, world
        ids = set(re.findall(r'\{ id: "([^"]+)"', block.group(1)))
        assert {w.id for w in wps} == ids, world
    field = (FRONTEND / "features" / "geography" / "field.ts").read_text(encoding="utf-8")
    for world, stops in catalog.FIELD_STOPS.items():
        trip = world.removeprefix("field-")
        listed = re.search(rf'id: "{trip}",[^\n]*stops: \[([^\]]*)\]', field).group(1)
        assert [w.id for w in stops] == re.findall(r'"([^"]+)"', listed), world


@pytest.mark.skipif(not FRONTEND.exists(), reason="frontend sources not present")
def test_frontend_catalog_copy_is_in_sync():
    copy = json.loads((FRONTEND / "content" / "catalog.json").read_text(encoding="utf-8"))
    assert copy == catalog.public_catalog(), "run: python -m app.content.export_catalog"


# ------------------------------------------------------------------------------------ discovery (spec 15.1)
@pytest.mark.parametrize(
    "text,topic",
    [
        ("I want to learn about Mohenjo-daro.", "history.india.mohenjo_daro"),
        ("Show me Mohenjo-daro", "history.india.mohenjo_daro"),
        ("Take me to Mohenjodaro", "history.india.mohenjo_daro"),
        ("Take me inside the Great Pyramid.", "history.egypt.great_pyramid"),
        ("I want to see the inside of the Great Pyramid.", "history.egypt.great_pyramid"),
        ("Show me the Ganga.", "geography.ganga"),
        ("Let's learn about the Ganga", "geography.ganga"),
        ("Mujhe Mohenjo-daro ke baare mein seekhna hai.", "history.india.mohenjo_daro"),
        ("Mujhe pyramid ke andar le chalo.", "history.egypt.great_pyramid"),
        ("Open the Electricity Lab", "science.electricity"),
        ("I want to learn how a circuit works", "science.electricity"),
    ],
)
def test_explicit_learning_requests_open_the_world_and_start_the_tour(text, topic):
    r = ask(text)
    a = open_topic(r)
    assert a and a.topic_id == topic, (text, r.intent, r.message)
    assert a.route == catalog.TOPIC_INDEX[topic].route
    assert a.start_tour == bool(catalog.TOPIC_INDEX[topic].tour_id)
    assert not r.requires_confirmation


def test_a_question_is_answered_first_and_the_world_is_only_offered():
    r = ask("What was Mohenjo-daro?")
    assert r.intent == "GENERAL_QA" and not r.actions
    assert r.pending_action and r.pending_action.topic_id == "history.india.mohenjo_daro"
    assert "Would you like to explore" in r.message
    yes = ask("yes", pending_action=r.pending_action)
    assert open_topic(yes).topic_id == "history.india.mohenjo_daro"


def test_ambiguous_and_fuzzy_requests_never_navigate():
    amb = ask("Can we explore the Indus Valley civilisation?")
    assert not amb.actions and {o.topic_id for o in amb.options} == {"history.india.mohenjo_daro", "history.india.dholavira"}
    fuzzy = ask("I want to learn about mohenjodro")
    assert not fuzzy.actions and fuzzy.requires_confirmation and fuzzy.pending_action.topic_id == "history.india.mohenjo_daro"
    assert ask("no", pending_action=fuzzy.pending_action).actions == []


def test_coming_soon_topics_are_not_opened_and_the_closest_is_offered():
    r = ask("Teach me magnetism")
    assert not r.actions and "isn't built yet" in r.message
    assert r.pending_action.topic_id == catalog.TOPIC_INDEX["science.optics"].closest


def test_unknown_requests_do_not_navigate():
    r = ask("take me to Atlantis")
    assert not r.actions and r.intent in ("GENERAL_QA", "UNCLEAR")


# ------------------------------------------------------------------------------------ in-world commands
def test_waypoint_navigation_is_scoped_to_the_current_world():
    r = ask("take me to the Great Bath", world_id="mohenjo-daro")
    assert r.actions[0].type == "NAVIGATE_TO_WAYPOINT" and r.actions[0].waypoint_id == "bath" and r.actions[0].mode == "teleport"
    guide = ask("guide me to the drainage channel", world_id="mohenjo-daro")
    assert guide.actions[0].waypoint_id == "drain" and guide.actions[0].mode == "guide"
    egypt = ask("take me to the King's Chamber", world_id="pyramid-interior")
    assert egypt.actions[0].waypoint_id == "kings"
    # from another world the request becomes a destination + waypoint, never a waypoint of the wrong world
    away = ask("take me to the Great Bath", world_id="pyramid-interior")
    a = open_topic(away)
    assert a.topic_id == "history.india.mohenjo_daro" and a.waypoint_id == "bath"


def test_a_waypoint_missing_from_the_loaded_world_is_rejected():
    req = ConversationRequest(text="x", world_id="mohenjo-daro", available_waypoints=["street"])
    assert validate_action(Action(type="NAVIGATE_TO_WAYPOINT", waypoint_id="bath"), req) is None
    assert validate_action(Action(type="NAVIGATE_TO_WAYPOINT", waypoint_id="kings"), ConversationRequest(text="x", world_id="mohenjo-daro")) is None
    assert validate_action(Action(type="OPEN_TOPIC", topic_id="history.india.atlantis"), req) is None
    assert validate_action(Action(type="OPEN_TOPIC", topic_id="science.optics"), req) is None  # coming soon


def test_experiment_controls_are_bounded_and_world_scoped():
    r = ask("close the switch", world_id="science-lab")
    assert r.actions[0].control_id == "lab.switch" and r.actions[0].value == "close"
    assert ask("close the switch", world_id="mohenjo-daro").intent != "CONTROL_EXPERIMENT"
    gas = ask("set the particles to gas", world_id="science-lab")
    assert gas.actions[0].control_id == "chemistry.state" and gas.actions[0].value == "gas"
    req = ConversationRequest(text="x", world_id="science-lab")
    assert validate_action(Action(type="CONTROL_EXPERIMENT", control_id="chemistry.state", value="plasma"), req) is None
    assert validate_action(Action(type="CONTROL_EXPERIMENT", control_id="rm -rf", value="gas"), req) is None


def test_destructive_actions_need_confirmation():
    r = ask("reset the experiment", world_id="science-lab")
    assert not r.actions and r.requires_confirmation and r.pending_action.control_id == "lab.reset"
    assert ask("yes", world_id="science-lab", pending_action=r.pending_action).actions[0].control_id == "lab.reset"


def test_explanations_go_to_the_world_tutor_not_navigation():
    r = ask("the switch is open so the bulb does not glow", world_id="science-lab", mission_id="electricity_01")
    assert [a.type for a in r.actions] == ["SUBMIT_MISSION_ANSWER"]


@pytest.mark.parametrize(
    "text,expected",
    [
        ("Stop speaking", ("SPEECH_CONTROL", "stop")),
        ("Repeat that", ("SPEECH_CONTROL", "repeat")),
        ("Speak more slowly", ("SPEECH_CONTROL", "slower")),
        ("Give me a hint", ("SHOW_HINT", None)),
        ("Let me explore on my own", ("TOUR_CONTROL", "free_explore")),
    ],
)
def test_global_commands(text, expected):
    r = ask(text, world_id="mohenjo-daro", mission_id="indus_plan", tour_active=True, objective="Next: Covered drain")
    assert (r.actions[0].type, r.actions[0].control) == expected


def test_tour_controls_while_touring():
    assert ask("pause the tour", tour_active=True).actions[0].control == "pause"
    assert ask("continue", tour_active=True).actions[0].control == "next"
    assert ask("go back to the previous stop", tour_active=True).actions[0].control == "previous"
    start = ask("continue the tour", world_id="mohenjo-daro")  # no tour running: start this world's tour
    assert open_topic(start).start_tour
    for text in ("continue", "next"):  # a bare word never starts one
        r = ask(text, world_id="mohenjo-daro")
        assert not r.actions and r.message
    for text in ("start the tour", "give me a tour", "show me around"):
        r = ask(text, world_id="pyramid-interior", mission_id="egypt_interior")
        assert open_topic(r) and open_topic(r).topic_id == "history.egypt.great_pyramid", text


def test_explain_this_uses_the_inspected_object():
    assert ask("explain this", inspected_object_id="drain").actions[0].type == "EXPLAIN_FOCUS"
    assert not ask("what is this?").actions


# ------------------------------------------------------------------------------------ language
def test_language_change_and_beta_hindi_replies():
    r = ask("Isko Hindi mein samjhao")
    assert r.intent == "CHANGE_LANGUAGE" and r.actions[0].language == "hi" and r.language == "hi"
    kn = ask("Kannada please")
    assert kn.actions[0].language == "kn" and kn.language == "kn" and "ಕನ್ನಡ" in kn.message
    hi = ask("Mujhe Mohenjo-daro ke baare mein seekhna hai", preferred_language="hi")
    assert hi.language == "hi" and hi.input_language == "hinglish" and open_topic(hi)


def test_language_detection_is_cautious():
    assert I.detect_language("मुझे गंगा के बारे में बताओ")[0] == "hi"
    assert I.detect_language("ನನಗೆ ಗಂಗಾ ಬಗ್ಗೆ ಹೇಳಿ")[0] == "kn"
    assert I.detect_language("Ganga nadi kahan se shuru hoti hai")[0] == "hinglish"
    lang, conf = I.detect_language("ok")
    assert conf < 0.5


# ------------------------------------------------------------------------------------ grounded answers (no AI)
def test_offline_answers_come_from_reviewed_lesson_facts_with_sources():
    r = ask("What is photosynthesis?")
    assert r.provider == "lesson" and r.grounded and "Chloroplasts" in r.message and r.sources
    assert r.pending_action.topic_id == "science.plant_cell"
    bath = ask("What is the Great Bath?")
    assert "12 x 7" in bath.message and bath.sources


def test_grounded_answer_inside_a_world_uses_the_matching_fact():
    r = ask("Why do rivers form deltas?", world_id="field-ganga", mission_id="geo_field_ganga")
    assert "delta" in r.message and "Sundarbans" in r.message, r.message


def test_hindi_replies_use_plain_titles():
    r = ask("Mujhe pyramid ke andar le chalo", preferred_language="hi")
    assert "Inside the Great Pyramid" in r.message and "the inside of" not in r.message


def test_without_ai_unknown_questions_are_not_guessed():
    r = ask("Why is the sky blue?")
    assert r.provider == "rules" and "won't guess" in r.message and r.provider_status == "not_configured"


# ------------------------------------------------------------------------------------ OpenAI provider (mocked)
def openai_settings(**kw) -> Settings:
    base = dict(openai_enabled=True, openai_api_key="sk-test-not-real", openai_model="configured-model", openai_max_requests_per_minute=50)
    base.update(kw)
    return Settings(**base)


def mock_provider(handler, settings=None) -> OpenAIProvider:
    s = settings or openai_settings()
    return OpenAIProvider(s.openai_api_key, s.openai_model, 2, 300, client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))


def responses_payload(obj: dict) -> dict:
    return {"status": "completed", "output": [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": json.dumps(obj)}]}]}


def test_openai_status_reporting():
    assert Settings().openai_status == "not_configured"
    assert Settings(openai_api_key="sk-x").openai_status == "missing_model"
    assert Settings(openai_api_key="sk-x", openai_model="m").openai_status == "disabled"
    assert openai_settings().openai_status == "configured"
    assert openai_settings(ai_provider="rules").openai_status == "disabled"


def test_openai_answer_is_used_validated_and_sends_the_documented_request_shape():
    seen = {}

    def handler(request: httpx.Request):
        seen["url"] = str(request.url)
        seen["auth"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json=responses_payload({"answer": "Sunlight scatters off air molecules; blue scatters most.", "grounded_fact_ids": ["not-a-fact"],
                                                             "suggested_topic_id": "geography.monsoon", "uncertain": False, "safe": True}))

    LIMITER._hits.clear()
    r = ask("Why is the sky blue?", settings=openai_settings(), provider=mock_provider(handler))
    assert r.provider == "openai" and r.provider_status == "used" and r.message.startswith("Sunlight")
    assert not r.grounded and r.sources == []  # unknown fact ids from the model are dropped
    assert r.pending_action.topic_id == "geography.monsoon" and not r.actions  # offered, never auto-opened
    assert seen["url"].endswith("/responses") and seen["auth"] == "Bearer sk-test-not-real"
    body = seen["body"]
    assert body["model"] == "configured-model" and body["text"]["format"]["type"] == "json_schema" and body["text"]["format"]["strict"] is True
    assert body["max_output_tokens"] == 700 or body["max_output_tokens"] == 300


def test_openai_invalid_topic_suggestion_is_ignored():
    def handler(request):
        return httpx.Response(200, json=responses_payload({"answer": "Answer.", "grounded_fact_ids": [], "suggested_topic_id": "history.atlantis",
                                                             "uncertain": True, "safe": True}))

    LIMITER._hits.clear()
    r = ask("Who invented zero?", settings=openai_settings(), provider=mock_provider(handler))
    assert r.provider == "openai" and r.pending_action is None and r.note == "uncertain"


@pytest.mark.parametrize(
    "handler,kind",
    [
        (lambda req: (_ for _ in ()).throw(httpx.ReadTimeout("slow")), "timeout"),
        (lambda req: httpx.Response(429, json={"error": {"message": "rate"}}), "rate_limited"),
        (lambda req: httpx.Response(401, json={"error": {}}), "auth"),
        (lambda req: httpx.Response(200, json={"status": "completed", "output": [{"type": "message", "content": [{"type": "output_text", "text": "not json"}]}]}), "invalid_response"),
        (lambda req: httpx.Response(200, json={"status": "completed", "output": [{"type": "message", "content": [{"type": "refusal", "refusal": "no"}]}]}), "refusal"),
        (lambda req: httpx.Response(200, json={"status": "incomplete", "output": []}), "invalid_response"),
    ],
)
def test_openai_failures_fall_back_to_lesson_content(handler, kind):
    LIMITER._hits.clear()
    r = ask("What is photosynthesis?", settings=openai_settings(), provider=mock_provider(handler))
    assert r.provider == "lesson" and r.provider_status == f"fallback_{kind}" and "Chloroplasts" in r.message


def test_openai_answer_without_a_suggestion_offers_no_world_from_a_loose_word_match():
    def handler(request):
        assert json.loads(json.loads(request.content)["input"][0]["content"])["lesson_facts"]  # words did match some facts
        return httpx.Response(200, json=responses_payload({"answer": "They draw heat from your hand.", "grounded_fact_ids": [], "suggested_topic_id": None,
                                                             "uncertain": False, "safe": True}))

    LIMITER._hits.clear()
    r = ask("Why do stones feel cold?", settings=openai_settings(), provider=mock_provider(handler))
    assert r.provider == "openai" and r.pending_action is None and r.message == "They draw heat from your hand."


def test_openai_unsafe_answers_are_redirected():
    def handler(request):
        return httpx.Response(200, json=responses_payload({"answer": "...", "grounded_fact_ids": [], "suggested_topic_id": None, "uncertain": False, "safe": False}))

    LIMITER._hits.clear()
    r = ask("tell me something rude", settings=openai_settings(), provider=mock_provider(handler))
    assert "keep to learning" in r.message


def test_openai_never_runs_for_commands_or_explicit_topics():
    calls = []

    def handler(request):
        calls.append(1)
        return httpx.Response(500)

    LIMITER._hits.clear()
    p = mock_provider(handler)
    for text in ("I want to learn about Mohenjo-daro", "stop speaking", "give me a hint", "close the switch"):
        ask(text, settings=openai_settings(), provider=p, world_id="science-lab")
    assert calls == []


def test_openai_rate_limit_per_session():
    def handler(request):
        return httpx.Response(200, json=responses_payload({"answer": "A.", "grounded_fact_ids": [], "suggested_topic_id": None, "uncertain": False, "safe": True}))

    LIMITER._hits.clear()
    s = openai_settings(openai_max_requests_per_minute=2)
    p = mock_provider(handler, s)
    results = [ask("Why is the sky blue?", settings=s, provider=p, session_id="kid1").provider_status for _ in range(3)]
    assert results == ["used", "used", "rate_limited"]


def test_openai_classifies_only_unclear_text_and_destinations_need_confirmation():
    def handler(request):
        body = json.loads(request.content)
        assert body["text"]["format"]["name"] == "learning_intent"
        return httpx.Response(200, json=responses_payload({"intent": "DISCOVER_TOPIC", "topic_id": "history.india.sanchi", "waypoint_id": None, "confidence": 0.8}))

    LIMITER._hits.clear()
    r = ask("that round buddhist dome thing with gates", settings=openai_settings(), provider=mock_provider(handler))
    assert not r.actions and r.pending_action.topic_id == "history.india.sanchi"


# ------------------------------------------------------------------------------------ HTTP endpoints
def test_conversation_endpoint_and_catalog(client):
    r = client.post("/api/conversation/message", json={"text": "I want to learn about Mohenjo-daro", "input_method": "browser_speech"})
    assert r.status_code == 200
    body = r.json()
    assert body["actions"][0]["type"] == "OPEN_TOPIC" and body["actions"][0]["route"] == "/history/india?site=mohenjo-daro"
    assert body["provider_status"] == "not_configured"
    cat = client.get("/api/learning/catalog").json()
    assert any(t["id"] == "history.egypt.great_pyramid" for t in cat["topics"])
    assert client.get("/api/learning/topics/nope").status_code == 404
    bad = client.post("/api/conversation/message", json={"text": "x" * 1001})
    assert bad.status_code == 422


def test_keys_never_reach_responses(client, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-supersecret789")
    monkeypatch.setenv("OPENAI_MODEL", "some-model")
    get_settings.cache_clear()
    try:
        cfg = client.get("/api/config/public")
        assert cfg.json()["conversation"]["openai"] == "disabled"  # OPENAI_ENABLED is false by default
        assert "supersecret" not in cfg.text and "some-model" not in cfg.text
        msg = client.post("/api/conversation/message", json={"text": "hello"})
        assert "supersecret" not in msg.text
    finally:
        get_settings.cache_clear()
