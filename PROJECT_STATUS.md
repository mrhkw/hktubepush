# PROJECT_STATUS — Salman Ka Bot

Repository: mrhkw/hktubepush  
Branch: feature/salman-offline-first-agent  
Product: Android-only personal AI assistant  
Status: Security hardening and CI improvements are published; GitHub Actions run [46559490285](https://github.com/mrhkw/hktubepush/actions/runs/46559490285) passed backend checks/tests and built the debug APK. APK SHA-256: `f85c3ee57d780ba3ae79c254ec7900291e6246348055d4532220aeba3e851a13`.

## Repair branch update — 2026-12-01

Branch: `fix/salman-agent-ui-persistence`

- [x] Added a dedicated Suggestions / Ideas page with searchable prompt categories.
- [x] Added icon-led bottom navigation, updated visual hierarchy, and preserved the animated mascot.
- [x] Serialized local chat-history writes and validated saved chat data before loading.
- [x] Saved non-secret preferences independently from SecureStore credentials so a credential-store failure does not discard ordinary settings.
- [x] Added direct BYOK streaming chat for OpenAI, Gemini, and Groq when no backend URL is configured.
- [x] Added a backend health-check action in Settings.
- [x] Added model-driven task planning with a validated tool allowlist and a rule-based fallback when a provider is unavailable.
- [x] Kept the selected provider consistent across agent planning and execution.
- [x] Added cancellation controls for queued offline tasks.
- [x] Changed connector catalog labels to distinguish saved credentials from integrations that are not implemented.
- [x] Hardened manual connector URL resolution against cross-origin paths, blocked reserved/private IP targets, and required HTTPS plus explicit host allowlists for webhook/MCP calls.
- [ ] Latest APK build and artifact verification.
- [ ] Physical Android device validation.

## Implemented in this branch

- [x] Audited the existing React Native + Expo SDK 54 Android app and legacy backend.
- [x] Added docs/SALMAN_AGENT_ARCHITECTURE.md describing the offline-first design, Android permission boundaries and staged delivery plan.
- [x] Added AsyncStorage-backed task persistence in android-app/src/offlineQueue.ts.
- [x] When no backend URL is configured, task requests are saved with explicit needs_local_model or queued_online status. They are not falsely reported as executed.
- [x] When no backend URL is configured, chat history is saved locally and the UI clearly says the local AI model is not installed.
- [x] Added a fresh New Chat on app launch while retaining previous conversations in local history.
- [x] Added a three-dot chat-history sheet with conversation selection and New Chat action.
- [x] Added an animated native-view mascot and starter task suggestion chips.
- [x] Corrected bottom navigation height/alignment.
- [x] Changed Expo app display name and slug to Salman Ka Bot.
- [x] Local AI Offline now avoids sending chat, agent requests, and attachment inspection to the configured backend.
- [x] Android credentials now use SecureStore only; no new plaintext AsyncStorage fallback is permitted. Legacy plaintext cache is migrated when possible and then deleted.
- [x] Android backend requests require HTTPS and Settings disclose which credentials are forwarded to the configured backend.
- [x] Backend `/v1` routes fail closed when `BACKEND_SHARED_SECRET` is missing; Render configuration now declares the secret.
- [x] Agent and GitHub commit approvals use single-use grants bound to the exact approved action payload.
- [x] Direct GitHub workspace commits require an in-app confirmation naming the repository, branch, and file before writing.
- [x] Server-configured provider keys are blocked from caller-selected provider URLs; Gemini keys are sent in a header, not the URL query.
- [x] Android CI now runs backend typecheck/tests, targets the generated API 36/build-tools 36 Android configuration, and uploads APK checksum/build metadata.
- [x] Root `.gitignore` excludes dependencies, generated native project files, environment files, and build artifacts.

## Explicitly NOT implemented

- [ ] No foundation model has been trained or integrated. There is no real offline AI inference yet.
- [ ] No model weights are bundled/downloaded; model runtime, memory budget and lazy load/unload are pending.
- [ ] No Android AccessibilityService exists yet; cross-app real clicks and screen reading are not implemented.
- [ ] No live miniature phone screen or touch-forwarding mirror exists yet.
- [ ] No automatic WorkManager-based network queue resumption exists yet.
- [ ] No local semantic file search / vector retrieval exists yet.
- [ ] No verified Gmail, Snapchat, YouTube or other-app automation integrations exist yet.
- [ ] App icon artwork and final splash/loading screen are pending.
- [x] Backend TypeScript check passed and all 13 backend regression tests passed locally after these changes.
- [x] Android TypeScript check passed locally.
- [x] Expo Android prebuild completed locally.
- [x] GitHub Actions run 46559490285 passed backend tests and built/uploaded the Android debug APK from implementation commit `8d2fdaec5ee35d55258fdded099aab385a59b995`.
- [x] Downloaded APK SHA-256 and ZIP integrity verified; artifact retention expires 2026-12-15.
- [ ] A local Gradle build remains blocked because this sandbox has no Android SDK (`ANDROID_HOME` and `ANDROID_SDK_ROOT` are unset); the successful build was on GitHub-hosted CI.
- [ ] Physical Android 10 / TECNO KE7 device validation remains unperformed.

## Safety and platform constraints

- Android Accessibility permission is user-enabled and can be revoked by the user or OS. The app must not attempt to hide its use or evade platform restrictions.
- Consequential actions such as sending, posting, publishing, purchasing, account creation or deletion require a visible confirmation.
- Third-party AI apps can only be used when installed, signed in, and their visible UI permits the interaction. There is no guarantee that every app exposes an automatable interface.
- Offline model size and speed must be selected using measured device RAM, free storage and ABI. Model loading must be lazy and released after idle use; no background inference loop.

## Build policy

The workflow runs on relevant pushes to this feature branch and supports `workflow_dispatch`. [Run 46559490285](https://github.com/mrhkw/hktubepush/actions/runs/46559490285) completed successfully. Local Gradle builds require an Android SDK; the sandbox did not have one.

## Next implementation gates

1. Add native Android AccessibilityService through a reviewed Expo config plugin and a visible, permission-based automation bridge.
2. Add a small compatible local inference runtime, benchmarked against the target handset, with lazy load/unload and explicit model download/license/checksum.
3. Implement actual on-screen phone mirror/remote interaction only if Android APIs and service support it; otherwise expose a clear limitation instead of a fake screen.
4. Add network detection and persistent WorkManager retries for online-only tasks.
5. Finish icon, splash/loading, app navigation and diagnostics.
6. Install and test the debug APK on Android 10 / TECNO KE7. Produce a release build only after a valid signing configuration is available.
