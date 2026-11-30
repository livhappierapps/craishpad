/**
 * Redacting logger. Use instead of console.*. Logs event names and error codes only:
 * fields that could carry personal content are replaced, and long strings are dropped.
 */
const SENSITIVE = /persona|prompt|letter|memor|message|content|text|vault|key|token|secret|pass|context|backup|data/i;
const MAX = 200;

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > MAX ? `[redacted ${value.length} chars]` : value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) return { name: value.name };
  if (depth > 3) return '[redacted]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE.test(key) ? '[redacted]' : redact(item, depth + 1);
    }
    return out;
  }
  return '[redacted]';
}

type Level = 'info' | 'warn' | 'error';

function emit(level: Level, event: string, details?: Record<string, unknown>) {
  if (!__DEV__ && level === 'info') return;
  const line = details ? [event, redact(details)] : [event];
  // eslint-disable-next-line no-console
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)('[craishpad]', ...line);
}

export const log = {
  info: (event: string, details?: Record<string, unknown>) => emit('info', event, details),
  warn: (event: string, details?: Record<string, unknown>) => emit('warn', event, details),
  error: (event: string, details?: Record<string, unknown>) => emit('error', event, details),
};
