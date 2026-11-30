# Voice and language

One dock and one conversation for the whole site. How a sentence becomes a reply is in [`ARCHITECTURE.md`](ARCHITECTURE.md).

## States

`idle → listening → reviewing → thinking → idle`, with `error` from any of them. The words are kept on error and on Cancel. Shown as: Ready, Listening, Transcribing, Review then send, Chirag is thinking, Chirag is speaking, Something went wrong.

## Input

| Method | Needs | Status |
|---|---|---|
| Typing | nothing | AUTOMATED TESTED |
| Browser speech (Talk to Chirag) | Chrome or Edge, permission | AUTOMATED TESTED with a fake recogniser; real microphone NOT VERIFIED |
| Wispr Flow desktop app | the user's own app | Text insertion AUTOMATED TESTED; the app itself NOT VERIFIED. The site cannot detect or control it |
| Direct Wispr API | an approved organisation key | MOCKED ONLY; off by default |

Recording starts only on a click. It stops on Stop, error, 60 seconds, a hidden page, or leaving. The student reviews the text before sending.

## Output

The browser's text-to-speech, always with captions. One line at a time: a new line interrupts, and starting to talk silences Chirag. Mute, stop, replay, slower. Audible output NOT VERIFIED.

Chirag and the flying guide are one identity. The guide flies to the next stop and points, and can be hidden. It never moves the player. "Take me to" jumps, and is labelled as a jump.

## Languages

| Language | Understanding | Replies | Status |
|---|---|---|---|
| English | yes | yes | AUTOMATED TESTED |
| Hinglish | common phrases | English | AUTOMATED TESTED for listed phrases |
| Hindi | catalogue names and common phrases; more with OpenAI | Short lines are draft translations. Lesson facts stay English unless OpenAI is on | PARTIAL, beta, no native review |
| Kannada | dictation language only | English | PARTIAL, beta |

The selected language decides replies. It is never switched silently. If the device has no Hindi voice, captions are shown and the dock says so.

Permission problems and other errors: [`OPERATIONS_AND_TROUBLESHOOTING.md`](OPERATIONS_AND_TROUBLESHOOTING.md). Manual checklist: [`TESTING_STRATEGY.md`](TESTING_STRATEGY.md).
