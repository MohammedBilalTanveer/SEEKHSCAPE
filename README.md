# SEEKHSCAPE

**Speak. Experiment. Discover.**

SEEKHSCAPE is a voice-first, interactive 3D science laboratory. Students build real circuits on a 3D lab bench, watch what happens, explain their thinking out loud (or by typing), and get supportive feedback from **Chirag**, a small AI lab companion. This hackathon prototype focuses on **electricity and circuits** for Classes 8–10.

![SEEKHSCAPE electricity lab with a glowing bulb](docs/screenshots/lab-bulb-on.jpg)

> Demo video: _add YouTube link here after upload_ · Pitch deck: [`docs/pitch/SEEKHSCAPE_Pitch_Deck.pdf`](docs/pitch/SEEKHSCAPE_Pitch_Deck.pdf)

---

## Problem and solution

Many students learn circuits by memorising diagrams. They rarely get to wire something up, predict what will happen, see it fail, and explain why. Lab time, equipment and supervision are limited. UDISE+ 2025-26 reports that 57.6% of schools with secondary sections have an integrated science lab (Table 7.23), so many students have no lab at all.

SEEKHSCAPE gives students a practice lab they can open in a browser:

1. **Get a mission**, for example "Light It Up".
2. **Build it** on a 3D bench: click terminals to lay wires, then flip the knife switch.
3. **Observe**: the bulb glows only when a deterministic circuit engine says the path is complete.
4. **Explain**: speak with Wispr Flow dictation, or type.
5. **Get feedback**: Chirag spots common misconceptions and asks a guiding question.

It is a practice and concept-understanding companion. It does not replace teachers or physical labs.

## Learning worlds

The home page (`/`) offers three worlds. Each topic is labelled **Available** or **Coming next**; unfinished topics are not clickable. Every world is lazily loaded.

| Route | World | What you do | Status |
|---|---|---|---|
| `/science/electricity` | **Electricity Lab** (the main hackathon demo) | Wire a battery, knife switch and bulb; 3 missions | Available |
| `/science/circuit-workshop` | **Circuit Workshop** | LED polarity, series vs parallel, Ohm's law with an ammeter and voltmeter, a rheostat dimmer, and a short-circuit hunt with a fuse; 5 missions | Available |
| `/history/india?site=mohenjo-daro\|dholavira\|sanchi` | **Indian History: Three Sites** | Three separate sites, each with its own lesson and scene: Mohenjo-daro (brick grid, covered drains, Great Bath, artefacts; 2 missions), Dholavira (stone city, streams, check dams and reservoirs with a monsoon/dry toggle; 1 mission) and the Sanchi Great Stupa (Ashoka, Shunga and Satavahana phases; 1 mission). A multi-track timeline keeps the sites apart | Available |
| `/history/ancient-egypt` | **Ancient Egypt** | The Giza Plateau on real elevation data, with monuments at published coordinates and a Today vs Old Kingdom view (the apex is shown as unknown, never a capstone); a textured, solid-walled walk inside the Great Pyramid (arrow keys, section map, a non-walkable overlay of detected voids); materials; Nile seasons with a cross-section; evidence vs interpretation; 5 missions | Available |
| `/geography/explorer` | **Earth Explorer** | A 3D globe with Natural Earth II imagery and vector overlays: countries, rivers, India's physical regions, monsoon winds, a continent quiz and a 2D map fallback. A **terrain view** (`?view=terrain`) shows India, the Himalaya and the Western Ghats from SRTM-derived Terrain Tiles, with stated vertical exaggeration and elevation profiles in metres; 5 missions | Available |
| (cards) | Breadboard, Physics, Chemistry, Biology stations, later Indian history periods | | Coming next |

Every mission follows the same voice-first loop: a spoken briefing (Chirag reads it aloud, with captions and a mute switch), exploring or experimenting, predicting, explaining by voice or typing, reviewing and editing the transcript, then feedback and Chirag's follow-up question. Simulation results always come from deterministic code. History and Geography feedback is grounded in reviewed facts, and each fact is labelled **Evidence / Interpretation / Debated / Reconstruction / Approximate / Unknown**, with its source (see [`DATA_SOURCES.md`](DATA_SOURCES.md)). The server re-checks every mission completion.

## What works in the Electricity Lab

- **Modern 3D electricity lab** (React Three Fiber): workbench, shelves with glassware, windows, a whiteboard, soft daylight lighting. The room is procedural and loads from the bundle, with no runtime downloads.
- **Interactive components**: a 6 V lab cell (+/− posts), a knife switch with an animated blade, and a bulb with a glass envelope, a filament that warms up, a glow and a point light.
- **Dynamic wires**: click a terminal, then another, to lay a curved tube wire. Click a wire to select it and remove it. While current flows, glowing charges move along the wires from + to −.
- **Deterministic circuit engine** (pure TypeScript, mirrored in Python). It detects no wires, open circuits, a switch left open, short circuits, a bulb wired without the switch, and closed circuits. It is unit-tested, and no LLM is involved.
- **Three missions**: 01 *Light It Up* (build), 02 *Find the Fault* (repair a miswired circuit), 03 *Explain the Circuit* (explanation rubric). Each has a briefing, step-by-step guidance, a hint ladder, a reset, and a completion screen.
- **Chirag, the lab companion**: a hovering robot whose eye colour and motion follow your progress (idle, thinking, happy, concerned).
- **Tutor feedback**: the default is a rules-based tutor that works offline and detects four misconceptions. Gemini is optional, with schema validation, a check against the simulator state, and automatic fallback to rules.
- **Voice input in three modes**: Wispr Flow desktop dictation, an optional direct Wispr API mode, and typed input that always works (details below).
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

You can also host the frontend on **Vercel** (Root Directory `frontend`, config `frontend/vercel.json`) and the FastAPI backend on **Render** (Blueprint `render.yaml` at the repo root, built from `backend/Dockerfile`). Set the public `VITE_API_BASE_URL` in Vercel to the Render URL, and add the Vercel origin to `CORS_ORIGINS` on Render. Docker Compose is unchanged. Full steps and troubleshooting are in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Live URL: _not deployed yet_.

## Voice input options

All three modes write into the same editable **Explain your thinking** box. You always review and edit the text before you submit it.

1. **Wispr Flow desktop app (local dictation, no API key).** If the Wispr Flow desktop app is installed and signed in on your computer, click the explanation box, hold your Wispr push-to-talk shortcut, speak, and release. Wispr types the transcript into the focused box. On the demo laptop the shortcut is Caps Lock; set `WISPR_DESKTOP_SHORTCUT_LABEL=Caps Lock` in a private `.env` to show that label. This is **not** an embedded SDK. The website does not detect, launch or listen for Wispr or its hotkey. It only provides a normal text field.
2. **Direct Wispr Flow Voice Interface API (optional, needs approval).** This mode streams browser-microphone audio to Wispr over a WebSocket. It is turned on only after Wispr approves the organisation and issues an API key. To enable it, copy `.env.example` to `.env`, set `WISPR_API_ENABLED=true` and `WISPR_ORG_API_KEY=...`, and restart. The org key stays on the FastAPI backend. The browser only receives a short-lived client token from `POST /api/voice/session`. **Status: implemented but not tested against a live account, because no API key has been issued.** Without credentials the endpoint returns `503 VOICE_API_NOT_CONFIGURED` and the UI shows "not configured (optional)".
3. **Typed input (always available).** No microphone, app or key needed.

**Optional Gemini tutor:** set `LLM_PROVIDER=gemini` and `GEMINI_API_KEY=...` (backend only). If the key is missing, invalid, slow, or the model contradicts the simulator, the app falls back to the rules tutor.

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

These commands were run during the build. See [`docs/BUILD_PROGRESS.md`](docs/BUILD_PROGRESS.md) for the dated log.

| Command | Result |
|---|---|
| `cd frontend && npm test` (Vitest) | 61 tests passed: circuit engine, store/completion rules, explanation input, voice not-configured, API base URL, workshop solver and missions, geography data, terrain sampling and km/m profiles, Giza layout and levelled footprints, "no capstone", unknown voids never walkable, passages cut around chambers, Dholavira layout, Sanchi phases, separate site timelines, asset manifest, platform registry |
| `cd frontend && npm run build` | `tsc -b` strict typecheck and Vite production build succeed |
| `cd backend && python -m pytest -q` | 79 tests passed: health, public config (no secrets), missions, circuit, tutor misconceptions (including Hinglish), Gemini fallback (mocked), Wispr token service (mocked), CORS, attempts/progress, content integrity (every fact sourced), guide rubric tutor, workshop solver parity, server re-verification with tamper tests, site separation (Mohenjo-daro/Dholavira/Sanchi), visit-event validation and idempotency |
| `docker compose config` | valid |
| `docker compose up --build -d` with no `.env` | both containers healthy; `/` serves SEEKHSCAPE; `/api/health` 200; `/api/voice/session` 503 `VOICE_API_NOT_CONFIGURED` |

Tests never call Wispr or Gemini; external HTTP is mocked.

**Original code size** (non-blank, non-comment lines, counted with `grep -cvE` over `frontend/src` and `backend/app`): about 2,400 lines of TypeScript/TSX app code and 850 lines of Python app code, plus about 530 lines of tests. Lockfiles, dependencies and generated output are excluded.

## Assets and licences

All 3D geometry is procedural and original (Three.js primitives); **no GLB models are bundled**. The history worlds use bundled CC0 Poly Haven textures and a CC0 HDRI; Geography and Giza use Natural Earth II imagery (public domain) and elevation from Terrain Tiles (SRTM/GMTED2010/ETOPO1; attribution shown in the app). Nothing is hot-linked at runtime. See [`ASSET_CREDITS.md`](ASSET_CREDITS.md). The code is MIT-licensed ([`LICENSE`](LICENSE)).

## Limitations and roadmap

- All 3D is procedural: no Blender GLBs yet (see `docs/BLENDER_ASSET_BRIEF.md`). The pyramid interior, the three Indian sites and the Nile are simplified reconstructions; region outlines on the globe and some Giza outlines (causeway, mastaba fields, workers' town) are approximate. Terrain is resampled (India about 6.5 km, Himalaya about 3 km, Giza about 28 m) and is not survey grade.
- Voice modes: Wispr desktop dictation still needs the on-device test; the browser-microphone mode has not been tested with a real microphone; direct Wispr API mode has not been tested live. Tutor responses are English only. Hindi and Hinglish misconception phrases are recognised in the Electricity Lab, but Hindi and Kannada are not advertised.
- Facts marked "search snippet" in `DATA_SOURCES.md` need a human check before classroom use.


**Current limitations**
- The 3D room and components are procedural stand-ins for Blender GLB assets. The anchor-based layout (`frontend/src/features/circuit/layout.ts`) lets GLBs replace them without engine changes.
- The circuit engine supports one battery, one bulb, one switch and ideal wires. It checks topology only; it does not model resistance or current values.
- The rules tutor uses keyword/regex rubrics in English, with a few Hinglish phrases. It can miss unusual phrasings.
- Wispr desktop dictation depends on the user's own installed and signed-in Wispr Flow app. The direct Wispr API mode has not been tested live (no approved key).
- Progress is anonymous and per device. There are no accounts or teacher view, by design for this round.

**Roadmap**
Blender-authored GLB lab and components; more components (resistors, series/parallel bulbs, ammeter); predict-then-test prompts; Hindi/Kannada tutor responses; a teacher-authored mission format; a small classroom pilot with teacher feedback.
