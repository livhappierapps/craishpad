import type { ChatMessage } from '@/data/schema';
import { FLAGS, type EditionFlags } from '@/constants/edition';
import { toModelMessages } from '@/services/chatCompletion';
import { parseChunk, SseParser } from '@/services/captions/sse';
import { Utf8StreamDecoder } from '@/services/captions/utf8';
import { resolveChatEndpoint } from '@/services/providers/registry';

type FetchLike = (url: string, init: {
  method: string;
  headers: Record<string, string>;
  body: string;
  signal?: AbortSignal;
}) => Promise<{
  ok: boolean;
  status: number;
  body?: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }> } } | null;
  text(): Promise<string>;
}>;

export interface StreamResult {
  /** Full raw text received (what gets saved). */
  text: string;
  /** True if the stream ended normally ([DONE] or a finish reason). */
  complete: boolean;
}

export class StreamError extends Error {
  constructor(message: string, readonly partial: string) {
    super(message);
    this.name = 'StreamError';
  }
}

function redact(message: string, apiKey: string) {
  return apiKey ? message.split(apiKey).join('[hidden]') : message;
}

function defaultFetch(): FetchLike {
  // expo/fetch supports streaming response bodies on iOS and Android.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo/fetch').fetch as FetchLike;
}

/**
 * Streaming chat completion (OpenAI-compatible SSE). The provider allowlist is checked before
 * any network call. `onDelta` receives the raw accumulated text; callers coalesce UI updates.
 */
export async function streamChatCompletion({
  apiBase, model, apiKey, systemPrompt, messages, onDelta, signal, flags = FLAGS, fetchImpl,
}: {
  apiBase: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  messages: ChatMessage[];
  onDelta: (raw: string) => void;
  signal?: AbortSignal;
  flags?: Pick<EditionFlags, 'allowedProviders' | 'customApiBaseAllowed'>;
  fetchImpl?: FetchLike;
}): Promise<StreamResult> {
  const endpoint = resolveChatEndpoint(apiBase, flags);
  if (!model.trim()) throw new Error('Add a model ID in Link before starting a chat.');
  if (!apiKey) throw new Error('Save an API key securely in Link before starting a chat.');
  const doFetch = fetchImpl ?? defaultFetch();

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model.trim(),
        stream: true,
        messages: [{ role: 'system', content: systemPrompt }, ...toModelMessages(messages)],
      }),
      signal,
    });
  } catch (cause) {
    if (signal?.aborted) return { text: '', complete: false };
    throw new Error('Could not reach the configured model endpoint. Check the connection and API base URL.');
  }

  if (!response.ok) {
    let message = `Model request failed (HTTP ${response.status}).`;
    try {
      const body = JSON.parse(await response.text()) as Record<string, any>;
      const serverError = typeof body.error === 'object' ? body.error?.message : body.error;
      if (typeof serverError === 'string') message = redact(serverError, apiKey);
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }

  let raw = '';
  let complete = false;
  let streamError: string | null = null;
  const parser = new SseParser((event) => {
    const result = parseChunk(event.data);
    if (result.type === 'done') complete = true;
    else if (result.type === 'error') streamError = redact(result.message, apiKey);
    else if (result.type === 'delta') {
      if (result.text) {
        raw += result.text;
        onDelta(raw);
      }
      if (result.finish) complete = true;
    }
  });

  try {
    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      const decoder = new Utf8StreamDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) parser.push(decoder.decode(value));
        if (streamError) break;
      }
      parser.push(decoder.decode(new Uint8Array(), true));
    } else {
      parser.push(await response.text());
    }
    parser.end();
  } catch (cause) {
    if (signal?.aborted) return { text: raw, complete: false };
    throw new StreamError('The reply stream was cut off. The text received so far is kept.', raw);
  }
  if (streamError) throw new StreamError(streamError, raw);
  if (!raw.trim()) throw new StreamError('The model returned an empty reply.', raw);
  return { text: raw, complete };
}
