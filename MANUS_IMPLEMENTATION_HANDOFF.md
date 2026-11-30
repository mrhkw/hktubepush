# Salman Ka Bot — Manus implementation handoff

Branch: `feature/salman-offline-first-agent`

## Work already committed by ChatGPT
- Added a persisted `AiMode` preference with six selectable modes: Local AI Offline and Levels 1–5.
- Added a six-mode horizontal selector to the Android chat home screen, with honest setup/limitation text per mode.
- Existing chat, task/agent, GitHub workspace, connectors, settings, chat history and suggestions were preserved.
- The mode preference is stored with the existing preferences and survives app restarts.
- APK CI was triggered for the new commits; see the GitHub Actions run history for actual results.

## Critical remaining work — do not mark complete without implementation and tests

### A. Local AI Offline
- Integrate a real on-device inference runtime compatible with Android 10 and the target device's ABI/RAM.
- Add model import/download, checksum verification, compatibility and free-storage checks, model lifecycle, cancellation and memory-pressure handling.
- Route chat to local inference when a compatible model is installed. Until then show `REQUIRES MODEL`, never pretend a response was generated.
- User supplies the model. Do not bundle an unlicensed or unsupported model.

### B. Provider setup and credential security
- Current app provider support is limited to OpenAI, Gemini and Groq in its existing API/storage types. Add Anthropic, OpenRouter, Mistral, DeepSeek and compatible custom providers only with tested adapters, model discovery, tool/streaming capability checks and connection tests.
- Add provider setup wizard, per-provider multiple credentials, default model, masked saved-key status, test/replace/remove actions and migration-safe persistence.
- CRITICAL SECURITY: current storage code has a reduced-protection AsyncStorage fallback when Android SecureStore fails. Replace this with fail-closed behavior or an encrypted Android Keystore-backed solution. Never persist plaintext API keys in AsyncStorage. Keep keys across app updates and never log them.
- Separate user BYOK credentials from backend service secrets. Backend secrets must remain server-side in Supabase secrets/environment variables.

### C. Level 2 agent and offline execution
- Existing backend-backed plan/run/approval calls exist. Verify server-side authorization and actual tool execution.
- Current offline queue only saves tasks with statuses `queued_online` / `needs_local_model` / `cancelled`; it does NOT execute, retry or resume tasks.
- Implement persistent executor, connectivity monitoring, idempotency, retry/backoff, checkpoints, cancellation, app-restart recovery and verified completion.
- Require explicit confirmation for sending, publishing, purchasing, deleting or other consequential actions.

### D. Level 3 Android controller
- Implement native AccessibilityService with transparent onboarding, permission status/revoke controls and user-approved app/UI actions.
- Implement MediaProjection only with Android system consent, visible capture indicator and immediate stop control.
- Add supported-action allowlist and audit trail. No stealth monitoring, OTP/password capture or permission bypass.
- Test Android 10 behavior and report unsupported features.

### E. Level 4 Developer/Computer Agent
- Existing GitHub workspace can list repositories, inspect files and commit file changes. It is not a full IDE.
- Add safe multi-file editor, diff/review, branch/PR/issue workflows, test/build runners, APK/AAB artifact management and deployment verification.
- Add sandboxed code execution with strict CPU, memory, filesystem and network limits. Never execute untrusted code in the app process.
- Browser automation must use authorized, supported browser sessions and require confirmation for consequential actions.

### F. File and media intelligence
- Existing attachment picker reads files to base64 and sends them to backend inspection when configured. This is not equivalent to full offline PDF/DOCX/spreadsheet/image/audio/video intelligence.
- Add bounded streaming file handling, PDF/DOCX/TXT/spreadsheet parsers, OCR, image understanding, audio transcription, video frame extraction, indexing and retrieval.
- Provide local/cloud routing and explicit file-size/type limits. Do not upload private files without clear user consent.

### G. Level 5 orchestration, connectors and memory
- Add real multi-agent orchestration, tool registry, capability discovery, planning/replanning, workflow builder/scheduler, task verification and audit history.
- Connector catalog entries must not be represented as connected until OAuth/API authorization and a real health test succeed.
- Add OAuth lifecycle, scope display, token refresh and disconnect/revoke.
- Add user-controlled memory review/edit/delete/export, local-only option and opt-in sync.

### H. UI, branding and reliability
- Current mode selector is a functional selection UI, not proof that all six capability sets work.
- Inspect repository for original Salman Ka Bot logo. Use the actual approved asset for launcher/adaptive icon and splash. Do not invent an unrelated logo if asset is absent.
- Add theme support, onboarding, mode-specific workspace screens, suggestions with real actions, loading/error/empty states and accessibility.
- Add database migrations, RLS tests, API rate limits, dependency/security scans, unit/integration/UI tests, storage migration tests and performance/battery tests.
- Add device testing on Android 10/TECNO KE7 if physical device access is available. Otherwise label `NOT DEVICE VERIFIED`.

## Required final report
For every capability use one truthful status:
- IMPLEMENTED
- TESTED
- VERIFIED
- REQUIRES API KEY
- REQUIRES PERMISSION
- REQUIRES MODEL
- DEVICE NOT VERIFIED
- BLOCKED

Run TypeScript checks, lint, tests, Expo prebuild and Gradle build. Produce a signed release APK/AAB only if a valid signing key is configured; otherwise provide the debug APK and clearly label it. Attach the exact APK/AAB artifacts, workflow URL, commit SHA, SHA-256, test results and blockers.

Do not claim Level 5 complete merely because the six-mode selector exists. Preserve all existing working features and never commit secrets.
