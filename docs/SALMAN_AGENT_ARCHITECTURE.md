# Salman Ka Bot — Android-Only Architecture

## Product contract

Salman Ka Bot is a private, Android-first personal agent. The Android application is the product; there is no web dashboard. The HkTube video platform is a separate project and must never be modified from this repository.

The app must start in offline-first mode. Local chat history, user-approved memory, files, skills, task plans, and task queue remain on-device. A task that requires the internet must be persisted as waiting_network and must not be reported as completed. When connectivity returns, the app may resume eligible queued work and record verifiable results.

No provider API key and no hosted application backend are required for the core offline experience. Optional online capabilities must use an explicit, user-controlled authentication route (for example an official OAuth flow or an already signed-in app/browser session). Never embed credentials in source code.

## Seven runtime layers

1. Android UI — React Native + TypeScript; chat, agent activity, task queue, memory, files, skills, settings, permissions and diagnostics.
2. Local model runtime — on-device inference with an open-weight model selected by measured device RAM/storage/ABI. Model files are downloaded with license/size disclosure and stored locally. Do not claim model training or inference until a real runtime and model are installed and tested.
3. Skill and knowledge engine — versioned local skill packs, task recipes, searchable documents, local retrieval and user-editable memory. This is personalization/RAG, not training a foundation model from scratch.
4. Planner and orchestrator — task decomposition, typed tools, checkpoints, retries, idempotency, cancellation, execution logs and result verification.
5. Android automation bridge — an explicit opt-in AccessibilityService native module. It can inspect supported UI nodes and perform user-authorized taps/text entry. It must show clear permission state, provide a stop control, avoid secure/password fields, and require confirmation for sending, publishing, purchases, account changes, deletion and other consequential actions. It cannot promise compatibility with every app or bypass Android/app security.
6. Local data layer — SQLite for structured records and task queue; app-private files for attachments; encrypted storage for secrets/tokens; export and delete controls. Large videos must not be base64-embedded in chat records.
7. Online adapter layer — optional browser/app UI automation, web search, OAuth/API connectors and GitHub operations. Online-only tasks remain queued offline. The app must not silently pretend an offline action happened.

## Offline and online behavior

- Offline: local model chat (when installed and device supports it), local file indexing/search, saved skills, memory, task planning, app launch, supported UI automation, history and queue management.
- Online: fresh web research, remote AI services, OAuth-backed integrations, GitHub remote reads/writes and cloud sync.
- Network-required task: persist waiting_network, show the reason and last attempt, resume only when connectivity is available and the user has not cancelled it.
- Every task has an execution record with timestamps, steps, evidence, errors and final status.
- Do not use a hidden server as a requirement for normal operation.

## Android constraints

- Cross-app interaction requires the user to explicitly enable the app's Accessibility Service in Android Settings. This permission is powerful and must be explained honestly.
- Android may restrict background execution, OEM battery management, protected screens and app-specific UI automation. Use a native persistent scheduler for network-constrained work; foreground-only polling is not an equivalent.
- Gmail and YouTube UI automation is not a guaranteed integration. Official OAuth/API flows are more stable where available; screen automation is a user-visible fallback.
- A local model is bounded by the phone's RAM, CPU, thermal limits and free storage. Model size/quantization must be chosen after measuring the target device. No claim of unlimited intelligence or zero-latency inference.
- The app cannot autonomously use another AI app unless that app is installed, signed in as needed, accessible to Android automation, and its UI permits the requested interaction.

## Delivery gates

### Gate 0 — repository audit
- Confirm Android app, backend dependency, current workflows and existing code.
- Keep HkTube web/app repositories untouched.
- Record current branch and exact baseline.

### Gate 1 — offline-first foundation
- Remove backend URL as a startup requirement.
- Persist conversations, attachments metadata, memories, skills and task queue locally.
- Implement explicit offline/online status and waiting-network states.
- Add a local skill/recipe engine with honest capability reporting.
- Build and typecheck the Android app.

### Gate 2 — on-device model
- Benchmark target phone RAM, storage, ABI and Android version.
- Integrate a maintained Android-compatible local inference runtime.
- Add model download, checksum, license, storage management and runtime diagnostics.
- Test actual offline inference after airplane mode restart.

### Gate 3 — Android automation
- Add native AccessibilityService and settings deep-link.
- Implement visible automation status, action log, stop/pause and scoped approvals.
- Test app launch, UI node discovery, tap and text entry on supported test apps.
- Do not claim universal app control.

### Gate 4 — online task resumption
- Add connectivity-aware persistent scheduling with Android WorkManager.
- Add browser automation and approved connector adapters.
- Resume queued work safely, deduplicate retries and verify outputs.

### Gate 5 — files, memory and specialist tools
- Add local document/image/audio/video metadata and processing paths.
- Add coding workspace, patch review, tests and GitHub OAuth-based access.
- Add local searchable project memory and export/delete controls.

### Gate 6 — release validation
- Run TypeScript checks, Android Gradle build, dependency/security checks and device tests.
- Produce an installable APK artifact from GitHub Actions.
- Report exact build URL, commit, artifact size, SHA-256 and test evidence.

## Non-negotiable acceptance rules

- No placeholder buttons presented as working features.
- No fake Connected, trained, completed, uploaded or deployed statuses.
- No hardcoded API keys or credentials.
- No hidden background control of other apps.
- Every online task must remain visibly pending while offline.
- Every risky external action must have a clear confirmation step.
- Maintain PROJECT_STATUS.md and update it with test evidence after each gate.
