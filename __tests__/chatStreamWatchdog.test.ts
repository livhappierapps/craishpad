import { StreamError, streamChatCompletion } from '@/services/chatStream';
import { EDITIONS } from '@/editions/load';

const base = {
  apiBase: 'https://api.x.ai/v1',
  model: 'test-model',
  apiKey: 'test-key-not-real',
  systemPrompt: 'system',
  messages: [],
  flags: EDITIONS.public.flags,
};

function hangingFetch() {
  return jest.fn((_url: string, init: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  }));
}

function streamThenStall(chunks: string[]) {
  const encoded = chunks.map((chunk) => new Uint8Array(Buffer.from(chunk, 'utf8')));
  let i = 0;
  return jest.fn(async (_url: string, init: { signal?: AbortSignal }) => ({
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: () => {
          if (i < encoded.length) return Promise.resolve({ done: false, value: encoded[i++] });
          return new Promise<{ done: boolean; value?: Uint8Array }>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          });
        },
      }),
    },
    text: async () => chunks.join(''),
  }));
}

function finishedStream(chunks: string[]) {
  const encoded = chunks.map((chunk) => new Uint8Array(Buffer.from(chunk, 'utf8')));
  let i = 0;
  return jest.fn(async () => ({
    ok: true,
    status: 200,
    body: { getReader: () => ({ read: async () => (i < encoded.length ? { done: false, value: encoded[i++] } : { done: true }) }) },
    text: async () => chunks.join(''),
  }));
}

describe('chat stream watchdog and cut-off detection', () => {
  it('fails loudly when the endpoint never responds', async () => {
    const fetchImpl = hangingFetch();
    await expect(streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never, idleTimeoutMs: 30 }))
      .rejects.toThrow(/did not respond in time/);
  });

  it('keeps partial text and reports a stall when the stream stops sending', async () => {
    const fetchImpl = streamThenStall(['data: {"choices":[{"delta":{"content":"Half a rep"}}]}\n\n']);
    const error = await streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never, idleTimeoutMs: 30 })
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(StreamError);
    expect((error as StreamError).message).toMatch(/stopped sending data/);
    expect((error as StreamError).partial).toBe('Half a rep');
  });

  it('treats a user stop as a stop, not a timeout', async () => {
    const controller = new AbortController();
    const fetchImpl = hangingFetch();
    setTimeout(() => controller.abort(), 10);
    const result = await streamChatCompletion({
      ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never, idleTimeoutMs: 5000, signal: controller.signal,
    });
    expect(result).toEqual({ text: '', complete: false });
  });

  it('reports a reply whose stream closed without [DONE] or a finish reason as cut off', async () => {
    const fetchImpl = finishedStream(['data: {"choices":[{"delta":{"content":"Partial"}}]}\n\n']);
    const error = await streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never })
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(StreamError);
    expect((error as StreamError).message).toMatch(/cut off/);
    expect((error as StreamError).partial).toBe('Partial');
  });

  it('accepts a stream that ends with a finish reason but no [DONE]', async () => {
    const fetchImpl = finishedStream([
      'data: {"choices":[{"delta":{"content":"Done."}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n',
    ]);
    const result = await streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never });
    expect(result).toEqual({ text: 'Done.', complete: true });
  });

  it('explains a refused API key', async () => {
    const fetchImpl = jest.fn(async () => ({ ok: false, status: 401, body: null, text: async () => '{}' }));
    await expect(streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl: fetchImpl as never }))
      .rejects.toThrow(/refused the API key/);
  });
});
