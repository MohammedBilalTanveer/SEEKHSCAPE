# AI behaviour and tool safety

## Who answers what

| Request | Answered by | Model used? |
|---|---|---|
| Commands, destinations, tours, language, repeat, hints | Rules and catalogue (`intent_service.py`) | No |
| Simulation results | Circuit engine, workshop solver, physics code | Never |
| Electricity explanations | Rules; Gemini if configured | Optional |
| Station, history, geography and workshop explanations | Rubrics (`guide_service.py`) | Never |
| General questions | OpenAI if configured, with lesson facts; otherwise the lesson facts themselves | Optional |
| Unclear requests | OpenAI classification if configured; otherwise Chirag asks again | Optional |

Intents: the quality gate's names map to the code's as `GENERAL_QUESTION` = `GENERAL_QA`, `LEARN_TOPIC` and `EXPLORE_PLACE` = `DISCOVER_TOPIC` and `START_GUIDED_TOUR`, `NAVIGATE_TO_WAYPOINT` and `CHANGE_SIMULATION` (= `CONTROL_EXPERIMENT`), `INSPECT_CURRENT_OBJECT` = `INSPECT_OBJECT`, `ASK_FOR_HINT` = `MISSION_HELP`, `REPEAT_OR_SLOW_DOWN` = `REPEAT_OR_SLOW`, `MISSION_ANSWER` = `ANSWER_MISSION`, `UNKNOWN_OR_AMBIGUOUS` = `UNCLEAR`.

## The only actions that exist

`OPEN_TOPIC`, `NAVIGATE_TO_WAYPOINT`, `TOUR_CONTROL`, `SPEECH_CONTROL`, `SET_LANGUAGE`, `CONTROL_EXPERIMENT`, `SHOW_HINT`, `EXPLAIN_FOCUS`, `SUBMIT_MISSION_ANSWER`, `START_QUIZ`, `QUIZ_ANSWER`, `QUIZ_CONTROL`, `CLOSE_PANEL`. Controls: [`VOICE_ACTION_CATALOG.md`](VOICE_ACTION_CATALOG.md).

- Negated requests, questions and explanations never act, in all six languages.
- A request with a missing argument waits and is asked about; it is never completed by a guess. "Yes" does not complete it.
- Act at 0.82 or above, ask from 0.55, otherwise ask again.
- An action made in one world is refused in another.

- The model is never given tools. It returns JSON that matches a strict schema: an answer, fact ids, perhaps a topic id.
- Topic, waypoint and control ids are checked against `catalog.py`. A waypoint must belong to the current world, and a control must be registered by it. Values must be in the control's list.
- A place suggested by a model is only ever offered. The student says yes.
- Resets ask for confirmation. Nothing can mark a mission complete.
- The browser looks the topic up again and uses its own route.

## What the model is told

Fixed instructions in code; the student's text, lesson facts, topic list, place and at most six recent lines as JSON data. No keys, no student id, no full lessons. `max_output_tokens` is 700 for OpenAI and 400 for Gemini. One call per request, or two when an unclear request turns out to be a question. No tool loops.

Grounding: lesson facts are sent when they match, and their sources are shown if the model says it used them. General answers can be imperfect. Curriculum claims should rely on fact cards.

## When a model fails

Timeout, network error, 4xx, 5xx, refusal, wrong shape, over budget, or a claim that contradicts the simulator: the rules answer instead. The feedback card names the tutor that answered, and the dock shows who answers general questions.

## Verified and not

| Item | Status |
|---|---|
| Validation, fallbacks, injection, budgets | AUTOMATED TESTED with mocks (`test_security.py`, `test_conversation.py`, `test_tutor.py`) |
| OpenAI `gpt-4.1-mini`, English and Hindi, local and Render | Real calls succeeded on 30 November 2026 |
| Gemini `gemini-3.5-flash-lite`, local and Render | Real calls succeeded on 30 November 2026 |
| Accuracy of Hindi answers | NOT VERIFIED by a native speaker |
| OpenAI suggesting a loosely related place ("why is the sky blue" offered the particle chamber in one of three tries) | Known weakness. It is only an offer |
