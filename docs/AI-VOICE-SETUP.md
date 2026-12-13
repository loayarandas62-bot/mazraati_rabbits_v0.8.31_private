# Gemini AI voice setup — Mazraati Rabbits

The AI feature flag is already enabled in `index.html` and unmatched questions are sent to `/api/voice`. The Cloudflare Worker source is `cloudflare-worker.mjs`; deployment is handled by `.github/workflows/deploy-ai-worker.yml`.

## Required GitHub Actions secrets
Add these under **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `GEMINI_API_KEY`

Never put these secrets in source files or send them in chat.

## Deploy from the current development branch
Open **Actions → Deploy Mazraati Gemini Voice Worker**, then run it on branch `dev18`. After a successful deployment, use the Worker URL with `/api/voice` as the Android app endpoint.

Verify `/health` returns `ok: true`, then test an open-ended farm question and spoken output on the Android phone. The integration is not complete until microphone input and speaker output are tested on-device.
