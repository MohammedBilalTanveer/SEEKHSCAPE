"""Quiz content and API. The router is mounted in a test app with the real error handlers and request guard."""
import json
import pathlib
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.quiz import router
from app.content.catalog import FIELD_STOPS, TOPIC_INDEX, TOPICS, WORLD_WAYPOINTS
from app.content.lessons import LESSONS, MISSION_INDEX
from app.content.quizzes import MIN_QUESTIONS, OPTION_IDS, QUIZZES, TOPIC_MISSIONS, mission_questions, questions_for
from app.core import limits
from app.core.http import RequestGuard
from app.main import app as main_app
from app.services import quiz_service
from app.services.conversation_service import QuizContext

ME = "anon-test-client-1"
OTHER = "anon-test-client-2"
ALL = [q for qs in QUIZZES.values() for q in qs]
AVAILABLE = [t.id for t in TOPICS if t.status == "available"]
MODES = ["QUICK_CHECK", "MISSION_CHECK"]


@pytest.fixture
def quiz():
    quiz_service.clear()
    app = FastAPI()
    app.add_middleware(RequestGuard)
    app.include_router(router)
    app.exception_handlers.update(main_app.exception_handlers)
    with TestClient(app) as c:
        yield c
    quiz_service.clear()


def start(c, topic="history.india.sanchi", mode="QUICK_CHECK", client=ME, **extra):
    return c.post("/api/quiz/start", json={"anonymous_client_id": client, "topic_id": topic, "mode": mode, "language": "en", **extra})


def answer(c, quiz_id, question_id, option_id, client=ME):
    return c.post(f"/api/quiz/{quiz_id}/answer", json={"anonymous_client_id": client, "question_id": question_id, "option_id": option_id})


def hint(c, quiz_id, question_id, client=ME):
    return c.post(f"/api/quiz/{quiz_id}/hint", json={"anonymous_client_id": client, "question_id": question_id})


def right(question):
    q = next(x for x in ALL if x.id == question["id"])
    return next(o["id"] for o in question["options"] if o["text"] == q.options[q.key])


def wrong(question):
    return next(o["id"] for o in question["options"] if o["id"] != right(question))


def play(c, pick, topic="history.india.sanchi", mode="QUICK_CHECK"):
    s = start(c, topic, mode).json()
    q, out = s["question"], []
    while q:
        r = answer(c, s["quiz_id"], q["id"], pick(q)).json()
        out.append(r)
        q = r["next"]
    return out


# ------------------------------------------------------------------------------------------- content
def test_every_available_topic_has_at_least_five_questions_and_others_have_none():
    for t in TOPICS:
        assert len(questions_for(t.id)) >= 5 if t.status == "available" else not questions_for(t.id), t.id
    assert set(QUIZZES) == set(AVAILABLE)


def test_question_ids_are_unique_and_fit_the_conversation_contract():
    assert len({q.id for q in ALL}) == len(ALL)
    for q in ALL:
        assert re.fullmatch(r"[a-z0-9_.-]{1,64}", q.id)
        QuizContext(topic_id=q.topic_id, question_id=q.id, question=q.text, options=[{"id": i, "text": t} for i, t in q.options.items()])


@pytest.mark.parametrize("q", ALL, ids=lambda q: q.id)
def test_question_is_complete_and_grounded(q):
    assert tuple(q.options) == OPTION_IDS and q.key in q.options
    assert len({t.strip().lower() for t in q.options.values()}) == 4
    assert all(t.strip() for t in (q.text, q.explanation, q.hint, *q.options.values()))
    assert TOPIC_INDEX[q.topic_id].lesson_id in (q.lesson_id, None)
    assert q.fact_ids and [f.id for f in q.facts] == list(q.fact_ids)
    assert q.sources and all(s.url.startswith("https://") for s in q.sources)
    # No number in the answer or the explanation that the cited facts do not contain.
    facts = " ".join(f.text for f in q.facts)
    for n in re.findall(r"\d[\d,.]*\d|\d", f"{q.explanation} {q.options[q.key]}"):
        assert n in facts, n


@pytest.mark.parametrize("q", ALL, ids=lambda q: q.id)
def test_hint_does_not_contain_the_answer(q):
    assert q.options[q.key].lower() not in q.hint.lower()


@pytest.mark.parametrize("q", [q for q in ALL if q.object_id], ids=lambda q: q.id)
def test_object_ids_exist_in_the_topics_world(q):
    lesson = LESSONS[q.lesson_id]
    known = {w.id for w in WORLD_WAYPOINTS.get(TOPIC_INDEX[q.topic_id].world_id, ())}
    known |= {w.id for stops in FIELD_STOPS.values() for w in stops}
    known |= {p.object_id for p in lesson.object_prompts} | {v for m in lesson.missions for v in (*m.required_visits, *m.allowed_visits)}
    assert q.object_id in known


def test_correct_positions_are_spread_and_length_is_no_giveaway():
    spread = Counter(q.key for q in ALL)
    assert set(spread) == set(OPTION_IDS) and max(spread.values()) < 0.35 * len(ALL)
    longest = sum(all(len(q.options[q.key]) > len(t) for i, t in q.options.items() if i != q.key) for q in ALL)
    assert longest < 0.5 * len(ALL)


def test_topic_missions_exist():
    for topic, missions in TOPIC_MISSIONS.items():
        assert all(m in MISSION_INDEX for m in missions), topic
        assert len(mission_questions(topic)) >= MIN_QUESTIONS, topic


# ------------------------------------------------------------------------------------------- playing
@pytest.mark.parametrize("mode", MODES)
@pytest.mark.parametrize("topic", AVAILABLE)
def test_every_topic_can_be_played_in_every_mode(quiz, topic, mode):
    results = play(quiz, right, topic, mode)
    assert 3 <= len(results) <= 5
    assert [r["answered"] for r in results] == list(range(1, len(results) + 1))
    assert all(r["correct"] and r["total"] == len(results) and r["sources"] and r["fact_ids"] for r in results)
    assert [r["finished"] for r in results] == [False] * (len(results) - 1) + [True]
    assert results[-1]["score"] == len(results) and results[-1]["revise"] == [] and results[-1]["next"] is None


def test_wrong_answers_are_listed_for_revision_and_never_shamed(quiz):
    results = play(quiz, wrong)
    last = results[-1]
    assert last["score"] == 0 and len(last["revise"]) == 5 and last["summary"]
    assert not re.search(r"bad|fail|poor|wrong", last["summary"], re.I)
    assert all(r["revise"] == [] and r["summary"] is None for r in results[:-1])


def test_start_is_shuffled_and_positions_carry_no_information(quiz):
    firsts, positions = set(), Counter()
    for _ in range(80):
        q = start(quiz).json()["question"]
        firsts.add(q["id"])
        positions[right(q)] += 1
        assert [o["id"] for o in q["options"]] == list(OPTION_IDS)
    assert len(firsts) > 2 and set(positions) == set(OPTION_IDS)


def test_mission_check_prefers_the_missions_questions(quiz):
    topic = "history.egypt.evidence"
    linked = mission_questions(topic)
    assert 0 < len(linked) < 5
    s = start(quiz, topic, "MISSION_CHECK").json()
    q, seen = s["question"], []
    while q:
        seen.append(q["id"])
        q = answer(quiz, s["quiz_id"], q["id"], "a").json()["next"]
    assert set(seen[: len(linked)]) == linked and len(seen) == 5


@pytest.mark.parametrize("language", ["en", "hi", "hinglish", "kn", "ta", "te"])
def test_every_language_gets_the_reviewed_english_questions(quiz, language):
    r = start(quiz, language=language)
    assert r.status_code == 201 and r.json()["question"]["text"] in {q.text for q in QUIZZES["history.india.sanchi"]}


# ------------------------------------------------------------------------------------------- the key stays here
def test_nothing_about_the_answer_is_sent_before_the_answer(quiz):
    for topic in AVAILABLE:
        r = start(quiz, topic)
        body = r.json()
        assert set(body) == {"quiz_id", "topic_id", "title", "mode", "total", "question"}
        q = body["question"]
        assert set(q) == {"id", "text", "options", "hint_available", "object_id"}
        assert all(set(o) == {"id", "text"} for o in q["options"])
        content = next(x for x in ALL if x.id == q["id"])
        assert content.explanation not in r.text and content.hint not in r.text
        h = hint(quiz, body["quiz_id"], q["id"])
        assert h.json() == {"hint": content.hint}
        a = answer(quiz, body["quiz_id"], q["id"], "b")
        assert a.json()["explanation"] == content.explanation
        nxt = next(x for x in ALL if x.id == a.json()["next"]["id"])
        assert nxt.explanation not in json.dumps(a.json()["next"]) and set(a.json()["next"]) == set(q)


def test_the_next_question_is_unknown_until_the_current_one_is_answered(quiz):
    s = start(quiz).json()
    for q in questions_for("history.india.sanchi"):
        if q.id != s["question"]["id"]:
            assert hint(quiz, s["quiz_id"], q.id).status_code == 404
            r = answer(quiz, s["quiz_id"], q.id, "a")
            assert r.status_code == 404 and r.json()["error"]["code"] == "QUESTION_NOT_FOUND"


# ------------------------------------------------------------------------------------------- answering twice
def test_answering_again_returns_the_first_result_and_never_changes_the_score(quiz):
    s = start(quiz).json()
    q = s["question"]
    first = answer(quiz, s["quiz_id"], q["id"], wrong(q)).json()
    again = answer(quiz, s["quiz_id"], q["id"], right(q)).json()
    assert again == first and again["correct"] is False and again["score"] == 0
    nxt = first["next"]
    r = answer(quiz, s["quiz_id"], nxt["id"], right(nxt)).json()
    assert r["score"] == 1 and r["answered"] == 2
    assert answer(quiz, s["quiz_id"], q["id"], right(q)).json() == first


def test_simultaneous_answers_count_once(quiz):
    s = start(quiz).json()
    q = s["question"]
    with ThreadPoolExecutor(8) as pool:
        got = list(pool.map(lambda o: json.dumps(quiz_service.answer(s["quiz_id"], ME, q["id"], o)), "abcdabcd"))
    assert len(set(got)) == 1
    nxt = json.loads(got[0])["next"]
    assert answer(quiz, s["quiz_id"], nxt["id"], "a").json()["answered"] == 2


def test_last_answer_can_be_repeated_after_finishing(quiz):
    s = start(quiz).json()
    q = s["question"]
    while q:
        last_q, last = q, answer(quiz, s["quiz_id"], q["id"], "a").json()
        q = last["next"]
    assert answer(quiz, s["quiz_id"], last_q["id"], "b").json() == last


# ------------------------------------------------------------------------------------------- forged and invalid requests
def test_unknown_and_unavailable_topics(quiz):
    r = start(quiz, "history.atlantis")
    assert r.status_code == 404 and r.json()["error"]["code"] == "TOPIC_NOT_FOUND"
    r = start(quiz, "science.optics")
    assert r.status_code == 404 and r.json()["error"]["code"] == "QUIZ_NOT_AVAILABLE"
    assert "no reviewed quiz questions" in r.json()["error"]["message"]


def test_someone_elses_quiz_looks_like_an_unknown_one(quiz):
    s = start(quiz).json()
    q = s["question"]
    stolen = answer(quiz, s["quiz_id"], q["id"], "a", client=OTHER)
    unknown = answer(quiz, "0" * 32, q["id"], "a")
    assert stolen.status_code == unknown.status_code == 404 and stolen.json() == unknown.json()
    assert hint(quiz, s["quiz_id"], q["id"], client=OTHER).status_code == 404
    assert answer(quiz, s["quiz_id"], q["id"], right(q)).json()["correct"] is True  # the attempt did not touch it


def test_unknown_options_are_refused_without_using_up_the_question(quiz):
    s = start(quiz).json()
    q = s["question"]
    for bad in ("e", "A", "1", "__proto"):
        r = answer(quiz, s["quiz_id"], q["id"], bad)
        assert r.status_code == 422 and set(r.json()["error"]) == {"code", "message"}
    assert answer(quiz, s["quiz_id"], q["id"], right(q)).json()["score"] == 1


@pytest.mark.parametrize("change", [
    {"anonymous_client_id": "x"}, {"anonymous_client_id": "a b c d e f g"}, {"anonymous_client_id": "x" * 65}, {"topic_id": "x" * 65}, {"topic_id": "../etc"},
    {"mode": "EXAM"}, {"language": "xx"}, {"score": 5}, {"topic_id": None}, {"topic_id": 7},
])
def test_start_bodies_are_strict(quiz, change):
    body = {"anonymous_client_id": ME, "topic_id": "history.india.sanchi", "mode": "QUICK_CHECK", "language": "en", **change}
    r = quiz.post("/api/quiz/start", json=body)
    assert r.status_code == 422 and r.json()["error"]["code"] == "INVALID_REQUEST"


@pytest.mark.parametrize("body", [
    {}, {"question_id": "q"}, {"anonymous_client_id": ME, "question_id": "x" * 65, "option_id": "a"}, {"anonymous_client_id": ME, "question_id": "q", "option_id": ""},
    {"anonymous_client_id": ME, "question_id": "q", "option_id": "a", "correct": True}, {"anonymous_client_id": ME, "question_id": "q", "option_id": ["a"]},
])
def test_answer_bodies_are_strict(quiz, body):
    r = quiz.post(f"/api/quiz/{'0' * 32}/answer", json=body)
    assert r.status_code == 422 and r.json()["error"]["code"] == "INVALID_REQUEST"


@pytest.mark.parametrize("quiz_id", ["abc", "Z" * 32, "0" * 33, "%27%20OR%201"])
def test_malformed_quiz_ids_are_refused(quiz, quiz_id):
    assert answer(quiz, quiz_id, "q", "a").status_code == 422


def test_get_is_not_available(quiz):
    assert quiz.get("/api/quiz/start").status_code == 405


# ------------------------------------------------------------------------------------------- limits
def test_expired_quizzes_are_gone(quiz, monkeypatch):
    s = start(quiz).json()
    now = quiz_service.time.monotonic()
    monkeypatch.setattr(quiz_service.time, "monotonic", lambda: now + quiz_service.TTL_SECONDS + 1)
    r = answer(quiz, s["quiz_id"], s["question"]["id"], "a")
    assert r.status_code == 404 and r.json()["error"]["code"] == "QUIZ_NOT_FOUND"
    assert quiz_service.stored() == 0


def test_starting_removes_expired_quizzes(quiz, monkeypatch):
    start(quiz)
    now = quiz_service.time.monotonic()
    monkeypatch.setattr(quiz_service.time, "monotonic", lambda: now + quiz_service.TTL_SECONDS + 1)
    start(quiz, client=OTHER)
    assert quiz_service.stored() == 1


def test_storage_is_bounded(quiz, monkeypatch):
    monkeypatch.setattr(quiz_service, "MAX_QUIZZES", 3)
    ids = [start(quiz, client=f"anon-client-{i}").json() for i in range(5)]
    assert quiz_service.stored() == 3
    assert answer(quiz, ids[0]["quiz_id"], ids[0]["question"]["id"], "a", client="anon-client-0").status_code == 404


def test_one_client_cannot_push_out_everyone(quiz):
    theirs = start(quiz, client=OTHER).json()
    for _ in range(20):
        start(quiz)
    assert quiz_service.stored() == quiz_service.MAX_PER_CLIENT + 1
    assert answer(quiz, theirs["quiz_id"], theirs["question"]["id"], "a", client=OTHER).status_code == 200


def test_rate_limit(quiz, monkeypatch):
    monkeypatch.setitem(limits.ROUTE_LIMITS, "quiz", 3)
    codes = [start(quiz).status_code for _ in range(4)]
    assert codes == [201, 201, 201, 429]
    r = start(quiz)
    assert r.json()["error"]["code"] == "RATE_LIMITED" and int(r.headers["retry-after"]) >= 1


def test_too_large_bodies_are_refused(quiz):
    assert start(quiz, filler="x" * 70_000).status_code == 413


def test_a_quiz_never_completes_a_mission(quiz):
    with TestClient(main_app) as c:
        before = c.get(f"/api/progress/{ME}")
        play(quiz, right, "history.india.sanchi", "MISSION_CHECK")
        after = c.get(f"/api/progress/{ME}")
    assert before.status_code == 200 and after.json() == before.json()
    assert not any(m["completed"] for m in after.json()["missions"] if m["mission_id"] == "sanchi_phases")


def test_the_browser_bundle_contains_no_quiz_content():
    frontend = pathlib.Path(__file__).resolve().parents[3] / "frontend"
    if not (frontend / "src").is_dir():
        pytest.skip("the frontend is not part of this image")
    files = [f for d in ("src", "public", "dist") for f in (frontend / d).rglob("*") if f.suffix in {".ts", ".tsx", ".js", ".json", ".html"}]
    blob = chr(10).join(f.read_text(encoding="utf-8", errors="ignore") for f in files)
    # Explanations restate lesson facts, which the lessons show anyway; ids, hints and the key must not be there.
    assert files and not [q.id for q in ALL if q.id in blob or q.hint in blob]
