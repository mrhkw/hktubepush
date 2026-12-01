# HkTube Autonomous Agent Backend — Phase 1

A provider-neutral Node.js/TypeScript backend for the Salman Assistant platform. It is intentionally isolated under `/backend` so the existing HkTube web application is not changed.

## Included in Phase 1

- OpenAI, Gemini and Groq provider adapters with automatic task-based routing.
- SSE streaming for OpenAI/Groq and safe non-stream fallback for Gemini.
- Plan-and-execute agent loop with bounded steps and streamed execution events.
- Approval gate for GitHub writes, destructive file actions and outbound webhook writes.
- GitHub connector: list repositories, read files, create branches, commit files and open pull requests.
- Webhook/MCP connector with SSRF-safe URL validation and explicit approval for writes.
- Web search/fetch connector with bounded response sizes.
- Text/document, image, audio and video attachment normalization for multimodal requests.
- Docker and Render deployment files.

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

The API listens on `http://localhost:8787` by default for local development. All `/v1` routes fail closed with HTTP 503 until `BACKEND_SHARED_SECRET` is configured; `/health` remains available. Mobile clients require an HTTPS backend URL.

## API outline

- `GET /health`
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
