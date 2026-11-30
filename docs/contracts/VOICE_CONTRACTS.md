# Frozen contracts (master specification, Stage 1)

Frozen on 30 November 2026 by the lead before any parallel work. Types in code are authoritative; this page says what they mean. Only the lead changes them.

| Contract | Code |
|---|---|
| Conversation request, response, actions | `backend/app/services/conversation_service.py` (`ConversationRequest`, `Action`, `validate_action`), `frontend/src/api/types.ts` |
| Controls: ids, worlds, values, numbers, params | `backend/app/content/catalog.py` (`CONTROLS`), exported to `frontend/src/content/catalog.json` |
| World handlers and results | `frontend/src/features/conversation/worldActions.ts` |
| Voice lifecycle and the only public voice interface | `frontend/src/features/voice/voiceControls.ts` |
| Quiz API and handlers | `frontend/src/features/quiz/types.ts`, `QuizHandlers` |

## Conversation turn

`utterance_id` is new for every spoken or typed turn and is echoed. A turn whose id was already handled is ignored; a reply to a superseded turn is dropped. `confidence` is sent only when the recogniser provides it. `experiment` is `registry.world.describe()`. `quiz` is `registry.quiz.context()`.

**Languages:** `en`, `hi`, `hinglish`, `kn`, `ta`, `te`. `preferred_language` decides replies and never changes silently. Status words per layer (input, intent, reply, content, tts): `supported`, `beta`, `unverified`, `none`. Nothing is `supported` without evidence.

**Confidence policy (initial, to be tuned):** at or above 0.82 act; 0.55 to 0.81 ask; below 0.55 ask to repeat. Recogniser confidence below 0.55 goes to review before anything is sent.

**Intents:** the existing names stay. New: `START_QUIZ`, `ANSWER_QUIZ`, `QUIZ_CONTROL`, `CLOSE_PANEL`, `EXPLAIN_EXPERIMENT`. Mapping to the product names is in `docs/AI_BEHAVIOUR_AND_TOOL_SAFETY.md`.

## Missing arguments

The reply has `clarification` (the question), and `pending_action` is the partial action with `missing` set to one argument name (`from`, `to`, `value`, or a param). The next turn fills it, replaces it, or cancels it ("cancel", "stop", a different request). A partial action is never in `actions`, and the browser refuses to run one. Order for a wire: `from`, then `to`.

## World actions

The server validates id, world, value, number range and params. The browser checks that the current world registered the handler, runs it, and speaks what the handler returns. Handlers change the same stores the mouse does, read the result back, and describe the real state. Repeating a command is safe ("already connected"). `confirm` controls wait for "yes".

World ids for the conversation: `science-lab`, `mohenjo-daro`, `dholavira`, `sanchi`, `giza`, `pyramid-interior`, `egypt-nile`, `geo-explorer`, `field-ganga`, `field-monsoon`, `field-landforms`.

## Voice lifecycle

`idle, requesting_permission, listening, transcribing, reviewing, understanding, navigating, guiding, executing, awaiting_confirmation, thinking, speaking, quiz, paused, error`. Recording starts only from a click or key press. A final, confident utterance is sent without Send. Listening and Chirag's speech never overlap. Hands-free is opt-in, shown all the time, and off on every page load.

## Quiz

Server-side keys. `POST /api/quiz/start`, `/{id}/answer`, `/{id}/hint`. While a question is on screen the conversation maps speech to one option (`QUIZ_ANSWER`, value = option id) or asks. Quiz results never complete a mission.

## Tours

An explicit request sets `useTour.requested`; the world starts it as soon as the scene is ready, without a click. Nothing moves the player except an explicit jump or the opt-in automatic tour.
