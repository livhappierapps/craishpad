# Repository consolidation (2026-11-30)

At the owner's request, the CrAIshPad-related repositories were consolidated into this repository as **one squashed, scrubbed snapshot commit**. No Git history was imported from any source repository, so nothing from their history (including persona text that existed in earlier private commits) is present here.

## Sources

| Source repo | Visibility | Snapshot used | Where it landed |
| --- | --- | --- | --- |
| `craishpad-replit` | private | `main` @ `392fbfe` (2026-11-15) | `server/` (api-server, `lib/*`, `scripts/`, workspace config); `research/` → `docs/research/`; `RESCUE_NOTES.md`, `replit.md` → `docs/sources/craishpad-replit/` |
| `legacy-app-public` | public | `main` @ `609f850` (2026-11-13) | Expo app at the repo root; README/AGENTS/STATUS → `docs/sources/legacy-app-public/` |
| `legacy-app-private` | private | `main` @ `b54c011` (2026-11-10) | README → `docs/sources/legacy-app-private/`; its code was not copied separately (see below) |

## Conflict decisions

- **App code:** `legacy-app-public` (2026-11-13) is the sanitized publication of `legacy-app-private` (2026-11-10). Their code trees are identical except one prompt string, `.gitignore`, and README. `legacy-app-public` was used because it is newer and already sanitized. The Memory Machine continuity bridge (`services/memoryMachine.ts` and its wiring in `data/CrashPadContext.tsx`, `app/(tabs)/index.tsx`, `app/(tabs)/link.tsx`) is byte-identical in both and is included.
- `legacy-app-private` also tracked a `node_modules` symlink into the old Replit workspace; it was not copied.
- **Icon:** the existing `assets/craishpad-native-icon.png` is used for icon, splash, and favicon; the personal app's icon was not copied.
- **Docs:** this repo's `AGENTS.md`, `README.md`, and `docs/BUILD_STATUS.md` were kept and updated. Source docs were archived under `docs/sources/<repo>/` after scrubbing.
- **Server layout:** `server/` keeps its own `pnpm-workspace.yaml` so the Expo app at the root stays a plain single-package Expo project (no monorepo Metro/EAS config). Root `tsconfig.json` excludes `server/`.
- **Expo config:** the deprecated top-level `splash` key was moved into the `expo-splash-screen` plugin so `expo-doctor` passes.

## Scrubbing applied

- Persona defaults removed: default persona name is now empty; all persona fields start empty and are filled on the user's device.
- Personal names removed from UI strings, prompts, placeholders, and fallbacks (replaced with neutral "companion" wording).
- Storage keys, secure-store keys, backup product id, app name/slug/scheme, and the message role id were renamed to neutral `craishpad` / `companion` identifiers. Older version-1 backups are still importable (non-user roles are normalized).
- Archived docs: personal names, a personal hosting-account URL, and a private service name were replaced with neutral wording.
- `.gitignore` extended for local persona, memories, vault, conversation exports, backups, `.env*`, and signing keys (root and `server/`).
