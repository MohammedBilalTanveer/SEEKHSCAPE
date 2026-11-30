# Testing

| Layer | Tool | Command |
|---|---|---|
| Frontend lint, types, unit, build | ESLint, TypeScript, Vitest, Vite | `npm --prefix frontend run check` |
| Backend lint | Ruff | `ruff check app` (in the backend folder) |
| Backend unit and integration | pytest | `python -m pytest -q` (in the backend folder, after `pip install -r requirements-dev.txt`) |
| Browser journeys | Playwright | `npm --prefix frontend run e2e -- e2e/journeys.spec.ts` |
| Voice journeys (fake recogniser) | Playwright | `npm --prefix frontend run e2e -- e2e/voice.spec.ts` |
| Languages | pytest | `python -m pytest app/tests/test_languages.py -q -s -k summary` (in the backend folder) |
| Accessibility | Playwright and axe | `npm --prefix frontend run e2e -- e2e/accessibility.spec.ts` |
| Performance | Playwright | `npm --prefix frontend run e2e -- e2e/performance.spec.ts` |
| Secrets | `tools/quality/secret_scan.py` | `python tools/quality/secret_scan.py` |
| Dependencies | npm audit, pip-audit | `npm audit --omit=dev`, `pip-audit -r requirements.txt` |

Browser tests need a running site: `docker compose up --build -d`, then optionally `E2E_BASE_URL=http://localhost:3100` for another port and `E2E_CHANNEL=chrome` to use the installed Chrome. Without it, run `npx playwright install chromium` once. They render in software, so no graphics card is needed.

CI (`.github/workflows/ci.yml`) runs everything except the performance tests, without any secret.

## Rules

- No test calls a paid service. Keys in `backend/.env` are ignored by the tests.
- "Mocked" never counts as a real integration. Real calls are listed in [`evaluation/FINAL_TEST_EVIDENCE.md`](evaluation/FINAL_TEST_EVIDENCE.md).
- A fixed bug gets a test. A test is changed only when it asserted the wrong behaviour, and the reason is recorded.

## Coverage

Backend 96% of statements. Frontend 28% of lines, 78% of branches in executed files: 3D scenes cannot run in jsdom, so they count as zero there and are exercised by the browser tests instead. No threshold is set. Least covered: scene components, `ExplorationCanvas`, `wisprApiClient`.

Voice and language checks by a person: [`evaluation/REAL_DEVICE_VOICE_TESTS.md`](evaluation/REAL_DEVICE_VOICE_TESTS.md).

## Manual checklist (Windows, Chrome or Edge)

None of these can be proved by the automated tests. Record the date, browser and result in `evaluation/FINAL_TEST_EVIDENCE.md`.

- [ ] The microphone permission prompt appears only after pressing Talk to Chirag
- [ ] Speech becomes text; the text can be edited before sending
- [ ] Stop releases the microphone (the browser's indicator goes off)
- [ ] Switching tabs releases it
- [ ] Silence, denied permission and no network give understandable messages
- [ ] Chirag's voice is audible, and can be muted, stopped, replayed and slowed
- [ ] Wispr Flow desktop dictation inserts text into the box, and it is sent the same way
- [ ] Mouse capture works, and Esc releases it
- [ ] Third person looks right
- [ ] A real phone: pad, look, hand button, dock
- [ ] NVDA or Narrator: home, enter a world, object list, inspector, answer
