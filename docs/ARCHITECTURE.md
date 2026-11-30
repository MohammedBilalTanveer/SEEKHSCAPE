# SEEKHSCAPE architecture

## Runtime

```text
Browser
  │  http://localhost:3000   (same origin for page + API)
  ▼
Nginx  "web" container (port 80 → host 3000)
  ├─ serves the built React app (try_files → index.html), /assets and /media
  ├─ /healthz  → 200 (container health check)
  └─ /api/*    → proxy_pass http://api:8000
                    │
                    ▼
FastAPI  "api" container (internal port 8000)
  ├─ /api/health, /api/config/public            safe flags only, never keys
  ├─ /api/conversation/message                  one conversation for every input method
  ├─ /api/learning/catalog, /learning/topics/{id}
  ├─ /api/missions, /api/tutor/feedback         electricity missions + Rules | Gemini tutor
  ├─ /api/content/{lesson}, /api/guide/feedback lessons, facts, sources, rubric tutor
  ├─ /api/attempts…, /api/progress/{client}     server re-verifies every completion
  ├─ /api/voice/session                         optional Wispr token (503 when not configured)
  └─ SQLite at /app/data/seekhscape.db          (named volume seekhscape_data)
```

On Vercel + Render the frontend calls the backend at `VITE_API_BASE_URL` instead (see `DEPLOYMENT.md`).

## Routes and worlds

```text
/                              PlatformHome (video hero, worlds, voice section)
/science | /history | /geography     SubjectHub (features/subjects/registry.ts)
/science/electricity[?station=physics|chemistry|biology]   walkable lab (App.tsx)
/science/circuit-workshop      CircuitWorkshopPage (DC solver, meters)
/history/india?site=mohenjo-daro|dholavira|sanchi           IndiaHistoryPage
/history/ancient-egypt[?place=giza|interior|nile|evidence]  AncientEgyptPage
/geography/explorer[?view=globe|terrain|field&trip=ganga|monsoon|landforms]   GeographyPage
```

Each world is its own lazily loaded chunk; entering one never downloads the others. React has its own chunk too, so pages without 3D never download Three.js (`vite.config.ts`, checked by `e2e/performance.spec.ts`).

## Conversation (Chirag)

```text
Talk to Chirag (browser speech) ─┐
Wispr Flow desktop dictation ────┼─► one transcript ─► POST /api/conversation/message
Direct Wispr API (optional) ─────┤        │
Typing ──────────────────────────┘        ▼
           intent_service.py: rules first (16 intents, English + Hinglish markers, catalogue aliases)
                    │   GENERAL_QA / unclear only ─► optional OpenAI (Responses API, strict JSON schema)
                    ▼
           conversation_service.py: reply + actions, every action re-validated against catalog.py
                    ▼
voiceSession.ts executes only handlers the current world registered (useWorldActions)
```

| Part | Files |
|---|---|
| Catalogue (topics, aliases, routes, tours, waypoints, bounded controls) | `backend/app/content/catalog.py` (browser copy `frontend/src/content/catalog.json`, regenerate with `python -m app.content.export_catalog`) |
| Intents and topic resolution | `backend/app/services/intent_service.py` |
| Pipeline, grounded answers (IDF retrieval over reviewed lesson facts), rate limit | `backend/app/services/conversation_service.py` |
| Optional OpenAI provider | `backend/app/services/providers/openai_provider.py` (needs `OPENAI_ENABLED`, `OPENAI_API_KEY`, `OPENAI_MODEL`) |
| Conversation store, action execution, offline fallback | `frontend/src/features/voice/voiceSession.ts`, `features/conversation/*` |
| Voice dock and router bridge | `components/voice/SharedVoiceDock.tsx`, `ConversationBridge.tsx` |
| Speech output (one utterance at a time, mute, replay, slower, per-language voice) | `features/voice/speech.ts` |
| Browser recognition, Wispr API client | `features/voice/browserSpeech.ts`, `wisprApiClient.ts` |

Rules:

- Explicit learning requests open the world and start its tour. Questions are answered first, and the world is only offered. Fuzzy matches and resets need a "yes".
- A mission explanation becomes `SUBMIT_MISSION_ANSWER` and goes to that world's own tutor, so grading never depends on the conversation layer.
- The model never chooses routes, never runs code and never decides a simulation result. Unknown topic, waypoint or control IDs, or values out of bounds, are dropped.
- The site never claims to detect or control the Wispr desktop app or its shortcut.
- Six conversation languages; status per layer in `MULTILINGUAL_TEST_MATRIX.md`. World handlers: `features/worldActions`. Quiz: `features/quiz`, `quiz_service.py`. Frozen contracts: `contracts/VOICE_CONTRACTS.md`.

## Guided tours and the flying companion

| Part | Files |
|---|---|
| Tour data (stops = real waypoints, narration = lesson fact IDs) | `frontend/src/features/tours/tourCatalog.ts` |
| Tour state machine (requested → introducing → guiding → explaining → waiting, pause, free explore, completed) | `features/tours/tourStore.ts` |
| Runner (starts as soon as the world opens when the student asked for it, real arrival test, opt-in automatic tour, stop narration, tour bar) | `components/exploration/TourRunner.tsx` |
| Flying Chirag (follow, lead, explain/point, state light, collision pull-back, hide toggle) | `components/exploration/ChiragFlyer.tsx` |

Guiding never moves the player. Only "take me to …" teleports, and that is labelled as a jump and does not count as a visit.

## Walkable worlds

| Layer | Files (`frontend/src`) | Responsibility |
|---|---|---|
| Movement core | `features/exploration/collision.ts` | Kinematic capsule against a `three-mesh-bvh` BVH: fixed 1/120 s sub-steps, walls, steps, slopes, ducking, gravity |
| Definitions | `features/exploration/types.ts` | `WorldDef`, `WorldInteractable`, `Waypoint`, focus picking |
| Session | `features/exploration/explorationStore.ts` | Mode, focus, one-panel-at-a-time (`openPanel`), teleport, quality and control preferences |
| Canvas | `components/exploration/ExplorationCanvas.tsx` | Canvas, player controller, focus ring, objective beacon, context-loss recovery |
| HUD | `components/exploration/ExplorationHUD.tsx` | Entry card, prompt, compass, pause menu, places list, touch controls, inspector |
| Models | `components/exploration/worldModel.tsx` | Draco GLBs with a local decoder, PBR materials by name, `Collision*` nodes |
| Missions | `features/exploration/useExplorerMission.ts` | Lesson, visits, object questions, tutor, voice session, hint and explain hooks |
| Shell | `components/world/WorldShell.tsx` | One layout: slim top bar, objective chip, mission drawer, scene toolbar |
| Worlds | `worlds/*` | Scene, lighting, spots and waypoints only |

Adding a world:

1. Build a GLB with a script in `tools/blender`. Use metres and y up, name the materials, and add `Collision*` proxies.
2. Export a `WorldDef` and spots from `src/worlds`.
3. Render `ExplorationCanvas` and `ExplorationHUD`, call `useExplorerMission`, and register voice controls with `useWorldActions`.
4. Add questions and missions in `backend/app/content/worlds.py`, then run `tools/content/export_offline.py`. Add the topic, its waypoints and its tour to `catalog.py` and `tourCatalog.ts`. Tests check that the IDs match.

The Blender pipeline is Blender 4.5 LTS headless (`bpy==4.5.17`, Python 3.11) in a virtual environment outside the repository. Scripts are `tools/blender/build_*.py`. GLBs are Draco-compressed and carry no images; textures are the shared CC0 sets in `public/assets/textures`.

## Deterministic completion (never decided by AI)

| Mission | Experiment condition | Explanation condition |
|---|---|---|
| Electricity 01 / 02 | `bulbOn && switchInSeries` (circuit engine) | Tutor rated "developing" or better, or "Finish mission anyway" after feedback |
| Electricity 03 | `bulbOn` | The server's own rating is "understood": the one its tutor gave this exact text, or the rules' rating at completion. The browser's claim is ignored |
| Workshop | The server rebuilds the parts and re-solves the circuit; Ohm's-law readings must satisfy V/I = R within 5% | Rubric |
| History, Geography, stations | Required visits recorded by the server (only IDs allowed for that mission) | Rubric re-scored on the server |

## Content rules

- Every fact cites a source and carries a label: Evidence, Interpretation, Debated, Reconstruction, Approximate or Unknown.
- Conventional names carry a caveat ("so-called Granary", "'Queen's Chamber' (conventional name)").
- Never add secret rooms, treasure, invented signs, inscriptions or carvings. Detected voids in the Great Pyramid are never walkable.
- Every world states its scale and what is inferred. Geography patches are real elevation data at 1:10, with the vertical stretch stated.
- Tour narration uses lesson facts by ID; its own lines only describe the app (controls, what is reconstructed).

## Security and privacy

- No secret in the frontend bundle or in `VITE_*` variables. `/api/config/public` returns flags and status words only; tests assert that no key leaks.
- OpenAI, Gemini and Wispr keys are backend-only and optional. The app starts and works with none of them.
- No names, emails or schools. Progress uses a random anonymous ID. No raw audio is stored. The microphone starts only after a click and stops on stop, error, timeout or a hidden tab.
- Every request passes `core/http.py` (64 KB limit, security headers, request id, content-free access log) and strict models (`RequestModel`). `core/limits.py` holds the rate limits per address and the AI budget (per address, total and concurrent). Wispr token minting is limited to 5 per 10 minutes.
- Details: [`SECURITY.md`](SECURITY.md), [`THREAT_MODEL.md`](THREAT_MODEL.md), [`PRIVACY_AND_DATA_HANDLING.md`](PRIVACY_AND_DATA_HANDLING.md), [`AI_BEHAVIOUR_AND_TOOL_SAFETY.md`](AI_BEHAVIOUR_AND_TOOL_SAFETY.md).
- Errors return `{error: {code, message}}`, never a traceback.
