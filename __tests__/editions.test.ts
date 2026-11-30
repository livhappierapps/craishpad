import fs from 'fs';
import path from 'path';
import { EDITIONS, loadEdition, resolveEdition } from '@/editions/load';
import { ProviderNotAllowedError, providerFor, resolveChatEndpoint } from '@/services/providers/registry';

const root = path.resolve(__dirname, '..');

function configFor(edition: string | undefined) {
  const previous = process.env.APP_EDITION;
  if (edition === undefined) delete process.env.APP_EDITION;
  else process.env.APP_EDITION = edition;
  try {
    let config: any;
    jest.isolateModules(() => {
      config = require('../app.config').default();
    });
    return config;
  } finally {
    if (previous === undefined) delete process.env.APP_EDITION;
    else process.env.APP_EDITION = previous;
  }
}

describe('editions', () => {
  it('public build config uses the public IDs', () => {
    const config = configFor('public');
    expect(config.ios.bundleIdentifier).toBe('com.livhappierapps.craishpad');
    expect(config.android.package).toBe('com.livhappierapps.craishpad');
    expect(config.scheme).toBe('craishpad');
    expect(config.extra.edition).toBe('public');
    expect(config.android.allowBackup).toBe(false);
    expect(configFor(undefined).ios.bundleIdentifier).toBe('com.livhappierapps.craishpad');
  });

  it('private build config uses its own IDs, scheme and name, and no web', () => {
    const config = configFor('private');
    expect(config.ios.bundleIdentifier).toBe('com.livhappierapps.craishpad.private');
    expect(config.android.package).toBe('com.livhappierapps.craishpad.private');
    expect(config.scheme).toBe('craishpad-private');
    expect(config.name).not.toBe(configFor('public').name);
    expect(config.platforms).toEqual(['ios', 'android']);
    expect(config.extra.edition).toBe('private');
  });

  it('unknown editions fail in both the build config and the app', () => {
    expect(() => configFor('pubic')).toThrow(/Unknown app edition/);
    expect(() => resolveEdition('privat')).toThrow(/Unknown app edition/);
    expect(loadEdition(undefined).id).toBe('public');
  });

  it('IDs never collide between editions', () => {
    expect(EDITIONS.public.iosBundleId).not.toBe(EDITIONS.private.iosBundleId);
    expect(EDITIONS.public.androidPackage).not.toBe(EDITIONS.private.androidPackage);
    expect(EDITIONS.public.scheme).not.toBe(EDITIONS.private.scheme);
  });

  it('private edition is locked down', () => {
    const flags = EDITIONS.private.flags;
    expect(flags.cloudSyncAllowed).toBe(false);
    expect(flags.syncTargets).toEqual([]);
    expect(flags.memoryMachineAllowed).toBe(false);
    expect(flags.customApiBaseAllowed).toBe(false);
    expect(flags.allowedProviders).not.toContain('custom');
    expect(flags.webAllowed).toBe(false);
    expect(flags.telemetryAllowed).toBe(false);
  });

  it('eas.json has development, preview and production for each edition', () => {
    const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
    const editionOf = (name: string): string => {
      const profile = eas.build[name];
      return profile.env?.APP_EDITION ?? editionOf(profile.extends);
    };
    for (const name of ['development', 'preview', 'production']) {
      expect(editionOf(name)).toBe('public');
      expect(editionOf(`${name}-private`)).toBe('private');
    }
  });

  it('the public repo holds no private-only code folders', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', 'server'].includes(entry.name)) continue;
        if (/edition-private/.test(entry.name)) offenders.push(path.relative(root, path.join(dir, entry.name)));
        if (entry.isDirectory()) walk(path.join(dir, entry.name));
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});

describe('provider allowlist', () => {
  const publicFlags = EDITIONS.public.flags;
  const privateFlags = EDITIONS.private.flags;

  it('recognises pinned providers', () => {
    expect(providerFor('https://api.x.ai/v1/')).toBe('xai');
    expect(providerFor('https://example.com/v1')).toBe('custom');
  });

  it('public allows xAI and custom HTTPS endpoints', () => {
    expect(resolveChatEndpoint('https://api.x.ai/v1', publicFlags)).toBe('https://api.x.ai/v1/chat/completions');
    expect(resolveChatEndpoint('https://example.com/v1/', publicFlags)).toBe('https://example.com/v1/chat/completions');
    expect(() => resolveChatEndpoint('http://example.com/v1', publicFlags)).toThrow(ProviderNotAllowedError);
  });

  it('private allows only its pinned provider', () => {
    expect(resolveChatEndpoint('https://api.x.ai/v1', privateFlags)).toBe('https://api.x.ai/v1/chat/completions');
    expect(() => resolveChatEndpoint('https://example.com/v1', privateFlags)).toThrow(ProviderNotAllowedError);
    expect(() => resolveChatEndpoint('https://api.x.ai/v1', { allowedProviders: [], customApiBaseAllowed: false })).toThrow(ProviderNotAllowedError);
  });

  it('a blocked provider is refused before any network call', async () => {
    const fetchSpy = jest.fn();
    (global as any).fetch = fetchSpy;
    const { requestChatCompletion } = require('@/services/chatCompletion');
    await expect(requestChatCompletion({
      apiBase: 'https://example.com/v1', model: 'm', apiKey: 'k', systemPrompt: '', messages: [], flags: privateFlags,
    })).rejects.toThrow(ProviderNotAllowedError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('Memory Machine flag', () => {
  it('refuses before any network call when the edition disallows it', async () => {
    jest.resetModules();
    jest.doMock('@/constants/edition', () => ({ FLAGS: { memoryMachineAllowed: false } }));
    const fetchSpy = jest.fn();
    (global as any).fetch = fetchSpy;
    const mm = require('@/services/memoryMachine');
    await expect(mm.fetchRecentMessages('https://mm.example.com', 'token', 1)).rejects.toThrow(mm.MemoryMachineDisabledError);
    await expect(mm.searchMemories('https://mm.example.com', 'token', 'q')).rejects.toThrow(mm.MemoryMachineDisabledError);
    expect(fetchSpy).not.toHaveBeenCalled();
    jest.dontMock('@/constants/edition');
  });
});
