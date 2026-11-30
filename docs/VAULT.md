# Encrypted vault

Status: built (2026-11-30). Design notes: owner's vault design v0.1 and editions plan; this file describes what shipped.

## What is encrypted, and how

- **Everything personal is encrypted at rest:** persona (including the personal prompt and letter), memories, chat messages, conversation notes, model settings, Memory Machine address and continuity context, the reply-waiting-to-save buffer, and the gate's (content-free) audit log. Nothing is written in plaintext.
- **Cipher:** AES-256-GCM (`@noble/ciphers`, pure TypeScript, works in Expo Go). A fresh random 96-bit nonce for every write. The AAD binds each record to `craishpad:<edition>:vault:v1:<profile>:<record>`, so a record cannot be swapped between records, profiles or editions without failing to decrypt.
- **Key:** one random 256-bit data key per local profile, from the native CSPRNG (`expo-crypto`). It is stored in Keychain/Keystore via `expo-secure-store` with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, so it is never included in iCloud/device backups or device transfers. `android.allowBackup` is `false`.
- **Credentials:** the model API key and Memory Machine token stay in secure storage (device-only names `craishpad.<edition>.*`), never in the vault blob or backups.
- **Storage layout:** ciphertext envelopes `{ v, alg: "A256GCM", kid, nonce, ct }` under `craishpad.<edition>.vault.v1.<profile>.<record>` in AsyncStorage (records: `data`, `pendingReply`, `settings`, `audit`, `appearancePrefs`, and one `avatar.<slot>` record per face image). Code: `services/vault/` (`aead.ts` is the only module that touches the cipher; `platform.ts` is the only module that touches raw storage).

## Unlocking

- **Default (owner's choice): device lock / biometrics.** Cold start shows the VaultChrome lock screen and asks for Face ID / fingerprint / device passcode. If the device has no screen lock at all, the vault opens and shows a warning suggesting a device passcode or a vault passcode.
- **Optional vault passcode** (Vault tab): the key is then stored only wrapped by a passcode-derived key (scrypt), and the plain copy is deleted after the wrapped copy is verified. A forgotten passcode cannot be reset; only an encrypted backup restores data.
- **Auto-lock** after 2 minutes in the background, plus **Lock now**. Locking wipes decrypted data from memory and discards (rejects) any pending approval prompts.
- **Privacy overlay:** when the app is not active (app switcher), a chrome lock panel covers the screen.
- **Web:** no secure key storage, so the vault is unavailable and the app stores nothing; it shows "Vault requires the iOS or Android app."

## Migration from pre-vault builds

1. On unlock, the app looks for the old plaintext keys (`@craishpad/data-v1`, `…/pending-reply-v1`, `…/memory-machine-url-v1`) and the old secure-store names.
2. If found, the old data is shown **read-only** and a gated **migration** prompt (VaultChrome skin) lists **counts only** (messages, memories, persona fields), never content. Saving anything is blocked until the move is accepted.
3. **Accept:** encrypt and write the vault records → **read back, decrypt and compare** → copy secrets to device-only names and verify → only then delete the plaintext keys and old secrets.
4. **Any failure:** the partial vault records are deleted and the plaintext is left untouched. **Reject:** nothing changes; the prompt returns next unlock (or via "Review the move" in the Vault tab).
5. Unreadable old data is never deleted. If the app dies after verify but before cleanup, the next unlock finishes the cleanup only if the vault already matches the old data exactly.
6. Data from the old personal build lives in a different app sandbox, so it cannot be migrated in place: export a v1 backup there and import it here (a gated restore).

Residual risk: deleted storage may linger in flash until overwritten; this cannot be fixed at the app layer.

## Backups

- **Only encrypted export exists.** The plaintext Share sheet and clipboard backup paths were removed, as was the Persona screen's "copy prompt" clipboard action (the prompt preview is no longer selectable).
- `.cpbackup` envelope: `{ format: "craishpad-backup", v: 1, edition, createdAt, kdf: { alg: "scrypt", N, r, p }, salt, alg: "A256GCM", nonce, ct }`, passphrase ≥ 12 characters. scrypt N=2^15, r=8, p=1 (stored per file so it can be raised). The temp file is deleted after sharing. Face and mood photos are included inside the ciphertext; API keys are never included.
- **Import** (file picker or paste): decrypt → validate → staged as a gated **restore** (VaultChrome prompt). Older unencrypted v1 JSON backups can still be imported (also gated) so earlier builds' data can move in. A private-edition backup cannot be imported into the public edition.

## Logs

`services/log/logger.ts` replaces `console.*`. It drops any field whose name suggests personal content (persona, prompt, letter, memory, message, text, key, token, backup…) and any string over 200 characters. A test fails if `console.*` is used elsewhere.

## Editions and sync hook

- `constants/edition.ts`: build-time `EDITION` (from `APP_EDITION` via `app.config.ts`, default `public`; unknown values throw) and read-only `FLAGS`. Edition is bound into storage names and every AAD. See `docs/EDITIONS.md`.
- `services/sync/`: `SyncTarget` interface + `createSyncRegistry(flags)`. No targets are registered (Drive sync waits on Google OAuth clients); registering a target the edition disallows throws, and pushing with no targets is a no-op. Only already-encrypted blobs may be passed to a target.

## VaultChrome skin

`constants/vaultChrome.ts` (tokens) + `components/VaultChrome.tsx` (`VaultChromeScreen`, `ChromePanel`, `ChromeHeading`, `ChromeButton`, `ChromeInput`, `ChromeNotice`, `useReduceMotion`). Dark brushed steel with a soft linear sheen (`expo-linear-gradient`) and a beveled edge (light top-left, dark bottom-right). An occasional slow sheen sweep runs only when the OS reduce-motion setting is off. Accents follow the brand pairs: purple with gold (primary actions, emblem), neon pink with turquoise (secondary actions, status). Used by the Vault tab, unlock screen, privacy overlay, web "unavailable" screen, and the approval prompt for migration/restore.

## Tests

`pnpm test`: AES-GCM round-trip, fresh nonces, wrong key / tampered ciphertext or nonce / wrong record-profile-edition all fail; vault store never persists a canary string and refuses reads after lock; device and passcode key modes, wrong passcode; encrypted backup round-trip, wrong passphrase, tamper, edition policy; migration success, write failure, read-back failure, unreadable legacy, interrupted cleanup; logger redaction; sync registry; and static guards that raw storage writes exist only in `platform.ts`, the gate's `applyAcceptedUpdate` is the only AI-state writer, and no clipboard/plaintext-share/console paths remain.

## Needs a real-device test

See `docs/BUILD_STATUS.md`.
