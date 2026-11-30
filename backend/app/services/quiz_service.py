"""Quizzes: which questions a learner gets, marking, hints and the score. Deterministic, no AI and no keys.

Attempts live in this process only (bounded, expiring, lost on restart): a quiz is practice, not a record, and it never
completes a mission. The answer key is read here and leaves the server only in the reply to an answer.
"""
from __future__ import annotations

import random
import threading
import time
import uuid
from collections import OrderedDict
from dataclasses import dataclass, field

from app.content.catalog import TOPIC_INDEX
from app.content.quizzes import MIN_QUESTIONS, OPTION_IDS, Question, mission_questions, questions_for

TTL_SECONDS = 60 * 60.0
MAX_QUIZZES = 2000
MAX_PER_CLIENT = 5
MAX_QUESTIONS = 5
_random = random.SystemRandom()


class QuizError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(code)
        self.status, self.code, self.message = status, code, message


@dataclass
class _Item:
    question: Question
    #: shown option id ("a" is always the first option on screen) -> its text; `key` is the shown id of the right one
    options: dict[str, str]
    key: str

    def public(self) -> dict:
        q = self.question
        return {"id": q.id, "text": q.text, "options": [{"id": i, "text": t} for i, t in self.options.items()],
                "hint_available": bool(q.hint), "object_id": q.object_id}


@dataclass
class _Quiz:
    client: str
    items: list[_Item]
    expires: float
    results: dict[str, dict] = field(default_factory=dict)


_quizzes: OrderedDict[str, _Quiz] = OrderedDict()
_lock = threading.Lock()  # routes run in a thread pool; nothing done under it is slow


def clear() -> None:
    with _lock:
        _quizzes.clear()


def stored() -> int:
    return len(_quizzes)


def _shuffled(q: Question) -> _Item:
    original = list(OPTION_IDS)
    _random.shuffle(original)
    shown = dict(zip(OPTION_IDS, original, strict=True))
    return _Item(q, {new: q.options[old] for new, old in shown.items()}, next(new for new, old in shown.items() if old == q.key))


def _pick(topic_id: str, mode: str) -> list[Question]:
    questions = list(questions_for(topic_id))
    _random.shuffle(questions)
    if mode == "MISSION_CHECK":
        linked = mission_questions(topic_id)
        questions.sort(key=lambda q: q.id not in linked)  # stable: still shuffled inside each part
    return questions[:MAX_QUESTIONS]


def start(client: str, topic_id: str, mode: str) -> dict:
    topic = TOPIC_INDEX.get(topic_id)
    if topic is None:
        raise QuizError(404, "TOPIC_NOT_FOUND", "Unknown topic")
    picked = _pick(topic_id, mode)
    if len(picked) < MIN_QUESTIONS:
        raise QuizError(404, "QUIZ_NOT_AVAILABLE", "There are no reviewed quiz questions for this topic yet")
    now = time.monotonic()
    quiz = _Quiz(client, [_shuffled(q) for q in picked], now + TTL_SECONDS)
    quiz_id = uuid.uuid4().hex
    with _lock:
        for old in [i for i, q in _quizzes.items() if q.expires <= now]:
            del _quizzes[old]
        mine = [i for i, q in _quizzes.items() if q.client == client]
        for old in mine[: max(0, len(mine) - MAX_PER_CLIENT + 1)]:
            del _quizzes[old]
        while len(_quizzes) >= MAX_QUIZZES:
            _quizzes.popitem(last=False)
        _quizzes[quiz_id] = quiz
    return {"quiz_id": quiz_id, "topic_id": topic_id, "title": topic.title, "mode": mode, "total": len(quiz.items),
            "question": quiz.items[0].public()}


def _open(quiz_id: str, client: str, question_id: str) -> tuple[_Quiz, _Item]:
    """Call with the lock held. Someone else's quiz looks exactly like an unknown one."""
    quiz = _quizzes.get(quiz_id)
    now = time.monotonic()
    if quiz is not None and quiz.expires <= now:
        del _quizzes[quiz_id]
        quiz = None
    if quiz is None or quiz.client != client:
        raise QuizError(404, "QUIZ_NOT_FOUND", "This quiz is not available any more. Please start it again.")
    quiz.expires = now + TTL_SECONDS
    _quizzes.move_to_end(quiz_id)
    for item in quiz.items[: len(quiz.results) + 1]:  # answered questions and the current one; later ones do not exist yet
        if item.question.id == question_id:
            return quiz, item
    raise QuizError(404, "QUESTION_NOT_FOUND", "This question is not part of the quiz right now")


def hint(quiz_id: str, client: str, question_id: str) -> dict:
    with _lock:
        _, item = _open(quiz_id, client, question_id)
        return {"hint": item.question.hint}


def answer(quiz_id: str, client: str, question_id: str, option_id: str) -> dict:
    with _lock:
        quiz, item = _open(quiz_id, client, question_id)
        if option_id not in item.options:
            raise QuizError(422, "UNKNOWN_OPTION", "Choose one of the options of this question")
        if question_id not in quiz.results:  # the first answer counts; repeating the request returns that same result
            quiz.results[question_id] = _mark(quiz, item, option_id)
        return quiz.results[question_id]


def _mark(quiz: _Quiz, item: _Item, option_id: str) -> dict:
    q = item.question
    marks = [*(r["correct"] for r in quiz.results.values()), option_id == item.key]
    score, answered, total = sum(marks), len(marks), len(quiz.items)
    finished = answered == total
    wrong = [i.question.text for i, right in zip(quiz.items, marks, strict=False) if not right]
    return {
        "correct": marks[-1], "correct_option_id": item.key, "explanation": q.explanation, "fact_ids": list(q.fact_ids),
        "sources": [{"id": s.id, "title": s.title, "publisher": s.publisher, "url": s.url} for s in q.sources],
        "next": None if finished else quiz.items[answered].public(),
        "finished": finished, "score": score, "answered": answered, "total": total,
        "revise": wrong if finished else [], "summary": _summary(score, total) if finished else None,
    }


def _summary(score: int, total: int) -> str:
    if score == total:
        return f"You answered all {total} questions correctly. Well done!"
    if score * 2 >= total:
        return f"You answered {score} of {total} correctly. Look at the others once more and try again."
    return f"You answered {score} of {total} correctly. Every question you revise now will feel easier next time."
