# AI voice and discovery audit (Stage 0)

Date: 2026-11-29. Specification: `SEEKHSCAPE_AI_VOICE_GUIDE_HOME_UPGRADE.md` (including Appendix A, the earlier voice-first UI specification).

## Project root

- The folder is `C:\Users\moham\OneDrive\Desktop\personal projects\Bolkeseekho`. On disk it is spelled `Bolkeseekho`; the spec calls it `bolkeseekho`.
- It is a Git repository on branch `main`. The last commit is `69c79c4`.
- 109 uncommitted paths (Stages 17 to 19: homepage, walkable worlds, Blender GLBs, shared voice dock) were preserved. Nothing was deleted or reset.
- A stray empty file named `frontend/nul`, a Windows artefact from an earlier session, was left untouched.

## Structure (relevant parts)

| Area | Files | Notes |
|---|---|---|
| Routing | `frontend/src/AppRouter.tsx` | `/`, `/science`, `/science/electricity` (query `station`), `/science/circuit-workshop`, `/history`, `/history/india` (query `site`), `/history/ancient-egypt`, `/geography`, `/geography/explorer` (query `view` = globe/terrain/field, `trip`, `set`). Worlds are lazy chunks. |
| Shared shell | `components/world/WorldShell.tsx` | Slim top bar, objective chip, mission panel, scene toolbar, separate Chirag panel. |
| Voice dock | `components/voice/SharedVoiceDock.tsx`, `features/voice/voiceSession.ts` | One store (`useVoice`). Mounted once and shown only while a world registers a session. Each world's `onSubmit` goes straight to its own tutor. There is no intent routing and no dock on the home page or hubs. |
| Input providers | `features/voice/browserSpeech.ts`, `wisprApiClient.ts`, `audioCapture.ts`, `DesktopWisprHelp.tsx`, `WisprApiMicControl.tsx` | All of them fill one textarea, and submission is manual. The direct Wispr API is shown only when `/api/config/public` reports it. |
| Speech output | `features/voice/speech.ts` | Browser speech synthesis, single utterance, cancel-before-speak, mute persisted, replay. Hard-coded `en-IN`, no rate control. |
| Tutor | Backend `services/guide_service.py` (rubric), `tutor_service.py` plus `providers/{rules,gemini}_provider.py` (electricity). Frontend `features/tutor/offlineTutor.ts` and `content/offline/lessons.json` | Deterministic tutor is the default. Gemini is optional, electricity only. |
| Exploration engine | `features/exploration/*`, `components/exploration/*` | `WorldDef` holds `waypoints` with IDs; `goTo` teleports; `playerLive` holds the per-frame position; the HUD has a beacon (`objective`) and an inspector drawer. |
| Worlds and waypoint IDs | `worlds/*.tsx` | **science-lab**: door, shelf, electricity, workshop, physics, chemistry, biology. **mohenjo-daro**: street, drain, well, house, artefacts, citadel, bath, granary. **dholavira**: ground, castle, castle-top, reservoir, bailey, middle-town, lower-town, stream, dam. **sanchi**: approach, torana-south, pillar, path, stairs, terrace, north. **giza**: start, stair, khafre, menkaure, sphinx, causeway, cemeteries, workers, south. **pyramid-interior**: entrance, descending, link, plugs, subterranean, ascending, gallery, queens, gallery-top, kings. **Geography field trips** (`features/geography/field.ts`): ganga (gaumukh, devprayag, haridwar, varanasi, sundarbans), monsoon (ghats), landforms (thar, deccan, gaumukh). |
| Egypt deep link | `pages/AncientEgyptPage.tsx` | The place (giza, interior, nile, evidence) is derived from the active mission only. There is no URL parameter. |
| Chirag in 3D | `components/lab/LabAssistant` (lab robot) | A robot exists in the lab only. It does not fly, follow or guide. |
| Home | `pages/PlatformHome.tsx`, `public/assets/home/*.webp` | Still-image hero (a real lab capture). No video. |
| Backend config | `backend/app/core/config.py`, `.env.example` | `LLM_PROVIDER`, Gemini and Wispr variables. **No OpenAI settings.** `/api/config/public` returns booleans only. |
| Deployment | `docker-compose.yml`, `vercel.json`, `render.yaml`, `docs/DEPLOYMENT.md` | Docker last verified on port 3100 (Stage 18), because another project uses 3000. |

## Baseline (before any change)

| Command | Result |
|---|---|
| `npx vitest run` | 115 passed (12 files) |
| `pytest -q` | 102 passed |
| `npx tsc -b` | clean |

## Gaps against the specification

1. No conversation or intent layer. Every utterance is sent to the active mission's tutor as an answer, so "take me to the Great Bath" is graded as a history answer.
2. No topic catalogue or resolver, no `/api/conversation/message` endpoint and no OpenAI provider.
3. No tours. The waypoints exist, but only as a teleport list in the pause menu.
4. Chirag does not appear in any world except the lab, and there it is static.
5. Language: one `language` value (dictation locale). Replies and speech are always English.
6. HUD: a separate Chirag panel repeats the dock's messages, and the mission panel, inspector and Chirag panel can all be open together.
7. The dock is text-first: the textarea and Send are the main controls, and Speak is secondary.
8. The homepage has no video.

## Risks

- Large uncommitted working tree. All changes are additive and the tests are re-run after each stage.
- Real microphone, Wispr desktop, audible speech, OpenAI with a real key and the direct Wispr API cannot be verified from this environment. They will be reported as such.
- Docker Desktop was unreliable on this machine; port 3000 is taken by another project.
