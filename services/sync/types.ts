/**
 * Cloud continuity hook (not implemented yet: waiting on Google OAuth clients).
 * A sync target only ever receives client-encrypted blobs, never vault plaintext.
 */
export interface SyncTarget {
  id: 'google-drive';
  list(): Promise<{ name: string; modifiedAt: string }[]>;
  put(name: string, ciphertext: string): Promise<void>;
  get(name: string): Promise<string | null>;
  delete(name: string): Promise<void>;
}
