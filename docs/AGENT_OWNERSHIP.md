# Agent ownership

Lead: the main session (architecture, contracts, integration, all shared files). Each writing agent has its own Git worktree and branch from `feature/voice-first`. GPT-6 models named in the brief are not available in this tool, so every agent runs on the session's model.

All five branches are merged into `feature/voice-first`. The only conflict was the two identical copies of `homePanel.ts`. Agent 6 changed nothing and reported 25 defects.

| Agent | Branch | May edit |
|---|---|---|
| 1 Backend conversation and languages | `agent/backend` | `backend/app/services/intent_service.py`, `conversation_service.py` (not the frozen models or `validate_action`), `services/language_service.py` (new), `services/providers/*`, topic and waypoint aliases in `content/catalog.py` (not `CONTROLS`), `backend/app/tests/test_conversation.py`, new `test_languages.py`, `backend/app/tests/corpus/` |
| 2 Voice frontend | `agent/voice` | `frontend/src/features/voice/**`, `frontend/src/components/voice/**` (not `ConversationBridge.tsx`), their tests |
| 3 World actions | `agent/actions` | `frontend/src/features/worldActions/**` (new), `features/lab/**`, `store/experimentStore.ts` additions agreed with the lead, the `useWorldActions` calls in `App.tsx` and the three world pages, their tests |
| 4 Homepage | `agent/home` | `frontend/src/pages/PlatformHome.tsx`, `frontend/src/components/home/**`, home tests (`platform.test.tsx`, `heroVideo.test.tsx`) |
| 5 Quiz | `agent/quiz` | `backend/app/services/quiz_service.py`, `content/quizzes.py`, `api/quiz.py`, `tests/test_quiz.py`; `frontend/src/features/quiz/**` (not `types.ts`), `components/quiz/**`, tests |
| 6 QA, security, accessibility | none | read only; report in its final message |
| Lead | `feature/voice-first` | everything else: `AppRouter.tsx`, `WorldShell.tsx`, `ExplorationHUD.tsx`, `TourRunner.tsx`, tours, `routes.py`, `main.py`, schemas, manifests, config, CSS, Docker, docs, e2e |
