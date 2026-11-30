# Threat model

## Assets

Provider keys and their spending; service availability; truthful mission results; students' written explanations; factual accuracy of lessons; the student's browser.

## Trust boundaries

```text
student ─► browser (untrusted) ─► Nginx / Vercel ─► FastAPI (trusted) ─► SQLite
                                                        ├─► OpenAI, Gemini (replies untrusted)
                                                        └─► Wispr token service
lesson files and catalogue: trusted, versioned in Git
```

Everything from the browser and everything from a model is untrusted until validated.

## Threats

| Threat | Mitigation | Test (`backend/app/tests/test_security.py` unless named) | Residual risk |
|---|---|---|---|
| Stealing a key from the site, bundle or repository | Keys only on the server; scan of files and history | `test_voice_config.py`, `tools/quality/secret_scan.py` | Keys shared outside the repository |
| Running up the AI bill | Per-session, per-address and total budgets, concurrency cap, output cap | `test_ai_budget_...`, `test_changing_the_session_id...` | Up to 120 calls a minute can still be made: set a provider limit |
| Using the speech route as a free text-to-speech service | 400 characters a request, 120 requests a minute, 20,000 characters an hour per address, 120,000 a day in all, fixed voice and style | `test_speech.py` | Someone can still use up the day's allowance: Chirag then uses the browser's voice |
| Flooding the API | Rate limits, 64 KB bodies, bounded lists | `test_rate_limited...`, `test_large_bodies...` | No protection against a large distributed attack |
| Faking completion | Server re-checks circuit, visits and explanation | `test_browser_cannot_claim...`, `test_nothing_a_student_says...` | Visits are self-reported |
| Prompt injection by a student | Student text is only ever JSON data; no tools; closed schema; no secrets in prompts | `test_injected_instructions...` | The model may still say something wrong or silly |
| A model inventing a place, address or action | Ids checked against the catalogue; unknown fields ignored | `test_invented_places...`, browser journeys 9 | none known |
| A model contradicting the simulation | Phrase check, then rules | `test_gemini_failures_and_contradictions...` | Unusual wording may pass the phrase check |
| Invented history | Lesson facts first, with sources and labels; the model is told to say when unsure | `test_pyramid_answers...` | General OpenAI answers are not fact-checked |
| Cross-site scripting | React escaping, CSP, no raw HTML | `test_oversized_unknown...`, browser tests fail on any CSP report | `'unsafe-inline'` styles are allowed |
| Open redirect | Only catalogue routes; backslash and `//` refused | `conversation.test.tsx` | React Router advisory, see SECURITY.md |
| Reading the quiz answers | Key only on the server, sent after the answer; bound to the browser id; bounded memory | `test_quiz.py`, V7 | Lesson facts are public |
| A spoken sentence acting by accident | Negation and question guards, arguments never guessed, resets ask, world checked twice | `test_languages.py`, V4, V5 | Unusual wording |
| Secret recording | Microphone only after a click; stops on stop, error, 60 s, hidden page; blocked by Permissions-Policy elsewhere | browser test with a fake recogniser | Browser vendors process speech on their own servers |
| Logging personal text | Access log has no bodies | `test_student_text_and_keys_are_not_logged` | Hosting providers keep their own logs |
