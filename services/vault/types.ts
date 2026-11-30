/** Minimal async key-value interfaces so the vault is testable without React Native. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
}

/** Keychain/Keystore-backed storage. Items must be device-only (never in device backups). */
export interface SecureKeyStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

export type VaultRecord =
  | 'data'
  | 'pendingReply'
  | 'settings'
  | 'audit'
  | 'appearancePrefs'
  /** One record per face image so a text edit never rewrites image bytes. */
  | `avatar.${'primary' | 'enthusiastic' | 'playful' | 'serious' | 'concerned' | 'sad'}`;
export type UnlockMode = 'device' | 'passcode';
