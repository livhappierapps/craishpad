import { EDITIONS } from '@/editions/load';
import { ProviderNotAllowedError } from '@/services/providers/registry';
import { StreamError, streamChatCompletion } from '@/services/chatStream';

function streamResponse(chunks: string[], status = 200) {
  const encoded = chunks.map((chunk) => new Uint8Array(Buffer.from(chunk, 'utf8')));
  let i = 0;
  return {
    ok: status >= 200 && status < 300,
    status,
    body: { getReader: () => ({ read: async () => (i < encoded.length ? { done: false, value: encoded[i++] } : { done: true }) }) },
    text: async () => chunks.join(''),
  };
}

const base = {
  apiBase: 'https://api.x.ai/v1',
  model: 'test-model',
  apiKey: 'sk-secret-123',
  systemPrompt: 'system',
  messages: [],
  flags: EDITIONS.public.flags,
};

describe('streamChatCompletion', () => {
  it('streams deltas and returns the full text', async () => {
    const deltas: string[] = [];
    const fetchImpl = jest.fn(async () => streamResponse([
      'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"lo."}}]}\n\ndata: [DONE]\n\n',
    ]));
    const result = await streamChatCompletion({ ...base, onDelta: (raw) => deltas.push(raw), fetchImpl });
    expect(result).toEqual({ text: 'Hello.', complete: true });
    expect(deltas).toEqual(['Hel', 'Hello.']);
    const [url, init] = (fetchImpl.mock.calls[0] as unknown) as [string, { body: string }];
    expect(url).toBe('https://api.x.ai/v1/chat/completions');
    expect(JSON.parse(init.body).stream).toBe(true);
  });

  it('keeps partial text when the stream reports an error, with the key redacted', async () => {
    const fetchImpl = jest.fn(async () => streamResponse([
      'data: {"choices":[{"delta":{"content":"Part"}}]}\n\n',
      'data: {"error":{"message":"bad key sk-secret-123"}}\n\n',
    ]));
    const error = await streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl }).catch((e) => e);
    expect(error).toBeInstanceOf(StreamError);
    expect(error.partial).toBe('Part');
    expect(error.message).not.toContain('sk-secret-123');
  });

  it('redacts HTTP error messages', async () => {
    const fetchImpl = jest.fn(async () => ({ ok: false, status: 401, body: null, text: async () => '{"error":{"message":"invalid sk-secret-123"}}' }));
    await expect(streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl })).rejects.toThrow('invalid [hidden]');
  });

  it('blocks disallowed providers before any network call', async () => {
    const fetchImpl = jest.fn();
    await expect(streamChatCompletion({ ...base, apiBase: 'https://example.com/v1', flags: EDITIONS.private.flags, onDelta: () => undefined, fetchImpl }))
      .rejects.toThrow(ProviderNotAllowedError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('returns what it has when aborted', async () => {
    const controller = new AbortController();
    let reads = 0;
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      body: { getReader: () => ({ read: async () => {
        reads += 1;
        if (reads === 1) return { done: false, value: new Uint8Array(Buffer.from('data: {"choices":[{"delta":{"content":"Some"}}]}\n\n')) };
        controller.abort();
        throw new Error('aborted');
      } }) },
      text: async () => '',
    }));
    const result = await streamChatCompletion({ ...base, onDelta: () => undefined, fetchImpl, signal: controller.signal });
    expect(result).toEqual({ text: 'Some', complete: false });
  });
});
