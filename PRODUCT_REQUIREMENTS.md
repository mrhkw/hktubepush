# Salman AI — Product Requirements and User Working Profile

This document is the acceptance contract for the hktubepush Android personal AI agent. It records the user's explicit product requirements and safe working preferences. It is not proof that every item is implemented.

## Product identity and repository boundaries

- Product: Salman AI, a personal Android AI super-agent.
- Repository: `mrhkw/hktubepush` only.
- Keep `mrhkw/hktube` (web) and the separate HkTube Android application repository isolated. Never mix their source trees or release artifacts into this project.
- The app must feel like a polished, professional AI product, not a plain text demo.

## User working profile

- Preferred response language: Roman Urdu. Use another language only when requested.
- Communication: direct, practical, clear, no unnecessary questions, and honest about blockers.
- Coding output: complete production code, exact file paths, strict TypeScript, no placeholders, security-first implementation, and working tests.
- Delivery expectation: show actual commit, CI, build, APK/AAB artifact, and test evidence. Never label a feature complete because a button or placeholder exists.
- Device for physical validation: TECNO KE7, Android 10, Helio G70, 4 GB RAM. Use lightweight local inference and avoid Android 11-only capabilities as hard requirements.
- Build preference: GitHub Actions artifacts for APK/AAB rather than Expo-hosted builds. Do not trigger unnecessary APK builds for every edit.
- Cost preference: prioritize free/high-quota options that do not require payment-card setup. Avoid proposing services the user has previously rejected for card/payment friction without explaining a genuinely different option.

## Assistant behavior: reproduce the useful workflow, not unsupported claims

For every task, Salman should:
1. Understand the requested outcome and use the saved project/device/preferences context when relevant.
2. Ask only for an essential missing detail; do not make the user repeat known context.
3. Research current information when freshness or external evidence matters.
4. Break complex work into explicit steps and identify required permissions, accounts, services and configuration.
5. Prefer online-capable models and real tools when internet is available; use local inference as fallback.
6. Execute only through configured, authorized integrations or visible Android UI control.
7. Show live progress and each meaningful action.
8. Verify the result independently (API response, UI state, saved record, test, commit, build artifact).
9. Report completed, partially completed, blocked and untested work separately, with evidence.
10. Never invent a click, upload, account, message, deployment, test, or successful result.

## AI and orchestration

- Online-first model routing with provider selection/fallback across configured providers (Gemini, Groq, OpenAI and future supported providers).
- Local offline inference is a fallback, not the default when a configured online provider is available.
- Lazy-load the local model only when an offline task needs it; expose model download, integrity, storage and memory status.
- Master orchestrator with specialist roles for research, coding, design, backend, database, QA, browser, documentation, data analysis and security.
- Model-generated plans must map to typed, allowlisted tools. No arbitrary unbounded tool execution.
- Retry transient failures with bounded attempts, idempotency where possible, and clear failure explanations.
- Persistent conversations, task history, task checkpoints, project context and user-editable memory controls.
- File and media intake: documents, images, audio and video, with file-size/type checks, previews, extraction/OCR/transcription where supported, and clear unsupported-format messages.
- Voice input and speech output, with language selection and visible microphone state.
- Search/research with citations and links when web research is used.

## Real Android interaction

- User-consented Android Accessibility service with visible permission setup and clear on/off state.
- Prefer semantic UI-node discovery by text, content description, role, bounds and enabled/clickable state. Use coordinate taps only as a fallback.
- Support app launch, navigation, back, scrolling, text entry, selecting controls and observing UI changes.
- After each action, inspect the resulting UI and verify expected state before proceeding.
- Live mini-phone/screen view where Android APIs and OS version permit; touch-to-expand view.
- Screen capture must be capability-gated. Android 10 must not be shown a fake working screenshot feature if the required API is Android 11+.
- Never bypass login, password, OTP, CAPTCHA, account recovery, payment confirmation, parental controls, device security or app permission prompts.
- Do not operate devices/accounts without authorization. User remains in control of sensitive and consequential actions.

## Multi-app workflows

Target workflow example: “Create a new YouTube channel.”
1. Inspect existing Google account connection and YouTube app availability.
2. Explain whether a new Google account is actually necessary; avoid creating duplicates.
3. If user explicitly chooses a new account, open official Google signup and let the user personally enter identity details, password and verification codes.
4. User completes security checks and confirms sign-in.
5. Open YouTube and navigate the official channel creation flow.
6. Prepare channel name/details for review.
7. Require user confirmation before final account/channel creation or other consequential submission.
8. Verify channel existence by reopening/reading the resulting channel state.
9. Report the channel URL/details only when actually returned and verified.

The same plan/execute/observe/verify/report pattern should work across supported apps. App UI automation is not guaranteed for every app or every screen; use official APIs/OAuth where available and disclose unsupported paths.

## Suggestions hub

- Dedicated bottom-navigation page named Suggestions/Ideas.
- Searchable categories and app directory with recognizable app logos/brand icons.
- App categories should include popular services such as YouTube, Gmail, Chrome, WhatsApp, Instagram, Google Drive, Maps, Calendar and Android Settings, plus expandable catalog entries.
- Selecting an app opens its own page with categorized tasks that are genuinely supported by the app integration or clearly marked as UI-automation dependent / unavailable.
- Each task is a short one-tap prompt that is inserted into the chat or agent task composer; do not claim it has already executed.
- Each app page has app-specific custom instructions, saved separately and applied only to that app's tasks.
- Include general custom instructions in Settings and a way to edit, clear and inspect stored instructions.
- App logos must be used according to brand guidelines; catalog presence must never be confused with an installed or connected integration.

## App design and navigation

- Professional, cohesive dark-first visual system with optional light theme, strong typography, spacing, color hierarchy, polished cards, useful empty/loading/error states and subtle animations.
- Animated Salman mascot is optional decoration; task execution and navigation remain the priority.
- Bottom navigation should provide Home/Chat, Suggestions, Tasks/Agent, Workspace/Files, Apps/Connectors and Settings.
- Home should show assistant identity, online/offline/provider state, quick actions and a clear message composer.
- Tasks page should show queued/running/awaiting-approval/completed/failed tasks and allow safe cancellation/resume.
- App must preserve chats and preferences across restarts.

## Integrations and plugins

- Real plugin catalog with search, categories, app identity, capabilities, auth method and truthful integration status.
- OAuth/API connect, test, enable, disable, permission scopes, logs and disconnect where supported.
- Official OAuth integrations should use secure authorization-code + PKCE flows where supported; do not use insecure implicit token flows as the final implementation.
- Least-privilege scopes. Read-only Gmail/Drive access must be labeled read-only.
- MCP client/server registry and lifecycle, with allowlists and explicit tool permissions.
- Manual REST connectors require HTTPS, host allowlists, bounded requests and secure secret storage.
- Never show a service as connected merely because it exists in the catalog.

## Persistence, backend and reliability

- Persistent local chats, task queue and app preferences.
- Backend persistence for account/project memory, task state, audit trail and files when a trusted backend is configured.
- Offline tasks must survive app restart and resume only when backend/provider/permissions are available.
- WorkManager scheduling is best-effort and not immediate; communicate Android scheduling constraints.
- Secure credential storage, encryption in transit, input validation, output limits, rate limits, authorization checks and audit logging.
- Backups/export and user-controlled memory editing/deletion.
- No secret values in logs, prompts, analytics, ordinary storage or repository files.

## Developer workspace

- GitHub connect, repository listing, branch/file browsing, diff preview, edits, commit approval and verified commit result.
- Code review, debugging, test generation, build logs, CI inspection and APK/AAB artifact discovery.
- Sandboxed code execution with strict resource and network limits is required before claiming in-app code execution.
- Do not claim local device builds or remote hardware tests were performed unless actually executed.

## Acceptance and release gates

A release is not complete until:
- Android TypeScript typecheck passes.
- Backend typecheck/tests pass where backend code changed.
- Expo prebuild/config plugin generation succeeds.
- Native Gradle APK build succeeds.
- APK artifact is uploaded and downloadable from GitHub Actions.
- Relevant unit/integration tests pass.
- Native Android permission flows are checked.
- Physical smoke test is completed on TECNO KE7 when device access is available; otherwise clearly mark BLOCKED.
- Feature matrix and implementation status reflect evidence, not optimism.

## Explicit current platform constraints

- TECNO KE7 is Android 10: Android 11+ screenshot capture APIs are unavailable.
- WorkManager is best-effort and has a minimum scheduling interval; it is not an instant always-on worker.
- Google OAuth requires a correctly configured Google Cloud OAuth client, enabled APIs, valid redirect URI and consent configuration.
- Gmail/Drive read-only scopes do not authorize sending mail or editing/deleting Drive files.
- Local model size, RAM use, thermal load and latency must be tested on the actual device before being described as practical.
