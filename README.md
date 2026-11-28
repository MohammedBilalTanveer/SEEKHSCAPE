# BolKeSeekho

**Speak. Experiment. Discover.**

BolKeSeekho is a voice-first, interactive 3D science laboratory. Students build real circuits on a 3D lab bench, watch what happens, explain their thinking out loud (or by typing), and get supportive feedback from **Chirag**, a small AI lab companion. This hackathon prototype focuses on **electricity and circuits** for Classes 8–10.

![BolKeSeekho electricity lab with a glowing bulb](docs/screenshots/lab-bulb-on.jpg)

> Demo video: _add YouTube link here after upload_ · Pitch deck: [`docs/pitch/BolKeSeekho_Pitch_Deck.pdf`](docs/pitch/BolKeSeekho_Pitch_Deck.pdf)

---

## Problem and solution

Many students learn circuits by memorising diagrams. They rarely get to wire something up, predict what will happen, see it fail, and explain why. Lab time, equipment and supervision are limited. UDISE+ 2025-26 reports that 57.6% of schools with secondary sections have an integrated science lab (Table 7.23), so many students have no lab at all.

BolKeSeekho gives students a practice lab they can open in a browser:

1. **Get a mission**, for example "Light It Up".
2. **Build it** on a 3D bench: click terminals to lay wires, then flip the knife switch.
3. **Observe**: the bulb glows only when a deterministic circuit engine says the path is complete.
4. **Explain**: speak with Wispr Flow dictation, or type.
5. **Get feedback**: Chirag spots common misconceptions and asks a guiding question.

It is a practice and concept-understanding companion. It does not replace teachers or physical labs.

## What works in this prototype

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
| `api` | Python 3.12-slim + FastAPI | Missions, tutor, attempts/progress, optional Wispr token minting. SQLite on the `bolkeseekho_data` volume. |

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
| POST | `/api/attempts/{id}/complete` | Complete an attempt; the server re-evaluates the circuit |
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
| `cd frontend && npm test` (Vitest) | 23 tests passed: circuit engine, store wiring/switch/completion rules, explanation input, voice not-configured |
| `cd frontend && npm run build` | `tsc -b` strict typecheck and Vite production build succeed |
| `cd backend && python -m pytest -q` | 35 tests passed: health, public config (no secrets), missions, circuit, tutor misconceptions, Gemini fallback (mocked), Wispr token service (mocked), attempts/progress |
| `docker compose config` | valid |
| `docker compose up --build -d` with no `.env` | both containers healthy; `/` serves BolKeSeekho; `/api/health` 200; `/api/voice/session` 503 `VOICE_API_NOT_CONFIGURED` |

Tests never call Wispr or Gemini; external HTTP is mocked.

**Original code size** (non-blank, non-comment lines, counted with `grep -cvE` over `frontend/src` and `backend/app`): about 2,400 lines of TypeScript/TSX app code and 850 lines of Python app code, plus about 530 lines of tests. Lockfiles, dependencies and generated output are excluded.

## Assets and licences

All 3D geometry and textures in this prototype are procedural and original: Three.js primitives and canvas-drawn textures. No third-party models, HDRIs or images are bundled. See [`ASSET_CREDITS.md`](ASSET_CREDITS.md). The code is MIT-licensed ([`LICENSE`](LICENSE)).

## Limitations and roadmap

**Current limitations**
- The 3D room and components are procedural stand-ins for Blender GLB assets. The anchor-based layout (`frontend/src/features/circuit/layout.ts`) lets GLBs replace them without engine changes.
- The circuit engine supports one battery, one bulb, one switch and ideal wires. It checks topology only; it does not model resistance or current values.
- The rules tutor uses keyword/regex rubrics in English, with a few Hinglish phrases. It can miss unusual phrasings.
- Wispr desktop dictation depends on the user's own installed and signed-in Wispr Flow app. The direct Wispr API mode has not been tested live (no approved key).
- Progress is anonymous and per device. There are no accounts or teacher view, by design for this round.

**Roadmap**
Blender-authored GLB lab and components; more components (resistors, series/parallel bulbs, ammeter); predict-then-test prompts; Hindi/Kannada tutor responses; a teacher-authored mission format; a small classroom pilot with teacher feedback.
