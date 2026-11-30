/**
 * One-time migration from the pre-vault plaintext AsyncStorage blob into the encrypted
 * vault. It only runs after the user accepts the gated "migration" update. Plaintext is
 * wiped only after the encrypted copy has been read back, decrypted and compared.
 */
import {
  isPendingChatReply,
  validateCrashPadData,
  type CrashPadData,
  type PendingChatReply,
} from '@/data/schema';
import type { FieldChange } from '@/services/updateGate/types';
import type { VaultStore } from './store';
import type { KeyValueStore, SecureKeyStore } from './types';

export const LEGACY_KEYS = {
  data: '@craishpad/data-v1',
  pendingReply: '@craishpad/pending-reply-v1',
  memoryMachineUrl: '@craishpad/memory-machine-url-v1',
} as const;

export const LEGACY_SECRET_KEYS = {
  apiKey: 'craishpad-provider-key-v1',
  memoryMachineToken: 'craishpad-memory-machine-token-v1',
} as const;

export interface SecretKeyNames {
  apiKey: string;
  memoryMachineToken: string;
}

export interface VaultSettings {
  memoryMachineUrl: string;
  migratedAt?: string;
}

export interface LegacySnapshot {
  data: CrashPadData | null;
  pendingReply: PendingChatReply | null;
  memoryMachineUrl: string | null;
  hasApiKey: boolean;
  hasMemoryMachineToken: boolean;
  /** Legacy blob exists but could not be parsed/validated. It is never deleted. */
  unreadable: boolean;
}

export async function detectLegacy(kv: KeyValueStore, secure: SecureKeyStore): Promise<LegacySnapshot | null> {
  const [rawData, rawPending, url, apiKey, token] = await Promise.all([
    kv.getItem(LEGACY_KEYS.data),
    kv.getItem(LEGACY_KEYS.pendingReply),
    kv.getItem(LEGACY_KEYS.memoryMachineUrl),
    secure.getItem(LEGACY_SECRET_KEYS.apiKey).catch(() => null),
    secure.getItem(LEGACY_SECRET_KEYS.memoryMachineToken).catch(() => null),
  ]);
  if (rawData === null && rawPending === null && url === null && !apiKey && !token) return null;
  let data: CrashPadData | null = null;
  let pendingReply: PendingChatReply | null = null;
  let unreadable = false;
  try {
    if (rawData !== null) {
      const parsed: unknown = JSON.parse(rawData);
      if (validateCrashPadData(parsed)) data = parsed;
      else unreadable = true;
    }
    if (rawPending !== null) {
      const parsed: unknown = JSON.parse(rawPending);
      if (isPendingChatReply(parsed)) pendingReply = parsed;
    }
  } catch {
    unreadable = true;
  }
  return { data, pendingReply, memoryMachineUrl: url, hasApiKey: !!apiKey, hasMemoryMachineToken: !!token, unreadable };
}

/** What the migration prompt shows: counts only, never content. */
export function summarizeLegacy(snapshot: LegacySnapshot): FieldChange[] {
  const changes: FieldChange[] = [];
  const d = snapshot.data;
  if (d) {
    const personaFields = Object.values(d.persona).filter((value) => typeof value === 'string' && value.trim()).length;
    changes.push({
      path: 'migration.data',
      label: 'Move saved data into the encrypted vault',
      kind: 'changed',
      before: `Unencrypted on this device: ${d.messages.length} messages, ${d.memories.length} memories, ${personaFields} persona fields, ${d.conversationVault ? 'conversation notes' : 'no conversation notes'}, model settings`,
      after: 'Encrypted in the vault; the unencrypted copy is deleted after the encrypted copy is verified',
    });
  }
  if (snapshot.pendingReply) {
    changes.push({ path: 'migration.pendingReply', label: 'Reply waiting to save', kind: 'changed', before: 'Unencrypted', after: 'Encrypted in the vault' });
  }
  if (snapshot.memoryMachineUrl) {
    changes.push({ path: 'migration.memoryMachineUrl', label: 'Memory Machine address', kind: 'changed', before: 'Unencrypted', after: 'Encrypted in the vault' });
  }
  if (snapshot.hasApiKey || snapshot.hasMemoryMachineToken) {
    changes.push({
      path: 'migration.secrets',
      label: 'API key / access token',
      kind: 'changed',
      before: 'Secure storage (could be included in device backups)',
      after: 'Secure storage, this device only (never in device backups)',
      secret: true,
    });
  }
  return changes;
}

function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export interface MigrationResult {
  ok: boolean;
  error?: string;
  data?: CrashPadData;
  pendingReply?: PendingChatReply | null;
  settings?: VaultSettings;
}

export async function runMigration(args: {
  kv: KeyValueStore;
  secure: SecureKeyStore;
  store: VaultStore;
  newSecretKeys: SecretKeyNames;
  emptyData: CrashPadData;
  now?: () => string;
}): Promise<MigrationResult> {
  const { kv, secure, store, newSecretKeys } = args;
  const snapshot = await detectLegacy(kv, secure);
  if (!snapshot) return { ok: false, error: 'There is no unencrypted data to move.' };
  if (snapshot.unreadable) return { ok: false, error: 'The unencrypted data could not be read, so it was left untouched.' };

  const data = snapshot.data ?? args.emptyData;
  const settings: VaultSettings = {
    memoryMachineUrl: snapshot.memoryMachineUrl ?? '',
    migratedAt: (args.now ?? (() => new Date().toISOString()))(),
  };
  const written: ('data' | 'pendingReply' | 'settings')[] = [];
  try {
    await store.write('data', data);
    written.push('data');
    if (snapshot.pendingReply) {
      await store.write('pendingReply', snapshot.pendingReply);
      written.push('pendingReply');
    }
    await store.write('settings', settings);
    written.push('settings');

    // Read back, decrypt and compare before touching the plaintext.
    const checkData = await store.read<CrashPadData>('data');
    const checkSettings = await store.read<VaultSettings>('settings');
    const checkPending = snapshot.pendingReply ? await store.read<PendingChatReply>('pendingReply') : null;
    if (!same(checkData, data) || !same(checkSettings, settings) || !same(checkPending, snapshot.pendingReply)) {
      throw new Error('verify');
    }

    // Secrets: copy to device-only names, verify, then delete the old items.
    const pairs: [string, string][] = [
      [LEGACY_SECRET_KEYS.apiKey, newSecretKeys.apiKey],
      [LEGACY_SECRET_KEYS.memoryMachineToken, newSecretKeys.memoryMachineToken],
    ];
    for (const [from, to] of pairs) {
      const value = await secure.getItem(from);
      if (!value) continue;
      await secure.setItem(to, value);
      if ((await secure.getItem(to)) !== value) throw new Error('verify-secret');
    }
  } catch {
    for (const record of written) await store.remove(record).catch(() => undefined);
    return { ok: false, error: 'The encrypted copy could not be verified, so nothing was deleted. Your data is unchanged; try again.' };
  }

  // Verified: now wipe plaintext. Failures here leave data safe in the vault; cleanup retries next launch.
  for (const key of Object.values(LEGACY_KEYS)) await kv.removeItem(key).catch(() => undefined);
  for (const key of Object.values(LEGACY_SECRET_KEYS)) await secure.deleteItem(key).catch(() => undefined);
  return { ok: true, data, pendingReply: snapshot.pendingReply, settings };
}

/**
 * After a crash between "vault verified" and "plaintext deleted": if the vault already
 * holds exactly the legacy data, finish deleting the plaintext. Returns true if cleaned.
 */
export async function finishInterruptedMigration(kv: KeyValueStore, secure: SecureKeyStore, store: VaultStore, newSecretKeys: SecretKeyNames): Promise<boolean> {
  const snapshot = await detectLegacy(kv, secure);
  if (!snapshot || snapshot.unreadable) return false;
  const vaultData = await store.read<CrashPadData>('data');
  if (!vaultData || (snapshot.data && !same(vaultData, snapshot.data))) return false;
  for (const [from, to] of [[LEGACY_SECRET_KEYS.apiKey, newSecretKeys.apiKey], [LEGACY_SECRET_KEYS.memoryMachineToken, newSecretKeys.memoryMachineToken]]) {
    const value = await secure.getItem(from);
    if (value && (await secure.getItem(to)) !== value) return false;
  }
  for (const key of Object.values(LEGACY_KEYS)) await kv.removeItem(key).catch(() => undefined);
  for (const key of Object.values(LEGACY_SECRET_KEYS)) await secure.deleteItem(key).catch(() => undefined);
  return true;
}
