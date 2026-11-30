# Baseline, before any change

30 November 2026, 01:34 to 01:50 IST. Commit `b85538f`. Windows 11, Node 22.13, Python 3.12.5, Docker Compose 2.39.2.

| Command | Exit | Result |
|---|---|---|
| `python -m pytest -q` (backend) | 0 | 154 passed |
| `python -c "import app.main"` | 0 | imports |
| `npx tsc -b --force` | 0 | no errors (strict mode) |
| `npx vitest run` | 0 | 140 passed, 16 files |
| `npm run build` | 0 | built in 9.5 s |
| `npm audit --omit=dev` | 1 | 5 vulnerabilities (3 high, 2 moderate) |
| `npm audit` | 1 | 11 vulnerabilities (2 critical, 5 high, 4 moderate) |
| `pip-audit -r requirements.txt` | 1 | 16 entries in 2 packages (starlette 0.41.3, pytest 8.3.4) |
| `docker compose config --quiet` | 0 | valid |
| Docker containers | | both healthy on port 3100 |
| Backend coverage | 0 | 95% of statements |
| `ruff check app` (default rules, no configuration) | 1 | 41 findings, mostly style; 2 unused imports |
| ESLint | NOT RUN | not configured |
| Browser tests, accessibility scan | NOT RUN | not configured |
| CI | NOT RUN | no workflow existed |

The new security tests were then run against this unchanged code: **28 of 64 failed** (they are `backend/app/tests/test_security.py`). Some failed because a control did not exist yet, others because of a defect. All prompt-injection and tool-allowlist tests passed.
