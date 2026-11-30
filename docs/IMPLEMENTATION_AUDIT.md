# Implementation audit (voice-first stage)

Before: `d70e834`. Status words are those of the master specification. "Before" is what the audit found.

| Area | Before | Now | Evidence |
|---|---|---|---|
| Chirag greets on the home page | MISSING | AUTOMATED_TESTED | V1, `homePanel.test.tsx` |
| Microphone only after a click | EXISTS | AUTOMATED_TESTED | accessibility test, `voiceRecogniser.test.tsx` |
| Clear speech sent without Send | MISSING | AUTOMATED_TESTED with a fake recogniser | V2 |
| One voice state machine | PARTIAL (5 states in two places) | AUTOMATED_TESTED (15 states) | `voiceMachine.ts` |
| Requested tour starts without Start | MISSING | AUTOMATED_TESTED | V2, `tourRunner.test.tsx` |
| Tour survives a change of world | BROKEN | AUTOMATED_TESTED | V8 |
| Abandoned tour does not start later | BROKEN | AUTOMATED_TESTED | V9 |
| Negated requests do nothing | BROKEN | AUTOMATED_TESTED | `test_languages.py`, V4 |
| Questions do not operate controls | BROKEN | AUTOMATED_TESTED | `test_languages.py`, V5 |
| Late replies act in the wrong world | BROKEN | AUTOMATED_TESTED | `voiceActions.test.tsx` |
| Voice controls | 7 | 40 | `VOICE_ACTION_CATALOG.md`, exhaustive handler test |
| Wiring by voice | MISSING | AUTOMATED_TESTED | V5, `labActions.test.ts` |
| Six languages, typed intents and replies | PARTIAL (3) | AUTOMATED_TESTED, beta | `MULTILINGUAL_TEST_MATRIX.md` |
| Speech recognition in six languages | UNVERIFIED | UNVERIFIED | `evaluation/REAL_DEVICE_VOICE_TESTS.md` |
| Spoken replies in six languages | UNVERIFIED | UNVERIFIED | as above |
| Lesson facts in other languages | MISSING | MISSING, and said so | |
| Multiple-choice questions | MISSING | AUTOMATED_TESTED | V7, `test_quiz.py` |
| Compact dock, one large panel at a time | PARTIAL | AUTOMATED_TESTED | V11 |
| Browser tests on GitHub | BROKEN | AUTOMATED_TESTED: 32 passed on GitHub for `c4c9f09` | `ci.yml` |
| No-key start | EXISTS | AUTOMATED_TESTED | `evaluation/FINAL_TEST_EVIDENCE.md` |

The read-only QA agent reported 25 defects and a map of the 30 journeys; the serious ones are the BROKEN rows above.
