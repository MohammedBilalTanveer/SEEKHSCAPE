# Security

Threats and trust boundaries are in [`THREAT_MODEL.md`](THREAT_MODEL.md), data handling in [`PRIVACY_AND_DATA_HANDLING.md`](PRIVACY_AND_DATA_HANDLING.md), AI behaviour in [`AI_BEHAVIOUR_AND_TOOL_SAFETY.md`](AI_BEHAVIOUR_AND_TOOL_SAFETY.md), and results in [`evaluation/SECURITY_EVIDENCE.md`](evaluation/SECURITY_EVIDENCE.md).

## Secrets

- `OPENAI_API_KEY`, `GEMINI_API_KEY` and `WISPR_ORG_API_KEY` are read only by the API (`backend/app/core/config.py`), from the environment or from `backend/.env`. Git and both Docker builds ignore every `.env` file.
- `frontend/.env` holds one public value, `VITE_API_BASE_URL`. Anything starting with `VITE_` is published to every visitor: never put a secret there.
- `GET /api/config/public` returns status words only.
- `python tools/quality/secret_scan.py` checks tracked files and the whole Git history, and runs in CI.

**Rotating or switching off a provider**

| Provider | Switch off | Rotate |
|---|---|---|
| OpenAI | `OPENAI_ENABLED=false` | Create a key at platform.openai.com, replace it in `backend/.env` and in Render, delete the old key |
| Gemini | `LLM_PROVIDER=rules` | Create a key in Google AI Studio, replace it in both places, delete the old key |
| Wispr | `WISPR_API_ENABLED=false` | Ask Wispr for a new organisation key |

If a key is ever pasted into a chat, an issue, a screenshot or a commit, rotate it. Removing it afterwards is not enough. Set a spending limit in the provider's dashboard.

## Controls

| Control | Where |
|---|---|
| Strict request models: unknown fields refused, lengths and list sizes bounded, no NaN or Infinity | `schemas/models.py` (`RequestModel`), `guide_service.py`, `conversation_service.py` |
| 64 KB body limit, with or without a declared length | `core/http.py` |
| Requests per minute per address: tutor 120, guide 240, conversation 240, attempts 240, events 900. Over the limit: 429 with `Retry-After` | `core/limits.py` |
| Paid model calls: 40 per minute per address, 120 in total, 8 at once; OpenAI also 20 per minute per session. Over budget: built-in rules, no error | `core/limits.py`, `core/config.py` |
| Timeouts: Gemini 12 s, OpenAI 15 s, Wispr token 10 s, browser requests 15 to 75 s | `config.py`, `frontend/src/api/client.ts` |
| Completion decided on the server: circuits and workshop circuits are solved again, visits are checked against the mission, explanations are rated by the server. The browser's claimed level is ignored | `routes.py` |
| Actions from a closed list, validated against the catalogue on the server and again in the browser, which never follows an address from a reply | `conversation_service.validate_action`, `voiceSession.execute`, `ConversationBridge.isAppPath` |
| Content-Security-Policy, `nosniff`, frame denial, referrer and permissions policies | `frontend/security-headers.conf`, `frontend/vercel.json`, `core/http.py` |
| CORS: explicit origins, never `*`, no cookies | `main.py` |
| Errors are `{error: {code, message}}`; tracebacks stay in the server log. Request ids on every response | `main.py`, `core/http.py` |
| Logs contain method, path, status, time and id. Never bodies, student text, keys or addresses | `core/http.py`, tested |
| API container runs as a normal user with no Linux capabilities; both containers forbid new privileges | `backend/Dockerfile`, `docker-compose.yml` |
| React escapes all text; no `dangerouslySetInnerHTML`, `eval` or dynamic code | checked by search |

## Accepted risks

- **React Router 6, moderate:** open redirect through a backslash in a link. Every programmatic navigation goes through `isAppPath`, which refuses backslashes, and links are constants. The server-rendering advisory does not apply. The fix is version 7, a major upgrade.
- **Development tools** (vitest, esbuild and their dependencies) have advisories that need major upgrades. They are not part of the built site or the images.
- Limits are in memory and per process. They reset on restart.
- On Render the client address depends on Render's proxy headers, which have not been verified. The total AI budget does not depend on them.
- `GET /api/progress/{id}` has no login. The id is random and not guessable, and the reply contains mission ids and levels only.
- Nginx's main process starts as root inside its container, and its workers do not.
- Visits are reported by the browser. They show participation and are not proof of learning.
- The offline lesson file contains the rubrics, so a determined student can read them.

## Reporting a problem

Open a GitHub issue without exploit details and ask for a private contact.
