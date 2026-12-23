import { memoryMachineHttpError } from '@/services/memoryMachine';

describe('Memory Machine error messages', () => {
  it('explains that sync is not connected when the legacy routes are missing', () => {
    for (const status of [404, 405, 410]) {
      expect(memoryMachineHttpError(status)).toMatch(/Memory Machine sync isn't connected yet/);
    }
  });

  it('explains a refused token', () => {
    expect(memoryMachineHttpError(401)).toMatch(/refused the saved token/);
    expect(memoryMachineHttpError(403)).toMatch(/refused the saved token/);
  });

  it('keeps a readable message for other failures', () => {
    expect(memoryMachineHttpError(429)).toMatch(/limiting requests/);
    expect(memoryMachineHttpError(503)).toMatch(/server error \(HTTP 503\)/);
    expect(memoryMachineHttpError(418)).toBe('Memory Machine returned HTTP 418.');
  });
});

describe('fetchRecentMessages / searchMemories surface the 404 reason', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('throws the "not connected yet" message on HTTP 404', async () => {
    globalThis.fetch = jest.fn(async () => new Response('not found', { status: 404 })) as unknown as typeof fetch;
    const mm = require('@/services/memoryMachine');
    await expect(mm.fetchRecentMessages('https://memory-machine.example', 'token')).rejects.toThrow(/isn't connected yet/);
    await expect(mm.searchMemories('https://memory-machine.example', 'token', 'hello')).rejects.toThrow(/isn't connected yet/);
  });
});
