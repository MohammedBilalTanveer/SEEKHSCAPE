# Changelog

The detailed log, with evidence, is [`docs/BUILD_PROGRESS.md`](docs/BUILD_PROGRESS.md).

## 2026-11-30: natural voice

**Added:** Chirag speaks with a natural AI voice in six languages when OpenAI is configured, with spending limits and a better browser voice as the fallback.
**Fixed:** robotic voice (old Windows voice chosen first, raised pitch, whole paragraphs in one breath); the keyboard test that sometimes failed on GitHub.

## 2026-11-30: voice-first journey

**Added:** Chirag greets on a new home page; one spoken sentence opens a world and starts its tour; 40 voice controls including wiring the circuit; clarification questions; Hinglish, Kannada, Tamil and Telugu; hands-free (opt-in); quizzes by voice, touch or keyboard; opt-in automatic tour; compact dock.
**Fixed:** "do not..." and questions no longer operate anything; tours lost or restarted between worlds; late replies acting in another world; captions hiding results when muted; Giza from inside the pyramid; Escape on the mission panel.
**Testing:** 1,420 backend and 416 frontend tests, voice journeys in the browser.

## 2026-11-30: quality pass

**Security:** the server rates explanations itself and ignores the browser's claim; strict request models and a body limit; rate limits and an AI budget that cannot be bypassed with a new id; security headers; fewer container privileges; FastAPI, Starlette, React Router and Drei updated; secret scan.
**Fixed:** server error on bad workshop values; late replies arriving in another world; Escape and focus in object panels; contrast, target size and label failures.
**Efficiency:** the home page no longer downloads the 3D engine (432 KB to 103 KB of JavaScript); world materials released on exit; elevation data compressed; requests can be cancelled.
**Testing:** ESLint, Ruff, Playwright with axe, coverage, CI.
**Documentation:** evaluation evidence and supporting documents; README covers the whole product.

## 2026-11-30: environment and providers

`backend/.env` read by the API and Compose; Gemini 3.5 Flash-Lite; documentation tidy-up.

## 2026-11-29: voice guide

One conversation, discovery by voice, nine guided tours, flying Chirag, video home page.

## 2026-11-29: walkable worlds

Laboratory, three Indian sites, Giza, the pyramid, eight field trips; Blender models; movement engine; one voice dock; offline tutor. Mohenjo-daro's drains corrected.

## 2026-11-28 to 29: first versions

Electricity laboratory, Circuit Workshop, History, Geography, Docker, Vercel and Render configuration.
