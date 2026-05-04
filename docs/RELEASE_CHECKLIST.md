# SAFE Release Checklist

## Must pass before public beta
- `safe-app`: `npm run typecheck`
- `backend`: `npm run test:unit`
- `backend`: `npm run test:live` against a running local/staging backend
- CI workflow green
- Privacy/config scan green
- Emergency resource verification refreshed
- Privacy policy reviewed
- Beta consent text reviewed

## Manual QA still required

### Real-device RED flow
- Install on a physical phone
- Trigger a RED flow in the app
- Verify first response is a direct anchor question
- Verify safety card appears
- Verify offline fallback if network is interrupted mid-session
- Verify 141 / 190 / 150 actions open the intended dialer targets

### Web parity
- Verify onboarding and beta gate on web
- Verify Arabic/RTL display
- Verify chat streaming and offline/error states

## Expert review required before public release
- Mental-health or crisis-safety reviewer
- Moroccan legal reviewer for supported topics
- Privacy/compliance reviewer

## Ship/no-ship rule
Do not open the beta publicly until the real-device RED-flow QA and expert review items above are complete and signed off.
