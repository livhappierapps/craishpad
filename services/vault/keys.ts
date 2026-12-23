/**
 * Per-profile data-encryption key (DEK): random 256-bit, kept in Keychain/Keystore
 * (device-only). Mode "device" (default): DEK stored as-is, unlock = device lock/biometrics.
 * Mode "passcode" (optional): only a passcode-wrapped DEK is stored.
 */
import { KEY_BYTES, open, seal, type RandomSource } from './aead';
import { fromBase64, toBase64, utf8ToBytes, bytesToUtf8, wipe } from './bytes';
import { DEFAULT_SCRYPT, SALT_BYTES, deriveKey, isScryptParams, type ScryptParams } from './kdf';
import type { SecureKeyStore, UnlockMode } from './types';

export interface KeyNames {
  dek: string;
  wrapped: string;
  mode: string;
}

export function keyNames(edition: string, profileId: string): KeyNames {
  return {
    dek: `craishpad.${edition}.vault.dek.${profileId}`,
    wrapped: `craishpad.${edition}.vault.wrapped-dek.${profileId}`,
    mode: `craishpad.${edition}.vault.mode.${profileId}`,
  };
}

interface WrappedKey {
  v: 1;
  kdf: ScryptParams;
  salt: string;
  key: ReturnType<typeof seal>;
}

export class WrongPasscodeError extends Error {
  constructor() {
    super('That passcode is not correct.');
    this.name = 'WrongPasscodeError';
  }
}

export const MIN_PASSCODE_LENGTH = 6;

export class KeyManager {
  private readonly names: KeyNames;
  private readonly wrapAad: string;

  constructor(
    private readonly secure: SecureKeyStore,
    private readonly random: RandomSource,
    edition: string,
    private readonly profileId: string,
    private readonly scrypt: ScryptParams = DEFAULT_SCRYPT,
  ) {
    this.names = keyNames(edition, profileId);
    this.wrapAad = `craishpad:${edition}:dek-wrap:v1:${profileId}`;
  }

  get kid() {
    return `dek-${this.profileId}`;
  }

  async mode(): Promise<UnlockMode | null> {
    const mode = await this.secure.getItem(this.names.mode);
    return mode === 'device' || mode === 'passcode' ? mode : null;
  }

  /**
   * First run: create a random DEK in device mode. Refuses to overwrite an existing key.
   * If a previous first run was interrupted after writing the key but before writing the
   * mode marker, the existing key is kept and the marker restored, so data already
   * encrypted under that key stays readable.
   */
  async create(): Promise<Uint8Array> {
    if (await this.mode()) throw new Error('A vault key already exists for this profile.');
    const existingDek = await this.secure.getItem(this.names.dek);
    if (existingDek) {
      const dek = fromBase64(existingDek);
      if (dek.length !== KEY_BYTES) throw new Error('The vault key on this device is damaged.');
      await this.secure.setItem(this.names.mode, 'device');
      return dek;
    }
    if (await this.secure.getItem(this.names.wrapped)) {
      // A passcode-wrapped key exists but its mode marker is gone: restore passcode mode.
      await this.secure.setItem(this.names.mode, 'passcode');
      throw new Error('The vault lock mode was restored. Unlock with your vault passcode.');
    }
    const dek = this.random(KEY_BYTES);
    if (dek.length !== KEY_BYTES) throw new Error('Random source returned the wrong key length.');
    await this.secure.setItem(this.names.dek, toBase64(dek));
    await this.secure.setItem(this.names.mode, 'device');
    return dek;
  }

  async loadDeviceKey(): Promise<Uint8Array> {
    const stored = await this.secure.getItem(this.names.dek);
    if (!stored) throw new Error('The vault key is missing from this device.');
    const dek = fromBase64(stored);
    if (dek.length !== KEY_BYTES) throw new Error('The vault key on this device is damaged.');
    return dek;
  }

  async unlockWithPasscode(passcode: string): Promise<Uint8Array> {
    const stored = await this.secure.getItem(this.names.wrapped);
    if (!stored) throw new Error('No passcode-protected key exists on this device.');
    const wrapped = JSON.parse(stored) as WrappedKey;
    if (wrapped.v !== 1 || !isScryptParams(wrapped.kdf)) throw new Error('The protected key format is not supported.');
    const kek = await deriveKey(passcode, fromBase64(wrapped.salt), wrapped.kdf);
    try {
      return fromBase64(bytesToUtf8(open(kek, wrapped.key, this.wrapAad)));
    } catch {
      throw new WrongPasscodeError();
    } finally {
      wipe(kek);
    }
  }

  /** Switch to passcode mode: store only the wrapped DEK and delete the plain one. */
  async enablePasscode(dek: Uint8Array, passcode: string): Promise<void> {
    if (passcode.length < MIN_PASSCODE_LENGTH) throw new Error(`Use at least ${MIN_PASSCODE_LENGTH} characters.`);
    const salt = this.random(SALT_BYTES);
    const kek = await deriveKey(passcode, salt, this.scrypt);
    try {
      const wrapped: WrappedKey = {
        v: 1,
        kdf: this.scrypt,
        salt: toBase64(salt),
        key: seal(kek, utf8ToBytes(toBase64(dek)), this.wrapAad, 'kek', this.random),
      };
      await this.secure.setItem(this.names.wrapped, JSON.stringify(wrapped));
      // Verify before deleting the device-mode key.
      const check = await this.unlockWithPasscode(passcode);
      if (toBase64(check) !== toBase64(dek)) throw new Error('Could not verify the passcode-protected key.');
      await this.secure.setItem(this.names.mode, 'passcode');
      await this.secure.deleteItem(this.names.dek);
    } finally {
      wipe(kek);
    }
  }

  /** Back to device mode (device lock / biometrics only). */
  async disablePasscode(dek: Uint8Array): Promise<void> {
    await this.secure.setItem(this.names.dek, toBase64(dek));
    await this.secure.setItem(this.names.mode, 'device');
    await this.secure.deleteItem(this.names.wrapped);
  }
}
