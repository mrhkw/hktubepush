# Feature Matrix

Status vocabulary: IMPLEMENTED, PARTIAL, PLANNED, BLOCKED. A feature is not IMPLEMENTED until its code path and relevant tests pass.

| Area | Capability | Status | Acceptance evidence |
|---|---|---|---|
| Core | Responsive web workspace | PARTIAL | Initial shell and chat client |
| Core | Secure backend API | PARTIAL | FastAPI, CORS allow-list, rate limiting |
| Models | OpenAI adapter | IMPLEMENTED | Server-side request adapter |
| Models | Gemini adapter | IMPLEMENTED | Server-side request adapter |
| Models | Anthropic adapter | IMPLEMENTED | Server-side request adapter |
| Models | DeepSeek adapter | IMPLEMENTED | OpenAI-compatible adapter |
| Models | Ollama adapter | IMPLEMENTED | Local chat endpoint adapter |
| Models | Provider connection self-test | PLANNED | Live authenticated health test |
| Agents | Master orchestrator | PLANNED | Plan/delegate/verify execution |
| Agents | Research, coding, design, backend, database, QA, browser, docs, data, security, project agents | PLANNED | Per-agent tests and tool scopes |
| Tools | Sandboxed code execution | PLANNED | Isolation and resource-limit tests |
| Integrations | Plugin catalog and lifecycle | PLANNED | Connect/test/permissions/disconnect |
| Integrations | MCP client and server registry | PLANNED | Protocol conformance tests |
| Memory | Conversations and project memory | PLANNED | Persistence and isolation tests |
| Memory | RAG and pgvector | PLANNED | Retrieval evaluation |
| Automation | Visual workflow builder and runner | PLANNED | Trigger/action execution tests |
| Files | Secure upload and document analysis | PLANNED | File validation and access tests |
| Desktop | Windows Tauri app | PLANNED | Signed build and smoke test |
| Mobile | Six-mode Android dashboard and capability routing | IMPLEMENTED | Mode catalog routes to local chat, online chat, online agent, Accessibility controller, GitHub workspace, and orchestrator views; physical-device verification pending |
| Mobile | Android Expo app shell, local chat/history and offline model path | PARTIAL | TypeScript, Expo prebuild and Actions APK build pass; device inference test pending |
| Mobile | Scoped Accessibility actions for Android phone tasks | PARTIAL | Native module is autolinked and APK builds; permission and real-device interaction tests pending |
| Mobile | Device-private file/media shelf | PARTIAL | Import/list/delete code is wired; native device storage test pending; local model analysis is not supported yet |
| Mobile | Durable offline task queue with retry/cancel states | IMPLEMENTED | AsyncStorage-backed queued/running/completed/failed/cancelled model and explicit Queue screen; connectivity recovery execution still requires owner/device verification |
| Mobile | GGUF model manager pause/resume/cancel/delete and integrity guard | PARTIAL | In-session controls and expected-size verification are implemented; cryptographic hash verification and interrupted-app resume remain device/runtime dependent |
| Operations | Audit logs, backups, monitoring | PLANNED | Restore and observability tests |

Do not remove planned rows to make progress appear better. Update status only with evidence.
