# PROJECT_STATUS — Salman Ka Bot

Repository: mrhkw/hktubepush  
Product: Android-only personal AI agent  
Working branch: feature/salman-offline-first-agent  
Baseline: main at 4dce574731072e51dbf4f4d96d96fe8954827b4a  
Status: Gate 0 audit recorded; implementation and device validation are not yet complete.

## Repository audit

- Existing app: React Native + Expo SDK 54 under android-app/.
- Existing app currently calls a hosted backend for chat, agent planning/execution, file inspection, manual connectors and GitHub operations.
- Existing app stores chat history locally with AsyncStorage and stores provider/GitHub/backend credentials through SecureStore with a weaker AsyncStorage fallback.
- Existing provider choices are OpenAI, Gemini and Groq. This conflicts with the new no-provider-key core requirement.
- Existing backend is Express/TypeScript under backend/; it is not needed for a truly local core and must become optional, not mandatory.
- Existing APK workflow: .github/workflows/build-apk.yml; it generates native Android code and runs assembleRelease. It does not currently demonstrate an installable, signed APK on a physical device.
- No AccessibilityService implementation or local model runtime was found in the inspected Android app files.
- Existing app name/package: HkTube Agent / com.mrhkw.hktubeagent; target product branding requested: Salman Ka Bot. Branding/package changes require checking upgrade compatibility before changing the package id.

## Completed

- [x] Located the connected repository and confirmed default branch main.
- [x] Created isolated working branch feature/salman-offline-first-agent.
- [x] Inspected the Android app entry point, API client, local storage, app config, backend routes, provider adapters and APK workflow.
- [x] Recorded the offline-first architecture and delivery gates in docs/SALMAN_AGENT_ARCHITECTURE.md.

## Not completed / blocked

- [ ] Offline chat with a real on-device language model.
- [ ] Model selection, download, checksum/license validation and device benchmark.
- [ ] Native AccessibilityService and real cross-app interaction.
- [ ] SQLite-backed durable task queue and WorkManager network resumption.
- [ ] Local file indexing, vector retrieval and user-controlled memory.
- [ ] Gmail/browser/YouTube/GitHub real workflows and authentication.
- [ ] Coding workspace, patch generation, test execution and verification.
- [ ] New Salman Ka Bot UI, icon, animations and branding.
- [ ] Typecheck, Gradle build and installable APK validation on the target phone.

## Tests

No build or device test has been run for this branch yet. Do not treat the repository audit or architecture document as a working agent.

## Next task

Implement Gate 1 in the Android app: make local storage and offline task state the default, remove the backend URL as a mandatory dependency, and add a real persistent queue with honest task status. Then run typecheck and GitHub Actions APK build before proceeding to Gate 2.
