# Build Status

## Current status (2026-11-30)

- The Expo app source now lives at the repo root (consolidated from the earlier companion-app repos; see `CONSOLIDATION.md`).
- Verified on a clean install: `pnpm install`, `npx tsc --noEmit`, `npx expo-doctor` (21/21), `npx expo export --platform all` (ios, android, web bundles).
- `server/` verified: `pnpm install`, `pnpm run typecheck`, api-server build, start, `GET /api/healthz` → `{"status":"ok"}`.
- AI-update approval gate built (`docs/UPDATE_GATE.md`); unit tests: `pnpm test` (Jest, jest-expo preset).
- Not yet done: on-device testing (small iPhone + Android), EAS project/`eas.json`, and the encrypted vault (`stageUpdate/accept/reject` is the API it will call).

## Known integration blockers

- Memory Machine uses user-scoped OAuth with PKCE S256, but its current OAuth client validation only accepts Grok/xAI. The service owner must register/support the CrAIshPad native client (proposed callback `craishpad://oauth/callback`) before the app can connect.
- The AIs and Ears public API documentation has not been provided.
- Until those contracts are available, build local continuity and the model-provider connection independently; do not claim either service is live.

## Implementation assumptions

- Expo + TypeScript, Expo Router.
- Local-first app data using AsyncStorage.
- User-specific model key and Memory Machine token in SecureStore.
- No app-owned shared provider secret, no user database, and no push notifications in the first build.
- User-managed persona and memories; persona fields start empty and the app does not author a hidden persona prompt.
