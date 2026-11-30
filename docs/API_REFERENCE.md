# API reference

Base path `/api`. JSON in and out. Interactive documentation and the OpenAPI schema: `/api/docs`, `/api/openapi.json`. There is no login. Request models refuse unknown fields.

| Method and path | Purpose | Limit per minute and address |
|---|---|---|
| GET `/health` | Health check | |
| GET `/config/public` | Feature status words, never secrets | |
| GET `/missions`, `/missions/{id}` | Electricity missions | |
| GET `/subjects` | Subject list | |
| GET `/content/{lesson_id}` | Lesson, facts, sources, object questions (no rubrics) | |
| GET `/learning/catalog`, `/learning/topics/{id}` | Places and topics Chirag can open | |
| POST `/conversation/message` | Everything said or typed to Chirag | 240 |
| POST `/quiz/start` | `{anonymous_client_id, topic_id, mode, language}`: first question, no answer key | 240 |
| POST `/quiz/{id}/answer` | `{anonymous_client_id, question_id, option_id}`: result, explanation, next question. Repeating returns the first result | 240 |
| POST `/quiz/{id}/hint` | `{anonymous_client_id, question_id}` | 240 |
| POST `/tutor/feedback` | Electricity explanation. `attempt_id` (optional) lets the server remember its rating | 120 |
| POST `/guide/feedback` | Other explanations; `object_id` for a question about one object | 240 |
| POST `/attempts` | Start: `{anonymous_client_id, mission_id}` | 240 |
| POST `/attempts/{id}/events` | Record a visit | 900 |
| POST `/attempts/{id}/complete` | Re-check on the server and save | 240 |
| GET `/progress/{anonymous_client_id}` | Progress | |
| POST `/speech` | `{text (400), language}` to `audio/mpeg`. 503 `SPEECH_UNAVAILABLE`: use the browser's voice | 120 |
| POST `/voice/session` | Short-lived Wispr token | 5 per 10 minutes |

`complete` accepts `understanding_level` for compatibility and ignores it. The level is the server's own rating of `explanation_text`.

Errors: `{"error": {"code", "message"}}`.

| Status | Codes |
|---|---|
| 404 | `NOT_FOUND`, `MISSION_NOT_FOUND`, `ATTEMPT_NOT_FOUND`, `CONTENT_NOT_FOUND`, `UNKNOWN_TOPIC`, quiz codes such as `QUIZ_NOT_AVAILABLE` |
| 405 | `METHOD_NOT_ALLOWED` |
| 413 | `PAYLOAD_TOO_LARGE` (over 64 KB) |
| 422 | `INVALID_REQUEST`, `UNKNOWN_VISIT`, `NOT_A_GUIDE_MISSION` |
| 429 | `RATE_LIMITED` (with `Retry-After`), `VOICE_RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` |
| 502, 503 | `VOICE_UPSTREAM_ERROR`, `VOICE_API_NOT_CONFIGURED`, `STORAGE_UNAVAILABLE` |

Every response has `X-Request-ID`. Nothing needs a key; keys only change who answers. Settings are described in `.env.example`.
