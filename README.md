# Personal AI OS

A private-first, modular personal AI operating system. This application is isolated under `personal-ai/`; the existing HkTube application remains intact on the original `main` branch and is preserved in `hktube-preserved-2026-11-21`.

## Current implementation

- Next.js web workspace with a working AI chat interface.
- FastAPI backend with server-side provider credentials.
- Provider adapter support for OpenAI, Gemini, Anthropic, DeepSeek and Ollama.
- Provider availability endpoint that never returns secrets.
- Request validation, CORS allow-list, API rate limiting and bounded upstream timeouts.

## Android offline agent (partial implementation)

The existing Expo client in `android-app/` now includes an optional **Local** mode. It uses `llama.rn` with the official Qwen3 0.6B Q8_0 GGUF model, which is about 639 MB and is downloaded once into private app storage. Local chat and its existing on-device history do not need an AI API key or a backend after that download. Initial download requires internet. This is on-device inference, not model training.

For phone tasks, install the built APK, download the model, and explicitly enable **HkTube Agent phone control** in Android Accessibility settings. The app can then launch an app and interact with visible accessibility labels, type into a focused non-password text field, scroll, and use Back. Every model-selected tap and text entry requires in-app approval, displays the exact action and current app, and rechecks the visible target before a tap. Keep the phone on and unlocked. Android may pause an agent after it switches to another app; resilient background execution and automatic retry of network-dependent tasks when connectivity returns are not implemented yet. Some apps/screens do not expose usable labels; this is not arbitrary or guaranteed full-phone control. The private file shelf can retain selected files/media locally (up to 1 GB), but the current text model does not analyze those files yet. Online/backend features remain optional and are used only after selecting Online mode.

Development checks:
```bash
cd android-app
npm ci
npm run typecheck
npx expo prebuild --platform android --no-install
```

GitHub Actions run [46343343055](https://github.com/mrhkw/hktubepush/actions/runs/46343343055) successfully assembled and uploaded the 153 MB APK for commit `6ed1608`; the downloaded artifact passed ZIP integrity checks. It uses Expo's generated debug signing configuration for test/sideload installs, not Play Store production signing. Actual installation, inference performance, Accessibility behavior and Gmail compatibility still need testing on the target Android phone.

## Development

API:
```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Web:
```bash
cd apps/web
pnpm install
pnpm dev
```

Copy `.env.example` to the API and web environment files as appropriate. Never commit real credentials.

## Provider setup

Set one or more provider keys in the API environment. Ollama can be used with a local Ollama server. The web app only talks to the backend; provider keys are never sent to the browser.

## Roadmap

See `ARCHITECTURE.md`, `FEATURE_MATRIX.md`, `SECURITY_MODEL.md` and `IMPLEMENTATION_STATUS.md`. Features are marked implemented only after code and tests exist. No marketplace entry should claim a connector is connected until OAuth/API setup and a live connection test succeed.
