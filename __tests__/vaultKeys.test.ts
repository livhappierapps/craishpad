import { KeyManager, WrongPasscodeError, keyNames } from '@/services/vault/keys';
import { toBase64 } from '@/services/vault/bytes';
import { MemorySecure, random } from './helpers/fakes';

const FAST = { alg: 'scrypt' as const, N: 1024, r: 8, p: 1 };

describe('KeyManager', () => {
  it('creates a random 256-bit device key once', async () => {
    const secure = new MemorySecure();
    const keys = new KeyManager(secure, random, 'public', 'default', FAST);
    expect(await keys.mode()).toBeNull();
    const dek = await keys.create();
    expect(dek).toHaveLength(32);
    expect(await keys.mode()).toBe('device');
    expect(toBase64(await keys.loadDeviceKey())).toBe(toBase64(dek));
    await expect(keys.create()).rejects.toThrow('already exists');
  });

  it('passcode mode stores only the wrapped key', async () => {
    const secure = new MemorySecure();
    const keys = new KeyManager(secure, random, 'public', 'default', FAST);
    const dek = await keys.create();
    const names = keyNames('public', 'default');
    await keys.enablePasscode(dek, 'correct horse');
    expect(await keys.mode()).toBe('passcode');
    expect(secure.map.has(names.dek)).toBe(false);
    expect(secure.map.get(names.wrapped)).not.toContain(toBase64(dek));
    expect(toBase64(await keys.unlockWithPasscode('correct horse'))).toBe(toBase64(dek));
    await expect(keys.unlockWithPasscode('wrong horse')).rejects.toBeInstanceOf(WrongPasscodeError);
    await keys.disablePasscode(dek);
    expect(await keys.mode()).toBe('device');
    expect(secure.map.has(names.wrapped)).toBe(false);
    expect(toBase64(await keys.loadDeviceKey())).toBe(toBase64(dek));
  });

  it('rejects short passcodes', async () => {
    const keys = new KeyManager(new MemorySecure(), random, 'public', 'default', FAST);
    const dek = await keys.create();
    await expect(keys.enablePasscode(dek, '123')).rejects.toThrow('at least');
  });
});
