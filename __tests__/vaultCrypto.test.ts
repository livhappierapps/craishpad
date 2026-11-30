import { open, openJson, recordAad, seal, sealJson, VaultDecryptError } from '@/services/vault/aead';
import { fromBase64, toBase64, utf8ToBytes } from '@/services/vault/bytes';
import { VaultStore } from '@/services/vault/store';
import { CANARY, MemoryKV, random } from './helpers/fakes';

const key = () => random(32);

describe('AES-256-GCM envelope', () => {
  it('round-trips', () => {
    const k = key();
    const aad = recordAad('public', 'default', 'data');
    const env = seal(k, utf8ToBytes(CANARY), aad, 'kid', random);
    expect(env).toMatchObject({ v: 1, alg: 'A256GCM', kid: 'kid' });
    expect(JSON.stringify(env)).not.toContain(CANARY);
    expect(new TextDecoder().decode(open(k, env, aad))).toBe(CANARY);
  });

  it('uses a fresh nonce every time', () => {
    const k = key();
    const a = seal(k, utf8ToBytes('same'), 'aad', 'kid', random);
    const b = seal(k, utf8ToBytes('same'), 'aad', 'kid', random);
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.ct).not.toBe(b.ct);
  });

  it('fails with the wrong key', () => {
    const env = seal(key(), utf8ToBytes('x'), 'aad', 'kid', random);
    expect(() => open(key(), env, 'aad')).toThrow(VaultDecryptError);
  });

  it('fails when ciphertext or nonce is tampered with', () => {
    const k = key();
    const env = seal(k, utf8ToBytes('hello world'), 'aad', 'kid', random);
    const ct = fromBase64(env.ct);
    ct[0] ^= 1;
    expect(() => open(k, { ...env, ct: toBase64(ct) }, 'aad')).toThrow(VaultDecryptError);
    const nonce = fromBase64(env.nonce);
    nonce[0] ^= 1;
    expect(() => open(k, { ...env, nonce: toBase64(nonce) }, 'aad')).toThrow(VaultDecryptError);
  });

  it('fails when moved to another record, profile or edition (AAD binding)', () => {
    const k = key();
    const stored = sealJson(k, { a: 1 }, recordAad('public', 'default', 'data'), 'kid', random);
    expect(() => openJson(k, stored, recordAad('public', 'default', 'settings'))).toThrow(VaultDecryptError);
    expect(() => openJson(k, stored, recordAad('public', 'other', 'data'))).toThrow(VaultDecryptError);
    expect(() => openJson(k, stored, recordAad('private', 'default', 'data'))).toThrow(VaultDecryptError);
    expect(openJson(k, stored, recordAad('public', 'default', 'data'))).toEqual({ a: 1 });
  });

  it('rejects non-envelope input', () => {
    expect(() => openJson(key(), '{"persona":"plain"}', 'aad')).toThrow(VaultDecryptError);
    expect(() => openJson(key(), 'not json', 'aad')).toThrow(VaultDecryptError);
  });

  it('base64 round-trips all lengths', () => {
    for (let n = 0; n < 40; n += 1) {
      const bytes = random(n);
      expect(Array.from(fromBase64(toBase64(bytes)))).toEqual(Array.from(bytes));
      expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    }
  });
});

describe('VaultStore', () => {
  it('never persists plaintext and reads back what it wrote', async () => {
    const kv = new MemoryKV();
    const store = new VaultStore(kv, key(), 'public', 'default', 'kid', random);
    await store.write('data', { persona: { values: CANARY }, messages: [{ text: CANARY }] });
    await store.write('settings', { memoryMachineUrl: `https://${CANARY}.example` });
    expect(kv.dump()).not.toContain(CANARY);
    expect([...kv.map.keys()]).toEqual(['craishpad.public.vault.v1.default.data', 'craishpad.public.vault.v1.default.settings']);
    expect(await store.read('data')).toEqual({ persona: { values: CANARY }, messages: [{ text: CANARY }] });
  });

  it('cannot be read with another key, and refuses after lock', async () => {
    const kv = new MemoryKV();
    const store = new VaultStore(kv, key(), 'public', 'default', 'kid', random);
    await store.write('data', { a: 1 });
    const other = new VaultStore(kv, key(), 'public', 'default', 'kid', random);
    await expect(other.read('data')).rejects.toThrow(VaultDecryptError);
    store.lock();
    await expect(store.read('data')).rejects.toThrow('locked');
    await expect(store.write('data', { a: 2 })).rejects.toThrow('locked');
  });
});
