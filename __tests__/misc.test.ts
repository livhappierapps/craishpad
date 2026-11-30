import { redact } from '@/services/log/logger';
import { createSyncRegistry } from '@/services/sync/registry';
import { EDITION_FLAGS, resolveEdition } from '@/constants/edition';
import { CANARY } from './helpers/fakes';

describe('logger redaction', () => {
  it('drops personal fields and long strings', () => {
    const out = JSON.stringify(redact({ persona: CANARY, nested: { memory: CANARY, ok: 1 }, long: 'x'.repeat(500), event: 'save' }));
    expect(out).not.toContain(CANARY);
    expect(out).toContain('"ok":1');
    expect(out).toContain('"event":"save"');
    expect(out).toContain('redacted 500 chars');
  });
});

describe('sync hook', () => {
  const target = { id: 'google-drive' as const, list: async () => [], put: jest.fn(async () => undefined), get: async () => null, delete: async () => undefined };
  it('is a no-op with no targets and refuses disallowed targets', async () => {
    const privateSync = createSyncRegistry(EDITION_FLAGS.private);
    expect(() => privateSync.register(target)).toThrow('not allowed');
    expect(await privateSync.pushEncrypted('x', 'ct')).toBe(0);
    const publicSync = createSyncRegistry(EDITION_FLAGS.public);
    expect(await publicSync.pushEncrypted('x', 'ct')).toBe(0);
    publicSync.register(target);
    expect(await publicSync.pushEncrypted('x', 'ct')).toBe(1);
  });
});

describe('editions', () => {
  it('defaults to public and rejects unknown editions', () => {
    expect(resolveEdition(undefined)).toBe('public');
    expect(resolveEdition('private')).toBe('private');
    expect(() => resolveEdition('publc')).toThrow('Unknown');
    expect(EDITION_FLAGS.public.vaultMandatory && EDITION_FLAGS.private.vaultMandatory).toBe(true);
  });
});
