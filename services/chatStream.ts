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

/** Give up if the endpoint sends no response, or no new data, for this long. */
export const STREAM_IDLE_TIMEOUT_MS = 60_000;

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
  idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS,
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
  idleTimeoutMs?: number;
}): Promise<StreamResult> {
  const endpoint = resolveChatEndpoint(apiBase, flags);
  if (!model.trim()) throw new Error('Add a model ID in Link before starting a chat.');
  if (!apiKey) throw new Error('Save an API key securely in Link before starting a chat.');
  const doFetch = fetchImpl ?? defaultFetch();

  // Watchdog: a hung connection or a stalled stream must fail loudly, not spin forever.
  const watchdog = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      watchdog.abort();
    }, idleTimeoutMs);
  };
  const forwardAbort = () => watchdog.abort();
  if (signal?.aborted) watchdog.abort();
  else signal?.addEventListener('abort', forwardAbort);
  const cleanup = () => {
    if (timer) clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  };
  const timeoutError = (partial: string) => new StreamError(
    partial
      ? 'The model stopped sending data. The text received so far is kept.'
      : 'The model did not respond in time. Check the connection and try again.',
    partial,
  );

  let response: Awaited<ReturnType<FetchLike>>;
  arm();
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
      signal: watchdog.signal,
    });
  } catch (cause) {
    cleanup();
    if (signal?.aborted) return { text: '', complete: false };
    if (timedOut) throw timeoutError('');
    throw new Error('Could not reach the configured model endpoint. Check the connection and API base URL.');
  }

  if (!response.ok) {
    let message = response.status === 401 || response.status === 403
      ? `The model endpoint refused the API key (HTTP ${response.status}). Check the key in Link.`
      : response.status === 429
        ? 'The model endpoint is limiting requests or the account is out of credit (HTTP 429). Wait and try again, or check your provider account.'
        : response.status >= 500
          ? `The model endpoint had a server error (HTTP ${response.status}). Try again later.`
          : `Model request failed (HTTP ${response.status}).`;
    try {
      const body = JSON.parse(await response.text()) as Record<string, any>;
      const serverError = typeof body.error === 'object' ? body.error?.message : body.error;
      if (typeof serverError === 'string' && serverError.trim()) message = `${redact(serverError, apiKey)} (HTTP ${response.status})`;
    } catch {
      // keep the generic message
    }
    cleanup();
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
        if (value) {
          arm();
          parser.push(decoder.decode(value));
        }
        if (streamError) break;
      }
      parser.push(decoder.decode(new Uint8Array(), true));
    } else {
      parser.push(await response.text());
    }
    parser.end();
  } catch (cause) {
    cleanup();
    if (signal?.aborted) return { text: raw, complete: false };
    if (timedOut) throw timeoutError(raw);
    throw new StreamError('The reply stream was cut off. The text received so far is kept.', raw);
  }
  cleanup();
  if (streamError) throw new StreamError(streamError, raw);
  if (!raw.trim()) throw new StreamError('The model returned an empty reply.', raw);
  // The connection closed without [DONE] or a finish reason: the reply was cut off.
  if (!complete && raw.trim()) {
    throw new StreamError('The reply was cut off before it finished. The text received so far is kept.', raw);
  }
  return { text: raw, complete };
}
