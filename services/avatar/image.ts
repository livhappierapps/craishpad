/**
 * Face images: user-picked photo → square crop → 512 px JPEG (HEIC and others are re-encoded)
 * → size-capped bytes that are stored only inside the encrypted vault. Never sent to a model.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { AvatarTone } from '@/services/captions/tone';
import { fromBase64 } from '@/services/vault/bytes';

export type AvatarSlot = 'primary' | Exclude<AvatarTone, 'neutral'>;
export const AVATAR_SLOTS: readonly AvatarSlot[] = ['primary', 'enthusiastic', 'playful', 'serious', 'concerned', 'sad'];

export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const MAX_OUTPUT_BYTES = 300 * 1024;
export const OUTPUT_SIZE = 512;

export interface AvatarImage {
  mime: 'image/jpeg';
  width: number;
  height: number;
  bytes: number;
  /** sha256 of the JPEG bytes (hex). Safe for audit/diff; not the pixels. */
  hash: string;
  base64: string;
}

export type AvatarSet = Partial<Record<AvatarSlot, AvatarImage>>;

export class AvatarImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AvatarImageError';
  }
}

export function isAvatarSlot(value: unknown): value is AvatarSlot {
  return typeof value === 'string' && (AVATAR_SLOTS as readonly string[]).includes(value);
}

/** Centered square crop rectangle. */
export function centerSquare(width: number, height: number) {
  const size = Math.max(1, Math.floor(Math.min(width, height)));
  return { originX: Math.floor((width - size) / 2), originY: Math.floor((height - size) / 2), width: size, height: size };
}

export function avatarFromJpegBase64(base64: string, size = OUTPUT_SIZE): AvatarImage {
  const bytes = fromBase64(base64);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new AvatarImageError('The image could not be converted to JPEG.');
  if (bytes.length > MAX_OUTPUT_BYTES) throw new AvatarImageError('The image is still too large after resizing.');
  return { mime: 'image/jpeg', width: size, height: size, bytes: bytes.length, hash: bytesToHex(sha256(bytes)), base64 };
}

export function isAvatarImage(value: unknown): value is AvatarImage {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.mime === 'image/jpeg' && typeof v.base64 === 'string' && typeof v.hash === 'string' &&
    typeof v.width === 'number' && typeof v.height === 'number' && typeof v.bytes === 'number';
}

/** In-memory display URI. Nothing is written to disk in clear. */
export function avatarUri(image: AvatarImage) {
  return `data:${image.mime};base64,${image.base64}`;
}

export interface PickedAsset {
  uri: string;
  width: number;
  height: number;
  fileSize?: number | null;
}

export interface ImageOps {
  /** Crop + resize + encode to JPEG, returning base64. */
  render(uri: string, crop: ReturnType<typeof centerSquare>, size: number, quality: number): Promise<string>;
}

/** Turn a picked asset into a vault-ready avatar, re-encoding until it fits the size cap. */
export async function processPickedImage(asset: PickedAsset, ops: ImageOps): Promise<AvatarImage> {
  if (asset.fileSize && asset.fileSize > MAX_SOURCE_BYTES) {
    throw new AvatarImageError('That photo is over 8 MB. Pick a smaller one.');
  }
  if (!asset.width || !asset.height) throw new AvatarImageError('That file does not look like a photo.');
  const crop = centerSquare(asset.width, asset.height);
  const size = Math.min(OUTPUT_SIZE, crop.width);
  for (const quality of [0.8, 0.65, 0.5]) {
    const base64 = await ops.render(asset.uri, crop, size, quality);
    try {
      return avatarFromJpegBase64(base64, size);
    } catch (error) {
      if (!(error instanceof AvatarImageError) || !/too large/.test(error.message)) throw error;
    }
  }
  throw new AvatarImageError('The image is still too large after resizing.');
}
