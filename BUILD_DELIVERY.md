# Salman Ka Bot — build and status report

Updated: 2026-12-01

## Delivery

- Repository: [`mrhkw/hktubepush`](https://github.com/mrhkw/hktubepush)
- Branch: `feature/salman-offline-first-agent`
- Android implementation commit used by CI: `8d2fdaec5ee35d55258fdded099aab385a59b995`
- GitHub Actions run: [46559490285 — successful](https://github.com/mrhkw/hktubepush/actions/runs/46559490285)
- Later commits only update project status/handoff documentation; Android/backend source inputs to the build are unchanged.
- Artifact: `salman-ka-bot-android-apk-8d2fdaec5ee35d55258fdded099aab385a59b995`
- Build type: Android **debug APK**; this is not a production/release-signed build and no AAB was created.
- APK size: 109,967,437 bytes
- SHA-256: `f85c3ee57d780ba3ae79c254ec7900291e6246348055d4532220aeba3e851a13`
- The artifact was downloaded; its SHA-256 matched the CI checksum and the APK ZIP integrity test passed. GitHub artifact retention expires 2026-12-15.

## Validation evidence

| Check | Result |
|---|---|
| Backend TypeScript check (`npm run check`) | Passed locally and in CI |
| Backend regression/HTTP suite (`npm test`) | Passed; 13/13 locally and in CI |
| Android TypeScript check (`npm run typecheck`) | Passed locally and in CI |
| Expo Android prebuild | Passed locally and in CI |
| Android `assembleDebug` | Passed on GitHub-hosted CI; unavailable locally because this sandbox has no Android SDK |
| APK checksum and ZIP integrity | Passed against the downloaded artifact |
| Android dependency audit | 13 findings remain: 11 moderate, 2 high |
| Dedicated lint workflow step | Not configured/run |
| Device installation/compatibility test | Not performed; Android 10 / TECNO KE7 remains unverified |

The Android audit findings were not force-fixed because npm proposed a major Expo SDK downgrade. GitHub Actions also emitted non-blocking action-runtime deprecation notices (Node.js 20-targeting actions and `setup-java@v4`).

## Security and implementation status

**Implemented in this pass:** Local AI Offline mode avoids sending chat, agent, and attachment-inspection requests to the backend; Android secrets use SecureStore with fail-closed behavior and legacy plaintext migration/removal; Android-to-backend transport and provider endpoints require HTTPS; backend `/v1` routes fail closed without `BACKEND_SHARED_SECRET`; provider server keys are not sent to caller-selected hosts; Gemini keys are sent in a header; agent/GitHub write approvals are single-use and bound to the exact approved payload; direct GitHub workspace commits show a confirmation naming repository, branch, and file.

**Not complete / requires additional work:**

- No on-device language model or inference runtime is included. Offline conversations are stored locally but do not generate answers; a compatible user-supplied model and target-device benchmarks are still required.
- The offline task queue stores work but does not execute, retry, or resume it via WorkManager.
- No AccessibilityService, MediaProjection capture, cross-app controller, or interactive phone mirror exists.
- Provider adapters remain limited to OpenAI, Gemini, and Groq; the requested additional providers/model discovery/wizard are not implemented.
- No Supabase schema, user identity/isolation, RLS policies, or RLS tests were added. A shared backend secret is not a substitute for per-user authorization.
- Full local/cloud file and media parsing, OCR, transcription, indexing, and semantic search are not implemented.
- No physical-device test, production deployment, release signing key, release APK, or AAB was verified.

The six-mode selector is not evidence that all six capability levels are complete. The checked-in `PROJECT_STATUS.md` and `MANUS_IMPLEMENTATION_HANDOFF.md` record the detailed staged scope and remaining gates.
