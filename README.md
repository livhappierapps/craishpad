# CrAIshPad

CrAIshPad is a native companion app (Expo / React Native) for people who want a familiar conversation, a user-controlled persona, and persistent memories across sessions. Everything personal — persona text, memories, conversation, API keys — lives on the user's device, never in this repository.

## Layout

| Path | What it is |
| --- | --- |
| `app/`, `components/`, `constants/`, `data/`, `hooks/`, `services/` | Expo 57 + Expo Router app (Chat, Persona, Memories, Link, Vault tabs). Kept at the repo root so Expo/EAS need no monorepo config. |
| `services/updateGate/`, `components/UpdateApprovalPrompt.tsx` | Mandatory AI-update approval gate: every change to persona, memories, settings, credentials, continuity context or prompt template is staged and needs an explicit Accept. See `docs/UPDATE_GATE.md`. |
| `services/vault/`, `components/VaultChrome.tsx`, `components/VaultLock.tsx` | Encrypted per-profile vault (AES-256-GCM, device-only key), lock screen, encrypted backups, VaultChrome skin. See `docs/VAULT.md`. |
| `services/memoryMachine.ts` | Memory Machine continuity bridge (recent-context fetch + MCP memory search). Not live until the service owner registers this client. |
| `assets/craishpad-native-icon.png` | App icon / splash. |
| `server/` | Self-contained pnpm workspace: Express 5 API server (`artifacts/api-server`) plus shared libs (`lib/api-spec`, `lib/api-zod`, `lib/api-client-react`, `lib/db`) and `scripts/`. Not needed by the app's first build. |
| `docs/` | `BUILD_STATUS.md`, `CONSOLIDATION.md` (how this repo was assembled), `research/` (continuity/companion research + scraped sources), `sources/` (archived, scrubbed docs from the legacy public app). |
| `.env.example`, `server/.env.example` | The only env documentation: every variable, comments only, no values. |
| `AGENTS.md` | Product requirements and hard boundaries for coding agents. Read first. |

## App

```sh
pnpm install
pnpm start            # Expo dev server (Expo Go / dev client)
pnpm typecheck
pnpm test            # the single test entrypoint: all Jest suites (gate, vault, captions, editions, write-path guard)
npx expo export       # production JS bundles for ios/android/web
```

## Server

```sh
cd server
pnpm install
pnpm run typecheck
pnpm --filter @workspace/api-server run build
PORT=5000 pnpm --filter @workspace/api-server run start   # GET /api/healthz -> {"status":"ok"}
```

Env vars are listed in `server/.env.example`. `DATABASE_URL` is only required by `lib/db` (Drizzle/Postgres), which the current health-check server does not load.

No user conversations, persona text, memories, API keys, or app data belong in this repository.
