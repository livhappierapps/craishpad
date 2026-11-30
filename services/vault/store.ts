/**
 * Encrypted record store. Values are only ever written as AES-GCM envelopes; there is
 * no plaintext write path. Storage keys are namespaced by edition and profile.
 */
import { openJson, recordAad, sealJson, type RandomSource } from './aead';
import type { KeyValueStore, VaultRecord } from './types';

export function recordKey(edition: string, profileId: string, record: VaultRecord) {
  return `craishpad.${edition}.vault.v1.${profileId}.${record}`;
}

export class VaultStore {
  constructor(
    private readonly kv: KeyValueStore,
    private key: Uint8Array | null,
    private readonly edition: string,
    private readonly profileId: string,
    private readonly kid: string,
    private readonly random: RandomSource,
  ) {}

  private requireKey() {
    if (!this.key) throw new Error('The vault is locked.');
    return this.key;
  }

  storageKey(record: VaultRecord) {
    return recordKey(this.edition, this.profileId, record);
  }

  async read<T>(record: VaultRecord): Promise<T | null> {
    const stored = await this.kv.getItem(this.storageKey(record));
    if (stored === null) return null;
    return openJson<T>(this.requireKey(), stored, recordAad(this.edition, this.profileId, record));
  }

  async write(record: VaultRecord, value: unknown): Promise<void> {
    const sealed = sealJson(this.requireKey(), value, recordAad(this.edition, this.profileId, record), this.kid, this.random);
    await this.kv.setItem(this.storageKey(record), sealed);
  }

  async remove(record: VaultRecord): Promise<void> {
    await this.kv.removeItem(this.storageKey(record));
  }

  async exists(record: VaultRecord): Promise<boolean> {
    return (await this.kv.getItem(this.storageKey(record))) !== null;
  }

  /** Drop the in-memory key reference (on lock). */
  lock() {
    this.key?.fill(0);
    this.key = null;
  }
}
