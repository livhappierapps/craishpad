import { fetchRecentMessages } from '@/services/memoryMachine';

describe('Memory Machine network failures', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('explains an unreachable service instead of showing a raw network error', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(fetchRecentMessages('https://memory-machine.example', 'token'))
      .rejects.toThrow(/Could not reach Memory Machine/);
  });
});
