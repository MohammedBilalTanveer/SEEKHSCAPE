# SEEKHSCAPE build progress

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
- Ran `git init -b main` and copied the spec in as `SEEKHSCAPE_BUILD_SPEC.md`.
- Blender is **not installed**, so the procedural Three.js scene fallback allowed by the spec is used.
- Port 3000 on this machine is held by another project's container (`monsoonmosaic-frontend-1`), and port 8000 by its backend. I did not stop them. The Compose port is `${WEB_PORT:-3000}`: 3000 is the default, and local verification ran on 3080/3090.
- MVP agreed: realistic electricity lab, Mission 01 polished plus Missions 02 and 03, voice plus typed fallback, rules tutor, optional Gemini.

## Stage 1: Skeleton and Docker

Files: `backend/` (FastAPI app, config, db, schemas, services, tests, Dockerfile), `frontend/` (Vite React TS, Tailwind, Dockerfile, nginx.conf), `docker-compose.yml`, `.env.example`, `.gitignore`, `.dockerignore`.

Commands and results:
- `docker compose config --quiet`: OK
- `WEB_PORT=3080 docker compose up --build -d` with **no `.env`**: api healthy, web healthy
- `curl http://localhost:3080/`: 200, `<title>SEEKHSCAPE - Electricity Lab</title>`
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
Results: both containers healthy. `/` returned the SEEKHSCAPE page. `/api/health` 200, `/api/missions` 200, `/api/voice/session` 503 (as expected). An attempt completed with a correct circuit returned `completed:true`. Tutor "one wire is enough" returned `one_wire_enough` via `rules`. The 3D lab rendered in the browser with no console errors. API logs had no errors. The stack was torn down with `down -v`.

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
- `render.yaml` (repo root): Docker web service `seekhscape-api`, free plan, Singapore, `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `dockerContext: .`, `healthCheckPath: /api/health`. No secrets.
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
| `docker compose up --build -d` (no `.env`, `WEB_PORT=3080`, because port 3000 is held by another local project's container) | both healthy; `/` = SEEKHSCAPE; `/api/health` 200; deep link 200; typed tutor = `understood/rules`; browser circuit flow "path complete, switch open" → "bulb ON" → mission complete; all API calls same-origin; no errors and no secret values in logs |
| `docker compose down` | clean |

Not verifiable locally: Vercel's own rewrite engine (the SPA fallback was checked with `vite preview` instead), Render's build environment, and real cold-start times. These need the live deploy (developer action, see `docs/DEPLOYMENT.md`).

---

## Stage 15: Further improvements and multi-subject platform (2026-11-29)

Specification: `SEEKHSCAPE_FURTHER_IMPROVEMENTS.md` (owner-supplied).

### Baseline before changes (verified)
- `npx vitest run`: **26 passed**. `pytest -q`: **41 passed**. `npm run build`: success.
- No router, no GLB assets and no `.blend` files; all 3D is procedural. The Wispr API is not configured. Port 3000 is blocked locally by another project's container, so testing used `WEB_PORT=3080`.

### Task table

| Task | Priority | Status | Files | Tests / evidence | Known limitations |
|---|---|---|---|---|---|
| Preserve Electricity Lab (3 missions, engine, server revalidation, Chirag, tutor, fallback) | P0 | **Tested** | `App.tsx` (now at `/science/electricity`), `TopBar.tsx` | The original 26 frontend and 41 backend tests are unchanged and pass. Browser: Mission 01 completed at `/science/electricity` with a server save | none new |
| Docker no-key startup | P0 | **Tested** | `docker-compose.yml` (unchanged) | `docker compose up --build` (no `.env`, `WEB_PORT=3080`): both healthy; all 7 routes return 200; subjects, content and guide APIs OK; voice 503; logs clean | Port 3000 untested here (occupied locally) |
| Wispr desktop dictation on the real laptop | P0 | **Blocked (needs developer)** | `VoicePanel.tsx` | Unit tests cover inserted-text handling | Needs a manual on-device test |
| Central brand config | P2 | **Tested** | `src/config/brand.ts` (used by home, layout, lab TopBar, landing, bench texture and Chirag panel) | `platform.test.tsx` | |
| Subject registry, routes and lazy-loaded worlds | P2 | **Tested** | `features/subjects/registry.ts`, `AppRouter.tsx`, `pages/PlatformHome.tsx`, `pages/SubjectHub.tsx`, `components/platform/*`, backend `/api/subjects` | `platform.test.tsx` (coming-next topics are not links); the build output shows a separate chunk per world | |
| Shared voice panel (Wispr desktop / browser mic / Wispr API / typing) with transcript review | P0/P2 | **Tested** (desktop/typed, mocked API); browser mic **Implemented** | `components/voice/VoicePanel.tsx`, `features/voice/browserSpeech.ts`, `voiceConfig.ts` | The existing `ExplanationInput.test.tsx` still passes; the mode switch shows "Browser mic" only when the browser supports it | Browser mic was not exercised with a real microphone in this session |
| Chirag speaks (TTS) with captions, Play, Stop and a global mute | P2 | **Implemented** | `features/voice/speech.ts`, `components/platform/SpeechToggle.tsx` | Captions are always rendered; the mute setting persists | Audio not verified by ear (headless) |
| Follow-up loop ("Chirag asks..." + Answer) | P0/P2 | **Tested** | `CompanionPanel.tsx`, `GuideCompanion.tsx` | Browser: follow-ups shown and answered | |
| Hindi/Hinglish misconception patterns (electricity tutor) | P1 | **Tested** | `rules_provider.py` | 3 Hinglish tests in `test_modules.py` | Hindi and Kannada are **not advertised**; responses are in English only |
| Circuit Workshop: deterministic DC solver (resistor, rheostat, LED with polarity, switch, fuse, ammeter, voltmeter) | P1 | **Tested** | `features/workshop/solver.ts`, backend `workshop_solver.py` | 12 frontend and 5 backend solver/mission tests; values checked by hand (6/6.5 A; series 6/12.5 A; LED (6-2)/155.5 A; V/I = R) | Simplified model; no breadboard or multimeter |
| Workshop missions: LED polarity, series vs parallel, Ohm's law, dimmer, short-circuit detective | P1 | **Tested** | `features/workshop/missions.ts`, `workshopStore.ts`, `pages/CircuitWorkshopPage.tsx`, `components/workshop/*` | Browser: all 5 completed. LED: reverse-bias message, then lit at 25.7 mA. Series 0.48 A; parallel 0.86 A per bulb; Ohm's law table V/I = 20.0 ohm; dimmer 0.91 to 0.20 A; the fuse blows until the short is removed. The server re-verifies completion (tamper tests) | The series observation is client-reported |
| Breadboard, multimeter | P1 | **Not started** (shown as "Coming next") | registry | | |
| Guide tutor (rubric-based, offline, cites sources, refuses to guess) | P2 | **Tested** | `services/guide_service.py`, `content/schema.py`, `content/lessons.py`, `/api/guide/feedback`, `/api/content/{id}` | 13 guide tests covering levels, misconceptions, off-lesson questions and the failed-simulation guard | Keyword rubrics; Gemini is not wired for guides |
| Server re-verification for the new missions | P2 | **Tested** | `routes.py` `_complete_guide_attempt`, `workshop_solver.build_parts` | Tests: workshop tampering rejected, fake Ohm's law readings rejected, missing visits rejected | Visits are client-reported (the rubric is re-checked on the server) |
| Indian History: timeline and Indus Valley city (2 missions) | P2 | **Tested** | `pages/IndiaHistoryPage.tsx`, `components/history/IndusScene.tsx`, `features/history/india/timeline.ts` | Browser: both missions completed and server-verified; the script misconception is caught; timeline order test | Later periods are "coming next"; the reconstruction is schematic |
| Ancient Egypt: Giza, pyramid section and interior walkthrough with minimap, Nile seasons, evidence sorting (4 missions) | P2 | **Tested** | `pages/AncientEgyptPage.tsx`, `components/history/EgyptScenes.tsx`, `features/history/egypt/pyramidData.ts` | Browser: all 4 completed; walked through the Entrance, Descending and Ascending Passages, Queen's Chamber, Grand Gallery, Antechamber and King's Chamber; the "queen was buried" misconception is caught; route-reachability test | Approximate (schematic) geometry; the relieving chambers are view-only in the section |
| Geography globe (Natural Earth): layers, river tracing, India regions, monsoon, continent quiz and a 2D map fallback (4 missions) | P2 | **Tested** | `pages/GeographyPage.tsx`, `components/geography/Globe.tsx`, `features/geography/geoData.ts`, `content/geography/naturalEarth.json` | 6 data tests (country lookup including the antimeridian, regions, the Ganga path); browser: all 4 missions completed (quiz done on the 2D map) | Terrain/elevation view **Not started**; region outlines are approximate |
| Asset manifest and credits | P2 | **Tested** | `features/assets/assetManifest.ts`, `ASSET_CREDITS.md` | Manifest test (unique ids, states honestly that there are no GLBs) | **Blender GLBs not created** (Blender is not installed) |
| DATA_SOURCES.md | P2 | **Implemented** | `DATA_SOURCES.md` | The lesson schema requires a source for every fact | Facts from "search snippet" sources need human checking |
| Scene error boundaries (a 3D failure never blanks the page) | P0 | **Tested** | `LabCanvas.tsx` (exported boundary), all world pages | Browser testing found a `NileScene` hook bug; it was fixed and the page re-tested | |

### Bugs found in browser testing and fixed
1. `NileScene` called `useFrame` outside its `<Canvas>`, which blanked the page. I split it into a wrapper and inner content, and added error boundaries to every scene.
2. The rotation of the Grand Gallery and passages pointed their local "up" downwards, so the corbelled walls rendered below the floor. Fixed by correcting the angle sign.
3. The chamber viewpoints faced a nearby wall. They now look along the 10.5 m east-west axis, so the coffer is visible.
4. 3D labels drew over the side panels. Their z-index is now lower.
5. Geography: visiting the Ganga's source cleared the river, so the student could not then go to the mouth. Added an "active river" state.
6. A sorting-card claim (the endoscope inspection) was not in the verified sources, so I removed it.

### Commands and results (final run)
| Command | Result |
|---|---|
| `npx tsc -b` | clean |
| `npx vitest run` | **48 passed** (7 files) |
| `npm run build` | success; one chunk per world (Geography 236 KB / 79 KB gzipped, including the map data) |
| `pytest -q` | **67 passed** |
| `docker compose config` | valid |
| `WEB_PORT=3080 docker compose up --build -d` (no `.env`) | api and web healthy. `/`, `/science`, `/science/electricity`, `/science/circuit-workshop`, `/history/india`, `/history/ancient-egypt` and `/geography/explorer` all return 200. `/api/subjects`, `/api/content/history-ancient-egypt` (26 facts, 9 sources) and `/api/guide/feedback` work; `/api/voice/session` returns 503. No errors or secrets in the logs; the browser console is clean |
| `docker compose down` | clean |

### Remaining work
- **Hackathon-critical (developer):**
  - test Wispr desktop dictation on the laptop;
  - record the demo video;
  - check every "search snippet" source;
  - do a final read-through of the deck;
  - push the repo and confirm it is public;
  - optionally deploy a live version.
- **Finale roadmap:**
  - Blender GLB hero assets;
  - breadboard and multimeter;
  - terrain/elevation view;
  - physics, chemistry and biology stations;
  - more periods of Indian history;
  - Hindi and Kannada tutor responses (after testing);
  - a Gemini adapter for the guide tutor;
  - a browser-speech test with a real microphone.

## Stage 16: Visual realism and world upgrade (2026-11-29)

Specification: `SEEKHSCAPE_VISUAL_REALISM_AND_WORLD_UPGRADE.md` (owner-supplied).

### Baseline before changes (verified)
- `npx vitest run`: 48 passed. `pytest -q`: 67 passed. `npm run build`: success.
- All 3D was procedural with canvas textures. No GLBs, no HDRI and no elevation data.
- Mohenjo-daro was presented as a generic "Indus city". Geography had no terrain.

### Task table

| Task | Priority | Status | Files | Evidence | Known limitations |
|---|---|---|---|---|---|
| UI foundation: shared world shell (mission chips, progress, floating toolbar, collapsible mission rail, Chirag drawer, bottom voice dock), design tokens per world | 1 | **Tested** | `components/world/WorldShell.tsx`, `CompanionKit.tsx`, `MissionOutcome.tsx`, `styles/index.css`, `tailwind.config.js` | Browser: Geography, Egypt and India all run in the shell. The voice dock starts minimised on short screens (found in QA at 800x600) | Electricity Lab and Circuit Workshop keep their own layouts (deliberately unchanged); the home page was not redesigned |
| Asset pipeline: CC0 PBR textures + HDRI, real-scale UVs | 1 | **Tested** | `tools/assets/fetch_polyhaven.py`, `public/assets/textures/*`, `public/assets/hdri/*`, `components/world/realism.tsx` | 9 texture sets + 1 HDRI bundled (about 14 MB) with a manifest. Fixed a texture re-clone on every render (array literal as a memo dependency) | **No GLB models** (Blender not installed); see `docs/BLENDER_ASSET_BRIEF.md` |
| Egypt exterior: Giza on real terrain, published coordinates, Today vs Old Kingdom | 2 | **Tested** | `features/history/egypt/giza.ts`, `components/history/GizaWorld.tsx`, `pages/AncientEgyptPage.tsx` | Unit tests (layout, round trip, footprint levelling, no capstone, today/old features). Browser: both views, site focus, viewpoints, north arrow and 100 m scale bar | Causeway bearing, mastaba fields, temples and the Lost City outline are approximate; the Sphinx is block massing |
| Egypt interior: solid textured slabs (no BackSide), passages cut around chambers, materials mission, void overlay, arrow-key walking | 2 | **Tested** | `EgyptScenes.tsx`, `pyramidData.ts` (`openIntervals`) | Browser: descending passage, Grand Gallery corbels, King's Chamber (granite, coffer). The tests found a real bug: the antechamber passage sat 0.4 m below the chamber floor, so it was never cut; fixed by checking the full passage height | Doorways are on the chamber centre line (schematic); lighting is a stated modern visualisation light |
| Egypt timeline and Nile cross-section | 2 | **Tested** (timeline order test) / **Implemented** (section SVG) | `giza.ts` (`EGYPT_TIMELINE`), page | Unit test | Conventional chronology, approximate |
| Mohenjo-daro / Dholavira separation | 3 | **Tested** | backend `lessons.py`, `lessons_india.py`; `features/history/india/sites.ts` | Backend tests: separate lessons/sites, Dholavira "Great Bath" misconception. Frontend: separate site ids/lessons | |
| Dholavira scene (stone zones, streams, check dams, reservoirs, monsoon/dry) | 3 | **Tested** | `components/history/SiteScenes.tsx`, `pages/IndiaHistoryPage.tsx` | Layout test (castle south, bailey west, ground between, lower town east); browser: season toggle drains/fills the reservoirs and records visits | Reservoir positions differ between sources (labelled); water levels are illustrative |
| Sanchi scene (Ashoka / Shunga / Satavahana phases) | 3 | **Tested** | `SiteScenes.tsx`, `sites.ts` | Phase test; browser: brick dome with today's outline for scale, stone dome with medhi, vedika, harmika, four toranas, pillar stump | Carvings not reproduced; medhi height and railing radius approximate |
| Mohenjo-daro realism | 3 | **Tested** (browser) | `IndusScene.tsx` | CC0 brick at a 2 m tile scale, HDRI light | |
| Multi-track site timeline | 3 | **Tested** | `sites.ts` (`SITE_TIMELINE`), India page | Test: Sanchi is more than 1,500 years after the Harappan bands; Dholavira marked debated | |
| Geography terrain engine (India, Himalaya, Western Ghats), profiles, NE2 globe imagery | 4 | **Tested** | `tools/geodata/build_terrain.py`, `features/geography/terrain.ts`, `components/geography/TerrainScene.tsx`, `Globe.tsx`, `GeographyPage.tsx` | Sampling and km/m profile tests; browser: terrain view, Himalaya transect chart (0-5,882 m over 667 km), `geo_profile` mission completed and **saved on the server** | Resampled grids (6.5 km / 3 km / 3.4 km); surface model; datum not stated |
| Visit events and server validation | 5 | **Tested** | `routes.py` `POST /api/attempts/{id}/events`, `AttemptEvent`, `LessonKit.useGuideMission` | Backend tests (unknown visit 422, idempotent, event-based completion, electricity rejected). Browser QA found that visits from another mission (terrain while on the Ganga mission) were sent and rejected; the client now only reports ids the mission knows | Visits are still client-initiated; the server only accepts known ids |
| Voice-first in every world | 5 | **Tested** (typed path), **Implemented** (dictation/TTS in the new worlds) | `CompanionKit.tsx` | Browser: typed answer -> rubric feedback "Understood" -> server-verified save on Geography | Wispr desktop dictation still needs the on-device test |
| Provenance (fact status `unknown`, confidence, reconstruction notes, `last_reviewed`, site, period) | 5 | **Tested** | `content/schema.py`, `LessonKit.tsx` | Backend content tests; fact cards show confidence and model notes | |
| Home page redesign with "Continue learning" | - | **Not started** | | | Registry and hub cards are updated (terrain is now Available, India shows three sites) |

### Commands and results
| Command | Result |
|---|---|
| `npx tsc -b` | clean |
| `npx vitest run` | **61 passed** (8 files; 13 new in `features/history/worlds.test.ts`) |
| `npm run build` | success; per-world chunks (Egypt 31 KB, India 32 KB, Geography 246 KB including map data); `public/assets` about 17 MB |
| `pytest -q` | **79 passed** (12 new) |

Screenshots from browser QA (800x600) are in `docs/screenshots/` (`egypt-*`, `india-*`, `geography-*`).
| `docker compose up --build` (no `.env`) | **Not re-run in Stage 16.** Docker Desktop was started but its Linux engine did not come up within about 10 minutes (`dockerDesktopLinuxEngine` pipe missing). The Dockerfiles and compose file were not changed in this stage; the new assets are static files under `frontend/public`, which the web image copies with the build. Re-run before the demo |

### Known limitations after Stage 16
- No GLB models (see `docs/BLENDER_ASSET_BRIEF.md`). The home page was not redesigned.
- Wispr desktop dictation still needs the on-device test; browser speech and TTS were not tested with real audio.
- Docker was not re-verified in this stage (see above).
- The scenes were checked at 800x600 in the in-app browser. No mobile device test and no frame-rate measurement were done.

## Stage 17: Premium homepage redesign (2026-11-29)

Specification: the owner's "Premium Homepage UI Redesign" prompt.

| Task | Status | Files | Evidence | Limitations |
|---|---|---|---|---|
| Design tokens (navy #10182F, deep blue #17264A, electric blue #3978FF, cyan #35C8E8, amber #FFC857, mist #F5F7FC, text #18233D), shadows, platform buttons, motion utilities that respect reduced motion | **Tested** | `tailwind.config.js`, `styles/index.css` | Build; reduced-motion CSS disables the float, wave and reveal effects | Fonts use the system stack (Inter if installed); no web font is loaded, so nothing is fetched at runtime |
| Navigation: transparent over the hero and solid on scroll, active state, voice state toggle, "Enter the Lab" CTA, mobile menu (Escape closes it), skip link | **Tested** | `components/platform/PlatformLayout.tsx` | Browser: active underline on /history; mobile menu opened and closed at 390 px | |
| Hero: two columns, real Electricity Lab capture with mission, status and Chirag panels | **Tested** | `pages/PlatformHome.tsx`, `public/assets/home/hero-lab-*.webp` | Browser at 1920/1440/1366/1024/768/390/360 | A static capture, not a live WebGL scene, so the homepage loads no 3D runtime. The panels show the lab's real mission title and status text |
| Value strip, subject cards (real captures, module list and counts from the registry), voice section (honest Wispr wording), how it works, discovery tiles, final CTA, footer | **Tested** | `PlatformHome.tsx` | New tests: CTAs and discovery links point at implemented routes; card counts match the registry; coming-next modules are not links; every image has alt text | The voice answer card is labelled as an illustration |
| Subject hubs share the new header and a navy banner | **Tested** (browser) | `pages/SubjectHub.tsx` | /history checked | |
| Responsive | **Tested** | | `scrollWidth == innerWidth` at 360, 390, 768, 1024, 1366, 1440 and 1920 (the scrollbar accounts for the 15 px difference). Fixed in QA: hero CTA labels wrapped at 1024 px; the mission panel covered the preview on mobile | Checked in the emulated viewport, not on physical phones |

Commands: `npx tsc -b` clean; `npx vitest run` **63 passed**; `npm run build` success (entry chunk 73 KB / 23 KB gzipped; the 3D worlds stay lazy-loaded). Browser console: no errors on the homepage. Docker: still **not re-run**, because the Docker Desktop engine was unavailable. The Dockerfiles are unchanged and the new previews are static files under `frontend/public`.

Screenshots: `docs/screenshots/home-hero-1440.jpg`, `home-worlds-1440.jpg`, `home-mobile-390.jpg`.

## Stage 18: Immersive world upgrade (2026-11-29)

Specification: `SEEKHSCAPE_IMMERSIVE_WORLD_UPGRADE.md`. Audit and baseline: `docs/EXISTING_PROJECT_AUDIT.md` (63 frontend and 79 backend tests, build passing). Nothing was committed.

| Area | Status | Evidence | Limitations |
|---|---|---|---|
| Movement, collision, interaction engine | **Tested** | 11 unit tests (walls at 2 to 144 fps, steps, 26.5 and 60 degree slopes, ducking, falling, focus). Walls, stairs and passages checked in the browser | Mouse capture was refused inside the test browser, so drag-look was verified there; check Pointer Lock in Chrome or Edge |
| Touch | **Tested (emulated, 375 px)** | The pad moved the player 4.3 m; no horizontal overflow | No physical phone |
| Third person | Implemented | | Simple figure; not checked visually |
| One voice dock and conversation | **Tested** | 9 tests; used by the lab, Workshop, three Indian sites, Egypt and Geography | Wispr desktop, a real microphone and audible speech were not tested |
| Object-aware Chirag, offline tutor | **Tested** | Backend and parity tests. With the API stopped: Mohenjo-daro drain question answered from the bundled rubric; lab loads with "Offline copy" | |
| Science laboratory | **Tested** | Browser: three parts collected and placed, six terminals wired with E, switch closed, bulb lit, typed explanation, mission completed and saved | |
| Physics, Chemistry, Biology stations | **Tested** | Pendulum 1.56 s, 2.01 s and 2.01 s (mass changed); particle chamber; plant-cell mission completed | One experiment per subject; no optics, magnetism or reactions |
| Mohenjo-daro | **Tested** | Walked: street, courtyard house, well, mound stairs, down into the Great Bath; drain covers lift | House plans inferred |
| Dholavira, Sanchi | **Tested** | Walked: castle gate to terrace, reservoir with monsoon; south gateway, path, stairs, terrace | Middle and lower town are foundations; gateway reliefs not reproduced |
| Giza exterior | **Tested** | Walked up the stair to the entrance; Sphinx and viewpoints checked | Temples and settlement simplified |
| Great Pyramid interior | **Tested** | Walked in connected segments: entrance, Descending Passage, under the plugs, Subterranean Chamber, bypass tunnel, Ascending Passage, 'Queen's Chamber', Grand Gallery, antechamber, King's Chamber | Schematic. Niche and exits not all exercised |
| Geography field trips | **Tested** | Gaumukh, Devprayag, Varanasi, Sundarbans, Ghats and Thar viewed; three gauges read 24, 100 and 8 | Haridwar and Deccan covered by data tests only. No Eastern Ghats or coast field trip |
| Blender assets | 8 GLBs, 9 MB | GLB tests (Draco, size, material and node names) | No KTX2, no automatic LOD |

Bugs found and fixed during testing: climbing slopes that should be too steep; low lintels stopping the player; granite plugs blocking the Descending Passage; a step that trapped the player below the Ascending Passage; `hasWebGL()` creating a context on every render until the browser evicted the live scene; inverted wall faces; upside-down labels.

| Command | Result |
|---|---|
| `npx tsc -b` | clean |
| `npx vitest run` | **115 passed** (12 files) |
| `npm run build` | success, 13 s; preview of the production build loads Giza with no console errors |
| `pytest -q` | **102 passed** |
| `docker compose config` | valid |
| `docker compose up --build -d`, no `.env` | **Passed on port 3100** (`WEB_PORT=3100`). Both images build and both containers are healthy; the title page, deep links, GLBs, Draco decoder, terrain, `/api/health`, lessons and object feedback are served; `/api/voice/session` returns 503 (not configured). Browser: Sanchi walked and a typed answer reviewed by the containerised API, with no console errors. The default port 3000 was not tested: another local project was using it. Docker Desktop had first crashed on a stale `dockerInference` socket, removed with the owner's approval. Dockerfiles, compose, nginx, `vercel.json` and `render.yaml` are unchanged |

Frame rate: about 50 to 60 fps at Medium in the Western Ghats scene on the development computer (one measurement). No other hardware was tested.

Removed because the shared dock and shell replace them: `ExplanationInput.tsx`, `VoicePanel.tsx`, `TopBar.tsx`, `GuideCompanion` panel, `LandingScreen`, `MissionBriefing`. Their tests were ported to `SharedVoiceDock.test.tsx`.

Not done: ambient audio and footsteps, rigged avatar, walkable Nile, Eastern Ghats and coast field trips, optics and magnetism, multimeter at the walkable bench (it stays in the Circuit Workshop), human review of sources marked "check".

## Stage 19: Drain correction and feature guide (2026-11-29)

| Item | Detail |
|---|---|
| Correction to Stage 18 | "Drain covers lift" was recorded as tested, but the ground mesh covered the channel, so only earth was visible underneath. |
| Fix | `build_mohenjo_daro.py` leaves slots in the ground over both drains and refuses to export if they are covered (checked by putting the old ground back: the build fails). Water raised to -0.30 m and the "Covered drain" stop moved so the water is visible from it. |
| Caching | `/assets` is served as immutable, so `modelUrl` now adds a version to changed models. |
| Browser | Covers lift, water and brick walls visible from the guided stop, the prompt changes to "Put the drain covers back" (not pressed); the player stands on the street and covers at six sampled points. |
| Tests | 115 frontend and 102 backend passed; production build succeeds. Docker rebuilt on port 3100 and the drain checked there. |
| Docs | `docs/FEATURES.md` rewritten for the whole website. |

## Stage 20: AI voice guide, discovery, tours, flying Chirag, video hero (2026-11-29)

Specification: `SEEKHSCAPE_AI_VOICE_GUIDE_HOME_UPGRADE.md`, including Appendix A. Audit: `docs/AI_VOICE_DISCOVERY_AUDIT.md`. Baseline: 115 frontend tests, 102 backend tests, typecheck clean.

Status words follow the specification: Implemented, Unit tested, Browser tested, Real-device tested, Blocked, Not started.

| Area | Status | Files | Evidence | Limitations |
|---|---|---|---|---|
| Learning catalogue: 21 topics with aliases, routes, tours, world waypoints and bounded controls | Unit tested | `backend/app/content/catalog.py`, `export_catalog.py`, `frontend/src/content/catalog.json` | Tests check that lesson IDs exist, that every waypoint ID matches the frontend `WorldDef`s, and that the browser copy is in sync | Coming-soon topics are listed only so they can be refused honestly |
| Deterministic intent and topic resolver: 16 intents, Hinglish and Devanagari markers, ambiguity and fuzzy confirmation | Unit tested | `services/intent_service.py` | 49 conversation tests, covering every English and Hindi example in the spec (section 15.1) | Kannada phrases are not reviewed; Hindi strings are drafts |
| One conversation endpoint: `POST /api/conversation/message`, plus `GET /api/learning/catalog` and `/learning/topics/{id}` | Unit tested, Browser tested | `services/conversation_service.py`, `api/routes.py` | Actions are re-validated server-side; unknown topic, waypoint, control or value is rejected; resets need confirmation | |
| Grounded answers without AI (IDF retrieval over reviewed lesson facts, with sources) | Unit tested, Browser tested | `conversation_service.search_facts` | Photosynthesis comes from the chloroplasts fact; "What is the Great Bath?" from the bath fact; deltas from the Ganga-mouth fact; questions with no checked fact get "won't guess" | Keyword retrieval, not semantic |
| OpenAI Responses API provider (optional, backend only, strict JSON schema, timeout, output cap, per-session rate limit) | Unit tested with mocks only. **Not tested with a real account** | `services/providers/openai_provider.py`, `core/config.py`, `.env.example`, `docker-compose.yml`, `render.yaml` | Mocked: used, invalid topic ignored, timeout, 429, 401, bad JSON, refusal, incomplete, unsafe, never called for commands, rate limit, key never in any response | Needs `OPENAI_ENABLED=true`, `OPENAI_API_KEY` and `OPENAI_MODEL`. No key was supplied, so no live call was made |
| Unified voice pipeline: typed, Wispr desktop, browser speech and Wispr API share one `submit`, mission answers are routed to the world's own tutor, offline fallback | Unit tested, Browser tested (typed) | `features/voice/voiceSession.ts`, `features/conversation/*` | Browser: discovery from the homepage, Hinglish, a question inside a mission with "Send that as my answer instead" | **Real microphone, Wispr desktop and audible speech not tested** (headless browser) |
| Voice dock redesign: "Talk to Chirag" first, phases, Yes/No confirmations, clarification chips, slower speech, language, clear conversation, floating button outside worlds | Unit tested, Browser tested | `components/voice/SharedVoiceDock.tsx`, `ConversationBridge.tsx` | Dock tests updated (same intent: typed path, dictation insert, Wispr help, errors) | Waveform is a pulse animation, not a level meter |
| Languages: preferred language persisted; Hindi replies (beta, draft lines), Kannada dictation only; per-language TTS voice and a "no Hindi voice on this device" notice | Unit tested, Browser tested (text) | `voiceSession.ts`, `speech.ts`, `conversation_service.T` | "Isko Hindi mein samjhao" switches to Hindi; the test browser had no Hindi voice and said so | Hindi strings need native review; recognition untested |
| Safe world actions: drain covers, Dholavira season, Sanchi phase, lab switch, lab reset (confirmed), particle state, field-trip travel, monsoon | Unit tested, Browser tested | `useWorldActions` in `App.tsx`, `IndiaHistoryPage.tsx`, `GeographyPage.tsx`, `AncientEgyptPage.tsx` | Browser: "lift the drain covers" lifted them and recorded the visit; "close the switch" made the circuit engine report "bulb ON" | The simulation, not the conversation, decides results |
| Guided tours: 9 tours with a status machine, real arrival, pause/next/back/free explore/end bar, interruption | Unit tested, Browser tested | `features/tours/*`, `components/exploration/TourRunner.tsx` | Browser: Mohenjo-daro (home → world → intro → street → drain), Great Pyramid (opens at the entrance, starts), Ganga (Gaumukh → "continue" → Devprayag). Tests: stop IDs, facts, lifecycle, arrival | Tour narration is English. Found and fixed: a timer that froze tours in "introducing"; tours reset on remount; the mission briefing talking over a tour |
| Flying Chirag: follow, lead, explain/point, state light, collision pull-back, hide toggle, small and off-centre in passages | Unit tested (placement), Browser tested | `components/exploration/ChiragFlyer.tsx` | Seen in the lab, Mohenjo-daro, Giza, the pyramid and Gaumukh | Procedural robot, no rigged GLB; uses a clear-line test, not pathfinding |
| HUD: one panel at a time (mission or inspector), feedback assessment in the mission drawer, Chirag button opens dock history, tour bar, controls card clear of the dock | Browser tested | `WorldShell.tsx`, `CompanionKit.tsx`, `explorationStore.openPanel` | The duplicate Chirag message panel is gone | Layout checked at 1280, 800 and 390 px only |
| Egypt deep link `?place=giza|interior|nile|evidence`; Geography reacts to `?view` and `?trip` while mounted | Browser tested | `AncientEgyptPage.tsx`, `GeographyPage.tsx` | | |
| Homepage video hero: 31 s montage recorded from the running app, poster, WebM and MP4, reduced-motion and error fallback, pause control | Unit tested, Browser tested | `frontend/public/media/*`, `components/home/HeroOverviewVideo.tsx`, `pages/PlatformHome.tsx` | MP4 5.7 MB, WebM 5.6 MB, poster 73 KB; plays muted and inline at 1280 and 390 px with no overflow | No narration; colour grade is a light contrast/saturation lift |

Video shot list (all recorded from the canvas while a script held W/A to walk):
1. Lab, walking to the bench with the circuit closed by the "close the switch" voice command (bulb lit by the circuit engine).
2. Mohenjo-daro main street.
3. Covered drain with the covers lifted by voice.
4. Giza from in front of the Sphinx.
5. Descending the Grand Gallery.
6. Gaumukh valley.

Each clip has fades of 0.45 s, is cropped to 1280×720, and is encoded with x264 CRF 27 and VP9 CRF 40.

| Command | Result |
|---|---|
| `npx tsc -b` | clean |
| `npx vitest run` | **140 passed** (16 files; 25 new) |
| `npm run build` | success |
| `pytest -q` | **153 passed** (51 new) |
| `docker compose config` | valid |
| `docker compose up --build -d` (no `.env`, `WEB_PORT=3100`) | Both containers healthy; `/`, `/history/india`, `/media/seekhscape-overview.mp4`, `/api/health`, `/api/learning/catalog` return 200; discovery and grounded answers work; OpenAI reported `not_configured`; no errors in logs. Browser: homepage → "Take me inside the Great Pyramid" → pyramid interior in the production bundle |

## Stage 21: Documentation tidy-up (2026-11-30)

- `docs/ARCHITECTURE.md` rewritten as the single current technical document. It now covers runtime, routes, conversation, tours and the flying companion, walkable worlds, deterministic completion, content rules, and security.
- Merged into it and removed: `IMMERSIVE_WORLD_ARCHITECTURE.md`, `VOICE_SYSTEM.md` (out of date: it predated the conversation layer and Hindi replies) and `WORLD_CONTENT_GUIDE.md`.
- Removed one-time or superseded notes:
  - `AI_VOICE_DISCOVERY_AUDIT.md` and `EXISTING_PROJECT_AUDIT.md` (their baselines are recorded in Stages 18 and 20 above);
  - `BLENDER_ASSET_BRIEF.md` (the GLBs it asked for now exist; the pipeline is described in `ARCHITECTURE.md`).
- Removed screenshots of scenes that no longer exist: the overhead models from Stage 16, the old lab and the earlier homepage. Kept the current `immersive-*.jpg` set. The README image now uses `immersive-lab-circuit.jpg`.
- Removed `frontend/nul`: a stray copy of compiled CSS written by a Windows `-o /dev/null` redirect during a Tailwind check in Stage 17. It was never used by the app.
- Older entries above may name removed files. All of them remain in Git history.

## Stage 22: Environment files and live AI providers (2026-11-30)

- `backend/.env` (ignored by Git and Docker) is read by the API and by Docker Compose. `frontend/.env` holds only the public API address. Templates: `backend/.env.example`, `frontend/.env.example`. Compose still works with neither file. Compose no longer passes individual shell variables to the API, except `DATABASE_URL`.
- Gemini default is `gemini-3.5-flash-lite`: 2.5 models return 404 for this account.
- Tests ignore `backend/.env` and the address in `frontend/.env`.
- Conversation: a loose word match no longer makes the app offer a world when OpenAI suggested none. The OpenAI instructions no longer ask for an offer and forbid one at the same time.
- Live checks with real keys: OpenAI `gpt-4.1-mini` in English and Hindi; Gemini called directly (3 of 3, invalid key rejected) and through the tutor, locally in Docker. Keys were found only in `backend/.env`: not in Git history, the built site or the live site's scripts.

## Stage 23: Quality gate (2026-11-30)

Specification: `SEEKHSCAPE_AI_EVALUATION_QUALITY_GATE.md`. Audit: [`EXISTING_PROJECT_AUDIT.md`](EXISTING_PROJECT_AUDIT.md). Evidence: [`evaluation/`](evaluation/EVALUATION_SCORECARD.md).

| Phase | Objective | Result | Remaining |
|---|---|---|---|
| 0 | Baseline and audit before changes | 154 backend and 140 frontend tests, all green; 17 findings | Problem statement missing |
| 1 | Reliable checks and contracts | ESLint and Ruff clean, strict request models, `npm run check` | No Python type checker |
| 2 | Integrity, cost, input, headers, dependencies | 28 of 64 new tests failed first; all pass | One accepted advisory |
| 3 | Voice and AI reliability | Cancel, no late replies, budgets, unexpected model output, Gemini named in the dock | Real microphone |
| 4 | Efficiency | Home JavaScript 432 to 103 KB, materials released, inventory | Real hardware, KTX2 |
| 5 | Tests and CI | 218 + 144 + 39 tests, workflow | Manual checklist |
| 6 | Accessibility | Eight kinds of failure fixed, 0 axe violations on scanned screens | Screen reader, all worlds |
| 7 | Alignment | Traceability, spoken demo script | Statement, video |
| 8 | Documentation and clean Docker | README, 14 supporting documents, 9 evidence files; no-key clone passes | Clone from GitHub |

Gemini on Render was checked first: after the owner corrected `GEMINI_MODEL`, real tutor replies came from Gemini with no fallback.

## Stage 24: Voice-first journey (2026-11-30)

Specification: the owner's final master improvement specification. Audit: [`IMPLEMENTATION_AUDIT.md`](IMPLEMENTATION_AUDIT.md). Decisions: [`IMPLEMENTATION_DECISIONS.md`](IMPLEMENTATION_DECISIONS.md). Branch `feature/voice-first`; contracts frozen first, then five builder agents in their own worktrees and one read-only QA agent.

| Part | Result | Remaining |
|---|---|---|
| Baseline | 218 backend, 144 frontend tests; browser job failing on GitHub | |
| Voice | One machine, one microphone, automatic send, hands-free opt-in | Real microphone and voices |
| Languages | Six, typed rules: 270 of 270 corpus sentences after correction (261 at first), 36 of 48 unseen ones | Native review; lesson facts in English |
| Actions | 40 controls, wiring with clarification, undo, confirmed reset | No ammeter in the walkable lab |
| Tours | Start on request, survive a change of world, opt-in automatic tour | |
| Quiz | 120 questions, server-side key, voice, touch, keyboard | Teacher review, translations, topic quiz, voice challenge |
| Home | Greeting panel, proposition, six-language table | Smaller phone video |
| QA | 25 defects reported; the serious ones fixed with tests | Screen reader |
| Integration | Found and fixed in the browser: captions hid results when muted, Auto language broke quizzes, Back during loading left a tour waiting, briefings talked over answers | |
| Tests | 1,420 backend, 416 frontend, 55 browser, all passing on a clean clone without keys; all GitHub jobs passed and 12 voice tests passed on the live site for `c4c9f09` | |

Not built: auto-read ammeter, TOPIC_QUIZ, VOICE_CHALLENGE, offline understanding in Hindi script, Kannada, Tamil and Telugu. Per-question difficulty and misconception links.

Pitch deck rebuilt (8 slides, text selectable) from `docs/pitch/pitch_deck.html`, with five new screenshots of the running site (`voice-*.jpg`, requests typed).

## Stage 25: Natural voice and keyboard test (2026-11-30)

- The owner reported that Chirag's voice was bad. Cause: the first Indian-English browser voice is an old robotic one on Windows, the pitch was raised, and paragraphs were read in one utterance. Now `POST /api/speech` (OpenAI, six speaking styles, cache, budgets) with the best browser voice as fallback. The key stays on the server; the site starts without it.
- The keyboard test failed once on GitHub while waiting for the pause button. It was not reproduced here under throttling or load. It pressed Tab and Enter without checking where focus was, while the world was still loading; each step is now checked, so a real fault would name itself.

## Stage 26: Placing parts by voice (2026-11-30)

"Place the bulb on the bench" closed the switch: the rule for "switch on" matched the "on" in "on the bench". Surfaces are now read as places. `test_placing.py` has 122 checks in six languages; 50 failed with the old code. The tour bar no longer sits under the dock.
