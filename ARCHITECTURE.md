# Salman Ka Bot — Android-First Architecture

Updated: 2026-12-02

## Product boundary

Salman Ka Bot is an online-only Android personal AI workspace. The native Android app is the user-facing client; the trusted backend owns orchestration, tool policy, provider routing, plugin execution and durable task state. Offline model runtimes, GGUF files, model downloads and local inference are intentionally excluded.

The product is not an unrestricted remote-control system. Android permissions, app sandboxing, API availability, provider quotas and user approvals define its real capabilities.

## App information architecture

- Home: canonical conversations, voice, attachments, quick actions and recent task activity.
- Ideas: searchable discovery directory. Each item offers Open, Connect, Configure or Unsupported; a prompt starter is not a connection.
- Agent: task plan, specialist selection, live execution timeline, approval inbox, pause/resume/cancel, retries and verification evidence.
- Works: persistent Research, Coding, Documents, Browser, Files, Data and Automation workspaces.
- Apps: plugin marketplace and lifecycle manager: connect, test, permissions, health, logs, disable and disconnect.
- Settings: compact global configuration for providers, backend, memory, privacy, Android permissions, notifications and diagnostics.

Home, Agent and Works must share one conversation/task identity and memory service. Ideas discovers; Apps connects; Settings configures. Avoid duplicate credential forms and duplicate setup prose.

## Shared core services

1. Identity and authorization: authenticated user and project scope on every backend operation.
2. Conversation service: durable threads, ordered messages, attachments and summaries.
3. Memory service: explicit user profile, project memory, task memory and short-lived context with provenance and user controls.
4. Model router: OpenAI, Gemini and Groq adapters, task-aware selection, bounded fallbacks, budgets and provider health.
5. Orchestrator: bounded plans, specialist workflows, typed tool calls, retries, cancellation and checkpoints.
6. Tool registry: versioned schemas, permissions, risk classification, timeout and output contracts.
7. Plugin registry: auth adapters, OAuth scopes, credential vault references, action schemas, health and audit logs.
8. Policy engine: checks every tool action before execution and binds approvals to exact action payloads.
9. Event store: redacted, append-only execution history; never log secrets, OTPs or passwords.

## Agent execution lifecycle

Intake → context retrieval → capability check → plan → approval → execute → observe → verify → report → optional memory update.

A tool response or successful click is not proof of task completion. Verify the intended postcondition using a fresh API response, browser state, file checksum or Android accessibility scan. Report completed, failed, skipped and approval-needed steps separately.

## Android operator

Use a foreground, visible AccessibilityService session. Inspect semantic nodes, launch the intended app, confirm foreground package, execute one bounded action, then re-scan. Re-resolve selectors after every screen transition. Use coordinates only as a last resort. Provide a persistent Stop control and stop on cancellation, app backgrounding, permission loss or unexpected app changes.

Android 10 supports the semantic accessibility path implemented in this project; do not promise Android 11+ accessibility screenshot APIs or full screen mirroring on the TECNO KE7. Users handle passwords, OTPs, CAPTCHA and account-security checks. Require confirmation for messages, posts, deletes, purchases, account changes and other consequential actions. No hidden control, root access or unattended background execution.

## Specialist workflows

Research, Developer, Browser, Workspace, Data and Android Operator are bounded workflow profiles using shared memory and policy. They do not have independent permission stores and cannot grant themselves access. Developer workflows require scoped repository access, diff review and explicit deployment approval.

## Plugin lifecycle

Every plugin declares publisher, stable ID, version, auth method, scopes, exact secret destination, typed actions, read/write risk, rate limits, timeouts, connect/test/revoke/disconnect operations and audit events. A catalog card is not a connected plugin; an Android launch shortcut is not an official API integration; generic REST is not universal SaaS support. Show Connected only after a real connection test.

## Trust and safety

- Least-privilege scopes and read-only access by default.
- TLS, strict URL validation, SSRF protection and allowlisted outbound hosts.
- Server-side authorization; never trust client-provided user IDs or approval flags.
- Secrets only in Android SecureStore or a backend vault, never normal preferences, prompts or logs.
- Per-user/provider/tool rate limits, bounded payloads, step counts, wall time and token budgets.
- Retrieved web pages, emails and files are untrusted data, not system instructions.
- Exact-payload, expiring, single-use approval tokens with replay protection.
- User-inspectable and deletable conversation and memory controls.
- Visible indicator while accessibility automation is active.

## Motion and UI

Use lightweight vector identity assets and purposeful animation states: idle, listening, thinking, executing, approval, verifying, success and error. Animate progress only after evidence; use skeleton loading, restrained transitions and reduced-motion support. Do not use looping effects that waste battery or imply false activity.

## Release gates

Super Agent is not complete until shared task/memory persistence, tool policy, approval-bound execution, cancellation, checkpoint/resume, verified Android multi-step actions on TECNO KE7 Android 10, real connector lifecycle, zero dead primary buttons, automated tests, APK build and physical-device smoke tests all pass. CI success is not physical-device validation.

See [docs/SUPER_AGENT_BLUEPRINT.md](docs/SUPER_AGENT_BLUEPRINT.md) for detailed product scope and acceptance criteria.
