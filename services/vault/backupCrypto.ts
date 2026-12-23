/**
 * Passphrase-encrypted backup file (.cpbackup). There is no plaintext export path.
 * Envelope: { format, v, edition, createdAt, kdf: {alg:'scrypt',N,r,p}, salt, alg:'A256GCM', nonce, ct }.
 * AAD binds the format version and edition. Import policy: a private-edition backup can
 * never be imported into the public edition.
 */
import { gcm } from '@noble/ciphers/aes.js';
import { bytesToUtf8, fromBase64, toBase64, utf8ToBytes, wipe } from './bytes';
import { NONCE_BYTES, type RandomSource } from './aead';
import { DEFAULT_SCRYPT, SALT_BYTES, deriveKey, isScryptParams, type ScryptParams } from './kdf';
import { parseBackup, validateCrashPadData, type CrashPadData } from '@/data/schema';
import { avatarFromJpegBase64, isAvatarSlot, type AvatarSet } from '@/services/avatar/image';

export const BACKUP_FORMAT = 'craishpad-backup';
export const BACKUP_EXTENSION = 'cpbackup';
export const MIN_PASSPHRASE_LENGTH = 12;

export interface EncryptedBackup {
  format: typeof BACKUP_FORMAT;
  v: 1;
  edition: string;
  createdAt: string;
  kdf: ScryptParams;
  salt: string;
  alg: 'A256GCM';
  nonce: string;
  ct: string;
}

export class BackupError extends Error {
  constructor(message: string, readonly code: 'format' | 'passphrase' | 'edition' | 'content') {
    super(message);
    this.name = 'BackupError';
  }
}

function backupAad(edition: string) {
  return utf8ToBytes(`craishpad:${edition}:backup:v1`);
}

export function isEncryptedBackupText(text: string): boolean {
  try {
    const parsed = JSON.parse(text);
    return !!parsed && typeof parsed === 'object' && parsed.format === BACKUP_FORMAT;
  } catch {
    return false;
  }
}

export function passphraseProblem(passphrase: string): string | null {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) return `Use at least ${MIN_PASSPHRASE_LENGTH} characters.`;
  if (new Set(passphrase).size < 5) return 'Use a less repetitive passphrase.';
  return null;
}

export async function encryptBackup(
  data: CrashPadData,
  passphrase: string,
  options: { edition: string; random: RandomSource; kdf?: ScryptParams; now?: () => string; avatars?: AvatarSet },
): Promise<string> {
  const problem = passphraseProblem(passphrase);
  if (problem) throw new BackupError(problem, 'passphrase');
  const kdf = options.kdf ?? DEFAULT_SCRYPT;
  const salt = options.random(SALT_BYTES);
  const nonce = options.random(NONCE_BYTES);
  const key = await deriveKey(passphrase, salt, kdf);
  try {
    // Face/mood photos ride inside the same ciphertext (never in the clear envelope).
    const avatars = options.avatars && Object.keys(options.avatars).length ? options.avatars : undefined;
    const payload = utf8ToBytes(JSON.stringify({ product: 'craishpad', version: 1, data, ...(avatars ? { avatars } : {}) }));
    const ct = gcm(key, nonce, backupAad(options.edition)).encrypt(payload);
    const envelope: EncryptedBackup = {
      format: BACKUP_FORMAT,
      v: 1,
      edition: options.edition,
      createdAt: (options.now ?? (() => new Date().toISOString()))(),
      kdf,
      salt: toBase64(salt),
      alg: 'A256GCM',
      nonce: toBase64(nonce),
      ct: toBase64(ct),
    };
    return JSON.stringify(envelope);
  } finally {
    wipe(key);
  }
}

export interface BackupContents {
  data: CrashPadData;
  /** null: the backup has no face section (older backups) — leave faces alone on restore. */
  avatars: AvatarSet | null;
}

/**
 * Re-validate every image from the file: known slot, real JPEG, within the 300 KB cap. The
 * hash is recomputed from the bytes, never trusted from the file.
 */
function parseAvatars(value: unknown): AvatarSet | null {
  if (value === undefined) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BackupError('The backup’s face photos are not valid.', 'content');
  }
  const out: AvatarSet = {};
  for (const [slot, image] of Object.entries(value as Record<string, unknown>)) {
    const base64 = image && typeof image === 'object' ? (image as Record<string, unknown>).base64 : undefined;
    const width = image && typeof image === 'object' ? (image as Record<string, unknown>).width : undefined;
    if (!isAvatarSlot(slot) || typeof base64 !== 'string' || typeof width !== 'number' || width < 1 || width > 768) {
      throw new BackupError('The backup’s face photos are not valid.', 'content');
    }
    try {
      out[slot] = avatarFromJpegBase64(base64, Math.floor(width));
    } catch {
      throw new BackupError('A face photo in the backup is not a valid JPEG or is over the 300 KB limit.', 'content');
    }
  }
  return out;
}

export async function decryptBackup(text: string, passphrase: string, options: { edition: string }): Promise<CrashPadData> {
  return (await decryptBackupContents(text, passphrase, options)).data;
}

export async function decryptBackupContents(text: string, passphrase: string, options: { edition: string }): Promise<BackupContents> {
  let envelope: EncryptedBackup;
  try {
    envelope = JSON.parse(text);
  } catch {
    throw new BackupError('That file is not a CrAIshPad encrypted backup.', 'format');
  }
  if (!envelope || envelope.format !== BACKUP_FORMAT || envelope.v !== 1 || envelope.alg !== 'A256GCM' || !isScryptParams(envelope.kdf)) {
    throw new BackupError('That file is not a supported CrAIshPad encrypted backup.', 'format');
  }
  if (typeof envelope.salt !== 'string' || typeof envelope.nonce !== 'string' || typeof envelope.ct !== 'string') {
    throw new BackupError('That backup file is damaged: part of it is missing. Nothing was restored.', 'format');
  }
  if (envelope.edition === 'private' && options.edition !== 'private') {
    throw new BackupError('Backups from the private edition cannot be imported into this edition.', 'edition');
  }
  const key = await deriveKey(passphrase, fromBase64(envelope.salt), envelope.kdf);
  let plaintext: Uint8Array;
  try {
    plaintext = gcm(key, fromBase64(envelope.nonce), backupAad(envelope.edition)).decrypt(fromBase64(envelope.ct));
  } catch {
    throw new BackupError('Wrong passphrase, or the backup file was changed or damaged.', 'passphrase');
  } finally {
    wipe(key);
  }
  const json = bytesToUtf8(plaintext);
  const data = parseBackup(json);
  if (!data || !validateCrashPadData(data)) throw new BackupError('The backup decrypted but its contents are not valid.', 'content');
  let root: Record<string, unknown> = {};
  try {
    root = JSON.parse(json) as Record<string, unknown>;
  } catch {
    // parseBackup already accepted it
  }
  return { data, avatars: parseAvatars(root.avatars) };
}
