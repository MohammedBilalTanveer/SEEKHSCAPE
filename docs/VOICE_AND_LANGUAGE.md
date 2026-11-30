# Voice and language

One dock and one conversation for the whole site. How a sentence becomes a reply is in [`ARCHITECTURE.md`](ARCHITECTURE.md).

## States

One machine (`voiceMachine.ts`): idle, requesting_permission, listening, transcribing, reviewing, understanding, navigating, guiding, executing, awaiting_confirmation, thinking, speaking, quiz, paused, error. Illegal transitions are refused. The words are kept on error and on Cancel.

## Input

| Method | Needs | Status |
|---|---|---|
| Typing | nothing | AUTOMATED TESTED |
| Browser speech (Talk to Chirag) | Chrome or Edge, permission | AUTOMATED TESTED with a fake recogniser; real microphone NOT VERIFIED |
| Wispr Flow desktop app | the user's own app | Text insertion AUTOMATED TESTED; the app itself NOT VERIFIED. The site cannot detect or control it |
| Direct Wispr API | an approved organisation key | MOCKED ONLY; off by default |

Recording starts only on a click or key press. A turn ends after 1.1 seconds of silence and is sent without Send. It goes to editable review instead when the recogniser is unsure (below 0.55), the words are not final, they were added to a typed draft, or the page was hidden. Typed text keeps Send. It also stops on Stop, error, 60 seconds or leaving.

**Hands-free** is off on every page load. When the student turns it on, a Stop control stays visible; it ends on Escape, a hidden page, an error or two silent turns, and never listens while Chirag speaks.

Each turn has an id: repeats are ignored, and a reply to an older turn or another world is dropped.

## Output

**Natural voice** (when OpenAI is configured): our server turns each short piece into speech (`gpt-4o-mini-tts`, AI-generated and labelled as such), with its own speaking style for each of the six languages. The first sentence is fetched alone, so Chirag starts in about 2 to 3 seconds; repeated lines come from a cache (0.3 s). **Otherwise** the most lifelike voice of the browser reads sentence by sentence; a robotic Indian-English voice is passed over for a lifelike one. A failure in the middle of a line continues in the browser's voice. Always with captions. One line at a time: a new line interrupts, and starting to talk silences Chirag. Mute, stop, replay, slower. Generated audio was transcribed back in all six languages on 30 November 2026: English, Kannada and Telugu word for word, Hindi, Hinglish and Tamil nearly. No person has rated how natural it sounds.

Chirag and the flying guide are one identity. The guide flies to the next stop and points, and can be hidden. It never moves the player. "Take me to" jumps, and is labelled as a jump.

## Languages

English, Hindi, Hinglish, Kannada, Tamil, Telugu, or Auto (replies in the script of the words just used). Status of every layer: [`MULTILINGUAL_TEST_MATRIX.md`](MULTILINGUAL_TEST_MATRIX.md). The choice is never switched silently. Text is never read by a voice of another script; captions are shown instead.

Permission problems and other errors: [`OPERATIONS_AND_TROUBLESHOOTING.md`](OPERATIONS_AND_TROUBLESHOOTING.md). Manual checklist: [`TESTING_STRATEGY.md`](TESTING_STRATEGY.md).
