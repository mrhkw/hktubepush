# HkTube Agent Android Client — Phase 2

Native-feeling Expo client for the Salman Assistant Phase 1 backend.

## Local development

```bash
cd android-app
npm install
npm start
```

On first launch, open Settings and enter a reachable HTTPS backend URL, then press **Save settings**. The client rejects HTTP URLs because API keys, GitHub tokens, connector credentials, and backend authentication are sent to that server for online operations. The URL and ordinary preferences remain in app storage; credentials are stored only with Expo SecureStore backed by Android secure storage. If SecureStore is unavailable, saving/loading credentials fails closed; the app never writes new credential values to AsyncStorage. A legacy plaintext credential cache from older versions is migrated to SecureStore when possible and then deleted; if secure migration fails, the plaintext cache is removed and credentials must be re-entered.

## Features

- Direct calls to `/v1/chat`, `/v1/chat/stream`, `/v1/agent/plan`, `/v1/agent/run`, `/v1/agent/approve`, and `/v1/files/inspect`.
- Provider/model selection for OpenAI, Gemini, and Groq.
- Personas/system prompts.
- Document, image, audio, and video attachment picker with base64 forwarding.
- Live agent event timeline and approval modal for the backend's ten-minute single-use approval flow.
- Local chat history, saved/pinned chats, and message/code bookmarks.
- SecureStore-only API keys, GitHub token, and backend auth secret; the backend must have `BACKEND_SHARED_SECRET` configured or `/v1` requests fail closed.
- Local AI Offline selection prevents chat and agent requests from going to the configured hosted backend; no local inference runtime is bundled or installed yet.
- Connector settings for webhook/MCP allowlist entries.

Provider/GitHub/connector credentials are sent only over HTTPS to the configured backend when the corresponding online operation is used. Use only a backend you trust. Local AI Offline mode does not send chat or agent requests to that backend. Device behavior is not verified on Android 10 or TECNO KE7.
