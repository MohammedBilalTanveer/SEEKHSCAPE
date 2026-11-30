# Pitch deck fact check (30 November 2026)

## Checked tonight against the code or the live services

| Claim | Evidence | Result |
|---|---|---|
| 40 voice controls; reset asks first | `CONTROLS` in `catalog.py` | Confirmed |
| 29 missions | 26 guide missions and 3 electricity missions | Confirmed |
| 9 guided tours | `tourCatalog.ts` | Confirmed |
| 120 questions on 18 topics | `quizzes.py` | Confirmed |
| Links to the site and repository | HTTP 200 | Confirmed |
| Published version's checks | four GitHub jobs passed for the latest commit | Confirmed |
| 1,563 backend, 424 frontend, 55 browser tests | runs on `be95eaf` earlier tonight | Confirmed for the published code |
| Language status words | `language_service.py` | Confirmed |
| Wispr API off by default, mocked only | `config.py`, tests | Confirmed |
| 10.15 crore | 6.32 + 3.83 | Arithmetic confirmed |

## Carried over from earlier evidence, not repeated tonight

- 14 walkable places (laboratory, three Indian sites, Giza, the pyramid, eight field trips).
- 36 of 48 unseen sentences: a small set written by the project's own builders and not committed.
- No-key Docker start on a clean clone (ports 3100 and 3200 here; port 3000 itself was not tested on this computer).
- Generated speech in six languages, transcribed back by a model.

## Needs the owner's confirmation

- The UDISE+ 2025-26 figures and page numbers: unchanged from the earlier deck; the report was not opened again.
- The hackathon name, taken from the owner's brief.

## Limits to be ready to explain

- The pictures on slides 3, 4 and 5 come from the demo recording. Chrome's recogniser really heard the requests, but the student's voice was AI-generated audio. Hands-free was switched on with two clicks before recording each take's requests.
- The recording used a local build. Slide 4 states that two speech fixes in it are not on the live site.
- Not tested: a person at a real microphone, the Wispr Flow app, phones, screen readers, native-speaker and teacher review.
- "AI never decides a result" is about simulations. Feedback and open answers can come from a model.
