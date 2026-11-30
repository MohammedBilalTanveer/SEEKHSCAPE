# SEEKHSCAPE

**Speak. Explore. Understand.**

SEEKHSCAPE is a voice-first 3D learning website for Classes 6 to 10. A student opens the page, Chirag greets them, and they say what they want to learn ("take me inside the Great Pyramid", "why did they build covered drains?"). **Chirag**, the guide, answers or opens the right world, leads them through it, asks about what is in front of them and checks their spoken or typed explanation.

Science, history and geography: 14 walkable places, 29 missions, 40 voice controls, 120 multiple-choice questions. Six conversation languages (five are betas). It runs with one Docker command, without keys or accounts.

![SEEKHSCAPE science lab: a working circuit on the bench](docs/screenshots/immersive-lab-circuit.jpg)

> Live: https://seekhscape.vercel.app · Demo video: _add YouTube link here after upload_ · Pitch deck: [`docs/pitch/SEEKHSCAPE_FINAL_PITCH_DECK.pdf`](docs/pitch/SEEKHSCAPE_FINAL_PITCH_DECK.pdf)

---

## Problem and solution

Many students learn circuits by memorising diagrams. They rarely get to wire something up, predict what will happen, see it fail, and explain why. Lab time, equipment and supervision are limited. UDISE+ 2025-26 reports that 57.6% of schools with secondary sections have an integrated science lab (Table 7.23), so many students have no lab at all.

The same is true of places: few classes can visit Mohenjo-daro or follow a river from glacier to delta. SEEKHSCAPE gives them somewhere to go, something to do, and someone to explain it to:

1. **Ask** by voice or typing. Chirag answers, or opens the world and starts the tour at once, with no further clicks.
2. **Explore or experiment**: wire a circuit, lift a drain cover, climb the Grand Gallery, read a rain gauge. Results come from deterministic code, never from AI.
3. **Explain** what you found, aloud or in writing.
4. **Get feedback**: Chirag names what was right, corrects misconceptions and asks a follow-up.

Voice is central because explaining *is* the learning task, and one sentence can ask, travel, change an experiment or answer. Typing does all of it too.

It is a practice and concept-understanding companion. It does not replace teachers or physical labs.

## Learning worlds

The home page (`/`) offers three worlds. Each topic is labelled **Available** or **Coming next**; unfinished topics are not clickable. Every world is lazily loaded.

| Route | World | What you do | Status |
|---|---|---|---|
| `/science/electricity` | **Science Laboratory** (the main hackathon demo) | Walk around a full laboratory. Collect a battery, knife switch and bulb from the shelf, place and wire them at the bench (3 electricity missions), or use the pendulum, particle-chamber and plant-cell stations (3 missions) | Available |
| `/science/circuit-workshop` | **Circuit Workshop** | LED polarity, series vs parallel, Ohm's law with an ammeter and voltmeter, a rheostat dimmer, and a short-circuit hunt with a fuse; 5 missions | Available |
| `/history/india?site=mohenjo-daro\|dholavira\|sanchi` | **Indian History: Three Sites** | Walk through three separate places: Mohenjo-daro (streets, a courtyard house, wells, drains with covers you can lift, the western mound and Great Bath; 3 missions), Dholavira (castle, reservoirs, streams, monsoon/dry toggle; 1 mission) and Sanchi (gateways, processional path, stairs and terrace, building phases; 1 mission). Overhead plans stay as an option | Available |
| `/history/ancient-egypt` | **Ancient Egypt** | Walk the Giza Plateau on real elevation data, climb the stair on the north face and walk through the Great Pyramid: descending and ascending passages, Grand Gallery, both chambers and the unfinished chamber, with a live section map. Today / Old Kingdom views, Nile seasons, evidence sorting; 5 missions | Available |
| `/geography/explorer` | **Earth Explorer and field trips** | A globe, 2D map and terrain profiles, plus eight walkable landscapes from real elevation data: the Ganga from Gaumukh to the Sundarbans, a monsoon laboratory on the Western Ghats, the Thar and the Deccan; 8 missions | Available |
| (cards) | Breadboard, later Indian history periods | | Coming next |

Every mission follows the same voice-first loop: a spoken briefing (Chirag reads it aloud, with captions and a mute switch), exploring or experimenting, predicting, explaining by voice or typing, reviewing and editing the transcript, then feedback and Chirag's follow-up question. Simulation results always come from deterministic code. History and Geography feedback is grounded in reviewed facts, and each fact is labelled **Evidence / Interpretation / Debated / Reconstruction / Approximate / Unknown**, with its source (see [`DATA_SOURCES.md`](DATA_SOURCES.md)). The server re-checks every mission completion.

## What works in the Electricity Lab

- **Walkable laboratory** (React Three Fiber, Blender GLB): WASD and mouse-look, touch pad, collision, guided stops, component pickup and placement, wiring at eye level or in a bench close-up.
- **Interactive components**: Blender-modelled 6 V cell, knife switch with an animated blade, and a bulb with a filament that warms up, a glow and a point light. All of it follows the circuit engine.
- **Dynamic wires**: click a terminal, then another, to lay a curved tube wire. Click a wire to select it and remove it. While current flows, glowing charges move along the wires from + to −.
- **Deterministic circuit engine** (pure TypeScript, mirrored in Python). It detects no wires, open circuits, a switch left open, short circuits, a bulb wired without the switch, and closed circuits. It is unit-tested, and no LLM is involved.
- **Three missions**: 01 *Light It Up* (build), 02 *Find the Fault* (repair a miswired circuit), 03 *Explain the Circuit* (explanation rubric). Each has a briefing, step-by-step guidance, a hint ladder, a reset, and a completion screen.
- **Chirag, the lab companion**: a hovering robot whose eye colour and motion follow your progress (idle, thinking, happy, concerned).
- **Tutor feedback**: the default is a rules-based tutor that works offline and detects four misconceptions. Gemini is optional, with schema validation, a check against the simulator state, and automatic fallback to rules.
- **One voice dock in every world**: Wispr Flow desktop dictation, optional browser speech, an optional direct Wispr API mode, and typed input that always works. Chirag asks about the object in front of you (see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)).
- **Anonymous progress**: stored in SQLite on a Docker volume and in the browser's localStorage. The server re-runs the circuit check before it marks a mission complete.
- **Accessibility and fallbacks**: every action has a keyboard alternative (terminal pickers, wire list, switch button, and an interactive SVG circuit diagram). If WebGL is unavailable, the diagram replaces the 3D view. Circuit status is shown with text and an icon, not colour alone. The layout stacks on small screens.

## Quick start (Docker)

```bash
docker compose up --build
```

Then open **http://localhost:3000**.

You don't need a `.env` file, API keys or the Wispr app. Startup, the 3D lab, all missions and typed tutor feedback work out of the box.

> If port 3000 is busy on your machine: `WEB_PORT=3080 docker compose up --build` and open http://localhost:3080.

What runs:

| Service | Image | Role |
|---|---|---|
| `web` | Node 22 build, then Nginx 1.27 | Serves the React app on host port 3000 and proxies `/api/*` to `api:8000` (same origin, no CORS). |
| `api` | Python 3.12-slim + FastAPI | Missions, tutor, attempts/progress, optional Wispr token minting. SQLite on the `seekhscape_data` volume. |

Both services have health checks (`/healthz` on web, `/api/health` on api).

## Optional cloud deployment (Vercel + Render)

You can also host the frontend on **Vercel** (Root Directory `frontend`, config `frontend/vercel.json`) and the FastAPI backend on **Render** (Blueprint `render.yaml` at the repo root, built from `backend/Dockerfile`). Set the public `VITE_API_BASE_URL` in Vercel to the Render URL, and add the Vercel origin to `CORS_ORIGINS` on Render. Docker Compose is unchanged. Full steps and troubleshooting are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Live: https://seekhscape.vercel.app (API: https://seekhscape.onrender.com, which sleeps when idle and loses saved progress on restart).

## Voice input options

Every mode fills the same editable box in Chirag's dock, and you review the text before sending it. The browser's own speech recognition (**Talk to Chirag**) is the fourth way; it has been tested only with a simulated microphone. Details and language status: [`docs/VOICE_AND_LANGUAGE.md`](docs/VOICE_AND_LANGUAGE.md).

1. **Wispr Flow desktop app (local dictation, no API key).** If the Wispr Flow desktop app is installed and signed in on your computer, click the explanation box, hold your Wispr push-to-talk shortcut, speak, and release. Wispr types the transcript into the focused box. On the demo laptop the shortcut is Caps Lock; set `WISPR_DESKTOP_SHORTCUT_LABEL=Caps Lock` in a private `.env` to show that label. This is **not** an embedded SDK. The website does not detect, launch or listen for Wispr or its hotkey. It only provides a normal text field.
2. **Direct Wispr Flow Voice Interface API (optional, needs approval).** This mode streams browser-microphone audio to Wispr over a WebSocket. It is turned on only after Wispr approves the organisation and issues an API key. To enable it, copy `.env.example` to `.env`, set `WISPR_API_ENABLED=true` and `WISPR_ORG_API_KEY=...`, and restart. The org key stays on the FastAPI backend. The browser only receives a short-lived client token from `POST /api/voice/session`. **Status: implemented but not tested against a live account, because no API key has been issued.** Without credentials the endpoint returns `503 VOICE_API_NOT_CONFIGURED` and the UI shows "not configured (optional)".
3. **Typed input (always available).** No microphone, app or key needed.

**Optional Gemini tutor:** copy `backend/.env.example` to `backend/.env` and set `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=...` and `GEMINI_MODEL=gemini-3.5-flash-lite`. The backend and Docker both read that file; Git and the Docker images ignore it. `frontend/.env` holds only the public `VITE_API_BASE_URL` (leave it empty locally). If the key is missing, invalid, slow, or the model contradicts the simulator, the app falls back to the rules tutor.

## Talk to Chirag: discovery, tours and questions

Every input method (browser microphone, Wispr Flow desktop dictation, the optional Wispr API, typing) sends the same transcript to one endpoint, `POST /api/conversation/message`. The reply is a short message plus validated actions:

- **"I want to learn about Mohenjo-daro"**, "Take me inside the Great Pyramid", "Show me the Ganga", or Hinglish such as "Mujhe pyramid ke andar le chalo": Chirag opens the right world and starts a guided tour. The flying Chirag leads you to each stop, and the reviewed lesson facts are spoken when you arrive. Say "continue", "pause the tour", "go back to the previous stop" or "let me explore on my own".
- **Questions** ("What is photosynthesis?", "Why did they build covered drains?") are answered first, from reviewed lesson facts with sources, and the matching world is only *offered*.
- **Commands in a world**: "take me to the Great Bath", "lift the drain covers", "close the switch", "set the particles to gas", "start the monsoon", "repeat that", "speak more slowly", "Isko Hindi mein samjhao". Resets ask for confirmation. Only places and controls the current world registers can run.
- **Mission explanations** still go to that world's own rubric tutor, so evaluation and simulation checks are unchanged.

Optional OpenAI for broader questions: set `OPENAI_ENABLED=true`, `OPENAI_API_KEY` and `OPENAI_MODEL` (a model ID your account can use) on the **backend** only (see `.env.example`). It uses the Responses API with a strict JSON schema, a timeout, an output cap and a per-session rate limit. It never decides routes or simulation results. API usage is billed by OpenAI separately from a ChatGPT subscription. Without a key, everything above still works from the built-in rules and lessons; the tests use mocks, and real calls with `gpt-4.1-mini` succeeded in English and Hindi on 30 November 2026.

## Architecture

```text
Browser ── http://localhost:3000 ──> Nginx (web)
  React + R3F 3D lab                   ├─ static SPA
  circuitEngine.ts (instant result)    └─ /api/* ──> FastAPI (api:8000)
  Zustand store                                      ├─ missions (source of truth)
  Explanation textarea <── Wispr desktop             ├─ tutor: rules (default) | Gemini (optional, validated)
                       <── typed input               ├─ attempts/progress → SQLite volume
                       <── optional Wispr API WS     ├─ circuit_service.py (re-validates completion)
                                                     └─ /voice/session (only when Wispr API configured)
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for details.

**Tech stack:** React 18, TypeScript (strict), Vite 5, Three.js, React Three Fiber, Drei, Tailwind CSS 3, Zustand, lucide-react · Python 3.12, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2, SQLite, httpx · Vitest + Testing Library, pytest · Docker Compose, Nginx.

### Key API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/config/public` | Public feature flags only (never secrets) |
| GET | `/api/missions`, `/api/missions/{id}` | Mission definitions |
| POST | `/api/attempts` | Start an anonymous attempt |
| POST | `/api/attempts/{id}/events` | Record a visited place for a guide mission (only ids allowed for that mission; idempotent) |
| POST | `/api/attempts/{id}/complete` | Complete an attempt; the server re-evaluates the circuit, workshop or visits |
| GET | `/api/progress/{anonymous_client_id}` | Progress summary |
| POST | `/api/tutor/feedback` | Tutor feedback (rules or Gemini) |
| POST | `/api/voice/session` | Short-lived Wispr client token (direct API mode only) |

## Local development (without Docker)

```bash
# backend
cd backend && python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # (Linux/macOS: .venv/bin/pip)
.venv/Scripts/python -m uvicorn app.main:app --port 8000
# frontend (separate terminal)
cd frontend && npm ci && npm run dev      # http://localhost:5173, proxies /api to :8000 (override with API_PROXY_TARGET)
```

## Tests and verified commands

Verified on 30 November 2026. Full results: [`docs/evaluation/FINAL_TEST_EVIDENCE.md`](docs/evaluation/FINAL_TEST_EVIDENCE.md). How to run each: [`docs/TESTING_STRATEGY.md`](docs/TESTING_STRATEGY.md).

| Command | Result |
|---|---|
| `npm --prefix frontend run check` | ESLint clean, strict types, 424 tests passed, production build |
| `ruff check app` and `python -m pytest -q` (backend folder, after `pip install -r requirements-dev.txt`) | clean, 1,563 tests passed |
| `npm --prefix frontend run e2e` (needs the running site) | 55 browser tests passed: 16 journeys, 15 voice, 16 accessibility (axe, keyboard), 8 performance |
| `python tools/quality/secret_scan.py` | clean |
| `docker compose up --build` from a clean clone with no `.env` | healthy (port 3200 here); all browser tests passed; no AI service called |

Not tested by any of these: a real microphone, audible speech, Wispr, phones, screen readers.

Tests never call a paid service; external HTTP is mocked. CI (`.github/workflows/ci.yml`) needs no secrets.

**Original code size** (non-blank, non-comment lines, counted with `grep -cvE` over `frontend/src` and `backend/app`): about 2,400 lines of TypeScript/TSX app code and 850 lines of Python app code, plus about 530 lines of tests. Lockfiles, dependencies and generated output are excluded.

## Security, privacy and accessibility

Keys stay on the server. Requests are validated, sized and rate-limited, AI calls have a budget, and the server decides every mission result. No audio is stored; explanation text is saved under a random id. The design target is WCAG 2.2 AA, with no conformance claim.

## Documentation

| Topic | Document |
|---|---|
| Product, limits, changes | [Overview](docs/PRODUCT_OVERVIEW.md) · [Known limitations](docs/KNOWN_LIMITATIONS.md) · [Changelog](CHANGELOG.md) · [Build log](docs/BUILD_PROGRESS.md) |
| Engineering | [Architecture](docs/ARCHITECTURE.md) · [API](docs/API_REFERENCE.md) · [Testing](docs/TESTING_STRATEGY.md) · [Performance](docs/PERFORMANCE.md) · [Audit](docs/EXISTING_PROJECT_AUDIT.md) |
| Voice and AI | [Voice and language](docs/VOICE_AND_LANGUAGE.md) · [AI behaviour and tool safety](docs/AI_BEHAVIOUR_AND_TOOL_SAFETY.md) |
| Safety | [Security](docs/SECURITY.md) · [Threat model](docs/THREAT_MODEL.md) · [Privacy](docs/PRIVACY_AND_DATA_HANDLING.md) · [Accessibility](docs/ACCESSIBILITY.md) |
| Content | [Provenance](docs/CONTENT_PROVENANCE.md) · [Data sources](DATA_SOURCES.md) · [Asset credits](ASSET_CREDITS.md) |
| Running it | [Deployment](docs/DEPLOYMENT.md) · [Operations and troubleshooting](docs/OPERATIONS_AND_TROUBLESHOOTING.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Submission checklist](docs/SUBMISSION_CHECKLIST.md) |
| Evaluation evidence | [Scorecard](docs/evaluation/EVALUATION_SCORECARD.md) · [Traceability](docs/evaluation/REQUIREMENTS_TRACEABILITY.md) · [Results](docs/evaluation/FINAL_TEST_EVIDENCE.md) |

## Directory structure

```text
backend/app/        api, core (config, limits, request guard), content, services, db, tests
frontend/src/       pages, worlds (scenes), components, features (logic), api, store
frontend/e2e/       browser, accessibility and performance tests
frontend/public/    models, textures, elevation grids, video
tools/              Blender scripts, data preparation, offline export, secret scan
docs/               documentation and evaluation evidence
```

## Assets and licences

The walkable worlds use original Blender models (Draco GLBs built by the scripts in `tools/blender`). The overview views and Circuit Workshop use procedural geometry. Textures are bundled CC0 Poly Haven sets; Geography and Giza use open elevation and Natural Earth data. Full list in [`ASSET_CREDITS.md`](ASSET_CREDITS.md).

## Limitations and roadmap

- The worlds are reconstructions and simplified models; each states its scale and what is inferred. The Nile scene, globe and Circuit Workshop bench are not walkable. No ambient audio, KTX2 textures or rigged avatar yet.
- Not tested on real equipment: microphone, audible speech, Wispr, phones, screen readers. Hindi, Hinglish, Kannada, Tamil and Telugu are betas that no native speaker has reviewed, with lesson facts in English. Full list: [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md).
- Facts marked "search snippet" in `DATA_SOURCES.md` need a human check before classroom use.


**Current limitations**
- Mouse capture depends on the browser; drag-to-look and touch are the fallbacks.
- The circuit engine supports one battery, one bulb, one switch and ideal wires. It checks topology only; it does not model resistance or current values.
- The rules tutor uses keyword/regex rubrics in English, with a few Hinglish phrases. It can miss unusual phrasings.
- Wispr desktop dictation depends on the user's own installed and signed-in Wispr Flow app. The direct Wispr API mode has not been tested live (no approved key).
- Progress is anonymous and per device. There are no accounts or teacher view, by design for this round.

**Roadmap**
Reviewed wording and lessons in five Indian languages; login, teacher view and progress across devices; optics, magnetism and a breadboard; more places; lighter textures for phones; a small classroom pilot with teacher feedback. None of these exists yet.
