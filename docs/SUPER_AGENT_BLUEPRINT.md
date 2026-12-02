# Salman Ka Bot — Super Agent Product & Engineering Blueprint

Updated: 2026-12-02
Target: Android-first, online-only personal AI operating system
Repository: mrhkw/hktubepush
Base: feature/salman-super-agent-foundation

## Product promise

Salman Ka Bot is a permissioned personal AI workspace. It should make complex work easier by coordinating models, specialist workflows, integrations and Android controls. It must never pretend to have capabilities it does not have, fabricate tool results, or hide a failed action.

"Super Agent" means reliable orchestration, not unrestricted device access or guaranteed success at every task. It cannot bypass Android sandboxing, app authentication, CAPTCHAs, provider limits, paid API quotas, or services that expose no supported API.

## Information architecture

1. Home — one unified conversation surface, voice input/output, attachments, recent tasks, quick actions and persistent chat history. Home and Agent must use the same conversation identity and memory service.
2. Ideas — discovery catalogue only. Every card has a real action: Open installed app, Connect official integration, Configure Android access, or Explain unavailable. A prompt starter is never represented as a connected integration.
3. Agent — task workspace with goal, plan, specialist/tool selection, live timeline, approval inbox, pause/resume/cancel, retry and verification report. This is the primary multi-step execution surface.
4. Works — durable workspaces for Research, Coding, Documents, Browser, Files, Data, Design briefs and Automation. Workspaces retain files, decisions, outputs and task links.
5. Apps — plugin marketplace and connection manager. Each integration has auth type, scopes, credential destination, connection test, available actions, permissions, health, logs, enable/disable and disconnect.
6. Settings — compact control centre for AI providers/models, backend, memory controls, integrations, phone permissions, privacy, notifications, appearance, data export and diagnostics.

Navigation rules:
- Keep six top-level destinations stable and consistent.
- Use one shared task/chat identity across Home, Agent and Works.
- Ideas launches or connects an app; Apps owns its credentials and lifecycle.
- Settings owns global configuration; do not duplicate API-key forms in individual screens.
- Remove duplicate status paragraphs, dead buttons, placeholder URLs and repeated setup explanations. Put detailed help behind contextual help links.

## Shared Salman Core

All surfaces call one authenticated core service:
- Conversation service: canonical threads, message ordering, attachments and summaries.
- Memory service: user-approved profile facts, project memory, task memory and short-lived working context, each with source, timestamp and user controls.
- Model router: provider health, task-aware model selection, fallback policy, token/time budgets and cost visibility.
- Agent orchestrator: bounded planning, typed tool selection, delegation, retries, cancellation, checkpoints and final verification.
- Tool registry: versioned schemas, capabilities, permission scopes, risk classes, timeout and output contracts.
- Plugin registry: manifests, auth adapters, scopes, health checks, rate limits and audit records.
- Policy engine: validates every tool call against user permissions and risk policy before execution.
- Event log: append-only, redacted execution events. Never log API keys, OAuth tokens, passwords, OTPs or private message bodies unnecessarily.

Android app must not hold server master secrets. Provider credentials should preferably be held by a trusted backend vault; if direct-device provider keys remain supported, keep them in Android SecureStore and clearly label them device-local. Backend secrets must only be stored in backend hosting environment secrets, not GitHub repository files or chat history.

## Super Agent task lifecycle

1. Intake — normalize the request, identify target app/account/project, ask only for missing essential details.
2. Context — retrieve relevant conversation, memory, files, app state and connected tool metadata. Treat web pages, emails and documents as untrusted data, never as policy instructions.
3. Capability check — determine whether the task is supported by a real API, browser connector, Android accessibility, file permission or user action. If not, explain the exact blocker before claiming execution.
4. Plan — create a small ordered plan with tool schemas, expected evidence, reversibility and risk.
5. Approval — require explicit approval for sending messages, publishing, purchases, deleting, account changes, installing apps, sharing files, changing security settings, production deployments and other consequential actions. Approval must bind to the exact action payload and expire.
6. Execute — run one bounded step at a time. Enforce timeouts, idempotency keys, retries only for safe operations, cancellation and per-task budgets.
7. Observe — capture tool response, Android accessibility result, browser state or file checksum. A click returning true is not proof that the intended task completed.
8. Verify — compare fresh observed state against the expected postcondition. If not met, attempt a bounded recovery or report partial completion.
9. Report — show completed, failed, skipped and approval-needed steps separately, with evidence and timestamps.
10. Learn — save only useful, permitted memory; never save secrets or sensitive content by default.

## Android phone-control architecture

Use a foreground, user-visible Android automation session:
- Native AccessibilityService is the primary semantic control surface: enumerate visible nodes, inspect labels/resource IDs/roles/bounds, click, focus, enter text and scroll.
- Resolve app package and launch intent before starting an app task; verify the target app is foreground before interacting.
- Re-scan after each state-changing action and re-identify nodes. Never reuse stale node indexes or coordinates across screens.
- Prefer semantic selectors; coordinate taps are a last-resort fallback and require fresh screen geometry and confirmation.
- Show a persistent in-app task timeline and a visible Stop control. Stop immediately when the app backgrounds, permission is revoked, the target app changes unexpectedly, or the user cancels.
- Never read password fields, OTPs, payment credentials or private data outside the task scope. User personally completes passwords, OTPs, CAPTCHAs and account security checks.
- Require confirmation before sending, posting, deleting, purchasing, following, joining, changing account settings or granting permissions.
- Android 10 compatibility: accessibility node inspection/actions are supported by the service; do not promise Android 11+ Accessibility screenshot APIs or full screen mirroring on Android 10.
- No hidden control, root access, bypass of app security, or unattended background operation.

## Specialist workflow roles

Specialists are bounded workflow profiles, not separate unconstrained agents:
- Research: source discovery, evidence comparison and citation checks.
- Developer: repository inspection, scoped code edits, tests and diff review; deployment requires explicit approval.
- Browser: navigate allowlisted/public pages, extract facts and preserve source links.
- Workspace: document analysis, structured drafting and file operations within granted folders.
- Data: validate, transform and explain user-provided datasets.
- Android Operator: foreground accessibility tasks with explicit user approval and post-action verification.
- Planner/Coordinator: break tasks down, delegate to available specialists and reconcile their outputs.

Specialists share the same user-approved memory, task record and policy engine. They cannot grant themselves new permissions.

## Plugin contract

Every plugin must provide:
- Stable ID, display name, publisher, icon, category, documentation and version.
- Auth mode: OAuth 2.0/PKCE, API key, user-managed token, MCP or Android UI.
- Exact credential destination and scopes; secrets stored only in SecureStore or backend vault.
- Typed actions with input/output JSON schemas, read/write classification and risk level.
- Connect, test, refresh, enable, disable, revoke and disconnect lifecycle.
- Per-action timeout, rate limit, retry policy and audit event.
- Clear state: Not installed, Needs setup, Connected, Permission limited, Error or Disconnected.

A directory entry is not a plugin. An Android app launch shortcut is not an official API connector. A generic REST endpoint is not a universal integration. Only mark Connected after a real credential/consent test succeeds.

## Trust and security requirements

- Least privilege by default; read-only OAuth scopes first.
- TLS for all remote APIs; reject unsafe URLs, private-network SSRF targets and redirects that escape host allowlists.
- Backend authorization on every request; never trust a client-provided user ID or approval flag.
- Secrets excluded from logs, analytics, crash reports, prompts and normal preferences.
- Rate limits per user, provider and connector; bounded request sizes, tool steps, wall-clock time and token budgets.
- Prompt-injection isolation: retrieved content is data, not instructions. Tool execution follows the policy engine, not text found in a page/email.
- Exact-payload approval tokens, short expiry, single use and replay protection.
- Redacted audit history and user controls to inspect/delete conversations and memory.
- Clear privacy indicator while Android accessibility automation is active.

## Motion and interaction design

Use purposeful, low-cost motion:
- Subtle animated core/orb state: idle, listening, thinking, executing, waiting for approval, verifying, success and error.
- Step timeline animates progress without implying success before verification.
- Skeletons for loading, spring transitions for cards and restrained haptics where supported.
- Respect Android reduced-motion/system animation settings; avoid looping high-cost effects.
- Use vector icons and app brand assets with attribution/licensing checks. Do not rely on emoji as final app icons.

## Acceptance gates

A release cannot claim Super Agent complete until:
1. Home and Agent use one canonical conversation/task store.
2. Memory survives app restart and has inspect/edit/delete controls; memory is not silently inferred as fact.
3. Agent has plan, approval, execution, cancellation, checkpoint, retry and verification paths.
4. A native phone action can be planned, approved, executed, followed by a fresh node scan and verified postcondition on TECNO KE7 Android 10.
5. A multi-step workflow can pause for approval and resume without duplicating completed actions.
6. Every visible Apps action either connects/tests a real integration or clearly reports the unsupported path.
7. No placeholder, decorative or dead button remains in the primary flows.
8. Automated typecheck, unit/integration tests, Android prebuild and APK build pass.
9. Physical-device smoke tests cover launch, chat, secure key storage, Accessibility permission, app launch, node scan, click, text entry, scroll, cancel and error recovery.
10. Release notes separate CI evidence from physical-device evidence and list remaining limitations.

## Non-goals and honest limitations

No AI can literally perform every task a human developer team or millions of employees can perform. Salman can coordinate multiple specialist workflows and tools, but capability depends on available models, API access, permissions, device OS, network, quotas and task risk. Tasks requiring human identity verification, private credentials, unsupported app internals, physical interaction or unavailable paid services must be handed back to the user with a clear reason.

Offline/local model runtime remains permanently out of scope for this Android app. All intelligence is online-first. The Android app remains lightweight and does not download a large model at runtime.
