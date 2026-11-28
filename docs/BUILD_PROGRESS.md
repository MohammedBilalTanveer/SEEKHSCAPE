# BolKeSeekho build progress

Build date: 2026-11-29 (deadline 2026-11-30 23:59 IST). Environment: Windows 11, Node 22.13, Python 3.12.5, Docker 28.3 / Compose v2.39.

## Stage checklist

- [x] 0. Repository inspection and scope lock
- [x] 1. Project skeleton and Docker foundation
- [x] 2. 3D lab scene (procedural fallback; Blender not installed)
- [x] 3. Deterministic circuit engine and interaction
- [x] 4. Missions and feedback loop
- [x] 5A. Wispr Flow desktop dictation workflow (code done; **manual on-device test pending**, see below)
- [x] 5B. Optional direct Wispr API (implemented and mock-tested; **not live-tested**, no approved key)
- [x] 6. Tutor: rules provider plus optional Gemini with fallback
- [x] 7. Persistence (SQLite on a Docker volume, plus localStorage)
- [x] 8. Polish, accessibility, resilience
- [x] 9. Tests
- [x] 10. Clean-clone verification (local clone; GitHub push pending)
- [ ] 11. Demo video (developer to record; script in `DEMO_SCRIPT.md`)
- [x] 12. Pitch deck PDF
- [x] 13. Submission checklist (`SUBMISSION_CHECKLIST.md`)

---

## Stage 0: Inventory

- The repo had only empty `frontend/` and `backend/` folders. No git repo, no code, no assets. There was nothing to preserve.
- Ran `git init -b main` and copied the spec in as `BolKeSeekho_BUILD_SPEC.md`.
- Blender is **not installed**, so the procedural Three.js scene fallback allowed by the spec is used.
- Port 3000 on this machine is held by another project's container (`monsoonmosaic-frontend-1`), and port 8000 by its backend. I did not stop them. The Compose port is `${WEB_PORT:-3000}`: 3000 is the default, and local verification ran on 3080/3090.
- MVP agreed: realistic electricity lab, Mission 01 polished plus Missions 02 and 03, voice plus typed fallback, rules tutor, optional Gemini.

## Stage 1: Skeleton and Docker

Files: `backend/` (FastAPI app, config, db, schemas, services, tests, Dockerfile), `frontend/` (Vite React TS, Tailwind, Dockerfile, nginx.conf), `docker-compose.yml`, `.env.example`, `.gitignore`, `.dockerignore`.

Commands and results:
- `docker compose config --quiet`: OK
- `WEB_PORT=3080 docker compose up --build -d` with **no `.env`**: api healthy, web healthy
- `curl http://localhost:3080/`: 200, `<title>BolKeSeekho - Electricity Lab</title>`
- `curl /api/health`: 200 `{"status":"ok"}`
- `curl /api/config/public`: flags only; `direct_api_available:false`, `tutor.provider:"rules"`
- `curl -X POST /api/voice/session`: 503 `VOICE_API_NOT_CONFIGURED`
- SPA deep link `/lab/anything`: 200 (index fallback)
- `docker compose logs`: no errors; startup log shows `tutor=rules | wispr_desktop_help=True | wispr_direct_api=False` and no secret values

## Stage 2: 3D lab

- `LabCanvas` (WebGL detection, error boundary, lazy-loaded chunk), `LabEnvironment` (room, bench, cabinets, shelves, glassware, windows, whiteboard, poster, plant, stools), `LabLighting` (hemisphere light, one shadow-casting directional light, a spot light, and a local Lightformer env map with **no HDRI download**), `LabCamera` (orbit limits, no pan, reset), `LabAssistant` (robot "Chirag" with mood states).
- Textures are drawn on canvas at runtime. There are no image or model files and no external URLs.
- Browser check (in-app browser, 1440×900 and a narrow layout): the scene renders, components are readable, and panels do not hide the bench. After the first screenshot I moved the components and robot inward and brought the camera closer.

## Stage 3: Circuit engine

- `features/circuit/circuitEngine.ts`: pure; union-find nodes; bulb edge always present, switch edge only when closed; short-circuit detection; `switchInSeries`; per-wire current direction.
- Mirrored in `backend/app/services/circuit_service.py`.
- Interaction: click terminal → pulse highlight → click second terminal → tube wire. Click a wire to select it, then Remove. Click the lever to toggle. A keyboard form and an SVG diagram do the same things.
- Browser test: battery+ → switch.a by real 3D clicks showed "Open circuit: path incomplete". With the full loop and the lever closed, the status read "Closed circuit: bulb ON": the filament glowed, the point light came on, charges flowed, and Chirag's eyes turned green.

## Stage 4: Missions

- `electricity_01` Light It Up, `electricity_02` Find the Fault (preset miswired circuit), `electricity_03` Explain the Circuit.
- Browser test: all three completed. Mission 02 was repaired using only the keyboard controls (remove the faulty wire, add bulb.b → battery.neg).
- Completion rules are in `canComplete()` and re-checked by the server.

## Stage 5: Voice

**A. Wispr Flow desktop (implemented first).** The explanation textarea has the label "Explain your thinking", the helper text from the spec, the instruction block, a "Focus explanation field" button, and the shortcut label from `/api/config/public`. There is no hotkey listener, no app detection and no launching. On submit the code reads the live DOM value as well as React state.

Manual on-device test: **NOT YET PERFORMED** (needs the developer at the Windows laptop with Wispr Flow running). Fill this in:

| Date | Browser | Wispr shortcut confirmed | Text inserted? | React state / submit used inserted text? | Edit before submit OK? | Works after refocus? | Typed with Wispr closed? |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

For the demo, set `WISPR_DESKTOP_SHORTCUT_LABEL=Caps Lock` in a private `.env` if Caps Lock is the confirmed binding.

**B. Direct Wispr API (optional).** Backend `wispr_api_service.py` mints a token with `Authorization: Bearer <org key>` to `{base}/generate_access_token` and returns only `{access_token, expires_in, websocket_url, ...}`. It is rate-limited. The frontend `wisprApiClient.ts` follows the official docs (auth, then append with `audio_packets`, then commit, then `final:true`). The UI renders it only when `direct_api_available`. Status: **mock-tested only**. Doc ambiguities are noted in the code: whether the client_key is the minted JWT, and whether packets need a WAV header (the official sample sends headerless int16).

**C. Typed input.** Always visible. Tested.

## Stage 6: Tutor

- Rules provider: four misconception rules and five concept detectors. It notes when the student says the bulb glows but the simulator shows it off.
- Gemini provider (REST + JSON schema). Pydantic validation, a simulator-consistency guard, and fallback to rules on any failure.
- Live checks: "The bulb uses up all the current…" returned `current_used_up` and "Not yet". "One wire is enough" returned `one_wire_enough`. A full explanation returned "Understood".

## Stage 7: Persistence

- `MissionAttempt` table (anonymous ID, mission, timestamps, success, understanding, concept). `POST /api/attempts`, `POST /api/attempts/{id}/complete` (server re-evaluates the circuit), `GET /api/progress/{id}`.
- Frontend: anonymous ID and progress in localStorage (wrapped in try/catch). Server progress is merged on load. If the server save fails, the completion card says "saved on this device only".

## Stage 8: Polish and resilience

- Modals were switched to `fixed` positioning after the narrow-layout test showed the completion card clipped.
- The bulb halo was toned down. The tutor message now appears on the completion card.
- Build missions now need a "developing" or better explanation. Otherwise the student gets feedback and can retry, or explicitly choose "Finish mission anyway" (also offered when the tutor is down).
- Fallbacks: no WebGL gives an interactive SVG diagram; the API being unreachable gives a landing-screen error with Retry; tutor errors keep the text and circuit.

## Stage 9: Tests (latest run)

| Command | Result |
|---|---|
| `cd frontend && npx vitest run` | **23 passed** (3 files) |
| `cd frontend && npm run build` (`tsc -b && vite build`) | success |
| `cd backend && .venv/Scripts/python -m pytest -q` | **35 passed** |

The frontend Docker build first failed with `TS2591: Cannot find name 'process'` in `vite.config.ts`; the local incremental build had hidden it. Fixed by adding `@types/node` and the `node` types, then the rebuild passed.

## Stage 10: Clean-clone verification

```
git clone <local repo> scratchpad/clean        # no .env present (only .env.example)
WEB_PORT=3090 docker compose -p bks-clean up --build -d
```
Results: both containers healthy. `/` returned the BolKeSeekho page. `/api/health` 200, `/api/missions` 200, `/api/voice/session` 503 (as expected). An attempt completed with a correct circuit returned `completed:true`. Tutor "one wire is enough" returned `one_wire_enough` via `rules`. The 3D lab rendered in the browser with no console errors. API logs had no errors. The stack was torn down with `down -v`.

Still to do: repeat the clean-clone test from the **public GitHub URL** after pushing.

## Code size

Non-blank, non-comment lines (`grep -cvE '^\s*$|^\s*(//|\*|/\*|#)'`): frontend app about 2,418, backend app about 848, tests about 530.

## Remaining issues and blockers

1. The Wispr desktop dictation manual test needs the developer at the laptop.
2. Direct Wispr API: blocked until Wispr approves the organisation and issues a key.
3. GitHub repo creation and push, YouTube upload, and the final submission need the developer's accounts.
4. Blender GLB assets: not created (Blender not installed). The procedural scene is the shipped visual.
5. Port 3000 is busy on this dev machine (another project). Use `WEB_PORT` to test locally, or stop that project before recording.

---

## Stage 14: Vercel + Render deployment preparation (2026-11-29)

Config only. **Nothing has been deployed**; no live Vercel or Render URL exists yet.

Files:
- `frontend/vercel.json`: Vite, `npm ci`, `npm run build`, `dist`, SPA rewrite `/((?!api/|assets/).*)` → `/index.html`, immutable caching for `/assets`.
- `render.yaml` (repo root): Docker web service `bolkeseekho-api`, free plan, Singapore, `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `dockerContext: .`, `healthCheckPath: /api/health`. No secrets.
- `frontend/src/api/client.ts`: `normaliseApiBase()` / `apiUrl()` driven by public `VITE_API_BASE_URL`. Empty means relative `/api`. A trailing `/` or `/api` is stripped. First calls wait up to 75 s for a Render cold start, and the landing page explains the wait.
- `backend/Dockerfile`: `exec uvicorn ... --host 0.0.0.0 --port ${PORT:-8000}` with graceful shutdown and no reload.
- `backend/app/main.py` + `core/config.py`: central CORS from `CORS_ORIGINS` (exact origins; `*` dropped) and optional `CORS_ORIGIN_REGEX` (an invalid regex is ignored rather than crashing). No credentials. Methods GET/POST/OPTIONS. Headers Content-Type/Authorization.
- `docker-compose.yml`: passes `CORS_ORIGINS`/`CORS_ORIGIN_REGEX` with defaults. Everything else unchanged.
- `.env.example`, `.dockerignore` files (exclude `.env*`), `docs/DEPLOYMENT.md`, README section.

Verification:

| Check | Result |
|---|---|
| `frontend/vercel.json` JSON syntax | valid |
| `vercel.json` vs `https://openapi.vercel.sh/vercel.json` (jsonschema 4.23) | VALID. A negative control (a typo key) was rejected, so the schema is strict. |
| `render.yaml` YAML syntax + `https://render.com/schema/render.yaml.json` | VALID. A negative control (bad runtime) was rejected. |
| `rootDir`/`dockerfilePath`/`dockerContext` resolve to `backend/`, `backend/Dockerfile`, `backend/` with `app/main.py` | yes |
| Backend image run with `PORT=10000` (Render simulation) | `Uvicorn running on http://0.0.0.0:10000`; `/api/health` 200; no secrets set |
| CORS preflight from the allowed origin | 200 with `access-control-allow-origin` echoed; methods GET, POST, OPTIONS |
| CORS from a disallowed origin | no ACAO header (blocked by the browser); preflight 400 |
| `docker stop` (SIGTERM) | uvicorn "Shutting down … Finished server process [1]", exit 0 |
| Vercel-mode build (`VITE_API_BASE_URL=http://localhost:8010/`) served by `vite preview` on :4173 | Every request went to `http://localhost:8010/api/...` (no `//`). Deep link `/some/deep/route` loaded the app. Mission 01 completed with tutor feedback and a server save. No console errors. |
| Default build (no env) | `dist/` created; bundle contains no external API URL |
| `npx vitest run` | **26 passed** (adds 3 API-URL tests) |
| `pytest -q` | **41 passed** (adds 6 CORS tests) |
| `docker compose config` | valid |
| `docker compose up --build -d` (no `.env`, `WEB_PORT=3080`, because port 3000 is held by another local project's container) | both healthy; `/` = BolKeSeekho; `/api/health` 200; deep link 200; typed tutor = `understood/rules`; browser circuit flow "path complete, switch open" → "bulb ON" → mission complete; all API calls same-origin; no errors and no secret values in logs |
| `docker compose down` | clean |

Not verifiable locally: Vercel's own rewrite engine (the SPA fallback was checked with `vite preview` instead), Render's build environment, and real cold-start times. These need the live deploy (developer action, see `docs/DEPLOYMENT.md`).
