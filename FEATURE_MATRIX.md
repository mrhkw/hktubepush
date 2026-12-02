# Salman Ka Bot — Feature Matrix

Updated: 2026-12-02  
Working branch: `fix/salman-agent-ui-persistence`

Status meanings: IMPLEMENTED means code exists and its automated checks pass; PARTIAL means a limited path exists but broader acceptance criteria are not met; BLOCKED means validation needs credentials, deployment configuration, or a physical device.

| Area | Capability | Status | Evidence / limitation |
|---|---|---|---|
| Android Home | Redesigned online-first Home, quick actions, provider selector and chat composer | IMPLEMENTED | `android-app/src/HomeScreen.tsx` |
| Navigation | Six-tab navigation, larger touch targets and themed Android system navigation bar | IMPLEMENTED | `android-app/App.tsx`, `android-app/app.json` |
| Online chat | Direct OpenAI, Gemini and Groq streaming | IMPLEMENTED | Provider adapters in `android-app/src/api.ts`; key required |
| Chat persistence | Local chat history and preferences | IMPLEMENTED | AsyncStorage with serialized chat writes |
| Secret storage | Provider keys, GitHub token, backend secret and manual connector credentials | IMPLEMENTED | Android SecureStore; no plaintext fallback |
| User instructions | Persistent global instructions and profile context | IMPLEMENTED | `android-app/src/userProfile.ts` |
| Ideas directory | Searchable catalog with 48 app/task entries across categories | IMPLEMENTED | `android-app/src/AppSuggestionsScreen.tsx`; task starters insert prompts and do not execute themselves |
| Connector catalog | Provider, Google, GitHub, REST and Android UI catalog entries | PARTIAL | Only supported API/OAuth adapters are real integrations; Android UI entries require Accessibility and are not official APIs |
| Google Workspace | Google OAuth PKCE flow and Gmail/Drive read-only API tests | PARTIAL | Requires configured Google OAuth client ID, enabled APIs and consent |
| GitHub workspace | Repository listing, tree/file read and confirmed file commit | IMPLEMENTED | Requires GitHub token and trusted backend |
| Manual REST | HTTPS endpoint, auth options, allowlist and test action | PARTIAL | Generic endpoint test; not a universal connector for every SaaS app |
| Agent planning | Provider-backed plan, allowlisted tools, live events and approval grants | PARTIAL | Requires trusted backend; tool coverage is bounded |
| Agent verification | Tool results returned as observations and summarized | PARTIAL | Only verifies supported tool outputs; no guarantee of arbitrary third-party UI state |
| Android Accessibility | Native service, semantic node scan, click, focus, text entry and scroll | IMPLEMENTED | Permission must be enabled by the user; action confirmation is required |
| Autonomous multi-app phone workflows | Agent-controlled planning and execution through Android semantic nodes | PARTIAL | Manual semantic controls work; backend agent is not yet bridged to a full autonomous Android action loop |
| Android screen mirror | Live screenshot/mirroring | BLOCKED | Android 10 / TECNO KE7 does not support the Android 11+ Accessibility screenshot API |
| Attachments | File picker and provider/backend attachment flow | PARTIAL | Provider support differs by file type; large files need device/provider limits |
| Background work | Automatic background agent execution | REMOVED | Online-only app does not register background agent jobs |
| Offline AI | Local model, GGUF, local inference and model downloads | REMOVED | Online-only architecture; no offline model runtime |
| Settings | Provider keys, models, backend, Google, GitHub, allowlist and instructions | IMPLEMENTED | Provider credentials are stored securely; server runtime secret must also be configured on the backend host |
| Android build | GitHub Actions standalone release APK | PENDING | Latest workflow run must complete successfully after final source changes |
| Physical device QA | TECNO KE7 / Android 10 smoke test | BLOCKED | Requires installation and hands-on testing on the physical handset |

## Release rules

- Do not label a catalog item as connected because it appears in Ideas or Apps.
- Do not claim an Android action completed without an accepted native action and a fresh screen scan.
- Do not claim autonomous multi-app execution until the model-to-native-tool bridge, checkpoints, cancellation and verification are implemented and tested.
- Do not claim screen mirroring on Android 10.
- Do not claim physical-device validation based on GitHub-hosted CI.
- Keep offline model dependencies and model downloads out of this online-only app.
