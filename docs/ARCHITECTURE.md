# BolKeSeekho architecture

## Runtime

```text
Browser (student laptop)
  │  http://localhost:3000   (same origin for page + API)
  ▼
Nginx  "web" container (port 80 → host 3000)
  ├─ serves the built React SPA (try_files → index.html)
  ├─ /healthz  → 200 (container health check)
  └─ /api/*    → proxy_pass http://api:8000
                    │
                    ▼
FastAPI  "api" container (internal port 8000, not published)
  ├─ /api/health, /api/config/public          (safe flags only)
  ├─ /api/missions[/{id}]                     (mission_service.py = source of truth)
  ├─ /api/tutor/feedback                      (tutor_service → Rules | Gemini → fallback Rules)
  ├─ /api/attempts, /api/attempts/{id}/complete, /api/progress/{client}
  │       └─ circuit_service.evaluate() re-validates the circuit before storing completion
  ├─ /api/voice/session                       (Wispr client-token minting; 503 when not configured)
  └─ SQLite at /app/data/bolkeseekho.db       (named volume bolkeseekho_data)
```

## Frontend modules

| Path | Responsibility |
|---|---|
| `features/circuit/circuitEngine.ts` | **Pure** deterministic evaluator (no React/Three/Zustand). Union-find merges wired terminals into nodes; bulb = always-conductive edge, switch = edge only when closed. It outputs `status`, `bulbOn`, `isComplete`, `shortCircuit`, `switchInSeries`, `missingConnections`, and `currentFlow` (direction per wire, from a BFS from `battery.pos`). |
| `features/circuit/layout.ts` | Component positions and terminal anchor offsets (metres). This is the only contract between the 3D meshes and the engine, so Blender GLBs can replace the procedural meshes by matching these anchors. |
| `features/missions/guidance.ts` | One instruction at a time, derived only from circuit state, plus the companion mood. |
| `store/experimentStore.ts` | Zustand store: missions/config loading, wires, switch, the derived `circuit` (recomputed on every mutation), hints, explanation, tutor status, attempts, progress (server + localStorage). `canComplete()` encodes the completion rules. |
| `components/lab/*` | R3F scene: `LabCanvas` (WebGL detection, error boundary, lazy-loaded), `LabEnvironment` (procedural room), `LabLighting` (local Lightformer env map, a single shadow-casting light), `LabCamera` (constrained orbit, reset), `LabAssistant` (robot), and `electricity/*` (Battery, Bulb, Switch, Terminal, Wire). |
| `components/mission/*` | Mission panel, SVG `CircuitDiagram` (keyboard-accessible; also the full no-WebGL fallback), landing/briefing/complete screens. |
| `components/voice/*` | `ExplanationInput` (shared textarea), `DesktopWisprHelp` (instructions only), `WisprApiMicControl` (rendered only when `direct_api_available`). |
| `features/voice/wisprApiClient.ts` | Optional direct-API session: token, then mic, AudioWorklet (16 kHz, 100 ms packets), int16 PCM base64, then WebSocket `auth`/`append`/`commit`. |

## Completion rules (deterministic, never decided by AI)

| Mission | Experiment condition (engine) | Explanation condition (tutor) |
|---|---|---|
| 01 Light It Up / 02 Find the Fault | `bulbOn && switchInSeries` | Tutor rated "developing" or "understood". After any feedback, or if the tutor is down, the student may explicitly choose **Finish mission anyway**. |
| 03 Explain the Circuit | `bulbOn` | Tutor rated "understood" |

The backend repeats the experiment check in `circuit_service.py` before it stores `completed_at`. It does not trust a client "success" flag.

## Tutor providers

`TutorProvider.get_feedback(request, mission) -> TutorResponse` (Pydantic).

- `RulesTutorProvider` (default, offline): checks misconception regexes first (one wire is enough, current gets used up, the switch is decoration, a bulb glows in an open circuit), then concept evidence (closed circuit, current flow, switch role, energy transfer, open circuit). If the student says the bulb glows but the simulator says it is off, the reply says so.
- `GeminiTutorProvider` (optional): calls the REST `generateContent` endpoint with a JSON response schema. The output is validated by Pydantic, then `check_consistency()` rejects any reply that claims the bulb glows when `bulb_on` is false. Any exception falls back to rules with `fallback_used: true`.

## Voice modes

| Mode | Code path | Secret? | Status |
|---|---|---|---|
| Wispr Flow desktop app | Plain `<textarea>`; Wispr inserts text into the focused field and React `onChange` updates state. On submit the code also reads the live DOM value. | None | Implemented. Needs a manual check on a machine with Wispr installed (see BUILD_PROGRESS). |
| Direct Wispr API | `POST /api/voice/session` (org key used server-side only), then a browser WebSocket with the short-lived token | `WISPR_ORG_API_KEY` (backend only) | Implemented and unit-tested with mocks. Not tested live: no approved key. |
| Typed | Same textarea | None | Implemented and tested |

## Security and privacy notes

- No secret appears in the frontend bundle or in `VITE_*` variables. `/api/config/public` returns flags only, and a test asserts that no key material leaks.
- The startup log lists provider availability only, never values.
- Errors return `{error: {code, message}}` and never a traceback.
- There are no names, emails or schools. Progress is keyed by a random anonymous ID in localStorage.
- No raw audio is stored. In direct API mode, microphone tracks and the socket close on stop, error or timeout (90 s max by default).
- Token minting is rate-limited per client IP (default 5 per 10 minutes).
