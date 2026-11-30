/**
 * The only module that touches the cipher. AES-256-GCM via @noble/ciphers (pure TS,
 * Expo Go compatible). Every record gets a fresh random 96-bit nonce, and the AAD binds
 * the ciphertext to edition + profile + record name so blobs cannot be swapped.
 */
import { gcm } from '@noble/ciphers/aes.js';
import { bytesToUtf8, fromBase64, toBase64, utf8ToBytes } from './bytes';

export type RandomSource = (length: number) => Uint8Array;

export interface Envelope {
  v: 1;
  alg: 'A256GCM';
  /** Key id (which key encrypted this). */
  kid: string;
  nonce: string;
  ct: string;
}

export class VaultDecryptError extends Error {
  constructor(message = 'This data could not be decrypted with this key.') {
    super(message);
    this.name = 'VaultDecryptError';
  }
}

export const KEY_BYTES = 32;
export const NONCE_BYTES = 12;

export function recordAad(edition: string, profileId: string, record: string) {
  return `craishpad:${edition}:vault:v1:${profileId}:${record}`;
}

function assertKey(key: Uint8Array) {
  if (!(key instanceof Uint8Array) || key.length !== KEY_BYTES) throw new Error('Vault keys must be 256-bit.');
}

export function seal(key: Uint8Array, plaintext: Uint8Array, aad: string, kid: string, random: RandomSource): Envelope {
  assertKey(key);
  const nonce = random(NONCE_BYTES);
  if (nonce.length !== NONCE_BYTES) throw new Error('Random source returned the wrong nonce length.');
  const ct = gcm(key, nonce, utf8ToBytes(aad)).encrypt(plaintext);
  return { v: 1, alg: 'A256GCM', kid, nonce: toBase64(nonce), ct: toBase64(ct) };
}

export function isEnvelope(value: unknown): value is Envelope {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.v === 1 && v.alg === 'A256GCM' && typeof v.kid === 'string' && typeof v.nonce === 'string' && typeof v.ct === 'string';
}

export function open(key: Uint8Array, envelope: unknown, aad: string): Uint8Array {
  assertKey(key);
  if (!isEnvelope(envelope)) throw new VaultDecryptError('Unrecognized vault record format.');
  try {
    return gcm(key, fromBase64(envelope.nonce), utf8ToBytes(aad)).decrypt(fromBase64(envelope.ct));
  } catch {
    throw new VaultDecryptError();
  }
}

export function sealJson(key: Uint8Array, value: unknown, aad: string, kid: string, random: RandomSource): string {
  return JSON.stringify(seal(key, utf8ToBytes(JSON.stringify(value)), aad, kid, random));
}

export function openJson<T = unknown>(key: Uint8Array, stored: string, aad: string): T {
  let envelope: unknown;
  try {
    envelope = JSON.parse(stored);
  } catch {
    throw new VaultDecryptError('Unrecognized vault record format.');
  }
  return JSON.parse(bytesToUtf8(open(key, envelope, aad))) as T;
}
