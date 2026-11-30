# Multiple-choice questions

Two kinds of assessment, kept apart. **Missions** ask for an explanation and are marked by the tutor. **Quick checks** are multiple choice; they never complete a mission.

- 120 English questions on the 18 open topics, 5 to 9 each, in `backend/app/content/quizzes.py`. Each cites facts already in the lessons. They were checked against those facts by tests and by the author; **no teacher has reviewed them**.
- Modes: `QUICK_CHECK` (3 to 5 questions, "quiz me") and `MISSION_CHECK` ("Check what I learned" in the mission panel). Topic quizzes and voice challenges are not built.
- The answer key stays on the server. The browser receives it only after an answer, for that question. Repeating an answer returns the first result. Options are shuffled for every quiz.
- Answer by voice ("A", "option B", "the first one", "pehla", the option's words, equivalents in all six languages), touch, keyboard (A to D or 1 to 4 inside the card) or typing. An unclear answer is asked about.
- Commands: next, repeat, hint, explain, finish, again, "close this panel".
- Anonymous, kept in memory for an hour, at most five quizzes per browser and 2,000 in all. A server restart ends running quizzes and the card offers a new one.
- The electricity topic has no lesson of its own, so its questions use the Circuit Workshop's facts.
- The correct option is the longest in fewer than half of the questions (tested), but this is a known weak point.
- Three question texts also appear in the shipped lesson files, and lesson facts are public, so a student could look answers up. The key itself is never shipped.

API: [`API_REFERENCE.md`](API_REFERENCE.md). Contract: `frontend/src/features/quiz/types.ts`.
