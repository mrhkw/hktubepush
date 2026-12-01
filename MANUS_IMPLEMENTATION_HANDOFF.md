# Salman Ka Bot — Manus implementation handoff

Branch: `feature/salman-offline-first-agent`

## Latest implementation pass — 2026-12-01

The security-hardening and CI pass is published on top of branch baseline `186d17010d61954c4b0aeb2cab0412127248ca89` as commit `8d2fdaec5ee35d55258fdded099aab385a59b995`. Its GitHub Actions run, [46559490285](https://github.com/mrhkw/hktubepush/actions/runs/46559490285), completed successfully. A documentation-only follow-up is branch head `921fce0547320af4c8482916aebf98d1ed422a5e`.

- Local AI Offline now blocks backend chat, agent and attachment-inspection requests rather than implying that cloud requests are offline.
- New provider credentials use SecureStore only. Legacy plaintext AsyncStorage entries are migrated when secure storage works and then removed; storage failure is surfaced instead of silently falling back to plaintext.
- Android backend transport and provider endpoints require HTTPS. Backend `/v1` routes fail closed without the shared secret. Caller-selected provider URLs cannot receive server-configured provider keys; Gemini keys are sent in a header rather than the URL.
- Agent approvals and direct GitHub commit approvals use single-use grants bound to the exact approved payload; replay/tampering has regression coverage.
- Direct GitHub workspace commits now show a confirmation naming the repository, branch, and file before consuming the grant and writing.
- Local checks: backend typecheck passed, all 13 backend tests passed, Android typecheck passed, and Expo Android prebuild passed. GitHub-hosted CI ran the backend tests and assembled the installable debug APK. Local Gradle remains blocked because this sandbox has no Android SDK (`ANDROID_HOME`/`ANDROID_SDK_ROOT` are unset).
- CI artifact SHA-256: `f85c3ee57d780ba3ae79c254ec7900291e6246348055d4532220aeba3e851a13` (109,967,437 bytes); the downloaded APK's checksum and ZIP integrity were verified. The GitHub artifact expires 2026-12-15.
- Android dependency audit still reports 13 issues (11 moderate, 2 high). A forced npm fix was not applied because its proposed resolution downgrades Expo across a major SDK version. GitHub Actions emitted non-blocking notices that some action versions target Node.js 20 and `setup-java@v4` is deprecated.
- Physical Android 10 / TECNO KE7 validation, release signing and production deployment have not been performed.

## Work already committed by ChatGPT
- Added a persisted `AiMode` preference with six selectable modes: Local AI Offline and Levels 1–5.
- Added a six-mode horizontal selector to the Android chat home screen, with honest setup/limitation text per mode.
- Existing chat, task/agent, GitHub workspace, connectors, settings, chat history and suggestions were preserved.
- The mode preference is stored with the existing preferences and survives app restarts.
- APK CI succeeded on earlier commits; the latest pre-hardening run was `edc5bf24bb455e7d893154ca9a587e613da6975d`. The implementation pass also succeeded in run `46559490285`.

## Critical remaining work — do not mark complete without implementation and tests

### A. Local AI Offline
- Integrate a real on-device inference runtime compatible with Android 10 and the target device's ABI/RAM.
- Add model import/download, checksum verification, compatibility and free-storage checks, model lifecycle, cancellation and memory-pressure handling.
- Route chat to local inference when a compatible model is installed. Until then show `REQUIRES MODEL`, never pretend a response was generated.
- User supplies the model. Do not bundle an unlicensed or unsupported model.

### B. Provider setup and credential security
- Current app provider support is limited to OpenAI, Gemini and Groq in its existing API/storage types. Add Anthropic, OpenRouter, Mistral, DeepSeek and compatible custom providers only with tested adapters, model discovery, tool/streaming capability checks and connection tests.
- Add provider setup wizard, per-provider multiple credentials, default model, masked saved-key status, test/replace/remove actions and migration-safe persistence.
- [x] CRITICAL SECURITY: SecureStore-only credential persistence; no plaintext AsyncStorage fallback. Legacy credentials are migrated when possible, then removed; failures are reported without silently writing plaintext.
- [x] Separate user BYOK credentials from backend service secrets. Backend-only secrets remain in environment configuration, and backend `/v1` access fails closed without the shared secret.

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
- Existing GitHub workspace can list repositories, inspect files and commit file changes. Agent and direct commit approvals now require a single-use grant bound to the exact action payload. It is not a full IDE.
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
- Add database migrations, Supabase/user-isolation and RLS tests, API rate limits, broader dependency/security scanning, Android UI/device tests, storage migration tests and performance/battery tests. Current backend regression coverage does not substitute for these.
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
