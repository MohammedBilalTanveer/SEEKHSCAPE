# Requirements traceability

The quality gate's acceptance checklists. Security (SEC), accessibility (A11Y) and efficiency (EFF) have their own tables in [`SECURITY_EVIDENCE.md`](SECURITY_EVIDENCE.md), [`ACCESSIBILITY_EVIDENCE.md`](ACCESSIBILITY_EVIDENCE.md) and [`PERFORMANCE_EVIDENCE.md`](PERFORMANCE_EVIDENCE.md).

| ID | Requirement | Implementation | Verification | Result |
|---|---|---|---|---|
| CQ-001 | Inspected in place, no work discarded | same repository | Git history; untracked owner files kept | PASS |
| CQ-002 | Clear boundaries | `ARCHITECTURE.md` | review | PASS |
| CQ-003 | Voice and movement not duplicated per subject | `voiceSession.ts`, `features/exploration` | worlds contain neither | PASS |
| CQ-004 | Typed and validated contracts | `schemas/models.py`, `api/types.ts` | strict TypeScript, `test_security.py` | PASS; the two are synchronised by hand |
| CQ-005 | Central configuration with safe defaults | `core/config.py` | no-key Docker test | PASS |
| CQ-006 | Consistent, safe errors | `main.py`, `client.ts` | `test_errors_never_leak_internals` | PASS |
| CQ-007 | No unneeded dependencies | Runtime: none added (starlette pinned). Development: ESLint, Playwright, axe, coverage, Ruff, pip-audit, pytest-cov | `package.json`, `requirements*.txt` | PASS |
| CQ-008 | Lint, types and build reliable | `npm run check`, `ruff.toml` | CI | PASS locally |
| CQ-009 | Documents match the code | README and `docs/` | review on 30 November 2026 | PASS, see KNOWN_LIMITATIONS |
| T-001 | Baseline before changes | [`BASELINE_RESULTS.md`](BASELINE_RESULTS.md) | | PASS |
| T-002 | Unit tests of deterministic logic | circuit, solver, collision, pendulum, rubric, field tests | Vitest, pytest | PASS |
| T-003 | API integration and provider fallbacks | `backend/app/tests` | pytest | PASS (mocked) |
| T-004 | Shared voice and navigation | `SharedVoiceDock.test.tsx`, `conversation.test.tsx`, `tourRunner.test.tsx` | Vitest | PASS |
| T-005 | Twelve browser journeys | `e2e/journeys.spec.ts` | Playwright | PASS |
| T-006 | Mock and real separated | [`FINAL_TEST_EVIDENCE.md`](FINAL_TEST_EVIDENCE.md) | | PASS |
| T-007 | Manual device checklist | `TESTING_STRATEGY.md` | | Exists, NOT DONE |
| T-008 | Regression tests for fixed bugs | security, conversation and accessibility tests | | PASS |
| T-009 | CI without paid credentials | `.github/workflows/ci.yml` | runs on GitHub: backend, frontend and secrets pass; the browser job failed for `d70e834` | PASS: all four jobs passed for `c4c9f09` |
| T-010 | Clean no-key Docker | | [`FINAL_TEST_EVIDENCE.md`](FINAL_TEST_EVIDENCE.md) | PASS |
| PA-001 | Organiser statement recorded | [`PROBLEM_ALIGNMENT_EVIDENCE.md`](PROBLEM_ALIGNMENT_EVIDENCE.md) | owner's master specification, section 22 | PASS: no common statement; theme Education |
| PA-002 | Voice is the main journey | Talk to Chirag first on every page | voice.spec.ts, fake recogniser | PARTIAL until a real microphone is used |
| PA-003 | Language claims match tests | dock labels, VOICE_AND_LANGUAGE | `SharedVoiceDock.test.tsx` | PASS |
| PA-004 | Demo proves it | | | NOT DONE |
| SUB-001 | Public repository, compose at root, port 3000 by default, `.env.example` | | repository | PASS; port 3000 itself not tested here |
| SUB-002 | Video, three minutes or less | | | NOT DONE |
| SUB-003 | Pitch PDF, text-readable | `docs/pitch` | exists | PARTIAL: older than the current product |
| SUB-004 | Live link (optional) | Vercel and Render | [`../DEPLOYMENT.md`](../DEPLOYMENT.md) | Deployed |
