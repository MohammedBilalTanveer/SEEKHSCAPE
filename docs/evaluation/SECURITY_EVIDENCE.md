# Security evidence

Controls are described in [`../SECURITY.md`](../SECURITY.md). Tests are in `backend/app/tests/test_security.py` (64 cases) unless named.

| ID | Requirement | Verification | Before | Now | What it does not prove |
|---|---|---|---|---|---|
| SEC-001 | No secret in files, history or bundle | `secret_scan.py`; search of `frontend/dist` and of the live site's scripts for the real keys | clean | PASS | Keys already shared in chats: rotate them |
| SEC-002 | Public config leaks nothing | `test_voice_config.py`, `test_api.py` | pass | PASS | |
| SEC-003 | Explanation level decided by the server | `test_browser_cannot_claim...`, `test_nonsense_text...`, `test_the_tutors_own_rating...`, `test_rating_for_another_mission...` | **fail** | PASS | Visits are self-reported |
| SEC-004 | Malformed workshop values refused | `test_bad_workshop_values...` (6), `..._observations...` (5) | **500 error** | PASS | |
| SEC-005 | Unknown, oversized or malformed fields refused | `test_oversized_unknown...` (10) | **fail** | PASS | |
| SEC-006 | Body limit | `test_large_bodies...` (declared and streamed) | **fail** | PASS | |
| SEC-007 | Rate limits with 429 and Retry-After | `test_rate_limited...` | **fail** | PASS | Distributed floods |
| SEC-008 | A new session id does not reset limits | `test_changing_the_session_id...` | **fail** | PASS | |
| SEC-009 | AI budget: total, per address, concurrent | `test_ai_budget...`, `test_gemini_over_budget...` | **fail** | PASS | Real spending was not measured |
| SEC-010 | Limiter memory bounded | `test_limiter_memory...` | not tested | PASS | |
| SEC-011 | Injected instructions stay data | `test_injected_instructions...` (5) | pass | PASS (mocked) | What a live model says |
| SEC-012 | Invented places, routes and tools dropped | `test_invented_places...`, `test_unknown_destinations...`, `test_a_tampered_pending_action...`, browser journeys 9 | pass | PASS | |
| SEC-013 | Nothing said completes a mission | `test_nothing_a_student_says...` | pass | PASS | |
| SEC-014 | Provider failures fall back | `test_gemini_failures...` (7), `test_openai_unexpected_shapes...` (5) | **5 fail** | PASS (mocked) | |
| SEC-015 | Security headers and request ids | `test_security_headers...`; every browser test fails on a CSP report | **fail** | PASS in Docker | Vercel headers until deployed |
| SEC-016 | Errors leak nothing | `test_errors_never_leak...` | partial | PASS | |
| SEC-017 | Student text not logged | `test_student_text_and_keys_are_not_logged` | pass | PASS | Hosting providers' logs |
| SEC-018 | No forged client address | `nginx.conf` replaces the header | **fail** | IMPLEMENTED in Docker, no automated test | Render's proxy NOT VERIFIED |
| SEC-019 | No open redirect | `conversation.test.tsx` | partial | PASS | |
| SEC-020 | CORS explicit | `test_cors.py` | pass | PASS | |
| SEC-021 | Least privilege in containers | `CapEff` 0, user `appuser` in the clean Docker test | normal user, default capabilities | PASS | Nginx master is root in its container |
| SEC-022 | Dependencies | `pip-audit` none; `npm audit --omit=dev` 2 moderate | 16 and 5 | PARTIAL | Accepted advisory |
| SEC-023 | Microphone only on request | browser test with a fake recogniser | not tested | PASS | A real microphone |
