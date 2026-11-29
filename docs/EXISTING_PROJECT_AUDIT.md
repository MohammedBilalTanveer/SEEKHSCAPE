# Existing project audit (before the immersive-world upgrade)

Audit date: 2026-11-29. Folder inspected: `C:\Users\moham\OneDrive\Desktop\personal projects\Bolkeseekho` (the repository root; branch `main`, remote `origin`, last commit `69c79c4`).
Specification read in full: `SEEKHSCAPE_IMMERSIVE_WORLD_UPGRADE.md` (it was in `Downloads`, not in the repository).

## Git state at the start

- Modified, uncommitted (homepage redesign, Stage 17): `ASSET_CREDITS.md`, `docs/BUILD_PROGRESS.md`, `frontend/index.html`, `EgyptScenes.tsx`, `PlatformLayout.tsx`, `PlatformHome.tsx`, `SubjectHub.tsx`, `styles/index.css`, `platform.test.tsx`, `tailwind.config.js`.
- Untracked: `docs/FEATURES.md`, `docs/PROJECT_REPORT.md`, three home screenshots, `frontend/public/assets/home/`, and `frontend/nul` (72 KB of Tailwind output, created by a redirect to `nul`; not used by the app; left in place).
- None of this work was overwritten or reverted.

## Baseline test results (before any change)

| Check | Result |
|---|---|
| `npx vitest run` | 63 passed, 8 files |
| `npm run build` (`tsc -b && vite build`) | success, 11.4 s |
| `pytest -q` (backend) | 79 passed |
| Docker | engine not running (`dockerDesktopLinuxEngine` pipe missing) |
| Blender | not installed on this computer; no `.blend` or `.glb` file in the repository |

## Structure

| Path | Purpose |
|---|---|
| `frontend/src/AppRouter.tsx` | Lazy route per world |
| `frontend/src/App.tsx` + `components/lab/*` | Electricity Lab (own layout, fixed bench, `LabCamera` orbit) |
| `frontend/src/pages/CircuitWorkshopPage.tsx` + `components/workshop/*`, `features/workshop/*` | Circuit Workshop (third layout: `PlatformLayout`) |
| `frontend/src/pages/IndiaHistoryPage.tsx`, `components/history/IndusScene.tsx`, `SiteScenes.tsx` | Mohenjo-daro, Dholavira, Sanchi |
| `frontend/src/pages/AncientEgyptPage.tsx`, `components/history/GizaWorld.tsx`, `EgyptScenes.tsx`, `features/history/egypt/*` | Giza, pyramid section and stations, Nile |
| `frontend/src/pages/GeographyPage.tsx`, `components/geography/*`, `features/geography/*` | Globe, 2D map, regional terrain |
| `frontend/src/components/world/*` | `WorldShell` layout, `VoiceDock`, realism helpers |
| `backend/app/*` | FastAPI: routes, content packs, rubric tutor, circuit and workshop solvers |
| `tools/assets`, `tools/geodata` | Reproducible CC0 texture and terrain pipelines |

## Technology

- Frontend: React 18.3, TypeScript 5.6, Vite 5.4, Three 0.169, React Three Fiber 8.17, Drei 9.114 (brings `three-mesh-bvh` 0.7.8), Zustand 4.5, Tailwind 3.4, Vitest. No physics library.
- Backend: Python 3.12, FastAPI, Pydantic, SQLAlchemy, SQLite (`MissionAttempt`, `AttemptEvent`).

## API routes (`backend/app/api/routes.py`, all under `/api`)

`GET /health`, `/config/public`, `/missions`, `/missions/{id}`, `/subjects`, `/content/{lesson_id}`, `/progress/{client}`; `POST /tutor/feedback`, `/guide/feedback`, `/attempts`, `/attempts/{id}/events`, `/attempts/{id}/complete`, `/voice/session`.
Completion is always re-verified on the server (`circuit_service.evaluate`, `workshop_solver.check`, `_complete_guide_attempt`).

## Experiences

| World | What worked | Problems found in code and screenshots |
|---|---|---|
| Electricity Lab | `experimentStore` + `circuitEngine` are deterministic and tested; 3 missions; wires, switch, bulb | `LabCamera` locks the student in front of one bench; panels cover about 720 px of the viewport; `LandingScreen` blocks the lab entirely when the API is down |
| Circuit Workshop | `solver.ts` nodal solver; 5 missions; meters | Different page layout and a different voice panel (`GuideCompanion`) |
| Mohenjo-daro | Evidence-labelled facts, 2 missions | `IndusScene` is an orbiting plan of 12 identical boxes; ten permanent `Hotspot` labels; no human scale, no movement, no collision |
| Dholavira / Sanchi | Season and phase toggles, 1 mission each | Same orbit-and-label pattern; Sanchi gateways are plain boxes |
| Giza | Real elevation grid, published monument coordinates | Pyramids are 4-sided cylinders; the Sphinx is five boxes; permanent labels; orbit only |
| Pyramid interior | Documented stations, solid textured passages, voids overlay | Camera jumps between 8 stations; no free movement or collision |
| Geography | Globe, rivers, regions, regional terrain, profiles | Dropdowns and checkboxes; terrain grids of 3 to 6.5 km cannot be walked |

## Voice and Chirag (before)

- Input: `VoicePanel` (Wispr desktop instructions, browser recognition through `useBrowserSpeech`, optional Wispr API, typed).
- Output: `features/voice/speech.ts` (one `speak()` with a global mute).
- Duplication: the panel was mounted in four places (`ExplanationInput`, `GuideCompanion`, `VoiceDock`, the Workshop briefing), each with its own follow-up state and layout. No conversation history, language selector or replay control. The tutor received a mission id and visited ids, but never the object the student was looking at.
- Chirag tutor: `rules_provider.py` (electricity), optional `gemini_provider.py` with fallback, `guide_service.py` (rubric for the other worlds).

## Deployment

`docker-compose.yml` (api + nginx web, port 3000), `frontend/vercel.json`, `render.yaml`, `.env.example`. No secret is read by the frontend.

## Missing before this upgrade

Movement, collision, interaction prompts, object inspection, touch controls, walkable worlds, GLB models, object-aware questions, offline lessons, one shared voice dock, quality settings, pause and reset controls, Physics, Chemistry and Biology stations.

## Preserve

Circuit and workshop solvers, all missions and their server re-verification, evidence labels and sources, the globe, 2D map, terrain profiles, the season, phase and view toggles, the pyramid section view, the voids overlay (never walkable), the progress APIs, the Wispr wording rules, mute and captions, the 2D circuit fallback, Docker, Vercel and Render.
