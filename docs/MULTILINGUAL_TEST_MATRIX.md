# Multilingual status, layer by layer

"Supported" needs evidence. Nothing has been checked by a native speaker, and no microphone or voice has been tested on a device in any language. The same table is in code: `language_service.LANGUAGE_STATUS`, `features/voice/languages.ts`.

| Language | Speech input | Understanding | Replies | Lesson facts | Spoken voice |
|---|---|---|---|---|---|
| English | unverified | supported | supported | supported | unverified |
| Hindi | unverified | beta | beta | English only | unverified |
| Hinglish | unverified | beta | beta | English only | unverified |
| Kannada | unverified | beta | beta | English only | unverified |
| Tamil | unverified | beta | beta | English only | unverified |
| Telugu | unverified | beta | beta | English only | unverified |

- Speech input uses the browser's recogniser (en-IN, hi-IN, kn-IN, ta-IN, te-IN; Hinglish uses hi-IN). Which languages work depends on the browser.
- Replies: navigation, confirmation, clarification, cancel, quiz and errors come from fixed templates. Titles and control labels inside them stay in English.
- If the device has no voice for a script, Chirag shows the caption and says so. Tamil text is never read with an English voice.
- In Kannada, Tamil and Telugu only the main controls are covered: switch, connect, reset, chemistry, pendulum length, seasons, monsoon, drain covers, some objects, entering the pyramid.
- Offline (server unreachable), only English and Hinglish requests are understood.

Results: [`evaluation/MULTILINGUAL_TEST_RESULTS.md`](evaluation/MULTILINGUAL_TEST_RESULTS.md).
