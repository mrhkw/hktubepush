# PROJECT_STATUS — Salman Ka Bot

Updated: 2026-12-02

Repository: `mrhkw/hktubepush`  
Working branch: `fix/salman-agent-ui-persistence`  
Latest source commit at this status update: `683f49272b57185cdd02c60ae9db284c1a851b70`  
Product: Android-only, online-first personal AI assistant.

## Current implementation

- [x] Direct OpenAI, Gemini and Groq provider chat.
- [x] Provider API keys and backend credentials stored in Android SecureStore.
- [x] Persistent preferences, chat history and user instructions.
- [x] Redesigned Home with quick actions, provider selector and updated chat composer.
- [x] Six-tab navigation with larger icon/label targets and Android system navigation bar theme.
- [x] Searchable Ideas directory with 48 app/task entries.
- [x] Apps catalog maps supported API connectors separately from Android UI-only task targets.
- [x] Google OAuth Client ID is persisted in preferences.
- [x] Settings reorganized around provider, backend, Google, GitHub, connector security and personal instructions.
- [x] Native Android Accessibility service supports semantic node discovery and visible UI actions.
- [x] Phone actions require an explicit confirmation and refresh the screen node tree after the action.
- [x] Accessibility node objects are recycled during tree traversal to reduce native memory pressure.
- [x] Agent plan/approve/verify workflow and GitHub confirmed commit flow remain available through the trusted backend.
- [x] No background agent worker is registered.
- [x] Local/offline model runtime, GGUF files, model downloads and offline queue are not part of this online-only branch.

## Automated validation

- Previous online-only build workflow run #91 passed on commit `37c5a4727f3fd67d6ea59adfe919d4a33a55aaf2`.
- A new APK workflow was triggered after the UI and native changes. Its result must be checked against the latest branch head before claiming the new APK is ready.
- Backend typecheck and regression tests passed in the current workflow before the Android build stage.
- The current workflow's Android typecheck, Expo prebuild, Gradle assembly and artifact upload remain the release gates.

## Known limitations / BLOCKED

1. **Autonomous Android multi-app execution:** manual semantic controls exist, but the full backend planner-to-native-action loop is not complete. Do not call this fully autonomous phone control.
2. **Physical device test:** TECNO KE7 / Android 10 must be tested directly. GitHub Actions cannot validate the handset's OEM accessibility behavior.
3. **Screen mirroring:** Android 10 cannot use the Android 11+ Accessibility screenshot API. Semantic screen text and node controls are the compatible path.
4. **Official connectors:** only the listed API/OAuth integrations are real. Other app entries are task starters or Android UI targets, not connected APIs.
5. **Backend runtime secret:** the Android app stores its copy securely, but the matching `BACKEND_SHARED_SECRET` must be configured in the backend hosting environment. GitHub Actions secrets only configure CI jobs; they do not automatically configure a running backend service.
6. **Google Workspace:** requires a valid Google Cloud OAuth client, enabled Gmail/Drive APIs and consent configuration. Gmail and Drive scopes are read-only.
7. **Production signing:** the current workflow produces a CI-built APK; a production signing configuration is a separate release requirement.

## Online-only policy

- No local AI inference.
- No model download or model manager.
- No offline task queue or background resume.
- Chat requires an OpenAI, Gemini or Groq key.
- Agent tools, GitHub workspace and server-side connectors require a trusted HTTPS backend.
- Phone UI actions require the user-enabled Android Accessibility service and explicit approval.
