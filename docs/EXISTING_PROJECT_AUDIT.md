# Project audit (30 November 2026, before the quality pass)

State audited: commit `b85538f` on `main`, equal to `origin/main`. Two untracked files of the owner's (`docs/FEATURES.md`, `docs/PROJECT_REPORT.md`) were left alone. The specification was `SEEKHSCAPE_AI_EVALUATION_QUALITY_GATE.md`. Test results before any change are in [`evaluation/BASELINE_RESULTS.md`](evaluation/BASELINE_RESULTS.md).

## What exists

| Area | Where |
|---|---|
| Repository root | `Bolkeseekho` (frontend in `frontend/`, API in `backend/`, compose file at the root) |
| Frontend | React 18, TypeScript strict, Vite 5, Three.js through React Three Fiber, Zustand. Routes in `frontend/src/AppRouter.tsx` |
| API | FastAPI, Pydantic 2, SQLAlchemy 2, SQLite. Routes in `backend/app/api/routes.py` |
| Worlds | Laboratory, Mohenjo-daro, Dholavira, Sanchi, Giza, Great Pyramid interior, eight field-trip landscapes (`frontend/src/worlds`) |
| Missions | 29: 3 electricity (`mission_service.py`), 26 in lessons (`backend/app/content`) |
| Conversation | `conversation_service.py`, `intent_service.py`, catalogue in `content/catalog.py` |
| Voice | One dock (`SharedVoiceDock.tsx`), one store (`voiceSession.ts`): typing, Wispr desktop dictation, browser speech, optional Wispr API |
| AI | Rules and rubrics always; OpenAI (general questions) and Gemini (electricity tutor) optional |
| Data | Two tables, anonymous ids (`backend/app/db/models.py`) |
| Hosting | `docker-compose.yml`, `frontend/vercel.json`, `render.yaml` |

Documentation found: README, ARCHITECTURE, BUILD_PROGRESS, DEPLOYMENT, DEMO_SCRIPT, SUBMISSION_CHECKLIST, ASSET_CREDITS, DATA_SOURCES, the build specification and the pitch deck. The product specifications named in the quality gate are in the owner's Downloads folder, not in the repository. **The organiser's problem statement is not in either place.**

## Findings

| # | Severity | Finding | Evidence | Outcome |
|---|---|---|---|---|
| 1 | High | The server believed the browser's `understanding_level`, so electricity mission 3 could be completed without explaining anything | `routes.py`, `complete_attempt`; failing test written first | Fixed |
| 2 | High | The Gemini tutor had no rate limit; OpenAI's limit was keyed on a session id chosen by the browser; the limiter's memory was unbounded | `routes.py`, `conversation_service.py` | Fixed |
| 3 | High | The address used for limits could be chosen by the client (`X-Forwarded-For` was appended, and uvicorn trusts the first entry) | `frontend/nginx.conf`, `backend/Dockerfile` | Fixed in Docker. On Render the total AI budget is the protection |
| 4 | High | React Router advisories (XSS through open redirects) | `npm audit` | Fixed in range; one moderate advisory accepted |
| 5 | High | White on the main button colour had 3.95:1 contrast (4.5:1 is required); other contrast failures on cards | axe | Fixed |
| 6 | Medium | A non-numeric workshop value caused an HTTP 500 | `workshop_solver.build_parts` | Fixed |
| 7 | Medium | Unbounded and unknown request fields; no body limit outside Nginx | `schemas/models.py` | Fixed |
| 8 | Medium | No Content-Security-Policy or other security headers | `nginx.conf`, `vercel.json` | Fixed |
| 9 | Medium | Starlette and pytest advisories | `pip-audit` | Fixed |
| 10 | Medium | The home page downloaded the whole 3D engine, because Rollup had put React inside the 3D chunk | Browser measurement | Fixed |
| 11 | Medium | Escape did not close an object panel until the 3D model had loaded, and focus was lost when a panel closed | Browser test | Fixed |
| 12 | Medium | No linter, CI, browser tests, accessibility scan or coverage measurement | repository | Added |
| 13 | Low | Unexpected JSON from OpenAI could raise outside the handled errors | `openai_provider.py` | Fixed |
| 14 | Low | A reply about the old world could arrive after moving to a new one; no way to cancel | `voiceSession.ts` | Fixed |
| 15 | Low | Checkboxes 13 px wide; visible text missing from an accessible name | axe | Fixed |
| 16 | Low | README described only the electricity lab, and its test counts and deployment status were out of date | `README.md` | Fixed |
| 17 | Alignment | The organiser's exact problem statement is missing | repository and Downloads | **Open: the owner must supply it** |

Already sound, and kept: one shared voice and movement system for all subjects, server-validated actions from a closed catalogue, deterministic simulations, secrets only on the server, lazy-loaded worlds, evidence labels. The prompt-injection and invented-tool tests written for this pass succeeded on the unchanged code.

## Order of work

Integrity and cost controls; input validation and headers; dependencies; linters; browser and accessibility tests and what they found; performance; CI; documentation. No working feature was removed.
