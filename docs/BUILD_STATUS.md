# Build Status

## Current status (2026-11-30)

- The Expo app source now lives at the repo root (consolidated from the earlier companion-app repos; see `CONSOLIDATION.md`).
- Verified on a clean install: `pnpm install`, `npx tsc --noEmit`, `npx expo-doctor` (21/21), `npx expo export --platform all` (ios, android, web bundles).
- `server/` verified: `pnpm install`, `pnpm run typecheck`, api-server build, start, `GET /api/healthz` → `{"status":"ok"}`.
- AI-update approval gate built (`docs/UPDATE_GATE.md`); unit tests: `pnpm test` (Jest, jest-expo preset).
- Encrypted vault built (`docs/VAULT.md`): AES-256-GCM, per-profile key in Keychain/Keystore (device-only), gated migration from plaintext, encrypted-only backups, VaultChrome skin.
- Editions scaffolded (`docs/EDITIONS.md`): `app.config.ts` + `APP_EDITION`, bundle IDs `com.livhappierapps.craishpad` / `.private`, `eas.json` profiles for both editions, provider allowlist and Memory Machine/tab flags.
- Not yet done: EAS project IDs, private repo/build, Google Drive sync (waiting on OAuth clients; hook in `services/sync/`).

- AI face + live captions built (`docs/FACE_CAPTIONS.md`): encrypted face photos via the gate, SSE streaming, caption dock, sentence TTS, optional reactions.

## Needs a real-device test (iPhone 13, A17)

- Face ID / fingerprint / device-passcode unlock, cancel, and a device with no screen lock.
- scrypt timing for passcode unlock and backup export/import (N=2^15 target ≈1 s; lower or raise per device).
- @noble AES-GCM performance and correctness under Hermes with a large thread.
- Migration from a pre-vault build's real AsyncStorage data, including reading old secure-store items with the new device-only options.
- Auto-lock after 2 minutes in background, privacy overlay in the app switcher.
- Encrypted backup: share sheet → Files/Drive, re-import via the file picker; temp file removed.
- iOS reinstall (Keychain persists while AsyncStorage is wiped) → vault opens empty, no crash.
- VaultChrome look on small iPhone and Android; reduce-motion on/off.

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
- Face: photo picker + square crop on both phones, HEIC from iPhone → JPEG, 8 MB refusal, gate thumbnails, mood-photo batch review, face hidden by the privacy overlay.
- Streaming: `expo/fetch` SSE with the real xAI endpoint on both phones; Stop mid-reply; airplane mode mid-stream (partial kept); backgrounding mid-reply.
- Captions: font scale 1.0–2.0, landscape, small screens; Jump to latest; RTL.
- Speech: expo-speech voices on both phones, sentence queue timing, toggling off mid-reply; VoiceOver/TalkBack with speech off (sentence announcements, no double read) and on.
- Reactions: tone feel on real replies (serious topics must not bounce), Reduce Motion on/off, battery/frame rate on the A17 during long replies.
