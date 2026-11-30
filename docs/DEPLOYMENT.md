# Deploying SEEKHSCAPE (Vercel frontend + Render backend)

SEEKHSCAPE runs in **three ways** from the same code. No source changes are needed between them.

| Mode | Frontend | Backend | How the frontend reaches the API |
|---|---|---|---|
| Local Docker (submission) | Nginx container, `http://localhost:3000` | FastAPI container (internal `api:8000`) | Relative `/api/...`, proxied by Nginx (same origin, no CORS) |
| Local dev | Vite dev server `http://localhost:5173` | uvicorn on your machine | Relative `/api/...`, proxied by Vite (`API_PROXY_TARGET`, default `http://127.0.0.1:8000`) |
| Cloud | Vercel (static build) | Render Web Service (Docker) | Absolute `https://<render-service>.onrender.com/api/...` from `VITE_API_BASE_URL` (cross-origin, CORS allowlist) |

The only code that decides the API location is `apiUrl()` in `frontend/src/api/client.ts`.

## Files involved

| File | Location | Purpose |
|---|---|---|
| `vercel.json` | `frontend/vercel.json` | Vite framework, `npm ci`, `npm run build`, output `dist`, SPA fallback rewrite, asset caching |
| `render.yaml` | repository root (next to `docker-compose.yml`) | Render Blueprint: one Docker web service built from `backend/Dockerfile` |
| `backend/Dockerfile` | shared | Used by both Docker Compose and Render. Listens on `0.0.0.0:${PORT:-8000}` |
| `docker-compose.yml` | repository root | Unchanged local one-command startup |

> **Important:** the frontend Root Directory is **`frontend`**, the folder that contains `package.json`. It is not `frontend/src`.
> The backend root is **`backend`**, the folder that contains `Dockerfile`, `requirements.txt` and `app/`.

---

## Step 1: Push to a public GitHub repository

Push the complete repository, including `docker-compose.yml`, `render.yaml` and `frontend/vercel.json`. Do not push a `.env` file; it is git-ignored.

## Step 2: Deploy the backend on Render

Deploy the backend first, because the frontend needs its URL.

### Preferred method: Render Blueprint

1. In the Render dashboard choose **New → Blueprint** and connect the GitHub repository.
2. Render reads the root-level `render.yaml`. Check the preview:
   - Service `seekhscape-api`, runtime **Docker**, plan **free**, region **Singapore**.
   - **Root Directory `backend`**, **Dockerfile path `./Dockerfile`**, **Docker context `.`** (both relative to `backend`).
   - **Health check path `/api/health`**.
3. Apply. Render builds `backend/Dockerfile` and starts `uvicorn` on the `PORT` that Render provides.
4. Wait until the deploy shows **Live** and the health check passes.
5. Record the service URL, shown as `https://<service-name>.onrender.com`. Open `https://<service-name>.onrender.com/api/health` in a browser; it should return `{"status":"ok","service":"seekhscape-api"}`.

### Alternative method: manual Web Service

This method is separate from the Blueprint. Use one or the other, not both, or you will get two services.

1. **New → Web Service** and connect the repository.
2. **Language/Runtime:** Docker.
3. **Root Directory:** `backend`.
4. **Dockerfile Path:** `./Dockerfile` (relative to the root directory). **Docker Build Context:** `.`
5. **Instance type:** Free. **Region:** Singapore (or the region closest to your users).
6. **Health Check Path:** `/api/health`.
7. **Environment variables:** add the values from the Render table below.
8. Leave the start command empty. The Dockerfile `CMD` already runs `uvicorn` on `$PORT`, with no reload mode.

### Render environment variables

| Variable | Value | Notes |
|---|---|---|
| `APP_ENV` | `production` | Set by the Blueprint |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:3000,https://<your-project>.vercel.app` | **Append your exact Vercel origin after Step 3**: scheme and host, no path, no trailing slash. Never `*`. |
| `CORS_ORIGIN_REGEX` | empty, or e.g. `^https://<project>-[a-z0-9-]+-<team>\.vercel\.app$` | Optional. Only if you want Vercel preview deployments to call the API. Keep it narrow. |
| `LLM_PROVIDER` | `rules` | Offline rules tutor. Set to `gemini` only together with a key. |
| `WISPR_API_ENABLED` | `false` | Keep `false` until Wispr approves API access and issues a key |
| `DATABASE_URL` | `sqlite:////app/data/seekhscape.db` | See the storage note below |
| `GEMINI_API_KEY` | *(not set)* | **Secret.** Add it in Render → Environment only when you have a valid key, together with `LLM_PROVIDER=gemini`. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Has a free tier. Gemini 2.5 models return 404 for new accounts, and the tutor then silently uses its built-in rules. |
| `OPENAI_ENABLED`, `OPENAI_API_KEY`, `OPENAI_MODEL` | `true`, **secret**, `gpt-4.1-mini` | Optional. Billed by OpenAI. |
| `WISPR_ORG_API_KEY` | *(not set)* | **Secret.** Add it manually only after Wispr API approval, then set `WISPR_API_ENABLED=true`. |

The backend starts with none of the secrets present.

## Step 3: Deploy the frontend on Vercel

1. In Vercel choose **Add New → Project** and import the same GitHub repository.
2. **Root Directory:** click *Edit* and select **`frontend`**.
3. Vercel should detect **Vite**. `frontend/vercel.json` pins these settings:
   - Install command `npm ci` (uses the committed `package-lock.json`; npm stays the package manager)
   - Build command `npm run build` (`tsc -b && vite build`)
   - Output directory `dist`
4. **Environment Variables:** add `VITE_API_BASE_URL` = `https://<service-name>.onrender.com`, the Render URL from Step 2. Do not add a trailing `/api`; it is added automatically, and a trailing `/` or `/api` is stripped if present. Enable it for Production, and for Preview too if you use previews.
5. Deploy and record the production URL (for example `https://<project>.vercel.app`).

`VITE_API_BASE_URL` is a **public** value baked into the JavaScript bundle. Never create a `VITE_*` variable for `GEMINI_API_KEY`, `WISPR_ORG_API_KEY`, database credentials or any other secret.

## Step 4: Connect them

1. Copy the exact Vercel production origin (`https://<project>.vercel.app`).
2. In Render → service → **Environment**, append it to `CORS_ORIGINS` and save. Render redeploys or restarts the service. If it does not, use **Manual Deploy → Deploy latest commit**.
3. If you changed `VITE_API_BASE_URL` after the first Vercel build, **redeploy the frontend**. Vite reads it at build time only.
4. Smoke-test the live site:
   1. `https://<service>.onrender.com/api/health` returns 200.
   2. Open the Vercel URL. The landing page should show **Enter the Electricity Lab** after the server wakes up (see cold starts below).
   3. Mission loading: the briefing for "Light It Up" appears.
   4. Circuit: connect battery + → switch, switch → bulb, bulb → battery − and close the switch. The bulb glows.
   5. Tutor: type an explanation and submit. Feedback appears from the "built-in rules" tutor.
   6. In the browser DevTools Network tab, requests go to `https://<service>.onrender.com/api/...` and return 200 with no CORS errors in the console. The Render **Logs** show no errors.

## Storage on Render (read before relying on progress)

- The Render free web service has an **ephemeral filesystem**. The SQLite file at `/app/data/seekhscape.db` is wiped on every redeploy, restart and spin-down. Do not expect server-side progress to persist there.
- The demo still works when the database resets. Each browser keeps its own anonymous progress in `localStorage`, and the server database is only a best-effort record.
- Local Docker is unaffected. It keeps data in the named volume `seekhscape_data`.
- If durable shared server-side data is needed later, point `DATABASE_URL` at PostgreSQL (for example a Render PostgreSQL instance) and add the `psycopg` driver to `requirements.txt`. The SQLAlchemy layer already reads `DATABASE_URL`. This is not required for the prototype.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Console: `blocked by CORS policy: No 'Access-Control-Allow-Origin' header` | The Vercel origin is not in `CORS_ORIGINS`, or it has a typo, a trailing slash, `http` instead of `https`, or it is a preview URL | Add the exact origin (copy it from the address bar, no path) to `CORS_ORIGINS`, or set a narrow `CORS_ORIGIN_REGEX` for previews. Save, then wait for the restart. |
| A CORS error appears only on some requests | That request returned HTTP 500; error responses from the unhandled-error handler do not carry CORS headers | Check the Render logs for the underlying error |
| Requests go to `https://<vercel-app>/api/...` and return 404, or HTML instead of JSON | `VITE_API_BASE_URL` was missing at build time | Set it in Vercel and **redeploy** |
| Requests go to `.../api/api/...` | Should not happen: the client strips a trailing `/api` | Check the value has no extra path segments |
| Landing says "lab server is not reachable" after about 75 s | The Render service is suspended or failing, or the URL is wrong | Open `/api/health` directly and check the Render dashboard and logs |
| First load is slow (30–60 s) | A free Render service sleeps after inactivity, and the first request wakes it | Expected. The landing page shows "waking it up can take up to a minute", and the client waits up to 75 s. Open `/api/health` before a demo to warm it up. |
| Render deploy fails its health check | The app did not bind to `$PORT`, or startup crashed | Check the logs for `Uvicorn running on http://0.0.0.0:<PORT>`. The Dockerfile already uses `${PORT:-8000}`. Do not override the start command. |
| Tutor says "built-in rules" although Gemini was configured | `LLM_PROVIDER` is not `gemini`, or `GEMINI_API_KEY` is empty, invalid or timing out | Set both, then check the logs for `Tutor provider gemini failed (...)` |
| "Direct Wispr API voice: not configured" | Expected until API approval | Desktop Wispr dictation and typing keep working |

## Local Docker (unchanged)

```bash
docker compose up --build
```

Open `http://localhost:3000`. The health check is at `http://localhost:3000/api/health`. No `.env` is needed. `VITE_API_BASE_URL` is not set in the Docker build, so the app uses relative `/api` paths through Nginx. If port 3000 is taken: `WEB_PORT=3080 docker compose up --build`.

## Security headers

Docker serves them from `frontend/security-headers.conf`, Vercel from `frontend/vercel.json`. Vercel's Content-Security-Policy allows API calls to `https://*.onrender.com`. If the API moves to another domain, change both files, or the browser will block it.

The current live site uses `https://seekhscape.onrender.com` (Render service `SEEKHSCAPE`) as `VITE_API_BASE_URL`.
