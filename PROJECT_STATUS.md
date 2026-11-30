# PROJECT_STATUS — Salman Ka Bot

Repository: mrhkw/hktubepush  
Product: Android-only personal AI agent  
Working branch: feature/salman-offline-first-agent  
Baseline: main at 4dce574731072e51dbf4f4d96d96fe8954827b4a  
Current branch head at this update: aeb2fb356e86a643be7780aa19da1c488dafc3db  
Status: Gate 0 complete; Gate 1 partial. Build/device validation is pending.

## Repository audit

- Existing app: React Native + Expo SDK 54 under android-app/.
- Existing app previously required a hosted backend for chat, agent planning/execution, file inspection, manual connectors and GitHub operations.
- Existing app stores chat history locally with AsyncStorage and stores provider/GitHub/backend credentials through SecureStore with a weaker AsyncStorage fallback.
- Existing provider choices are OpenAI, Gemini and Groq. These are no longer required for the offline-first core.
- Existing Express/TypeScript backend under backend/ is retained for legacy/optional online mode; the intended local core must not depend on it.
- Existing app had no AccessibilityService implementation or local model runtime in the inspected files.
- App branding is still HkTube Agent / com.mrhkw.hktubeagent. Salman Ka Bot branding and icon are pending.
- APK workflow now runs TypeScript validation and assembles a debug APK, which is Android's automatically debug-signed, installable test variant.

## Completed

- [x] Located the connected repository and confirmed default branch main.
- [x] Created isolated working branch feature/salman-offline-first-agent.
- [x] Inspected the Android app entry point, API client, local storage, app config, backend routes, provider adapters and APK workflow.
- [x] Added docs/SALMAN_AGENT_ARCHITECTURE.md with the offline-first architecture and delivery gates.
- [x] Added a persistent AsyncStorage task queue in android-app/src/offlineQueue.ts.
- [x] Agent tasks entered without a backend URL are now saved locally with explicit queued_online or needs_local_model status and honest non-execution reasons.
- [x] Chat history remains local when no backend URL is configured; the app explicitly reports that the local model is not installed instead of pretending to generate an AI answer.
- [x] File selection no longer fails solely because the optional backend URL is absent; local file analysis is still pending.
- [x] Agent screen shows the latest saved offline tasks.
- [x] Chat hides provider selection when no optional backend is configured.
- [x] Updated .github/workflows/build-apk.yml to typecheck and build an installable debug APK on this feature branch.

## Not completed / blocked

- [ ] Offline chat with a real on-device language model.
- [ ] Model selection, download, checksum/license validation and device benchmark.
- [ ] Native AccessibilityService and real cross-app interaction.
- [ ] SQLite-backed queue and Android WorkManager network resumption. Current queue is persistent but does not auto-resume tasks.
- [ ] Actual network connectivity monitoring and automatic task replay.
- [ ] Local file indexing, vector retrieval and user-controlled memory.
- [ ] Gmail/browser/YouTube/GitHub real workflows and authentication without pasted API keys.
- [ ] Coding workspace, patch generation, test execution and verification.
- [ ] New Salman Ka Bot UI, logo, animations and branding.
- [ ] Typecheck/Gradle workflow result and install test on the target phone.

## Tests

- Source review completed for the newly added offline queue and App.tsx wiring.
- GitHub Actions workflow has been updated to run TypeScript validation and build the APK. The run result has not yet been independently verified in this update.
- No physical-device test has been performed.
- Do not treat the offline queue as a local AI model or as automatic online resumption.

## Next task

Verify the GitHub Actions typecheck/build. Then implement Gate 2 by measuring the target phone's RAM, free storage, CPU ABI and Android version before selecting a compatible on-device model/runtime. Do not package an arbitrary large model into the APK.
