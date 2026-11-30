# Final test evidence

30 November 2026. Windows 11, Node 22.13, Python 3.12.5, Chrome with software rendering.

## Voice-first stage, commit `06d96e3`

Clean `git clone`, no `.env`, Docker Compose on port 3200, installed Chrome with software rendering.

| Check | Result |
|---|---|
| `python -m pytest -q` | 1,420 passed |
| `npx vitest run` | 416 passed |
| `npx playwright test` | 55 passed, 6.5 min (12 journeys in 16 tests, 16 accessibility, 8 performance, 11 voice journeys in 15 tests) |
| ESLint, TypeScript, Ruff, build, secret scan | clean |
| Calls to OpenAI or Google in the API log | 0 |
| GitHub Actions, `c4c9f09` | backend, frontend, secrets and browser jobs passed (32 browser tests; the voice journeys joined the job afterwards) |
| Live site (Vercel and Render), `c4c9f09` | 12 of the 15 voice tests run, 12 passed: V1, V2, V3 in five languages, V5 to V9 |
| An earlier full run | 53 of 55. The two failures were a briefing that talked over an answer and a label mismatch; both fixed. A later partial run had one time-out of an axe scan, whose limit was raised |

The recogniser is faked in voice journeys: everything after recognition is proved, recognition is not. The 1,420 tests include 388 quiz tests, mostly one per question and rule, and 814 language tests, mostly one per sentence.

Tests changed because the contract changed: a bare "continue" no longer starts a tour; "Kannada please" answers in Kannada; romanised Hindi is `hinglish`; journey 4 no longer presses Start; the microphone test no longer reviews before sending; the home heading.

The rest of this page is the earlier quality pass (`d70e834`).

## Automated

| Command | Exit | Baseline | Now |
|---|---|---|---|
| `python -m pytest -q` | 0 | 154 passed | **218 passed** |
| `npx vitest run` | 0 | 140 passed | **144 passed** (16 files) |
| `npx playwright test` | 0 | none | **39 passed** (16 journeys, 15 accessibility, 8 performance), 7.0 min |
| `npx tsc -b --force` | 0 | clean | clean |
| `npm run lint` (ESLint) | 0 | not configured | 0 errors |
| `ruff check app` | 0 | 41 findings | 0 findings with `ruff.toml` (exceptions are explained there) |
| `npm run build` | 0 | success | success |
| `pip-audit -r requirements.txt` | 0 | 16 entries | none |
| `npm audit --omit=dev` | 1 | 3 high, 2 moderate | 2 moderate (one accepted advisory, see SECURITY.md) |
| `npm audit` (with development tools) | 1 | 11 | 13: the added test tools share the older vitest. Not shipped |
| `tools/quality/secret_scan.py` | 0 | none | 310 tracked files and full history clean |
| Backend coverage | | 95% | 96% |
| Frontend coverage | | not measured | 28% lines, 78% branches of executed code |

## Clean, no-key Docker test

A fresh `git clone` with the changed files copied in. No `.env` anywhere, project name `seekclean`, port 3200 (3000 is used by another project on this computer).

| Step | Result |
|---|---|
| `docker compose config --quiet` | valid |
| `docker compose up --build -d --wait` | both containers healthy, exit 0 |
| `/` | 200, title "SEEKHSCAPE - Speak. Explore. Understand." |
| `/api/config/public` | tutor `rules`, OpenAI `not_configured` |
| `/api/voice/session` | 503 `VOICE_API_NOT_CONFIGURED` |
| API process | user `appuser`, effective capabilities 0 |
| All 39 browser tests | pass |
| Calls to OpenAI or Google in the API log | 0 |

Not tested: a clone taken from GitHub after the push, and port 3000.

## Journeys required by the quality gate (`frontend/e2e/journeys.spec.ts`)

| # | Journey | Result | Faked? |
|---|---|---|---|
| 1 | No-key start shows the real application | PASS | no |
| 2 | Wire the circuit, explain it, mission completed and saved | PASS | no. Wired with the keyboard form |
| 3 | Typed question answered, no forced navigation | PASS | no |
| 4 | "I want to learn about Mohenjo-daro" opens it, the tour starts, labelled feature inspected | PASS | no. Typed, not spoken |
| 5 | King's Chamber reached and explained | PASS | no. By guided stop, not on foot |
| 6 | Gaumukh landscape and elevation profile | PASS | no |
| 7 | No speech recognition: typing works | PASS | speech API removed |
| 8 | Server unreachable: bundled lesson and tutor | PASS | requests blocked |
| 9 | Five unexpected actions refused | PASS | server reply faked |
| 10 | No stale context between subjects | PASS | no. Page change, not a spoken one |
| 11 | Phone width | PASS | emulated |
| 12 | No WebGL: diagram and lists | PASS | WebGL removed |

## Real external services

| Service | Result |
|---|---|
| OpenAI `gpt-4.1-mini` | Real calls succeeded, English and Hindi, local and Render, before this pass |
| Gemini `gemini-3.5-flash-lite` | Real calls succeeded, local and Render (01:34 IST, after `GEMINI_MODEL` was corrected there) |
| Wispr API, Wispr desktop app, real microphone, audible speech | **NOT VERIFIED** |
| This version on GitHub Actions, Vercel and Render | **NOT VERIFIED** (not pushed yet) |

## Tests changed because they asserted the wrong thing

- `test_attempt_completion_is_validated_server_side` expected the server to store a level claimed by the browser. It now sends an explanation and a false claim.
- `test_hinglish_misconceptions` sent a field that does not exist. Unknown fields are now refused.
- `test_desktop_mode_has_no_backend_voice_endpoint` read FastAPI internals. It now reads the published API.

## Manual checks

None of the checklist in [`../TESTING_STRATEGY.md`](../TESTING_STRATEGY.md) has been done yet.

| Date | Browser / device | Check | Result | By |
|---|---|---|---|---|
| | | | | |
