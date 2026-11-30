/** Passphrase/passcode key derivation: scrypt via @noble/hashes (pure TS). */
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { utf8ToBytes } from './bytes';

export interface ScryptParams {
  alg: 'scrypt';
  N: number;
  r: number;
  p: number;
}

/**
 * N=2^15, r=8, p=1 (~32 MB). Parameters are stored in every envelope so they can be
 * raised later. Needs a timing check on real devices (target ≈1 s on the A17).
 */
export const DEFAULT_SCRYPT: ScryptParams = { alg: 'scrypt', N: 2 ** 15, r: 8, p: 1 };
export const SALT_BYTES = 16;

export function isScryptParams(value: unknown): value is ScryptParams {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const pow2 = typeof v.N === 'number' && v.N >= 2 ** 10 && v.N <= 2 ** 20 && (v.N & (v.N - 1)) === 0;
  return v.alg === 'scrypt' && pow2 && typeof v.r === 'number' && v.r >= 1 && v.r <= 32 && typeof v.p === 'number' && v.p >= 1 && v.p <= 4;
}

export async function deriveKey(secret: string, salt: Uint8Array, params: ScryptParams): Promise<Uint8Array> {
  if (!isScryptParams(params)) throw new Error('Unsupported key-derivation parameters.');
  return scryptAsync(utf8ToBytes(secret.normalize('NFKC')), salt, { N: params.N, r: params.r, p: params.p, dkLen: 32, asyncTick: 10 });
}
