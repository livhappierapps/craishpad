import type { EditionFlags } from '@/constants/edition';
import type { SyncTarget } from './types';

/**
 * Service-layer guard: targets can only be registered when the edition allows cloud sync
 * and lists that target. With no targets registered, syncing is a no-op.
 */
export function createSyncRegistry(flags: Pick<EditionFlags, 'cloudSyncAllowed' | 'syncTargets'>) {
  const targets = new Map<string, SyncTarget>();
  return {
    register(target: SyncTarget) {
      if (!flags.cloudSyncAllowed || !flags.syncTargets.includes(target.id)) {
        throw new Error(`Sync target "${target.id}" is not allowed in this edition.`);
      }
      targets.set(target.id, target);
    },
    targets: () => [...targets.values()],
    /** Uploads an already-encrypted blob to every registered target. No targets → no-op. */
    async pushEncrypted(name: string, ciphertext: string) {
      if (!flags.cloudSyncAllowed) return 0;
      for (const target of targets.values()) await target.put(name, ciphertext);
      return targets.size;
    },
  };
}
