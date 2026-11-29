# Voice system

One dock, one conversation and one speech output for the whole product.

| Part | File (`frontend/src`) |
|---|---|
| Dock (mounted once in `AppRouter`) | `components/voice/SharedVoiceDock.tsx` |
| Session store and `useVoiceSession` | `features/voice/voiceSession.ts` |
| Speech output (mute, stop, replay, no overlap) | `features/voice/speech.ts` |
| Browser recognition (optional) | `features/voice/browserSpeech.ts` |
| Direct Wispr API (optional, off without backend credentials) | `features/voice/wisprApiClient.ts` |

A world registers its context (`LearningContext`: subject, topic, world, mission, objective, focused object, observed state, language), the current question and a submit function. Typing, Wispr desktop dictation, browser speech and the Wispr API all write to the same field and go through the same `submit()`.

## Object-aware questions

`backend/app/content/worlds.py` holds a question and a small rubric for each inspectable object. `GET /api/content/{lesson}` returns the questions only. `POST /api/guide/feedback` accepts an optional `object_id`; if the lesson has a question for it, that rubric is used. Answers about objects are practice: only the mission question can complete a mission.

## Offline

If the API is unreachable, `features/tutor/offlineTutor.ts` applies the same rubrics from `content/offline/lessons.json`. Regenerate that file with `tools/content/export_offline.py`; a backend test fails if it is out of date. Progress then stays on the device.

## Wording rules

- The site never claims to detect or control the Wispr desktop app or its shortcut.
- Hindi and Kannada are labelled beta: they only change the browser's dictation language. Chirag replies in English.

## Not verified

Wispr desktop dictation, real microphone recognition and audible speech need a check on the developer's device. Automated tests cover text insertion, permission errors and context.
