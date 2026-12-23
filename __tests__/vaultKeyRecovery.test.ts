import { KeyManager, keyNames } from '@/services/vault/keys';
import { toBase64 } from '@/services/vault/bytes';
import { MemorySecure, random } from './helpers/fakes';

const FAST = { alg: 'scrypt' as const, N: 1024, r: 8, p: 1 };

describe('KeyManager.create after an interrupted first run', () => {
  it('keeps an existing device key when the mode marker was never written', async () => {
    const secure = new MemorySecure();
    const keys = new KeyManager(secure, random, 'public', 'default', FAST);
    const original = await keys.create();
    const names = keyNames('public', 'default');
    // Simulate a crash between writing the key and writing the mode marker.
    await secure.deleteItem(names.mode);
    expect(await keys.mode()).toBeNull();

    const again = await keys.create();
    expect(toBase64(again)).toBe(toBase64(original));
    expect(await keys.mode()).toBe('device');
    expect(toBase64(await keys.loadDeviceKey())).toBe(toBase64(original));
  });

  it('never replaces a passcode-wrapped key when the mode marker is missing', async () => {
    const secure = new MemorySecure();
    const keys = new KeyManager(secure, random, 'public', 'default', FAST);
    const dek = await keys.create();
    await keys.enablePasscode(dek, 'correct horse');
    const names = keyNames('public', 'default');
    const wrappedBefore = secure.map.get(names.wrapped);
    await secure.deleteItem(names.mode);

    await expect(keys.create()).rejects.toThrow(/restored/);
    expect(await keys.mode()).toBe('passcode');
    expect(secure.map.get(names.wrapped)).toBe(wrappedBefore);
    expect(secure.map.has(names.dek)).toBe(false);
    expect(toBase64(await keys.unlockWithPasscode('correct horse'))).toBe(toBase64(dek));
  });
});
