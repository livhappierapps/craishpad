/** Minimal SSE parser for OpenAI-compatible streaming chat completions. */
export interface SseEvent {
  data: string;
}

export class SseParser {
  private buffer = '';
  private dataLines: string[] = [];

  constructor(private readonly onEvent: (event: SseEvent) => void) {}

  push(text: string) {
    this.buffer += text;
    let newline = this.buffer.search(/\r\n|\n|\r/);
    while (newline !== -1) {
      const line = this.buffer.slice(0, newline);
      const width = this.buffer.startsWith('\r\n', newline) ? 2 : 1;
      this.buffer = this.buffer.slice(newline + width);
      this.line(line);
      newline = this.buffer.search(/\r\n|\n|\r/);
    }
  }

  end() {
    if (this.buffer) this.line(this.buffer);
    this.buffer = '';
    this.dispatch();
  }

  private line(line: string) {
    if (line === '') { this.dispatch(); return; }
    if (line.startsWith(':')) return;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'data') this.dataLines.push(value);
  }

  private dispatch() {
    if (!this.dataLines.length) return;
    const data = this.dataLines.join('\n');
    this.dataLines = [];
    this.onEvent({ data });
  }
}

export type DeltaResult =
  | { type: 'delta'; text: string; finish: string | null }
  | { type: 'done' }
  | { type: 'error'; message: string }
  | { type: 'ignore' };

/** Interpret one SSE `data:` payload. */
export function parseChunk(data: string): DeltaResult {
  if (data.trim() === '[DONE]') return { type: 'done' };
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return { type: 'ignore' };
  }
  if (!payload || typeof payload !== 'object') return { type: 'ignore' };
  const root = payload as Record<string, unknown>;
  if (root.error) {
    const error = root.error as Record<string, unknown> | string;
    const message = typeof error === 'string' ? error : typeof error.message === 'string' ? error.message : 'The model stream failed.';
    return { type: 'error', message };
  }
  const choice = Array.isArray(root.choices) ? root.choices[0] as Record<string, unknown> | undefined : undefined;
  if (!choice) return { type: 'ignore' };
  const delta = choice.delta as Record<string, unknown> | undefined;
  const content = delta && typeof delta.content === 'string' ? delta.content : '';
  const finish = typeof choice.finish_reason === 'string' ? choice.finish_reason : null;
  if (!content && !finish) return { type: 'ignore' };
  return { type: 'delta', text: content, finish };
}
