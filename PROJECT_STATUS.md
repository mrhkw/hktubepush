# PROJECT_STATUS — Salman Ka Bot

Repository: mrhkw/hktubepush  
Branch: feature/salman-offline-first-agent  
Product: Android-only personal AI assistant  
Status: UI and offline task-queue foundations updated. No APK build has been started.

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
- [x] Changed the APK workflow to manual workflow_dispatch only. Pushing commits will not trigger APK builds.

## Explicitly NOT implemented

- [ ] No foundation model has been trained or integrated. There is no real offline AI inference yet.
- [ ] No model weights are bundled/downloaded; model runtime, memory budget and lazy load/unload are pending.
- [ ] No Android AccessibilityService exists yet; cross-app real clicks and screen reading are not implemented.
- [ ] No live miniature phone screen or touch-forwarding mirror exists yet.
- [ ] No automatic WorkManager-based network queue resumption exists yet.
- [ ] No local semantic file search / vector retrieval exists yet.
- [ ] No verified Gmail, Snapchat, YouTube or other-app automation integrations exist yet.
- [ ] App icon artwork and final splash/loading screen are pending.
- [ ] No typecheck, Gradle build or device validation has been run for the latest UI commits.

## Safety and platform constraints

- Android Accessibility permission is user-enabled and can be revoked by the user or OS. The app must not attempt to hide its use or evade platform restrictions.
- Consequential actions such as sending, posting, publishing, purchasing, account creation or deletion require a visible confirmation.
- Third-party AI apps can only be used when installed, signed in, and their visible UI permits the interaction. There is no guarantee that every app exposes an automatable interface.
- Offline model size and speed must be selected using measured device RAM, free storage and ABI. Model loading must be lazy and released after idle use; no background inference loop.

## Build policy

APK workflow is manual only. Do not run it until the user explicitly says development is complete and authorizes APK build.

## Next implementation gates

1. Add native Android AccessibilityService through a reviewed Expo config plugin and a visible, permission-based automation bridge.
2. Add a small compatible local inference runtime, benchmarked against the target handset, with lazy load/unload and explicit model download/license/checksum.
3. Implement actual on-screen phone mirror/remote interaction only if Android APIs and service support it; otherwise expose a clear limitation instead of a fake screen.
4. Add network detection and persistent WorkManager retries for online-only tasks.
5. Finish icon, splash/loading, app navigation and diagnostics.
6. Run static checks and device tests. Only then, with user approval, build the APK.
