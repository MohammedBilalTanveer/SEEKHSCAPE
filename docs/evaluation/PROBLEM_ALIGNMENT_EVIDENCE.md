# Problem statement alignment

## The organiser's exact statement

According to the owner's master specification (section 22), the organiser's FAQ says there is **no common Round 2 problem statement**: each team defines its own problem. SEEKHSCAPE's theme is **Education**. The FAQ itself is not in this repository, so this line is recorded on the owner's word.

**Our problem:** students hear about science, history and geography but rarely do, visit or explain them, and most learning tools expect reading and typing in English.

## What is known

From the build specification: a hackathon prototype, voice as the natural interface, public repository, `docker compose up --build` on port 3000 without keys, a video of at most three minutes, a text-readable pitch PDF, deadline 30 November 2026, 11:59 PM IST.

## Who, why, how

- **Who:** students of Classes 6 to 10, and teachers who lack a laboratory or cannot take a class to a site.
- **Why passive material falls short:** students can recite a diagram without being able to say why it works. The README cites the share of schools with an integrated laboratory.
- **Why speech:** explaining aloud shows understanding in a way choosing an option does not, and it is easier than typing for many, especially in mixed Hindi and English.
- **What 3D adds:** the student speaks about something they did or saw (a lit bulb, a lifted drain cover, a gauge reading), and Chirag's question is about that object.
- **Without voice or keys:** typing, built-in rules and bundled lessons.

## Traceability

The first column is the quality gate's wording.

| Requirement | Feature | What the learner says or hears | Evidence | Status |
|---|---|---|---|---|
| Starts naturally with voice | Chirag greets; one sentence opens the world and starts the tour | "I want to learn about Mohenjo-daro" | V1, V2 | AUTOMATED TESTED with a fake recogniser; a real microphone is not |
| Voice leads to the right place | Intents and catalogue | "Take me inside the Great Pyramid" | `test_conversation.py` | AUTOMATED TESTED |
| A question does not force navigation | Answer first, then an offer | "What is photosynthesis?" | Journey 3 | PASS |
| Knows what is in front of the student | 54 object questions, selected object sent | "What does this drain do?" | `SharedVoiceDock.test.tsx`, `test_worlds.py` | AUTOMATED TESTED |
| Interrupt and continue | Talking silences Chirag; tours pause; Cancel | "stop", "pause the tour", "continue" | `tourRunner.test.tsx`, `conversation.test.tsx` | AUTOMATED TESTED |
| Changes the simulation by voice | Registered controls | "close the switch", "start the monsoon" | `test_conversation.py` | AUTOMATED TESTED |
| Explanations are marked and followed up | Tutors | an explanation, then a question back | Journey 2 | PASS |
| Captions | Dock and history | | Accessibility tests | PASS |
| Guide is part of the journey | Flying Chirag, nine tours | stop narration | `tours.test.ts`, `tourRunner.test.tsx` | AUTOMATED TESTED |
| Multilingual learners | Six languages | The same request in each | V3, corpus of 270 sentences | PARTIAL, beta, no native review |
| Useful without voice or AI | Fallbacks | | Journeys 7, 8, 12, no-key Docker | PASS |
| Three-minute demo of the real product | Script ready | | [`DEMO_EVIDENCE.md`](DEMO_EVIDENCE.md) | **NOT DONE** |

## Implemented now, and planned

Now: everything in `docs/PRODUCT_OVERVIEW.md`. Planned: reviewed Hindi and Kannada, teacher view, more experiments, a classroom pilot. There are no users or pilot results yet.
