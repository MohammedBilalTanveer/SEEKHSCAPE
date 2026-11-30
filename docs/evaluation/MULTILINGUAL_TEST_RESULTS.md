# Multilingual test results

30 November 2026, rules only, no keys, typed text. Reproduce: `python -m pytest app/tests/test_languages.py -q -s -k summary` in `backend`.

## Committed corpus (`backend/app/tests/corpus`, 45 sentences per language)

| Language | Discovery /10 | Questions /10 | Actions /10 | Confirm /5 | Tour /5 | Quiz /5 | Total /45 | First run |
|---|---|---|---|---|---|---|---|---|
| English | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 44 |
| Hindi | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 43 |
| Hinglish | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 41 |
| Kannada | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 45 |
| Tamil | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 43 |
| Telugu | 10 | 10 | 10 | 5 | 5 | 5 | 45 | 43 |

**These are regression tests, not accuracy.** The rules and the sentences have the same author, and the rules were corrected after the first run (261 of 270).

## Sentences the rules had not seen (8 per language, not committed)

English 6, Hindi 4, Hinglish 5, Kannada 6, Tamil 8, Telugu 7: **36 of 48**. No wrong action ran; misses became an answer, a question or "I didn't catch that". Also written by the same author, so real speakers will do worse. With a model key configured, missed sentences go to the model.

Examples missed: "Would you open Dholavira for me", "मुझसे बिजली पर सवाल पूछो", "mujhse Sanchi pe sawaal poocho", "ಸ್ವಿಚ್ಚನ್ನು ಹಾಕಿ".

## Not measured

Speech recognition accuracy, spoken voice, native-speaker review of wording, live models in Kannada, Tamil or Telugu.
