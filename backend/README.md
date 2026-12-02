# HkTube Autonomous Agent Backend

A provider-neutral Node.js/TypeScript backend for the Salman Assistant platform. It is intentionally isolated under `/backend` so the existing HkTube web application is not changed.

## What this service does

- OpenAI, Gemini and Groq provider adapters with automatic task-based routing.
- SSE streaming for OpenAI/Groq and safe non-stream fallback for Gemini.
- Plan-and-execute agent loop with bounded steps and streamed execution events.
- Approval gate for GitHub writes, destructive file actions and outbound webhook writes.
- GitHub connector: list repositories, read files, create branches, commit files and open pull requests.
- Webhook/MCP connector with SSRF-safe URL validation and explicit approval for writes.
- Web search/fetch connector with bounded response sizes.
- Text/document, image, audio and video attachment normalization for multimodal requests.
- Docker and Render deployment files.
- Authenticated `POST /test` connection check for the mobile app. It validates `x-agent-secret` against `BACKEND_SHARED_SECRET` and returns `401` for a missing or incorrect secret.
- Constant-time shared-secret comparison and fail-closed behavior when the server secret is not configured.

The service is strictly a cloud/server-side API. It does not claim to click Android screens, control a device, or provide an accessibility service. Phone UI actions remain in the Android app and require Android accessibility permission.

## Run locally

```bash
cd backend
npm install
cp .env.example .env
# Set BACKEND_SHARED_SECRET to a unique random value before starting the API.
npm run check
npm run build
npm start
```

Generate a secret instead of inventing a short password:

```bash
openssl rand -hex 32
```

Put the resulting value in `backend/.env` as `BACKEND_SHARED_SECRET=<generated-value>`. Do not commit `.env`, paste the value into source code, or put it in a public GitHub repository.

The API listens on `http://localhost:8787` by default for local development. `GET /health` is intentionally public so a hosting platform can perform liveness checks. `POST /test` and every `/v1` route require the exact `x-agent-secret` header. Mobile clients must use a deployed HTTPS URL.

## Mobile app connection test

In the Android app open **Settings → Agent backend**. Paste the deployed service URL without a path, for example `https://YOUR-SERVICE.onrender.com`, and paste the same generated value used for `BACKEND_SHARED_SECRET`. Press **Test backend**. The app calls:

```http
POST https://YOUR-SERVICE.onrender.com/test
x-agent-secret: <same BACKEND_SHARED_SECRET value>
content-type: application/json

{}
```

Success is returned only when the server is reachable and the secret matches. A missing or wrong secret returns HTTP 401; an unset server secret returns HTTP 503.

## Deploy with Render (Docker)

1. Push this repository to GitHub and create a Render **Web Service** from the repository.
2. Set the service root directory to `backend`. Select **Docker**; Render will use `backend/Dockerfile`.
3. Add these environment variables in Render's service **Environment** page:
   - `NODE_ENV=production`
   - `PORT=8787` (Render may override this automatically; the Docker service listens on the assigned port when provided.)
   - `BACKEND_SHARED_SECRET=<the exact output of openssl rand -hex 32>`
   - `CORS_ORIGINS=` or the exact allowed browser origins if a browser client is used. The Android native app does not need a browser origin.
   - Optional provider defaults: `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`. Prefer sending per-request keys from the Android SecureStore when appropriate.
4. Deploy the service and wait for a successful health check at `GET /health`.
5. Render displays the service's real URL, usually in the form `https://<service-name>.onrender.com`. **That displayed HTTPS origin, with no `/health` or `/test` suffix, is the exact value to paste into the app's `HTTPS BACKEND URL` field.** Do not guess this URL because Render may add a unique suffix if the name is unavailable.
6. Paste the exact same secret value from Render's `BACKEND_SHARED_SECRET` field into the app's `BACKEND SHARED SECRET` field. The app stores its copy in Android SecureStore.

Example verification from a terminal:

```bash
curl -fsS https://YOUR-SERVICE.onrender.com/health
curl -fsS -X POST https://YOUR-SERVICE.onrender.com/test \
  -H 'content-type: application/json' \
  -H 'x-agent-secret: REPLACE_WITH_THE_SAME_SECRET' \
  -d '{}'
```

The first command proves the service is alive. The second proves both HTTPS connectivity and shared-secret authentication. Never include the secret in a URL query string.

## API outline

- `GET /health`
- `POST /test` — authenticated connection test used by the mobile app
- `POST /v1/chat` — one provider-routed response
- `POST /v1/chat/stream` — SSE token/event stream
- `POST /v1/agent/plan` — create a bounded plan without executing tools
- `POST /v1/agent/run` — execute safe steps and pause at approval gates
- `POST /v1/agent/approve` — resume one approved action using its approval token
- `POST /v1/files/inspect` — inspect a base64 attachment and return safe metadata/text
- `POST /v1/github/commit-file/prepare` — create a short-lived approval challenge for the exact proposed commit
- `POST /v1/github/commit-file` — commit only with a matching, single-use approval grant

Provider credentials can be passed per request in `credentials`. They are held in memory for that request only and are never written to logs or disk. Caller-supplied provider base URLs require HTTPS and a user-supplied key; server-configured provider keys are never sent to caller-selected hosts. Production deployments must use HTTPS and an authenticated app-to-backend channel; this Phase 1 service does not pretend to replace the Android client's encrypted key storage.

## Safety model

The backend never executes a risky tool merely because an LLM requested it. Risky actions return `approval_required` with a short-lived opaque approval token. The client must show the action and call `/v1/agent/approve`; the response is a one-time grant bound to that action's exact identity and payload, and expires after ten minutes. Caller-supplied step IDs do not count as approval. GitHub file commits use the same payload-bound grant flow. This remains a shared-secret prototype, not per-user authentication or tenant isolation.
