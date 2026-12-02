# Salman Ka Bot — Feature Matrix

Updated: 2026-12-02
Working branch: `feature/salman-super-agent-foundation`

Status meanings: IMPLEMENTED = code exists and automated checks pass; PARTIAL = limited path exists; PLANNED = architecture defined but code not yet implemented; BLOCKED = needs credentials, deployment configuration or physical-device validation.

| Area | Capability | Status | Evidence / limitation |
|---|---|---|---|
| Android Home | Online-first chat, provider selector, quick actions and composer | IMPLEMENTED | `android-app/src/HomeScreen.tsx` |
| Navigation | Six primary destinations | IMPLEMENTED | `android-app/App.tsx` |
| Online chat | Direct OpenAI, Gemini and Groq streaming | IMPLEMENTED | `android-app/src/api.ts`; provider key required |
| Chat persistence | Local chat history | IMPLEMENTED | `android-app/src/storage.ts`; Home/Agent canonical thread unification is still required |
| Secret storage | Provider keys, GitHub token, backend secret and plugin credentials | IMPLEMENTED | Android SecureStore; device-local credentials |
| User instructions | Persistent custom instructions and profile context | IMPLEMENTED | `android-app/src/userProfile.ts` |
| Ideas | App discovery and task starters | PARTIAL | Catalog/task prompts; not proof of a connected integration |
| Apps | Provider, Google, GitHub, REST and Android UI catalog | PARTIAL | Official adapters are limited; catalog entries can be Android launch/access only |
| Google Workspace | OAuth foundation and read-only Gmail/Drive | PARTIAL | Requires Google OAuth client, enabled APIs and consent |
| GitHub workspace | Repository list, tree/file read and confirmed commit | IMPLEMENTED | GitHub token and trusted backend required |
| Manual REST | HTTPS endpoint, auth and allowlist test | PARTIAL | Generic REST connector, not universal SaaS support |
| Agent planning | Model-backed plan with bounded tools and approval events | PARTIAL | Backend required; limited tool set |
| Agent execution | Backend tool execution and observation summary | PARTIAL | No full model-to-native Android action loop |
| Unified memory | Shared Home/Agent/Works memory with provenance and controls | PLANNED | Blueprint defined; current agent events are transient React state |
| Durable task engine | Persistent task records, checkpoints, idempotency, pause/resume and cancellation | PLANNED | Not implemented as a durable orchestration service |
| Specialist workflows | Research, Developer, Browser, Workspace, Data and Android Operator | PLANNED | Defined as bounded profiles, not independent unconstrained agents |
| Android semantic controls | Accessibility node scan, click, focus, text entry and scroll | IMPLEMENTED | User must enable Accessibility; physical device testing required |
| Autonomous Android operator | Agent plans and executes multi-step semantic actions with fresh scans and verification | PLANNED | Current manual control panel is not a complete autonomous action loop |
| Android screen mirror | Live screenshot/mirroring | BLOCKED | Android 10 does not provide Android 11+ accessibility screenshot API |
| Plugin lifecycle | OAuth/API/MCP manifests, connect/test/scopes/revoke/audit | PLANNED | Current generic REST and limited adapters do not constitute a marketplace |
| Motion states | Listening/thinking/executing/approval/verifying/success/error animation system | PLANNED | Needs lightweight native implementation and reduced-motion support |
| Background agent | Automatic unattended task execution | REMOVED | Online-only foreground operation; no background agent registration |
| Offline AI | Local models, GGUF, downloads and inference | REMOVED | Permanently out of scope |
| Android build | Standalone APK via GitHub Actions | PARTIAL | Verify latest workflow after source changes |
| Physical device QA | TECNO KE7 / Android 10 smoke tests | BLOCKED | CI cannot replace handset testing |

## Release rules

- Never label a catalog card connected without a successful auth/consent test.
- Never claim a phone task completed from a tap result alone; require a fresh observed postcondition.
- Never claim autonomous multi-app execution until native tool bridge, checkpoints, cancellation, approval and verification are tested.
- Never claim Android 10 screen mirroring.
- Never claim physical-device QA from hosted CI.
- Keep offline model packages and downloads out of the Android app.
- See `docs/SUPER_AGENT_BLUEPRINT.md` for the final architecture and acceptance gates.
