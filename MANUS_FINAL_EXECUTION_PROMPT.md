# Manus final execution prompt

Continue from the latest commit on `feat/offline-phone-agent`; inspect the whole repository and preserve existing working features and the separate HkTube projects.
Implement every remaining Level 1–5 capability that can be completed safely: provider/key management, persistent memory/RAG, orchestrator and specialist agents, durable offline queue, typed tools/approvals, sandboxed developer workspace, browser agent, OAuth/MCP connectors, workflows, and file/media understanding.
Finish Android phone-control reliability and permission UX, secure secrets with Android Keystore/backend secrets, and keep all sensitive actions user-approved; never bypass Android permissions or perform hidden monitoring.
Add authentication/authorization, Supabase persistence/RLS where configured, rate limits, audit logs, input validation, tests, and production-safe error handling; never invent credentials or claim an integration works without a live test.
Run all available unit/integration tests, TypeScript checks, Android prebuild, security checks, and GitHub Actions; fix failures rather than merely documenting them.
Build and upload installable APK and AAB artifacts with SHA-256 checksums, preserving update-signing compatibility where possible; clearly state if signing credentials are missing.
Update implementation status with evidence and classify every item as IMPLEMENTED, TESTED, VERIFIED, NEEDS CREDENTIAL/PERMISSION, DEVICE NOT VERIFIED, or BLOCKED; do not claim physical-device tests without a connected device.
