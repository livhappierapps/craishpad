import { emptyCrashPadData } from '@/data/schema';
import {
  LEGACY_KEYS,
  LEGACY_SECRET_KEYS,
  detectLegacy,
  finishInterruptedMigration,
  runMigration,
  summarizeLegacy,
} from '@/services/vault/migrate';
import { VaultStore } from '@/services/vault/store';
import { CANARY, MemoryKV, MemorySecure, random } from './helpers/fakes';

const NEW_SECRETS = { apiKey: 'craishpad.public.provider-key.v1', memoryMachineToken: 'craishpad.public.memory-machine-token.v1' };
const legacyData = {
  ...emptyCrashPadData,
  persona: { ...emptyCrashPadData.persona, name: 'Test', values: CANARY },
  memories: [{ id: 'm1', title: 'T', content: CANARY, category: 'x', pinned: false, updatedAt: '2026-01-01T00:00:00.000Z' }],
  messages: [{ id: '1', role: 'user' as const, text: CANARY, createdAt: '2026-01-01T00:00:00.000Z' }],
};

async function seed() {
  const kv = new MemoryKV();
  const secure = new MemorySecure();
  await kv.setItem(LEGACY_KEYS.data, JSON.stringify(legacyData));
  await kv.setItem(LEGACY_KEYS.memoryMachineUrl, 'https://mm.example');
  await kv.setItem(LEGACY_KEYS.pendingReply, JSON.stringify({ id: 'r', text: CANARY, createdAt: 'now' }));
  await secure.setItem(LEGACY_SECRET_KEYS.apiKey, 'xai-test-key');
  const store = new VaultStore(kv, random(32), 'public', 'default', 'kid', random);
  return { kv, secure, store };
}

describe('plaintext → vault migration', () => {
  it('detects legacy data and summarizes it without content', async () => {
    const { kv, secure } = await seed();
    const snapshot = await detectLegacy(kv, secure);
    expect(snapshot).toMatchObject({ hasApiKey: true, unreadable: false });
    const summary = summarizeLegacy(snapshot!);
    expect(JSON.stringify(summary)).not.toContain(CANARY);
    expect(JSON.stringify(summary)).not.toContain('xai-test-key');
    expect(summary[0].before).toContain('1 messages, 1 memories, 2 persona fields');
  });

  it('moves everything into the vault, verifies, then wipes plaintext', async () => {
    const { kv, secure, store } = await seed();
    const result = await runMigration({ kv, secure, store, newSecretKeys: NEW_SECRETS, emptyData: emptyCrashPadData });
    expect(result.ok).toBe(true);
    for (const key of Object.values(LEGACY_KEYS)) expect(kv.map.has(key)).toBe(false);
    expect(secure.map.has(LEGACY_SECRET_KEYS.apiKey)).toBe(false);
    expect(secure.map.get(NEW_SECRETS.apiKey)).toBe('xai-test-key');
    expect(kv.dump()).not.toContain(CANARY);
    expect(await store.read('data')).toEqual(legacyData);
    expect(await store.read('settings')).toMatchObject({ memoryMachineUrl: 'https://mm.example' });
    expect(await detectLegacy(kv, secure)).toBeNull();
  });

  it('keeps plaintext and removes partial vault records if writing fails', async () => {
    const { kv, secure, store } = await seed();
    kv.failSetFor = /\.settings$/;
    const result = await runMigration({ kv, secure, store, newSecretKeys: NEW_SECRETS, emptyData: emptyCrashPadData });
    expect(result.ok).toBe(false);
    expect(kv.map.get(LEGACY_KEYS.data)).toBe(JSON.stringify(legacyData));
    expect(secure.map.get(LEGACY_SECRET_KEYS.apiKey)).toBe('xai-test-key');
    expect(await store.exists('data')).toBe(false);
  });

  it('keeps plaintext if read-back verification fails', async () => {
    const { kv, secure, store } = await seed();
    const realRead = store.read.bind(store);
    store.read = (async (record: 'data') => {
      const value = await realRead(record);
      return record === 'data' ? { ...(value as object), messages: [] } : value;
    }) as typeof store.read;
    const result = await runMigration({ kv, secure, store, newSecretKeys: NEW_SECRETS, emptyData: emptyCrashPadData });
    expect(result.ok).toBe(false);
    expect(kv.map.has(LEGACY_KEYS.data)).toBe(true);
    expect(secure.map.has(LEGACY_SECRET_KEYS.apiKey)).toBe(true);
  });

  it('never touches unreadable legacy data', async () => {
    const kv = new MemoryKV();
    const secure = new MemorySecure();
    await kv.setItem(LEGACY_KEYS.data, '{broken');
    const store = new VaultStore(kv, random(32), 'public', 'default', 'kid', random);
    const result = await runMigration({ kv, secure, store, newSecretKeys: NEW_SECRETS, emptyData: emptyCrashPadData });
    expect(result.ok).toBe(false);
    expect(kv.map.get(LEGACY_KEYS.data)).toBe('{broken');
  });

  it('finishes cleanup after an interruption only when the vault already matches', async () => {
    const { kv, secure, store } = await seed();
    await store.write('data', { ...legacyData, messages: [] });
    expect(await finishInterruptedMigration(kv, secure, store, NEW_SECRETS)).toBe(false);
    expect(kv.map.has(LEGACY_KEYS.data)).toBe(true);
    await store.write('data', legacyData);
    await secure.setItem(NEW_SECRETS.apiKey, 'xai-test-key');
    expect(await finishInterruptedMigration(kv, secure, store, NEW_SECRETS)).toBe(true);
    expect(kv.map.has(LEGACY_KEYS.data)).toBe(false);
    expect(kv.dump()).not.toContain(CANARY);
  });
});
