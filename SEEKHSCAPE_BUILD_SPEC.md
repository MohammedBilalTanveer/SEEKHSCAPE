> **SUPERSEDED — historical initial prototype specification.** Kept for history. The current direction is in `docs/ARCHITECTURE.md`, `docs/contracts/VOICE_CONTRACTS.md` and `docs/IMPLEMENTATION_DECISIONS.md`.

# SEEKHSCAPE — Implementation Blueprint for the Hackathon Prototype

> **Purpose of this document:** This is the source-of-truth build specification to give to a coding CLI/agent. Follow the stages in order, implement a working vertical slice, test it in Docker, and prepare the required submission artifacts.
>
> **Prototype deadline supplied by the organiser:** 30 November 2026, 11:59 PM (India time).
>
> **Product direction:** A modern, realistic, immersive 3D science laboratory. Students enter the lab and begin experimenting immediately. A small AI science companion guides them. The first subject is electricity and circuits. Do not build a character-walking open world or a complete learning-management platform for this round.
>
> **Voice plan:** Support three paths: (1) the already-installed Wispr Flow desktop app, which inserts dictated text into the focused explanation field using the user-configured hotkey (the developer currently uses Caps Lock); (2) an optional direct Wispr Flow Voice Interface API integration if/when the organisation is approved and an API key is issued; and (3) typed input, which always works. Do not confuse the desktop app subscription with API access.

---

## 0. Instructions to the coding CLI — read this first

You are acting as a senior full-stack engineer and technical lead. Build the SEEKHSCAPE hackathon prototype in the current repository.

### Non-negotiable delivery requirements

1. The project must be a working prototype, not just a design mock-up.
2. The repository must be public-ready and contain original application code. Target at least 300 lines of meaningful, authored application code; do not count dependencies, generated bundles, lockfiles, copied templates, or generated model code toward this target.
3. `docker-compose.yml` must exist at the repository root.
4. `docker compose up --build` must work on a clean clone **without any `.env` file and without any secret/API key**.
5. The containerised app must expose the main website on host port `3000` (or another single clearly documented port, but use `3000` unless there is a compelling conflict).
6. The first screen must be the actual SEEKHSCAPE application, never a default Nginx, Vite, FastAPI, or framework welcome page.
7. Include `.env.example` with placeholder/blank optional integration values. Do not require it to start.
8. Never put secret values in frontend code, `VITE_*` variables, source control, Docker build arguments, screenshots, logs, or pitch materials.
9. Voice must work in three clearly distinguished modes: local Wispr desktop dictation into a focused text field (no API key), optional direct Wispr Voice Interface API (only after approval/key access), and typed input. Typed input must always work. Do not claim the desktop app is an embedded SDK or that the website can programmatically control its global hotkey.
10. AI must not be required to determine whether an electrical circuit works. Circuit correctness must be determined by deterministic application logic. AI is for tutoring, question interpretation, and feedback only.
11. Build in stages. At the end of each stage, run its checks before proceeding. Do not leave the project in a broken intermediate state.
12. Inspect the existing repository before changing it. Preserve useful existing work, do not overwrite files blindly, and do not create duplicate app roots.
13. Do not invent that an integration works. The local desktop dictation path is a user-invoked OS-level text-insertion workflow and must be manually tested on a machine with Wispr installed. Direct API mode must show not-configured until approved credentials are supplied. Never expose any secret.
14. Do not stop after generating files. Run tests, build the frontend, start Docker Compose, test the actual HTTP page and API health endpoint, inspect logs, and fix issues.

### Exact hackathon submission contract (must all be checked)

1. **Public GitHub repository:** set repository visibility to public. Include the complete source code and `docker-compose.yml` at the repository root.
2. **One-command startup:** `docker compose up --build` must work from a clean clone. The site must be available at `http://localhost:3000` (or clearly documented alternative, but use port 3000 here). The first page must be the actual SEEKHSCAPE screen, not a default server page.
3. **No-key startup:** the app must show its main screen and complete the core electricity mission without Wispr API, Gemini or any other secret. It must also work when no `.env` file exists.
4. **Environment template:** include `.env.example` with blank/placeholder values only. Do not commit `.env` or real keys. Compose must use defaults and must not require `env_file: .env`.
5. **Original code:** produce at least approximately 300 lines of meaningful, project-specific code written for this hackathon. Do not pad with comments, generated files, copied templates, vendor bundles or lockfiles. Record an honest count method/result in the README or progress notes.
6. **YouTube demo:** upload a public or unlisted video, maximum 3 minutes, showing the actual working product.
7. **Pitch deck PDF:** include readable text on problem/solution, target users and realistic reach, dependencies/services and fallbacks, and launch plan. Do not rely on images alone.
8. **Live link:** optional. If provided, test it. It may receive a small bonus but is not required and lack of one must not compromise the Docker submission.
9. **Submission timing:** organiser's stated deadline is 30 November 2026, 11:59 PM. Submit once only, so run the complete checklist before final submission.

### How to work

- First inspect the repository, existing dependencies, file structure, and current Git state.
- Write a brief implementation checklist in `docs/BUILD_PROGRESS.md` and keep it updated.
- Implement the smallest end-to-end vertical slice first: load lab → manipulate components → connect a circuit → validate it → receive feedback.
- Prefer simple, readable code over premature abstractions.
- Use strict TypeScript and Pydantic request/response models.
- Add useful error states, loading states and empty states. Request browser microphone permission only for optional direct API mode; local desktop Wispr dictation uses the desktop app permission and typed mode requires no microphone permission.
- Keep the main route usable at desktop sizes and adapt it to smaller screens. The 3D experience can be simplified on mobile.
- Avoid adding authentication, billing, teacher dashboards, multiplayer, advanced physics, or a large 3D campus in this prototype.

---

# 1. Product definition

## 1.1 Product name

**SEEKHSCAPE**

Suggested tagline: **Speak. Experiment. Discover.**

## 1.2 Problem

Many school students learn scientific concepts by reading explanations or memorising diagrams, but may not get enough opportunities to manipulate real equipment, test predictions, explain their reasoning, and learn from mistakes. Practical laboratory access can also be limited by equipment availability, class time, supervision, cost, or safety considerations.

Do not claim that SEEKHSCAPE replaces physical laboratories or teachers. Position it as an interactive practice and concept-understanding companion.

## 1.3 Solution

SEEKHSCAPE is a voice-first, interactive 3D science lab. A student receives an experiment mission, manipulates realistic 3D components, observes the result, explains their thinking aloud, and receives supportive feedback from an AI science companion.

## 1.4 First target audience

For the prototype, focus on **middle/high-school students, initially Classes 8–10**. This is an MVP audience choice, not a claim that the product is validated for every curriculum or board.

Potential secondary users:

- Science teachers who want additional practice activities.
- Schools with limited access to hands-on practice equipment.
- Parents supporting science learning at home.

Do not build separate parent/teacher portals in the prototype.

## 1.5 Prototype scope

### Must work in the prototype

1. A polished, modern 3D electricity laboratory.
2. A central experiment workbench.
3. 3D battery, bulb, switch and wire components.
4. Students can select/move components or connect named terminals through a clear interaction.
5. Wires are generated dynamically between terminals.
6. A deterministic circuit engine identifies whether the circuit is complete and whether the bulb should glow.
7. At least one complete mission works end-to-end.
8. A small AI companion appears in the lab and guides the student through the mission.
9. The student can explain their reasoning in a focused textarea. On the developer’s laptop, the installed Wispr Flow desktop app can dictate into that textarea when the student focuses it and uses the configured push-to-talk shortcut (currently Caps Lock). This local mode requires no website API key. Direct Wispr Voice Interface API transcription is an optional later path, activated only after organisation approval and a developer API key. Typed input always remains available.
10. The tutor responds with a hint/explanation, identifies at least a few known misconceptions, and never falsely declares an incomplete circuit successful.
11. The app stores a simple local learning/mission result (anonymous prototype progress is sufficient).
12. Docker starts the full application with no API keys or `.env` file.

### Recommended missions

Implement one mission fully before adding the others.

| Mission | Student task | Acceptance condition |
|---|---|---|
| 01 — Light It Up | Connect a battery, switch, bulb and wires to make the bulb glow. | A complete valid path exists and the switch is closed/on. |
| 02 — Find the Fault | Start with one broken/missing connection and repair it. | Student restores a complete valid path. |
| 03 — Explain the Circuit | Explain why the bulb glows or why an open circuit does not work. | Tutor checks the explanation against a simple concept rubric. |

If time is short, Mission 01 must be polished and fully functional. Mission 02 can be a second preset circuit state. Mission 03 can use a text/voice explanation flow attached to Mission 01.

### Explicitly out of scope

- Full school-management system.
- User login/signup and complex role management.
- Multiple subjects (chemistry, biology, full physics curriculum).
- Multiplayer or classroom live sessions.
- Character walking around a large campus/world.
- Real-time multiplayer physics.
- Full circuit simulation software or advanced electrical engineering solver.
- Teacher analytics dashboard.
- Mobile-native application.
- Production-grade student records or sensitive personal-data collection.

---

# 2. Recommended technology stack

Use a simple monorepo with a React frontend and FastAPI backend. Use Blender to prepare high-quality 3D assets; use React Three Fiber/Three.js to render and interact with those assets in the browser.

## 2.1 Frontend

| Concern | Technology | Reason |
|---|---|---|
| Framework | React + TypeScript + Vite | Fast development and type safety. |
| 3D renderer | Three.js + React Three Fiber | 3D scene inside the React application. |
| 3D helpers | `@react-three/drei` | GLB loading, environment, controls, text and helpers. |
| 3D asset format | GLB/glTF | Portable web-ready model format. |
| Styling | Tailwind CSS | Fast responsive UI. |
| UI components | Small custom components; optionally shadcn/ui if already installed | Keep the interface consistent and avoid unnecessary dependencies. |
| State | Zustand | Shared experiment, mission, voice and UI state. |
| API client | Native `fetch` with a small typed wrapper | Avoid unnecessary data-fetching complexity. |
| Local desktop voice | A normal, accessible HTML textarea plus clear on-screen instructions for the installed Wispr Flow desktop app | Wispr inserts its dictated text into the currently focused field. No browser microphone capture, API key, SDK, or global-hotkey listener is required for this path. |
| Direct API voice (optional) | Web Audio API + AudioWorklet + Wispr Voice Interface API WebSocket | Capture microphone audio in the browser only when approved API credentials are configured. |
| Required fallback | Typed textarea | Works on every clean clone, even when Wispr is not installed and no API/LLM secrets exist. |
| Testing | Vitest + React Testing Library; Playwright smoke test if time permits | Test core logic and the rendered app. |

Recommended packages (only add what is needed):

```bash
npm install three @react-three/fiber @react-three/drei zustand
npm install lucide-react
npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

Add Tailwind according to the current Vite/Tailwind installation instructions. Inspect the existing package versions before upgrading or replacing dependencies. Do not install duplicate icon, state, or UI libraries if equivalent packages are already present.

For Wispr audio conversion, follow the current official Voice Interface API quickstart. The official quickstart points to `wavtools` as a recommended browser audio/WAV helper. Confirm the package API against its current documentation before using it; do not copy an outdated code snippet blindly.

## 2.2 Backend

| Concern | Technology | Reason |
|---|---|---|
| API framework | Python 3.12 + FastAPI | Small, typed API surface and easy integration. |
| Validation | Pydantic | Request and response validation. |
| Database | SQLite + SQLAlchemy | No separate database service needed for the prototype. |
| AI provider | Provider interface; deterministic rules by default; optional Gemini adapter | The app works without external AI credentials. |
| Wispr API integration (optional) | Python `httpx` for short-lived client-token creation; browser WebSocket connects to Wispr | Organisation secret remains server-side. The desktop-app path requires no backend integration. |
| Tests | pytest + httpx TestClient | Test endpoints and business rules. |
| Server | Uvicorn | ASGI application server. |

Suggested Python packages:

```text
fastapi
uvicorn[standard]
pydantic
pydantic-settings
sqlalchemy
httpx
python-multipart
pytest
```

Add the Google Gen AI Python SDK only if implementing the optional Gemini adapter. Do not make the app depend on it when no Gemini key is configured.

## 2.3 3D creation and asset pipeline

Use **Blender** to design/customise the lab environment and prepare interactive GLB models.

Use these asset sources:

- Poly Haven — CC0 HDRIs, textures and general props: https://polyhaven.com/
- ambientCG — CC0 PBR textures: https://ambientcg.com/
- Sketchfab — scientific/electrical models; inspect the licence of each downloaded model: https://sketchfab.com/
- Fab — complete game-ready environment and laboratory prop packs: https://www.fab.com/

Prototype asset shortlist:

- `lab_room.glb` — one modern lab room; can be custom-built in Blender from modular geometry.
- `lab_workbench.glb` — central desk/workbench.
- `battery.glb` — separate terminals or named terminal anchors.
- `bulb.glb` — glass, metal base and filament separated if practical.
- `switch.glb` — base and moving lever separated.
- `resistor.glb` — optional for initial stretch.
- `lab_assistant.glb` — small friendly robot, ideally with simple idle/talk animations.
- Dynamic wires — generate in Three.js using curves/tube geometry; do not use a static wire asset for every possible connection.

Blender requirements:

1. Use realistic scale consistently (work in metres or apply one documented unit convention).
2. Apply transforms before export.
3. Use PBR-compatible materials.
4. Keep interactive subparts as separately named objects.
5. Add named empty objects for connection anchors, for example `positive_terminal`, `negative_terminal`, `bulb_terminal_a`, `bulb_terminal_b`.
6. Use sensible mesh names; remove hidden geometry and unused cameras/lights where appropriate.
7. Export GLB with embedded materials/textures where possible.
8. Preview the exported GLB in the browser; Blender viewport appearance is not proof that the web render will match.
9. Keep editable `.blend` source files outside the production asset folder or in a documented `assets-source/` directory.
10. Record creator, URL, licence and modifications in `ASSET_CREDITS.md`.

Visual direction:

- Modern, clean, realistic educational laboratory.
- White/neutral walls, glass, steel, realistic work surfaces and daylight/soft studio lighting.
- Subtle blue accents; avoid making the whole room a dark neon sci-fi environment.
- Small, friendly, slightly stylised robot companion; it need not be photorealistic.
- The experiment table and electrical components should be the visual focus.

Performance guidance (initial targets, measure in-browser):

- Prefer 1K textures for most objects; reserve 2K for close-up hero assets.
- Use Draco or Meshopt geometry compression where it actually reduces payload.
- Use KTX2/Basis texture compression if the pipeline is stable.
- Lazy-load the 3D lab and experiment-specific assets.
- Limit real-time shadow casters; bake/static-light where practical.
- Keep initial scene payload modest; avoid loading every future experiment at startup.
- Provide a low-quality or simplified scene fallback if WebGL is unavailable.

---

# 3. High-level architecture

## 3.1 Runtime architecture

```text
Browser on the student's computer
  |
  | HTTP: same-origin /api/*
  v
Nginx (frontend container, host port 3000)
  |                         \
  | serves React static app  \ proxy /api/*
  v                           v
React + R3F                 FastAPI (internal port 8000)
  |                           |
  |                           +--> Circuit / mission rules
  |                           +--> Tutor provider (rules by default)
  |                           +--> SQLite
  |                           +--> Optional Wispr client-token endpoint
  |
  +--> Explanation textarea (always available)
         |
         +--> Local Wispr desktop app (user manually invokes its hotkey)
         |      -> dictated text is inserted into the focused textarea
         |      -> no API key or browser microphone capture required
         |
         +--> Optional browser microphone + Wispr Voice API WebSocket
                -> only when approved API access and server key are configured
                -> short-lived client JWT; never expose organisation key
```

The local desktop-app path is ordinary text insertion into the focused field. The web page does not control, launch, inspect, or detect Wispr's global hotkey. The optional direct API path is a separate integration. The browser must **never** receive the organisation-level Wispr API key or Gemini API key; for direct API use it receives only a short-lived Wispr client JWT.

## 3.2 Why Nginx serves the website and proxies the API

For a reliable judge/tester workflow, expose one obvious URL:

- Host: `http://localhost:3000`
- Nginx serves the built React application.
- Nginx proxies `/api/` requests to the internal FastAPI service.
- FastAPI is not required to be exposed on a public host port.
- Frontend uses relative paths such as `/api/missions`, not hard-coded localhost URLs.

This avoids CORS configuration in the normal Docker submission path and ensures the containerised frontend calls the containerised backend correctly.

## 3.3 Main frontend experience

Build one main lab route with a 3D canvas and restrained UI overlays.

```text
┌─────────────────────────────────────────────────────────────────┐
│ SEEKHSCAPE       Electricity Lab        Mission 01      Menu   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Mission panel                         3D LAB CANVAS             │
│  Make the bulb glow!                   - Room/workbench           │
│  Instructions                         - Battery                  │
│  Objective                            - Bulb                     │
│  Hint                                 - Switch                   │
│                                       - Interactive terminals    │
│                                       - Dynamic connecting wires  │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│ AI companion / feedback                                      │
│ [Explanation textarea — click here, then use Wispr hotkey]     │
│ [Use desktop Wispr instructions] [Optional API mic] [Submit]  │
│ Transcript review, tutor response and next hint                │
└─────────────────────────────────────────────────────────────────┘
```

The exact layout can differ, but the first viewport must make the experiment obvious and usable. Do not bury the lab behind a generic dashboard.

---

# 4. Suggested repository structure

Use this structure unless the existing repository already has a good equivalent. Do not create a second nested project unnecessarily.

```text
seekhscape/
├── docker-compose.yml
├── .dockerignore
├── .gitignore
├── .env.example
├── README.md
├── ASSET_CREDITS.md
├── LICENSE                 # choose an appropriate repo licence; do not relicense third-party assets
├── docs/
│   ├── BUILD_PROGRESS.md
│   ├── ARCHITECTURE.md
│   ├── DEMO_SCRIPT.md
│   └── SUBMISSION_CHECKLIST.md
│
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── public/
│   │   ├── models/
│   │   │   ├── lab/lab_room.glb
│   │   │   ├── lab/workbench.glb
│   │   │   ├── electricity/battery.glb
│   │   │   ├── electricity/bulb.glb
│   │   │   ├── electricity/switch.glb
│   │   │   └── character/lab_assistant.glb
│   │   └── audio/             # optional sound effects, only if licensed/original
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── styles/
│       ├── api/
│       │   ├── client.ts
│       │   └── types.ts
│       ├── components/
│       │   ├── layout/
│       │   ├── lab/
│       │   │   ├── LabCanvas.tsx
│       │   │   ├── LabEnvironment.tsx
│       │   │   ├── LabLighting.tsx
│       │   │   ├── LabCamera.tsx
│       │   │   ├── LabAssistant.tsx
│       │   │   └── electricity/
│       │   │       ├── Battery.tsx
│       │   │       ├── Bulb.tsx
│       │   │       ├── Switch.tsx
│       │   │       ├── Wire.tsx
│       │   │       └── Terminal.tsx
│       │   ├── mission/
│       │   ├── voice/
│       │   │   ├── DesktopWisprHelp.tsx
│       │   │   ├── ExplanationInput.tsx
│       │   │   └── WisprApiMicControl.tsx   # render only if direct API is configured
│       │   └── feedback/
│       ├── features/
│       │   ├── circuit/
│       │   │   ├── circuitTypes.ts
│       │   │   ├── circuitEngine.ts
│       │   │   └── circuitEngine.test.ts
│       │   ├── missions/
│       │   ├── tutor/
│       │   └── voice/
│       │       ├── wisprApiClient.ts        # direct API mode only
│       │       ├── audioCapture.ts          # direct API mode only
│       │       └── voiceTypes.ts
│       ├── store/
│       │   └── experimentStore.ts
│       └── test/
│
└── backend/
    ├── Dockerfile
    ├── requirements.txt
    ├── app/
    │   ├── __init__.py
    │   ├── main.py
    │   ├── core/
    │   │   ├── config.py
    │   │   └── security.py
    │   ├── api/
    │   │   ├── health.py
    │   │   ├── missions.py
    │   │   ├── attempts.py
    │   │   ├── tutor.py
    │   │   └── voice.py
    │   ├── schemas/
    │   ├── services/
    │   │   ├── circuit_service.py
    │   │   ├── mission_service.py
    │   │   ├── tutor_service.py
    │   │   ├── wispr_api_service.py      # direct API mode only; no desktop-app automation
    │   │   └── providers/
    │   │       ├── base.py
    │   │       ├── rules_provider.py
    │   │       └── gemini_provider.py
    │   ├── db/
    │   │   ├── database.py
    │   │   └── models.py
    │   └── tests/
    │       ├── test_health.py
    │       ├── test_missions.py
    │       ├── test_tutor.py
    │       └── test_voice_config.py
    └── data/                  # mounted Docker volume; do not commit runtime DB
```

Use only modules that the project actually needs. Avoid empty placeholder directories and unnecessary abstraction.

---

# 5. Stage-by-stage development plan

## Stage 0 — Repository inspection and scope lock

### Tasks

1. Inspect the current repository and identify whether a frontend/backend already exists.
2. Inspect `package.json`, lockfiles, Python requirements, Docker files and existing assets.
3. Preserve useful files and existing working code.
4. Confirm the project root and document the actual commands available.
5. Create `docs/BUILD_PROGRESS.md` with all stages and checkboxes.
6. Record the agreed MVP: realistic electricity lab, one complete mission, voice + typed fallback, rules-based feedback, optional Gemini.

### Acceptance gate

- A short repo inventory exists.
- The implementation plan matches the existing repository.
- No unrelated feature work has begun.

## Stage 1 — Project skeleton and reliable Docker foundation

### Frontend tasks

1. Create or verify the React + TypeScript + Vite app.
2. Create the initial SEEKHSCAPE shell and branding.
3. Create a real loading/landing state that leads into the Electricity Lab.
4. Add a responsive app layout.
5. Make all API calls use relative `/api/...` paths.

### Backend tasks

1. Create FastAPI app at `backend/app/main.py`.
2. Add `GET /api/health` returning a small JSON status.
3. Add `GET /api/config/public` returning public feature flags only (never secret values).
4. Add typed settings with safe defaults.
5. Add a simple SQLite database connection and ensure the data directory exists.

### Docker tasks

- Frontend image: multi-stage build using Node, then Nginx to serve `dist`.
- Backend image: Python slim image with dependencies installed.
- Docker Compose starts both services.
- Nginx serves frontend on container port 80 and proxies `/api/` to `api:8000`.
- Expose frontend on host port 3000.
- Persist SQLite at `/app/data` using a named Docker volume.

### Acceptance gate

Run with no `.env` and no keys:

```bash
docker compose down -v
docker compose up --build -d
docker compose ps
curl -i http://localhost:3000/
curl -i http://localhost:3000/api/health
curl -i http://localhost:3000/api/config/public
```

The page must show SEEKHSCAPE, not a default server page. Health must return HTTP 200. Check `docker compose logs --tail=200` for errors.

## Stage 2 — Visual identity and 3D lab scene

### Visual requirements

Create a modern realistic lab, not a Kenney-style cartoon environment.

- White/neutral lab interior.
- Realistic workbench with metal/wood/glass materials.
- A controlled camera angle that clearly shows the experiment table.
- Soft daylight/area lighting and a restrained accent colour.
- Small AI robot companion as a secondary visual element.
- Main experiment components large enough to be selected and understood.

### Blender asset requirements

1. Build or assemble the lab room in Blender.
2. Import licensed realistic assets for furniture/equipment where useful.
3. Separate interactive electrical objects.
4. Add terminal anchors to battery, bulb and switch.
5. Apply transforms and verify scale.
6. Export GLB files.
7. Add asset licence credits.
8. Test the exported GLB files in the browser, not only in Blender.

### React Three Fiber tasks

1. Create `<LabCanvas />` and isolate the Canvas from DOM overlay UI.
2. Create `<LabEnvironment />` to load the static room GLB.
3. Create `<LabLighting />` with environment and focused lights.
4. Create component models: battery, bulb, switch.
5. Add camera controls with constrained movement. Avoid allowing the camera to spin to useless angles.
6. Add object selection/highlight and a clear interaction cursor.
7. Add a 3D loading fallback and an error fallback.
8. Make sure the UI remains legible over the 3D canvas.

### Acceptance gate

- Lab room renders from locally bundled assets.
- No runtime download from a third-party asset URL.
- Camera is usable.
- Objects appear at the correct scale and position.
- Scene is stable after repeated navigation/re-render.
- WebGL failure does not blank the entire app; show a fallback message.

## Stage 3 — Interactive electricity circuit engine

This is the most important technical stage. Do not allow an LLM to decide the circuit's electrical state.

### Data model

Represent terminals and wires explicitly. Example TypeScript types:

```ts
export type ComponentKind = "battery" | "bulb" | "switch" | "resistor";

export interface Terminal {
  id: string;
  componentId: string;
  polarity?: "positive" | "negative";
  position: [number, number, number];
}

export interface WireConnection {
  id: string;
  fromTerminalId: string;
  toTerminalId: string;
}

export interface ComponentState {
  id: string;
  kind: ComponentKind;
  enabled?: boolean; // switch state
  position: [number, number, number];
  rotation: [number, number, number];
}

export interface CircuitState {
  components: ComponentState[];
  wires: WireConnection[];
  bulbOn: boolean;
  isComplete: boolean;
  validationMessage: string;
}
```

Adapt this to the final design rather than copying blindly. Keep the circuit engine pure: it should not import React, Three.js or Zustand.

### Interaction model

For the first prototype, prefer a reliable terminal-to-terminal click flow over complicated freehand cable drawing:

1. Student clicks a source terminal.
2. UI highlights it and displays “Select a destination terminal”.
3. Student clicks a destination terminal.
4. The app creates a wire connection between the two 3D anchor points.
5. The student can select/delete an existing wire.
6. A wire is rendered as a Three.js curve/tube between terminals.

Optional stretch: allow dragging one end of a wire to a terminal.

### Circuit logic

Implement a deterministic graph/path check for the supported simple circuit. At minimum validate:

- Battery positive and negative terminals are connected through an external path.
- The path passes through the bulb's two terminals.
- The switch is closed/on for the bulb to glow.
- There are no dangling or missing connections in the required path.

You may model the bulb filament and closed switch as conductive edges in a graph and wires as connection edges. For the simple MVP, do not attempt a general-purpose circuit solver. Add a clear comment describing the supported topology and its limitations.

### Visual feedback

- Circuit incomplete: bulb remains off; show a gentle hint.
- Circuit complete and switch open: bulb remains off; explain open circuit.
- Circuit complete and switch closed: bulb filament emissive material turns on; add a small point light only if performance permits; show success state.
- Disconnect wire: bulb turns off again.
- Toggle switch: bulb state updates immediately.

### Acceptance gate

Write unit tests for:

1. No wires → incomplete/off.
2. One missing connection → incomplete/off.
3. Complete path, switch open → complete but bulb off.
4. Complete path, switch closed → bulb on.
5. Removing a connection after success → bulb off.
6. Duplicate/self connections are rejected or safely ignored.

The same input state must always produce the same result.

## Stage 4 — Mission system and feedback loop

### Mission format

Create mission definitions as structured JSON/TypeScript data. Each mission should include:

- `id`
- `title`
- `objective`
- `introText`
- `startingCircuitState`
- `successCondition`
- `hints`
- `concepts`
- `misconceptions`
- `completionMessage`

### UI flow

1. Show a short mission briefing.
2. Enter/continue to the 3D experiment.
3. Give one instruction at a time.
4. Let the student experiment.
5. When the circuit state changes, update the mission guidance.
6. When the success condition is met, ask the student to explain why it works.
7. Give feedback and show a mission-complete state.

### Learning feedback

Make feedback supportive and specific. Example misconception rules:

| Student statement | Tutor interpretation | Suggested response |
|---|---|---|
| “The battery sends electricity to the bulb, so one wire is enough.” | Incomplete understanding of a complete circuit | “The battery provides the potential difference, but the circuit also needs a complete path. Can you connect the second side?” |
| “The bulb uses up all the current.” | Common current misconception | “The bulb transfers electrical energy, but current is not simply used up by the bulb. Let's trace the complete loop.” |
| “The switch is only decoration.” | Does not understand the switch's role | “Try opening and closing the switch. What changes in the circuit?” |
| “The bulb will glow even if one wire is disconnected.” | Does not understand an open circuit | “Try disconnecting one side and observe what happens. What does that tell you about the path?” |

Use keyword/rule checks for a deterministic fallback. The LLM may improve language and ask follow-up questions, but it must receive the simulator state and must not override the circuit engine.

### Acceptance gate

- One mission can be started, attempted, completed, and reset.
- Student gets contextual hints.
- Completion is based on circuit state, not merely a button press.
- Explanation feedback is separate from physical experiment validation.

## Stage 5 — Voice integration: local Wispr desktop first, direct API optional

This stage must support the developer's existing Wispr Flow desktop installation immediately, without waiting for developer-platform access. It must also leave a safe extension point for the direct Voice Interface API once the hackathon coordinators/Wispr team provide guidance and approved credentials.

### 5.1 Understand the three voice modes

SEEKHSCAPE must distinguish these modes in both code and UI.

| Mode | How it works | Needs API key? | Expected availability |
|---|---|---:|---|
| **A. Installed Wispr Flow desktop app** | Student focuses the explanation textarea, invokes the installed desktop app's configured push-to-talk shortcut, speaks, releases the shortcut, and Wispr inserts the transcript into the focused field. | No | Works on the developer's laptop where Wispr is installed, signed in, permitted to use the microphone, and has an active entitlement. Other users need their own compatible installation/account. |
| **B. Direct Wispr Voice Interface API** | SEEKHSCAPE captures microphone audio in the browser and streams it to Wispr's API using a short-lived client token minted by FastAPI. | Yes; approved organisation API key | Optional; implement/enable only after the organisation is approved and a key is actually issued. |
| **C. Typed input** | Student types their explanation directly into the same textarea. | No | Always available and required for clean-clone judging. |

**Important account distinction:** The one-month Premium/Pro access granted by the organisation is useful for using the normal Wispr Flow desktop application while that entitlement is active. It does not, by itself, prove that the account has Voice Interface API access or create an organisation API key. Wispr's current API quickstart says Flow API access is exclusive and the organisation must be approved by the Flow team before the API Keys dashboard is available. Keep API access marked optional/pending until confirmed. [Quickstart](https://api-docs.wisprflow.ai/quickstart) and [plans](https://docs.wisprflow.ai/articles/9559327591-f).

### 5.2 Mode A — use the installed Wispr Flow desktop app now

This is the first voice path to implement and test because the developer already has Wispr installed and has a one-month organisation-provided paid entitlement.

Wispr's documented desktop workflow is:

1. Open the application/page where you want to write.
2. Click the target text field so the caret is visible.
3. Press and hold the configured Push to talk shortcut while speaking.
4. Release the shortcut and wait for the formatted transcript to be inserted into the field that is focused at that moment.

Wispr's default Windows Push to talk shortcut is `Ctrl + Win`, but shortcuts are configurable. Wispr's current shortcut documentation says **Caps Lock alone is accepted for Push to talk or Hands-free mode**. The developer's local configuration currently uses Caps Lock. Check the actual binding in the Windows system-tray Wispr menu or Flow Settings → General → Shortcuts before the demo; do not assume that every evaluator has the same shortcut. [Starting dictation](https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation) · [Custom shortcuts](https://docs.wisprflow.ai/articles/2612050838-Supported-%26-Unsupported-Keyboard-Hotkey-Shortcuts).

#### Frontend behaviour

Build the student explanation flow around a normal textarea/input, not a custom audio-only widget.

- Show a clear field label: `Explain your thinking`.
- Add helper text: `Click this field, then use your Wispr Flow desktop shortcut to dictate. The transcript will appear here.`
- Provide a small `Focus explanation field` action that calls `.focus()` on the textarea. This action only focuses the field; it must not claim to launch Wispr or start dictation.
- Show an optional shortcut label supplied by public configuration. On the developer's local `.env`, set `WISPR_DESKTOP_SHORTCUT_LABEL=Caps Lock`. If the label is empty, show `your configured Wispr Flow shortcut`.
- When Wispr inserts text, React must receive the normal input/change event and update the textarea state. Manually test the actual desktop app with the actual browser and textarea. If the external insertion method produces a paste/input event, the controlled field must retain the inserted text and submit the complete value.
- Keep the text editable. The student must review the transcript and explicitly click `Submit explanation` before it is sent to the tutor.
- Do not clear the text if tutor submission fails. Preserve the experiment state and typed/dictated explanation.
- Keep typed input visible at all times. Do not require microphone permissions for this mode; the desktop application handles its own microphone permissions.

#### What the web application must NOT do in desktop mode

- Do not attempt to launch the Wispr desktop program from the browser.
- Do not attempt to listen for or intercept the global Caps Lock/Ctrl+Win hotkey.
- Do not use browser automation, clipboard polling, hidden native bridges, an unofficial SDK, reverse-engineered endpoints, or OS-level hooks.
- Do not claim that the website detects whether Wispr is installed or whether the user has Premium. A normal web page cannot reliably inspect another desktop application or the user's paid entitlement.
- Do not label desktop mode `API connected`. It is a user-invoked external dictation method that inserts text into a focused field.

#### On-screen copy recommended for the prototype

```text
VOICE INPUT

Use Wispr Flow on this computer
1. Click the explanation box below.
2. Hold your configured Wispr Flow shortcut while speaking.
3. Release it and wait for your words to appear.
4. Review the transcript, then submit it.

Current shortcut on this demo device: Caps Lock

No Wispr app? No problem — type your explanation below.
```

The phrase `on this demo device` makes it clear that the shortcut and installed desktop app are local to the developer's machine, not requirements for all judges or visitors.

#### Manual desktop integration test

Run this on the actual Windows laptop used for the demo:

1. Confirm Wispr Flow is signed in and the organisation-provided plan is active in the app's Plans/Billing view.
2. Confirm microphone permission and the chosen microphone in Wispr settings.
3. Open the Windows tray menu → Shortcuts, or Settings → General → Shortcuts. Confirm the Push to talk row actually lists Caps Lock. If it does not, either configure it or update `WISPR_DESKTOP_SHORTCUT_LABEL` to the real shortcut.
4. Run SEEKHSCAPE locally (preferably through Docker at `http://localhost:3000`).
5. Start Mission 01 and click inside the explanation textarea until the caret is visible.
6. Hold Caps Lock long enough to begin dictation (Wispr documents that a very short tap can be treated as a cancelled start), say: `The bulb glows because the battery, wires and bulb form a complete closed path.`, then release.
7. Wait for the transcript to appear. Check punctuation/formatting, edit if necessary, then click Submit explanation.
8. Confirm the tutor uses the inserted explanation and the mission state remains unchanged.
9. Repeat after clicking somewhere else and then refocusing the textarea, to verify correct focus behaviour.
10. Test typing with Wispr closed/not running. The app must still work.

If text does not appear, first check that the textarea is focused, the hotkey is correct, Wispr is signed in, the microphone permission is granted, and the shortcut is held rather than tapped. Wispr's help centre notes that the final text is inserted into the field focused at dictation completion. [Wispr first dictation guide](https://docs.wisprflow.ai/articles/6409258247-starting-your-first-dictation).

### 5.3 Mode B — optional direct Wispr Flow Voice Interface API

Implement this as an optional provider, but do not block the MVP or current desktop workflow on it.

Official references:

- API quickstart and approval requirement: https://api-docs.wisprflow.ai/quickstart
- Generate client access token: https://api-docs.wisprflow.ai/generate_access_token
- WebSocket API: https://api-docs.wisprflow.ai/websocket_api
- WebSocket browser quickstart: https://api-docs.wisprflow.ai/websocket_quickstart
- Usage and billing: https://api-docs.wisprflow.ai/usage_billing

Before enabling this path:

1. Confirm with the hackathon coordinators/Wispr contact whether a project/org key is available for participants.
2. Confirm that the developer organisation is approved in the Wispr Developer Platform.
3. Obtain the official organisation-level API key from the approved dashboard or from the official coordinator process.
4. Confirm current endpoints, usage/pricing, supported languages, limits and permitted demo usage from the live official docs/coordinator instructions.
5. Store the API key only as a backend environment variable or secret. Never paste it into a source file, frontend variable, GitHub issue, README, screenshot, video or chat transcript.

If API access is not granted by the deadline, leave Mode B disabled and demonstrate Mode A on the developer's laptop plus typed fallback in the Docker clean-clone check. Do not invent a key or imply API integration is live.

### 5.4 Direct API authentication and audio flow

The approved direct API flow uses an organisation-level key to mint a short-lived client token. The organisation key is not sent to the browser.

```text
Student chooses “Wispr API voice” (only shown if available)
      |
      v
Frontend POST /api/voice/session
      |
      v
FastAPI checks WISPR_API_ENABLED and WISPR_ORG_API_KEY
      |
      v
FastAPI POSTs to /generate_access_token using:
Authorization: Bearer <ORG_API_KEY>
      |
      v
Wispr returns access_token + expires_in
      |
      v
FastAPI returns only short-lived client token + expiry + documented WS URL
      |
      v
Browser connects to Wispr client WebSocket using client token
      |
      v
Browser captures microphone audio only after explicit user action
      |
      v
Browser converts audio to documented 16 kHz, mono, signed 16-bit PCM WAV
      |
      v
Browser sends auth/start, equal-duration audio append packets, then commit
      |
      v
Final transcript appears in the same editable explanation textarea
      |
      v
Student reviews and submits it to tutor
```

The current token documentation describes `client_id` and `duration_secs` in the request and returns `access_token` plus `expires_in`; the org-level key is supplied as a Bearer authorization header. The current WebSocket docs recommend the client-auth endpoint `wss://platform-api.wisprflow.ai/api/v1/dash/client_ws?client_key=Bearer%20<CLIENT_KEY>`, then an auth/start message and audio append/commit messages. Audio is documented as base64 single-channel 16-bit PCM WAV sampled at 16 kHz. Follow the live official protocol exactly and test against the approved account; do not treat this spec as a substitute for the latest API schema. [Token docs](https://api-docs.wisprflow.ai/generate_access_token) · [WebSocket docs](https://api-docs.wisprflow.ai/websocket_api).

Recommended token settings: short lifetime, e.g. 10–15 minutes for a prototype voice session. Never persist client JWTs in localStorage. Keep them in memory only and discard after use.

### 5.5 Environment variables for Wispr

Use backend-only secrets and public, non-secret desktop help settings:

```dotenv
# Local desktop-app guidance (not a secret; does not detect or control Wispr)
WISPR_DESKTOP_MODE_ENABLED=true
WISPR_DESKTOP_SHORTCUT_LABEL=Caps Lock

# Direct Voice Interface API (optional, approval/key required)
WISPR_API_ENABLED=false
WISPR_ORG_API_KEY=
WISPR_API_BASE_URL=https://platform-api.wisprflow.ai/api/v1/dash
WISPR_CLIENT_TOKEN_TTL_SECONDS=900
WISPR_ALLOWED_LANGUAGES=en,hi,kn
```

`WISPR_DESKTOP_MODE_ENABLED` controls whether the UI displays the desktop-dictation instructions. It does not check whether the app is installed and does not invoke its shortcut. `WISPR_DESKTOP_SHORTCUT_LABEL` is only a visible text label. It is not a key binding and cannot change the shortcut configured in Wispr.

`WISPR_API_ENABLED` defaults to false. Direct API mode is available only if this flag is true and `WISPR_ORG_API_KEY` is non-empty. The exact API key format and endpoints must match the approved account's current documentation. Never use a `VITE_` prefix for the organisation key.

### 5.6 Backend API endpoints for voice

Implement:

- `GET /api/config/public` — expose safe availability flags for desktop instructions, direct API and typed fallback.
- `POST /api/voice/session` — mint a short-lived client token only when direct API is configured and approved.

Example public config (safe, no secrets):

```json
{
  "voice": {
    "desktop_instructions_enabled": true,
    "desktop_shortcut_label": "your configured Wispr Flow shortcut",
    "direct_api_available": false,
    "typed_input_available": true,
    "default_mode": "typed_or_desktop"
  }
}
```

Example direct API session response (only when enabled):

```json
{
  "provider": "wispr_api",
  "access_token": "<short-lived-client-jwt>",
  "expires_in": 900,
  "websocket_url": "wss://platform-api.wisprflow.ai/api/v1/dash/client_ws"
}
```

The API session response may include the short-lived client JWT because the browser needs it for client authentication. It must never include the org-level key, backend env values or upstream authorization headers. Do not expose any API token via `/api/config/public`.

If the direct API is disabled/missing credentials, return a controlled structured `VOICE_API_NOT_CONFIGURED` response (HTTP 503 or a documented feature-unavailable response). The UI should simply hide/disable the API-mic option; it must not treat this as an application-wide failure.

### 5.7 Frontend voice states and interaction

The explanation field is the common handoff point for every mode. Use these state values where relevant:

- `typed_ready` — typed explanation is available.
- `desktop_instructions` — show local Wispr setup/use guidance; no connection claim.
- `awaiting_external_dictation` — textarea is focused and UI tells the user to invoke their configured desktop hotkey.
- `api_not_configured` — optional API is unavailable; do not disable other modes.
- `requesting_permission` — browser requests microphone only for direct API mode.
- `connecting` — fetching a client token and opening the WebSocket.
- `recording` — browser microphone audio is being streamed for direct API mode.
- `transcribing` — API audio is committed and final text is pending.
- `transcript_ready` — transcript has been inserted into the editable field.
- `error` — explain the issue and preserve all experiment/text state.

Do not attempt to detect the desktop shortcut key in the website. The desktop mode UI is instructional; the transcript itself is the observable result when Wispr inserts text. Avoid adding a `window` Caps Lock event listener, because the app does not own the global shortcut and should not interfere with the user's system.

### 5.8 Privacy, cost and reliability

- Desktop mode: the app receives text inserted into its focused textarea; SEEKHSCAPE does not capture or store raw audio from this path.
- Direct API mode: request microphone permission only after explicit student action, display recording status, stop all tracks and close the socket on stop/cancel/navigation/error/timeout.
- Do not store raw audio for this prototype.
- Use anonymous attempt IDs. Avoid names, school details or other personal data in Wispr metadata.
- Keep transcription context minimal and limited to science vocabulary relevant to the experiment.
- Enforce a maximum direct-API recording duration (e.g. 60–90 seconds) and backend token/session rate limits.
- Confirm the approved API account's billing and usage limits with the coordinators before allowing repeated public use. Do not infer that the desktop Pro/Premium subscription includes API credits.
- Never block experiment controls if any voice provider fails.

### 5.9 Required fallback and acceptance gates

**With no Wispr app, no API key, and no `.env`:**

- `docker compose up --build` starts.
- The lab and missions work.
- The explanation textarea accepts typed text.
- Tutor feedback works using the deterministic rules provider.
- The UI does not falsely claim that desktop Wispr is installed or that API mode is connected.

**With the Wispr desktop app installed on the developer's computer:**

- User can focus the explanation textarea and invoke the configured shortcut.
- The transcript is inserted into the textarea.
- React state updates and submit uses the inserted transcript.
- The user can edit the transcript before submitting.
- The same process works after a reload and does not lose the active experiment.

**With approved direct API credentials:**

- `POST /api/voice/session` creates a client token.
- Organisation key is absent from frontend bundles, browser network responses, localStorage, logs and source control.
- Browser connects, captures audio, streams, commits and receives a final transcript.
- Microphone tracks and WebSocket close after the session.
- Failure falls back to textarea typing without losing the transcript/experiment state.

### 5.10 Wispr entitlement and API approval note

The developer currently has an organisation-provided one-month Premium/Pro entitlement for the normal Wispr Flow app. Use it for the local demonstration while the entitlement remains active. Before recording the demo, verify the actual plan and expiry in Flow → Plans and Billing. The published Flow plan comparison describes Pro as including unlimited dictation and other app benefits, but plan naming/entitlements may differ by organisation contract. API access is a distinct developer-platform approval process. Do not assume the Premium entitlement automatically provides an organisation API key or API usage credits.

## Stage 6 — AI tutor, with a deterministic fallback

### 6.1 Provider design

Define a small tutor interface such as:

```python
class TutorProvider:
    async def get_feedback(self, request: TutorRequest) -> TutorResponse:
        ...
```

Implement:

1. `RulesTutorProvider` — always available, default provider.
2. `GeminiTutorProvider` — optional provider when configured.

The app must use `RulesTutorProvider` if:

- `LLM_PROVIDER=rules`.
- API key is missing.
- External API times out.
- Model returns invalid structured output.
- Provider throws an exception.

### 6.2 Tutor input

Send the tutor:

- Mission ID and learning objective.
- Actual circuit result from deterministic engine (`complete`, `switch_state`, `bulb_on`, missing connection details).
- Student's explanation transcript/text.
- A small list of relevant concepts and misconception patterns.
- Recent conversation turns only if needed; keep context short.

### 6.3 Tutor output schema

Use structured output and validate it with Pydantic:

```json
{
  "message": "Helpful response for the student",
  "understanding": "developing",
  "identified_concept": "closed_circuit",
  "misconception": null,
  "next_hint": "Trace the path from one battery terminal to the other.",
  "encourage_retry": true
}
```

Allowed `understanding` values: `not_yet`, `developing`, `understood`.

### 6.4 Prompt requirements

The tutor must:

- Speak like a supportive science teacher for Classes 8–10.
- Use concise, age-appropriate language.
- Ask a guiding question instead of immediately revealing the answer where suitable.
- Distinguish what the student said from what the simulator actually shows.
- Never claim the bulb glows if the deterministic circuit engine says it does not.
- Never invent a circuit component that is not in the scene.
- Avoid shaming, punitive language or exaggerated praise.
- Not provide unsafe real-world instructions involving mains electricity. This is a low-voltage virtual educational simulation only.

### 6.5 Suggested environment variables

```dotenv
LLM_PROVIDER=rules
GEMINI_API_KEY=
GEMINI_MODEL=
LLM_TIMEOUT_SECONDS=12
```

Do not expose the Gemini key through Vite or the browser. It belongs only in backend environment variables.

### Acceptance gate

- Tutor works with no external AI credentials.
- At least three common misconceptions produce specific responses.
- If Gemini is enabled, the response is schema-validated.
- AI failure does not prevent completing the mission.

## Stage 7 — Persistence and progress

Keep persistence minimal.

Suggested SQLAlchemy entities:

### `MissionAttempt`

- `id`
- `anonymous_client_id`
- `mission_id`
- `started_at`
- `completed_at` (nullable)
- `experiment_success` (boolean)
- `explanation_text` (optional; avoid keeping it unless needed)
- `understanding_level` (nullable enum/string)
- `identified_concept` (nullable)

Do not collect a student's real name, school, email or precise location for this prototype.

Suggested endpoints:

- `GET /api/progress/{anonymous_client_id}`
- `POST /api/attempts`
- `POST /api/attempts/{attempt_id}/complete`

It is acceptable to keep recent progress in frontend state/local storage if persistence would delay the working prototype. If SQLite is implemented, persist its data through the Docker named volume.

### Acceptance gate

- A successful mission produces a result state.
- Refreshing the page does not create a fatal error if there is no previous progress.
- Database errors are handled gracefully.

## Stage 8 — Visual polish, accessibility and resilience

### Visual polish

- Ensure the initial camera composition shows the lab and key experiment objects.
- Use consistent scale, materials, lighting and visual language.
- Add hover/select outlines or a subtle highlight for interactable components.
- Add short animations when the switch toggles and bulb turns on.
- Make the AI companion gesture or change expression if the asset supports it; do not spend the prototype on complex rigging.
- Use a clean mission panel and one clear main action at a time.
- Avoid crowded dashboards, excessive gradients and excessive neon glow.

### Accessibility and usability

- Every important action must also have a keyboard/tap-accessible alternative where possible.
- Buttons have clear accessible names.
- Text has sufficient contrast.
- Voice is optional; all core progress must be possible using text and clicks.
- Provide explicit microphone permission and recording state only for direct API mode. Local desktop Wispr dictation uses the desktop app own permission; typed input needs no microphone.
- Do not use colour alone to communicate circuit status; combine colour with text/icon.
- On smaller screens, use a simplified camera and stack the instructions/feedback below or over the canvas.

### Resilience

- Show API loading and error states.
- Show WebGL unavailable fallback.
- Show all available voice paths accurately: desktop Wispr instructions (without claiming it is detected), optional API unavailable state, and always-visible typed fallback.
- Show AI unavailable fallback.
- Preserve the current experiment state after tutor/voice errors.
- Do not leak stack traces or secrets to the UI.

### Acceptance gate

A judge can enter the lab, complete the core experiment and receive feedback even if Wispr and Gemini are unconfigured.

## Stage 9 — Tests and quality checks

### Backend tests

At minimum test:

- Health endpoint.
- Public config has feature flags only and no secret values.
- Mission list returns expected mission definitions.
- Circuit validation outcomes.
- Rules tutor misconception responses.
- Wispr desktop mode is documented as a local text-insertion path and does not call a backend voice endpoint.
- Manual Wispr desktop dictation test: focused textarea → configured hotkey → inserted transcript → edited/submitted text. Record device/shortcut/test result in `docs/BUILD_PROGRESS.md`.
- Wispr API endpoint returns `VOICE_API_NOT_CONFIGURED` safely when disabled.
- Wispr token service is not called when API is disabled.
- Public config never reports desktop-app installation as detected.
- Gemini fallback selects rules provider when key is missing.

Use mocked HTTP calls for any tests that exercise external APIs. Tests must not make billable Wispr or Gemini requests.

### Frontend tests

At minimum test:

- Circuit engine functions.
- Wire creation/deletion updates derived state.
- Switch state toggles bulb state correctly.
- Voice UI handles not-configured response.
- Typed explanation can be submitted.
- Mission completion requires the actual success condition.

### Manual browser test

1. Open `http://localhost:3000`.
2. Start Mission 01.
3. Connect components.
4. Toggle switch.
5. Confirm bulb state.
6. Disconnect a wire and confirm bulb switches off.
7. Enter a typed explanation.
8. Receive deterministic tutor feedback.
9. Complete mission and see result.
10. Refresh and confirm the app still starts.

### Required build commands

Document the commands actually used. Typical commands:

```bash
# Frontend
cd frontend
npm ci
npm run lint        # if configured
npm test            # if configured
npm run build

# Backend
cd ../backend
python -m pytest -q

# Docker, from repository root
cd ..
docker compose config
docker compose down -v
docker compose up --build -d
docker compose ps
curl -f http://localhost:3000/
curl -f http://localhost:3000/api/health
docker compose logs --tail=200
```

Do not claim a test passed unless you ran it and saw the passing result. If a command does not exist, either add a meaningful script or document that it is not configured; do not leave placeholder scripts that fail.

## Stage 10 — GitHub and clean-clone verification

### GitHub requirements

- Public repository.
- Clear project description and README.
- One default branch (unless the hackathon specifies otherwise).
- `docker-compose.yml` at repo root.
- `.env.example` at repo root.
- No secret keys, tokens, passwords, private audio, or user data in Git history.
- No large unlicensed assets.
- No generated build output or virtual environment committed.
- Keep repository size comfortably below the organiser's limits if one is specified.

### `.gitignore` must include at least

```gitignore
.env
.env.*
!.env.example
**/__pycache__/
**/*.py[cod]
.venv/
venv/
node_modules/
dist/
coverage/
.pytest_cache/
.vite/
.DS_Store
backend/data/*.db
backend/data/*.sqlite*
*.log
```

If the repository has other necessary environment templates, keep the explicit `.env.example` exception. Do not ignore `.env.example`.

### Clean-clone test

Use a fresh clone or clean temporary copy and run:

```bash
docker compose up --build
```

Do not create `.env` before this test. Confirm:

- Build succeeds.
- Containers become healthy.
- Port 3000 loads the actual app.
- The 3D lab assets load from the repo/container.
- Backend health is 200.
- Voice unavailable state is handled gracefully.
- Core experiment and typed tutor flow work.

## Stage 11 — Demo video (YouTube, maximum 3 minutes)

Create a clear live demo; avoid spending the full video explaining architecture.

Suggested script:

| Time | Demo section | What to show |
|---|---|---|
| 0:00–0:25 | Problem | Students often memorise circuit diagrams without enough hands-on experimentation or explanation. |
| 0:25–0:45 | Product introduction | Enter the realistic SEEKHSCAPE Electricity Lab and meet the AI science companion. |
| 0:45–1:30 | Experiment | Pick/connect the battery, bulb, wires and switch; show the bulb changing state. |
| 1:30–2:15 | Voice and understanding | On the developer laptop, click the explanation field and use the installed Wispr desktop hotkey (Caps Lock if that is the confirmed configured binding). Show the inserted transcript, edit it and submit. If desktop dictation fails or the recording is shown from a clean clone, use typed input. Demonstrate direct API only if actually approved and tested. |
| 2:15–2:40 | Learning result | Complete the mission and show what the student understood/needs to practise. |
| 2:40–3:00 | Impact and close | State target users, practical use and next step for school pilots. |

Recording checklist:

- Use the actual running Docker/local app, not a slide-only mock-up.
- Keep the browser zoom and camera view readable.
- Do not show API keys, environment files, developer console secrets or private information.
- Record a backup in case the local Wispr app/hotkey is unavailable or the direct voice API/network fails. Keep a typed explanation ready as the guaranteed fallback.
- The final upload must be public or unlisted and no longer than 3 minutes.
- Add the YouTube URL to the README and submission notes.

## Stage 12 — Pitch deck PDF

The organiser says the written content matters, not only pictures. Make the deck concise and text-rich enough that a reviewer can understand the product without watching the video.

Suggested 6-slide deck:

### Slide 1 — SEEKHSCAPE

- Tagline: Speak. Experiment. Discover.
- One-sentence description: A voice-first interactive 3D science laboratory where students build experiments, explain their thinking and receive guided feedback.
- State clearly that the prototype focuses on electricity circuits.

### Slide 2 — Problem

- Explain who experiences the problem: school students learning abstract science concepts, and teachers seeking additional hands-on practice opportunities.
- Explain why reading diagrams alone may not provide enough practice in prediction, manipulation and scientific reasoning.
- Avoid unsupported claims like “all Indian students lack labs”.
- Add credible, current India-relevant evidence only if verified. Cite the exact report/source in the deck notes or footnote.

### Slide 3 — Solution and prototype

- Explain the mission loop: receive challenge → manipulate 3D components → observe outcome → explain by voice → receive feedback.
- List what works in this prototype: 3D electricity lab, circuit-state logic, tutor feedback, voice integration/fallback.
- Clearly distinguish implemented features from future roadmap.

### Slide 4 — Users and potential reach

- Primary: students in Classes 8–10.
- Secondary: science teachers and schools.
- State a defensible market sizing method. Use current official education datasets (for example, UDISE+ reports) and clearly separate total school enrolment from the narrower target age/class segment.
- Do not invent a market-size number. If a reliable class-specific figure is not available, label the number as an estimate, explain the calculation and cite the source/year.
- Show an achievable first cohort: one or two schools, one science teacher champion per school, and a small student pilot. Do not imply that pilots are already secured unless they are.

### Slide 5 — Dependencies, cost and fallback

List:

- Blender/GLB assets and Three.js/React Three Fiber for the 3D experience.
- Wispr Flow desktop app for the developer-led local demo: the app is installed/signed in on the demo computer and inserts speech into the focused text field through its configured hotkey. This is not an embedded SDK and does not require a SEEKHSCAPE API key.
- Optional Wispr Flow Voice Interface API for direct browser microphone transcription, only after developer-organisation approval and API-key issuance; org key stays on backend, and API usage/terms must be confirmed with Wispr/coordinators.
- The developer currently has a one-month organisation-provided Premium/Pro entitlement for the desktop app; do not assume the same entitlement, installation or API access is available to every student or judge.
- Gemini or another LLM as an optional tutor enhancement.
- FastAPI and SQLite for backend and prototype progress.

Fallbacks:

- No Wispr desktop app on a visitor/judge device → typed explanation remains available.
- Developer desktop app installed but not signed in/permissioned/active → show guidance and typed fallback; do not block the lesson.
- No approved Wispr API key/access → direct API mode remains disabled; desktop dictation on the developer laptop and typed input continue to work.
- No LLM key/outage → deterministic rules tutor provides basic feedback.
- No internet for external AI/voice → local circuit simulation and typed mission flow still work.
- Asset issue → bundled GLB assets and simplified local scene fallback.

Cost controls:

- Short voice sessions.
- Token generation rate limit.
- Avoid saving raw audio.
- Only send concise learning context to the tutor.
- Monitor provider usage and revisit cost before scaling.

### Slide 6 — Launch plan and growth

- Start with teacher-led demonstrations and a small student pilot.
- Gather feedback on clarity, age appropriateness, completion rate, misconceptions and device performance.
- Improve the electricity mission before adding another science topic.
- Expand to additional physics experiments only after the first learning loop is validated.
- Longer-term: teacher-created missions, additional Indian languages, more curriculum-aligned labs and school deployments.

Deck quality checks:

- All important information is selectable/searchable text, not flattened into images.
- Problem, solution, users, potential reach, dependencies/fallback and launch plan are explicit.
- Numbers have sources and years.
- The prototype's current capabilities are distinguished from roadmap items.
- Export as a readable PDF and inspect every page before submission.

## Stage 13 — Final submission checklist

### Code

- [ ] Public GitHub repository.
- [ ] `docker-compose.yml` at root.
- [ ] Main app served on port 3000.
- [ ] Clean Docker start without `.env`.
- [ ] `.env.example` exists and contains placeholders only.
- [ ] No secrets committed or exposed in frontend bundle.
- [ ] At least 300 lines of meaningful original application code.
- [ ] Core user journey works.
- [ ] Asset licences/attributions recorded.
- [ ] README has exact startup instructions.
- [ ] Clean-clone test completed.

### Demo

- [ ] YouTube public/unlisted.
- [ ] 3 minutes or less.
- [ ] Shows the working prototype.
- [ ] Does not show secrets or private information.
- [ ] URL added to submission materials.

### Pitch deck

- [ ] PDF exported and inspected.
- [ ] Problem and solution clearly stated.
- [ ] Target users identified.
- [ ] Potential reach supported by credible data or clearly explained estimate.
- [ ] Dependencies, cost considerations and fallbacks stated.
- [ ] Launch plan stated.
- [ ] Current features distinguished from future plans.

### Submission

- [ ] Submit only after all links and files are final.
- [ ] Verify the correct GitHub URL.
- [ ] Verify the YouTube URL.
- [ ] Verify the final PDF.
- [ ] Submit before 30 November 2026, 11:59 PM India time. Do not rely on a last-minute upload.

---

# 6. Environment variables — full explanation

## 6.1 Golden rule

The app must have useful defaults. A missing `.env` file must not crash startup.

Docker Compose automatically reads a root `.env` file for variable interpolation when one exists, but it does not automatically read `.env.example`. Therefore:

- Keep `.env.example` as documentation/template.
- Do not mark it as a required Compose `env_file`.
- In `docker-compose.yml`, use default interpolation such as `${WISPR_ORG_API_KEY:-}`.
- Backend settings must have their own defaults too.
- `docker compose up --build` must succeed when `.env` does not exist.

When a developer wants to enable optional provider integrations locally:

```bash
cp .env.example .env
# Edit .env and insert approved API credentials locally.
# Never commit .env.
docker compose up --build
```

## 6.2 Root `.env.example`

Create this file with placeholders only:

```dotenv
# Application
APP_ENV=development
DEBUG=false
APP_NAME=SEEKHSCAPE

# Database - use the Docker volume path in the container
DATABASE_URL=sqlite:////app/data/seekhscape.db

# AI tutor: rules is the safe default
LLM_PROVIDER=rules
GEMINI_API_KEY=
GEMINI_MODEL=
LLM_TIMEOUT_SECONDS=12

# Wispr Flow desktop application guidance (non-secret; does not control/detect desktop app)
WISPR_DESKTOP_MODE_ENABLED=true
WISPR_DESKTOP_SHORTCUT_LABEL=your configured Wispr Flow shortcut

# Wispr Flow Voice Interface API - optional and approval-only
WISPR_API_ENABLED=false
WISPR_ORG_API_KEY=
WISPR_API_BASE_URL=https://platform-api.wisprflow.ai/api/v1/dash
WISPR_CLIENT_TOKEN_TTL_SECONDS=900
WISPR_ALLOWED_LANGUAGES=en,hi,kn

# Optional operational limits
VOICE_MAX_SESSION_SECONDS=90
VOICE_TOKEN_RATE_LIMIT_PER_10_MINUTES=5
```

Do not insert actual API keys into the example file. The empty values are intentional. The shortcut label is non-secret display text only; set it to `Caps Lock` in your private local `.env` for your own demo device if that is the shortcut shown in Wispr Settings. Do not assume that shortcut on another user/device.

## 6.3 Docker Compose interpolation

Use Compose environment values with defaults. Conceptual example:

```yaml
services:
  api:
    build:
      context: ./backend
    environment:
      APP_ENV: ${APP_ENV:-production}
      DEBUG: ${DEBUG:-false}
      DATABASE_URL: ${DATABASE_URL:-sqlite:////app/data/seekhscape.db}
      LLM_PROVIDER: ${LLM_PROVIDER:-rules}
      GEMINI_API_KEY: ${GEMINI_API_KEY:-}
      GEMINI_MODEL: ${GEMINI_MODEL:-}
      LLM_TIMEOUT_SECONDS: ${LLM_TIMEOUT_SECONDS:-12}
      WISPR_DESKTOP_MODE_ENABLED: ${WISPR_DESKTOP_MODE_ENABLED:-true}
      WISPR_DESKTOP_SHORTCUT_LABEL: ${WISPR_DESKTOP_SHORTCUT_LABEL:-your configured Wispr Flow shortcut}
      WISPR_API_ENABLED: ${WISPR_API_ENABLED:-false}
      WISPR_ORG_API_KEY: ${WISPR_ORG_API_KEY:-}
      WISPR_API_BASE_URL: ${WISPR_API_BASE_URL:-https://platform-api.wisprflow.ai/api/v1/dash}
      WISPR_CLIENT_TOKEN_TTL_SECONDS: ${WISPR_CLIENT_TOKEN_TTL_SECONDS:-900}
      WISPR_ALLOWED_LANGUAGES: ${WISPR_ALLOWED_LANGUAGES:-en,hi,kn}
      VOICE_MAX_SESSION_SECONDS: ${VOICE_MAX_SESSION_SECONDS:-90}
      VOICE_TOKEN_RATE_LIMIT_PER_10_MINUTES: ${VOICE_TOKEN_RATE_LIMIT_PER_10_MINUTES:-5}
    volumes:
      - seekhscape_data:/app/data
    expose:
      - "8000"
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=3)"]
      interval: 15s
      timeout: 5s
      retries: 5

  web:
    build:
      context: ./frontend
    depends_on:
      api:
        condition: service_healthy
    ports:
      - "3000:80"
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1/healthz"]
      interval: 15s
      timeout: 5s
      retries: 5

volumes:
  seekhscape_data:
```

This is a reference configuration; the CLI should create and verify the exact working files. Ensure the Nginx configuration proxies `/api/` to `http://api:8000` and serves the React SPA route fallback.

## 6.4 Backend settings behavior

At startup:

- Desktop instructions are enabled according to `WISPR_DESKTOP_MODE_ENABLED` (default true); this only controls static UI guidance and does not detect, launch or control the Wispr app.
- `WISPR_DESKTOP_SHORTCUT_LABEL` is a non-secret UI label only; set it to `Caps Lock` in the developer's local `.env` if that is the confirmed shortcut.
- Direct API mode is unavailable unless `WISPR_API_ENABLED=true` and `WISPR_ORG_API_KEY` is non-empty. Do not validate the desktop entitlement or claim app installation from the backend.
- If `WISPR_API_ENABLED=false`, set direct API state to unavailable even if a key happens to be present.
- If no `GEMINI_API_KEY`, select the rules tutor.
- If `LLM_PROVIDER=gemini` but the key is missing, log a safe warning and fall back to rules rather than crash.
- Do not print secret values in startup logs.
- Do not validate optional API keys by calling external services during Docker startup.

`GET /api/config/public` may return:

```json
{
  "app_name": "SEEKHSCAPE",
  "voice": {
    "desktop_instructions_enabled": true,
    "desktop_shortcut_label": "your configured Wispr Flow shortcut",
    "direct_api_available": false,
    "typed_input_available": true,
    "default_mode": "typed_or_desktop"
  },
  "tutor": {
    "provider": "rules",
    "available": true
  },
  "lab": {
    "subject": "electricity",
    "available": true
  }
}
```

This is public configuration only. Never return environment values, API key prefixes, token values, account IDs or secret validation responses.

## 6.5 Frontend environment variables

Prefer **no frontend secrets and no required Vite environment variables**. The frontend should call relative `/api` routes. The backend tells it safe feature flags and desktop-instruction labels through `/api/config/public`. The local desktop mode is not a browser API integration: it is a focused text field receiving text inserted by the installed desktop app.

Never use:

```dotenv
VITE_WISPR_ORG_API_KEY=...
VITE_GEMINI_API_KEY=...
```

Anything prefixed with `VITE_` is bundled into browser-visible code and is not secret.

---

# 7. API contract summary

Implement only the endpoints needed by the prototype.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Container health check. |
| GET | `/api/config/public` | Public capability flags and fallbacks. |
| GET | `/api/missions` | List available electricity missions. |
| GET | `/api/missions/{mission_id}` | Return one mission definition. |
| POST | `/api/attempts` | Create/start an anonymous mission attempt. |
| POST | `/api/attempts/{attempt_id}/complete` | Persist completion result. |
| POST | `/api/tutor/feedback` | Return tutor feedback from rules or optional LLM. |
| POST | `/api/voice/session` | Mint short-lived Wispr client JWT only when direct API is enabled and approved; not used for local desktop-app dictation. |

Keep the actual circuit validation on the frontend TypeScript engine for immediate visual response; optionally duplicate/verify the simple mission condition in the backend before persisting completion. Do not trust a frontend “success” flag blindly when storing results: include the circuit state and validate the required conditions server-side as well.

Example tutor request:

```json
{
  "mission_id": "electricity_01",
  "experiment": {
    "is_complete": true,
    "switch_on": true,
    "bulb_on": true,
    "missing_connections": []
  },
  "student_explanation": "The battery and wires create a complete path, so the bulb glows."
}
```

Example tutor response:

```json
{
  "message": "Good explanation. The circuit is complete, so current can flow through the bulb when the switch is closed.",
  "understanding": "understood",
  "identified_concept": "closed_circuit",
  "misconception": null,
  "next_hint": "Try opening the switch and predict what will happen.",
  "encourage_retry": false
}
```

Use Pydantic models and consistent error responses. Do not return Python tracebacks to the browser.

---

# 8. README contents required

Create a useful root `README.md` with these sections:

1. SEEKHSCAPE introduction and tagline.
2. Problem and solution.
3. Prototype features (only what is implemented).
4. Screenshots/GIF if available.
5. Tech stack.
6. Architecture overview.
7. Quick start with Docker:

   ```bash
   docker compose up --build
   ```

   Then open `http://localhost:3000`.

8. Voice input options:
   - Local Wispr desktop app: focus the explanation textarea, then use the shortcut configured in the desktop app. This path does not need a SEEKHSCAPE API key and is not an embedded SDK.
   - Direct Wispr API: optional; copy `.env.example` to `.env` only after approved API access/key is provided, set `WISPR_ORG_API_KEY` and `WISPR_API_ENABLED=true`, then restart the backend.
   - Typed input: always available and required for clean-clone users.
   - Add a Gemini key only if using the optional Gemini tutor.
9. Explain that app startup and core learning work without these keys or the Wispr desktop app.
10. Tests and exact verified commands/results.
11. Asset credits/licences link.
12. Demo video URL (when uploaded).
13. Pitch deck PDF path or release link.
14. Limitations and roadmap.

Describe the two Wispr paths separately: (a) local desktop Flow dictation inserts text into the focused field through the app hotkey and requires no SEEKHSCAPE API key; (b) direct Voice Interface API transcription is optional and only works after approved developer access and an organisation API key are configured. Do not describe the desktop/mobile app as an embedded SDK or imply the website controls its hotkey.

---

# 9. CLI execution prompt — use after saving this file

Paste the following prompt into the coding CLI from the repository root:

```text
Read the entire SEEKHSCAPE_BUILD_SPEC.md before making changes. Treat it as the implementation source of truth.

Act as a senior full-stack engineer. Inspect the current repository first and preserve useful existing code. Do not ask me broad product questions; make reasonable implementation decisions consistent with the spec.

Build the prototype in the documented stages, in this order:
1. Repository inspection and progress checklist.
2. React + TypeScript + Vite frontend shell and FastAPI backend.
3. Root Docker Compose with Nginx serving the app on host port 3000 and proxying /api to FastAPI.
4. Verify Docker starts with no .env and no API keys.
5. Create/load the modern realistic 3D electricity laboratory using bundled GLB assets; if final assets are not yet available, create a clean temporary procedural scene that can later be replaced without changing circuit logic.
6. Implement interactive battery, bulb, switch, terminals and dynamic wires.
7. Implement and unit-test the deterministic circuit engine.
8. Implement Mission 01 end-to-end and add Mission 02/03 only if Mission 01 is polished.
9. Implement the small AI companion and deterministic misconception-aware tutor.
10. Implement local Wispr desktop-app dictation support first: use a normal focused explanation textarea, show instructions to hold the configured desktop shortcut (the developer uses Caps Lock), accept the inserted text through standard input/change events, let the user edit it, and submit it. Do not attempt to detect/listen for global hotkeys, launch the native app, or reverse-engineer it. This mode requires no API key.
11. Implement the direct Wispr Flow Voice Interface API as a separate optional provider only when approved API access/key is supplied. Use backend-only organisation credentials and short-lived client JWTs according to current official docs. Do not expose the organisation key in the frontend. If the key is missing or access is not approved, keep the API mode unavailable while local desktop dictation and typed input continue to work.
12. Implement optional Gemini tutor behind a provider interface; rules-based tutor must always work as fallback.
13. Add SQLite progress only to the extent that it does not delay the working vertical slice.
14. Add tests, README, .env.example, ASSET_CREDITS.md, demo script and submission checklist.
15. Run frontend tests/build, backend tests, docker compose config, Docker clean start, HTTP smoke tests and inspect logs. Fix all failures.

Important constraints:
- `docker compose up --build` must work without `.env`.
- Use `${VARIABLE:-default}` interpolation in Compose and backend defaults.
- `.env.example` must contain blank placeholders only, never real secrets.
- Never use VITE_ variables for secrets.
- Do not require Wispr or Gemini keys for the main screen or core experiment.
- Do not let the LLM decide circuit correctness.
- Use local/bundled assets at runtime; no dependency on a third-party model URL.
- Keep the app accessible and usable with typed input if microphone or API access is unavailable.
- Do not claim tests, integrations, deployments or licensing checks that were not actually completed.

At the end of each stage, update docs/BUILD_PROGRESS.md with completed items, commands run, test results and remaining blockers. Continue through the stages; do not stop after merely proposing a plan or scaffolding files. Prioritise a complete, stable prototype over unrequested features.
```

---

## 9.1 Final environment-variable and secret-handling rules

- `.env.example` is committed. `.env` is local-only and must be ignored by Git.
- The app must start if `.env` is absent. Never use a mandatory Compose `env_file: .env` entry.
- In Compose, every optional variable must have a safe default, e.g. `${WISPR_API_ENABLED:-false}` and `${WISPR_ORG_API_KEY:-}`.
- Do not put any secret in `VITE_*`; Vite variables are exposed in the compiled browser bundle.
- `WISPR_DESKTOP_SHORTCUT_LABEL` is not secret. It only changes helper text. The actual shortcut is configured in the local Wispr desktop app and can differ by device.
- `WISPR_ORG_API_KEY` is a backend-only secret for the optional direct API. It remains empty until official approval and key issuance.
- `GEMINI_API_KEY` is backend-only and optional. Rules tutor is the default.
- For Docker clean-clone testing, explicitly unset optional secrets or test with no `.env` file. Confirm app startup, frontend, health endpoint, mission, circuit validation and typed tutor flow.
- Never paste real keys into the CLI prompt, GitHub, this Markdown document, pitch PDF, demo video, browser console or source code. Set them only in a private local `.env` or deployment secret store after issuance.
- If a key is accidentally committed, remove it from the repository and revoke/rotate it immediately; deleting the line in a later commit does not make the exposed key safe.

# 10. Final engineering priorities

When forced to choose, prioritise in this order:

1. **Docker clean start and actual main screen** — the submission cannot progress if this fails.
2. **Working interactive circuit** — this proves the product is real.
3. **A convincing 3D laboratory visual** — this makes the demo memorable.
4. **A useful explanation/tutor loop** — this proves educational value.
5. **Voice input** — implement the installed Wispr desktop-app dictation workflow through a focused textarea first; add direct Voice Interface API only when approved credentials are actually available; keep typed input always enabled.
6. **Pitch deck and demo video** — the submission is incomplete without them.
7. Extra missions and polish — only after all required deliverables work.

Do not sacrifice a clean Docker startup, a working mission, or the three submission artifacts for a larger 3D world or more features.

