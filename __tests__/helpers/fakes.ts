import { randomBytes } from 'crypto';
import type { KeyValueStore, SecureKeyStore } from '@/services/vault/types';

export const random = (length: number) => new Uint8Array(randomBytes(length));

export class MemoryKV implements KeyValueStore {
  map = new Map<string, string>();
  failSetFor: RegExp | null = null;
  async getItem(key: string) { return this.map.has(key) ? this.map.get(key)! : null; }
  async setItem(key: string, value: string) {
    if (this.failSetFor?.test(key)) throw new Error('disk full');
    this.map.set(key, value);
  }
  async removeItem(key: string) { this.map.delete(key); }
  async getAllKeys() { return [...this.map.keys()]; }
  dump() { return [...this.map.values()].join('\n'); }
}

export class MemorySecure implements SecureKeyStore {
  map = new Map<string, string>();
  async getItem(key: string) { return this.map.has(key) ? this.map.get(key)! : null; }
  async setItem(key: string, value: string) { this.map.set(key, value); }
  async deleteItem(key: string) { this.map.delete(key); }
}

/** A distinctive phrase used to prove plaintext never reaches storage. */
export const CANARY = 'CANARY-7f3a-persona-text-should-never-be-stored';
