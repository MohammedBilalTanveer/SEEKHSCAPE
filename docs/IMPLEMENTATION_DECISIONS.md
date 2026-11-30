# Implementation decisions

Decisions of the voice-first stage (30 November 2026), newest last. Older ones are in `BUILD_PROGRESS.md`.

| # | Decision | Reason | Alternative not chosen |
|---|---|---|---|
| 1 | Rules first, model second, one validator for both | Works without keys; a model cannot invent an action | Model-only intents |
| 2 | Contracts frozen in code before parallel work | Five branches merged with one trivial conflict | Contracts in a document only |
| 3 | One recogniser and one state machine, shared by home and worlds | Two microphones or two Chirags cannot happen | A second microphone in the welcome panel |
| 4 | A clear sentence is sent without Send; low confidence goes to review | The specification's main journey | Review every sentence |
| 5 | Hands-free is off on every load, always visible, stops on silence or a hidden page | Consent | Remembering the choice |
| 6 | A requested tour starts without a Start click; the mouse is not captured | The student already asked; browsers allow capture only from a click | Simulated click |
| 7 | Automatic tour is opt-in and each jump is labelled | Never move the player silently | Automatic by default |
| 8 | Partial actions live in `pending_action` with `missing` | No new storage; the server stays stateless | Server session |
| 9 | Quiz answers are kept only on the server, in memory, for one hour | The browser cannot read the key; nothing personal is stored | Database table |
| 10 | Lesson facts stay in English, and Chirag says so in the learner's language | An unreviewed translation of a sourced fact would not be sourced | Machine translation |
| 11 | Multiple-choice results never complete a mission | A mission asks for an explanation | Counting quiz score |
| 12 | "switch band karo" is asked about | It can mean close or turn off | Guess |
| 13 | Agents ran on this session's model, all five builders at once | GPT-6 is not available here, and frozen contracts made the waves independent | Waves one after another |
| 14 | SQLite stays | Progress is anonymous and small | Postgres |
