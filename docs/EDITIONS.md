# Editions (public / private)

Status: scaffolded (2026-11-30). The private edition is **not** built, has no EAS project, and has no private repo yet.

| | Public | Private (reserved) |
|---|---|---|
| iOS bundle ID / Android package | `com.livhappierapps.craishpad` | `com.livhappierapps.craishpad.private` |
| Name / scheme | CrAIshPad / `craishpad` | CrAIshPad Private / `craishpad-private` |
| Platforms | iOS, Android, web (web shows "vault requires the app") | iOS, Android |
| Cloud sync | allowed (Google Drive target, not built yet) | off: no targets can be registered |
| Memory Machine | allowed | off: adapter refuses before any network call; Link hides it |
| Chat providers | xAI or any HTTPS endpoint | xAI only (pinned endpoint); custom endpoints refused before network |

- `app.config.ts` reads `APP_EDITION` (`public` default; anything else unknown throws) and the matching `editions/<id>.json`. The app reads the same JSON through `editions/load.ts`; `constants/edition.ts` exposes `EDITION` and read-only `FLAGS`. Flags are compiled in and never toggled remotely.
- `eas.json`: `development`, `preview`, `production` (public) and `development-private`, `preview-private`, `production-private`. No EAS project IDs yet (`editions/<id>.json` gets `easProjectId` when one exists).
- Service-layer guards (not just hidden UI): provider allowlist in `services/providers/registry.ts` (checked in `requestChatCompletion` and when saving Link settings), Memory Machine in `services/memoryMachine.ts`, sync targets in `services/sync/registry.ts`, tabs from `FLAGS.tabs`.
- The edition is bound into vault storage names, every vault AAD and backup envelopes; private → public backup import is blocked.
- `editions/private.json` contains only reserved IDs and locked-down flags. Private assets, prompts and private-only code belong in the private repo (folder names `edition-private/`); a test fails if an `edition-private` folder appears here.
- Changing a bundle ID after a store release loses users' local data and Keychain items, so these IDs are now fixed.
