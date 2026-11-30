# CrAIshPad — Agent Handoff

## Product

Build a new **native Expo app** called **CrAIshPad** for a broad audience. It helps each user maintain their own AI companion’s conversation context, persona, and memories. It must not contain the owner’s private context, persona text, custom prompts, conversations, memories, credentials, or device data — not in files and not in Git history.

## Required boundaries

- Native iOS/Android app only; do not substitute a web app.
- Do not reuse the retired CrAIshPad web prototype.
- Owner directive (2026-11-30): the related CrAIshPad repos were consolidated here as a scrubbed, squashed snapshot (see `docs/CONSOLIDATION.md`). Never import Git history or unscrubbed files from the private source repos.
- The user controls persona text. Do not silently add personality instructions to it.
- Do not claim the model runs continuously while the app is closed. Persist the thread and resume with relevant context after reopening.
- Store user records on-device by default. Keep provider credentials in native secure storage and out of backups and source control.
- Use user-provided model credentials for the first release; do not embed a shared provider secret.
- Do not invent API routes or claim Memory Machine/AIs and Ears is connected without owner-published contracts.
- No hidden review paths or attempts to bypass model-provider or app-store restrictions. Hold age-gated or explicit public features until actual store, market, and legal requirements are reviewed.

## Hard gate: AI update approval (owner directive)

- No change to the AI (persona, memories, system prompt, model/provider settings, or any other update that alters the companion) may be applied silently or automatically.
- Before any such update, show the user a prompt box that states exactly what is changing, and require an explicit Accept or Reject. Reject leaves everything unchanged.
- Dismissing the prompt counts as Reject. Nothing auto-applies, times out into applied, or applies silently.
- Status: **built** (2026-11-30). See `docs/UPDATE_GATE.md`. All AI-state writes go through `stageUpdate → accept/reject` (`services/updateGate/`), applied only by `applyAcceptedUpdate` in `data/CrashPadContext.tsx`. `__tests__/writePaths.test.ts` fails the build if a new direct write path appears.
- Any new feature that changes AI state (including companion-proposed edits, sync, restore, migrations, and prompt-template changes) must stage an update through the gate; never write storage directly.
- Chat messages are not gated by default; the single switch is `GATE_CHAT_MESSAGES` in `constants/updateGate.ts` (pending the owner's decision).

## Encrypted vault (owner directive)

- Status: **built** (2026-11-30). See `docs/VAULT.md`.
- Persona, memories, messages, notes and personal config are only ever stored as AES-256-GCM ciphertext under a per-profile device-only key. Never add a plaintext storage, export, clipboard, or log path for them.
- Raw storage access lives only in `services/vault/platform.ts`; the cipher only in `services/vault/aead.ts`. Use `log` from `services/log/logger.ts`, never `console.*`.
- Vault screens and vault flows use the VaultChrome skin (`constants/vaultChrome.ts`, `components/VaultChrome.tsx`).

## Editions

- `APP_EDITION` (`public` | `private`) drives `app.config.ts` from `editions/<id>.json`; see `docs/EDITIONS.md`. IDs: `com.livhappierapps.craishpad` and `com.livhappierapps.craishpad.private`; never change them.
- Risky capabilities (providers, Memory Machine, sync, tabs) check `FLAGS` at the service layer, not only in the UI.
- Never add private-edition assets, prompts or code to this repo.

## Face & captions

- Face images live only in the vault (`avatar.<slot>` records) and change only through the gate; never send them to a model, log them, or add face images to `assets/`. See `docs/FACE_CAPTIONS.md`.
- Captions must work with speech off; never announce per token or announce tone.

## Product direction

- Visual identity: dark graphite with neon purple, gold, cyan, and hot pink. Reserve fire-engine red for errors.
- General-use experience: users create their own companion profile; do not ship a default personal prompt, persona name, or personal facts. Persona fields start empty and are filled on the user’s device.
- First useful release should cover chat, editable persona, saved memories, secure provider setup, and portable backup/restore.
- Keep setup understandable to non-developers; no code editing should be required.

## Integration state

### Memory Machine

- Production base: `https://the-memory-machine.replit.app`
- MCP endpoint: `POST /api/mcp`
- OAuth uses Authorization Code with PKCE S256 and the scopes `memories:read` and `memories:write`.
- Authorization metadata is available at `/.well-known/oauth-authorization-server`; protected-resource metadata is at `/.well-known/oauth-protected-resource/api/mcp`.
- The service currently validates Grok/xAI OAuth clients only. Do not impersonate Grok or bypass that check. The owner must support/register this app as a native public client before connection work can succeed.
- Proposed app scheme/callback for owner approval: `craishpad://oauth/callback`.
- Confirm live MCP tools and any conversation-history route from the owner’s published API contract before implementation. Do not assume routes or copy the Memory Machine project’s code.

### AIs and Ears

- Use only the public-facing service selected by the user.
- Its public API contract has not been supplied. Do not use the retired private vision/hearing service, invent endpoints, or request camera/microphone permissions until a supported feature and published contract exist.

## Acceptance checklist

- [ ] Expo app starts in a dedicated Replit project and has a working native preview.
- [ ] Chat, persona, memories, and backups persist across app restarts.
- [ ] Provider setup is self-service; keys never appear in logs, backups, or committed files.
- [ ] Memory Machine and AIs and Ears remain clearly unconnected until their owners support and verify the native integration.
- [ ] Empty, loading, failure, and retry states are complete and accessible.
- [ ] Test on a small iPhone viewport and a representative Android viewport.
- [ ] Review current distribution rules before any public adult-content or age-assurance feature.
