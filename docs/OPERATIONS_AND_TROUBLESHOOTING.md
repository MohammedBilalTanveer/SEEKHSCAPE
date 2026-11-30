# Operations and troubleshooting

| Problem | What to do |
|---|---|
| Port 3000 in use | `WEB_PORT=3100 docker compose up --build` |
| Which providers are on? | Open `/api/config/public`: `tutor.provider`, `conversation.openai` (`configured`, `not_configured`, `missing_model`, `disabled`) |
| Tutor says "built-in rules" although Gemini is set | API log: `Tutor provider gemini failed (...)`. A 404 means the model name; use `gemini-3.5-flash-lite`. "over its request budget" means a limit in `core/config.py` |
| Chirag says the AI limit is reached | Wait a minute, or change the `AI_MAX_...` or `OPENAI_MAX_...` settings |
| 429 `RATE_LIMITED` | Wait for `Retry-After`. A large class behind one address can raise `ROUTE_LIMITS` |
| Settings in `backend/.env` ignored | Real environment variables win when running uvicorn directly. Restart after a change |
| Microphone blocked | Allow it in the browser's address bar. The page must be https or localhost. Typing works |
| No Talk button, or "no speech recognition" | The browser lacks it (Firefox, for example). Use Chrome or Edge, Wispr, or type |
| A quiz says it has ended | The server restarted or an hour passed. Start again |
| Chirag asked a question and nothing happened | An unfinished request waits two minutes. Answer, or say "cancel" |
| Wispr types nothing | Click the box first, hold the Wispr shortcut. The site cannot see the app |
| Chirag sounds robotic | The natural voice is off or over its daily allowance: check `voice.natural_voice` in `/api/config/public` and the API log ("Natural voice unavailable"). `TTS_ENABLED`, `TTS_VOICE` and `TTS_MAX_CHARACTERS_PER_DAY` change it |
| No Hindi voice | The device has none; captions are shown |
| 3D does not start | Lists and diagrams replace it. Check that hardware acceleration is on |
| Slow world | Pause menu, graphics quality, Low |
| A changed model is not seen | Models are cached for good: raise its number in `MODEL_VERSION` (`worldModel.tsx`) |
| "Offline copy" | The API is unreachable. Bundled lessons are in use |
| Render slow at first | The free plan sleeps. The site waits and starts from the bundled lesson |
| Something blocked by the browser | Console: Content-Security-Policy. Edit `frontend/security-headers.conf` **and** `frontend/vercel.json` |

```bash
docker compose ps
docker compose logs -f api
docker compose restart api
docker compose down        # keeps progress
docker compose down -v     # deletes progress
```

Each response has an `X-Request-ID`; the same id is in the API log.
