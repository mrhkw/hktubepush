# Feature Matrix

Status vocabulary: IMPLEMENTED, PARTIAL, PLANNED, BLOCKED. A feature is not IMPLEMENTED until its code path and relevant tests pass.

| Area | Capability | Status | Acceptance evidence |
|---|---|---|---|
| Android UI | Suggestions hub, search and categories | IMPLEMENTED | Dedicated searchable prompt page |
| Android UI | Icon navigation and animated mascot | IMPLEMENTED | Six-tab navigation and existing mascot animation |
| Android chat | Direct BYOK streaming chat | IMPLEMENTED | OpenAI, Gemini and Groq adapters; backend optional for chat |
| Android storage | Persistent chat history and preferences | IMPLEMENTED | Serialized AsyncStorage writes; credentials in SecureStore |
| Android diagnostics | Backend health check | IMPLEMENTED | HTTPS /health verification |
| Agents | Model-driven planner | PARTIAL | Validated model plan with deterministic fallback; tools remain bounded |
| Agents | Local offline model inference | PLANNED | Runtime and model download not yet integrated |
| Agents | Android Accessibility automation | PLANNED | Native service and user-granted permissions not implemented |
| Integrations | Manual REST connector | PARTIAL | Saved credentials, same-origin paths, HTTPS and allowlists |
| Integrations | Official OAuth connectors | PLANNED | Google, Microsoft, Slack and other OAuth integrations not implemented |
| Security | Outbound connector URL validation | IMPLEMENTED | Private/reserved IP blocks, same-origin checks, HTTPS and allowlists |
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
| Mobile | Android/iOS Expo app | PLANNED | Device builds and API tests |
| Operations | Audit logs, backups, monitoring | PLANNED | Restore and observability tests |

Do not remove planned rows to make progress appear better. Update status only with evidence.
