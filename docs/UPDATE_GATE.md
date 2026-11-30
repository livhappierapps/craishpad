# AI update approval gate

**Rule (owner directive):** nothing that shapes the AI changes until the user has seen exactly what is changing and tapped **Accept**. Reject discards the change. Closing the prompt (X, Android back) is the same as Reject. Nothing auto-applies, times out into applied, or applies silently.

## How it works

1. Any code that wants to change AI state calls the gate's `stageUpdate()` with a source, a target, a field-by-field diff, and a payload. Staging never applies anything.
2. `UpdateApprovalHost` (mounted once in `app/_layout.tsx`) shows the oldest pending update in a modal: title, **source** (you, your companion, Memory Machine, backup restore, data migration, app update), and every changed field with **before / after**. Secrets (API key, Memory Machine token) show only that they change, never their value.
3. **Accept** → `accept(id)` checks the affected data has not changed since staging (stale check), then calls `applyAcceptedUpdate`, the only function that writes AI state. If the write fails, the update stays pending and the user can retry or reject.
4. **Reject / dismiss** → `reject(id)` discards it. A rejected or dismissed update can never be accepted later.
5. Every outcome is recorded in a content-free audit log (`id, source, target, status, time`).

Pending updates live in memory. If the app is killed while one is pending, it is lost, which means it was never applied.

## API (for the vault)

`services/updateGate/gate.ts`:

```ts
const gate = createUpdateGate<Payload>({ applyUpdate, versionOf, persistence? });
gate.stageUpdate({ source, target, title, changes, payload }) // PendingUpdate | null (null = no change)
gate.accept(id)            // Promise<{ id, status: 'accepted' | 'stale' | 'failed' }>
gate.reject(id, 'rejected' | 'dismissed')
gate.waitForDecision(id)   // resolves on accepted / rejected / dismissed / stale
gate.getPending(); gate.getAuditLog(); gate.subscribe(fn)
```

The encrypted vault (see the vault design) will sit underneath: it implements `persistence` (`savePending`, `appendAudit`) to keep the queue and audit log as ciphertext, and its store becomes the target of `applyAcceptedUpdate`. The vault itself must expose no direct write API for AI-shaping data. The gate is pure TypeScript with no React Native imports, so it is unit-tested directly.

Difference from the vault design draft: the draft said dismissing leaves an update pending. The owner's rule is that dismissing = reject, and that is what is built.

## Write paths routed through the gate

| Path | Source | Target |
| --- | --- | --- |
| Persona screen → Save (`savePersona`) | user | persona |
| Memories screen → save / edit, pin / unpin, delete (`saveMemory`, `toggleMemoryPin`, `deleteMemory`) | user | memories |
| Vault screen → conversation vault save (`saveConversationVault`) | user | conversationVault |
| Link screen → API address / model (`saveProvider`) | user | provider |
| Link screen → save / remove API key (`saveApiKey`, `clearApiKey`) | user | credentials (masked) |
| Link screen → Memory Machine address / token, remove token (`saveMemoryMachineConnection`, `clearMemoryMachineToken`) | user | memoryMachineLink (token masked) |
| Chat open → Memory Machine continuity bridge (`syncContinuityContext`): recent context is stored and used in the system prompt only after Accept | memory-machine | continuityContext |
| Chat send → Memory Machine search results for one reply (`searchMemoryMachineForTurn`): included in that reply's system prompt only after Accept; never stored | memory-machine | turnContext |
| Vault screen → clear all data (`clearData`) | user | everything |
| App update with a newer system-prompt template (`services/promptTemplate.ts`): old template stays in use until Accept | app-update | systemPromptTemplate |
| Chat messages add / delete — **only when `GATE_CHAT_MESSAGES = true`** (default false) | user / companion | messages |

| Vault tab / unlock → move pre-vault plaintext data into the encrypted vault (`proposeMigration`; prompt shows counts only) | migration | vault |
| Vault tab → encrypted or older-format backup import (`importEncryptedBackup`, `importLegacyBackupText` → `replaceData`) | restore | everything |

| Persona › Face & live captions → set/change/remove face or mood photos (`proposeAvatarChanges`, one batched prompt with before/after thumbnails) | user | appearance |

Reserved for future features (must use the gate): `companion` (companion-proposed persona or memory edits).

The vault now sits underneath: accepted updates are written as ciphertext (`docs/VAULT.md`), the audit log is stored encrypted, and locking the vault discards (rejects) every pending update. Migration and restore prompts use the VaultChrome skin.

Not gated: loading saved data at startup, the pending-reply retry buffer, and, while `GATE_CHAT_MESSAGES` is false, ordinary chat messages.

## Enforcement

`__tests__/writePaths.test.ts` fails if:
- any file other than `data/CrashPadContext.tsx` writes AsyncStorage or SecureStore;
- anything other than `writeMessages` (chat thread only) and `applyAcceptedUpdate` calls the low-level `persist()` writer;
- any SecureStore write or Memory Machine address write happens outside `applyAcceptedUpdate`;
- persona defaults stop being empty.

## Theme

The prompt follows the palette rule: neon pink is always paired with turquoise (source badge, Before side, Reject), and purple with gold (card border and eyebrow, change-kind tag, Accept).
