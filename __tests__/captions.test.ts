import { captionReducer, initialCaptionSession, type CaptionEvent } from '@/services/captions/machine';
import { displayText, takeSentences } from '@/services/captions/sentences';
import { SpeechQueue, type SpeechEngine } from '@/services/captions/speech';
import { parseChunk, SseParser } from '@/services/captions/sse';
import { scoreTone, ToneHysteresis } from '@/services/captions/tone';
import { Utf8StreamDecoder } from '@/services/captions/utf8';

describe('SSE parsing', () => {
  it('reassembles events split across chunks and CRLF lines', () => {
    const events: string[] = [];
    const parser = new SseParser((event) => events.push(event.data));
    parser.push('data: {"choices":[{"delta":{"content":"Hel"}}]}\r\n\r');
    parser.push('\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n');
    parser.push(': keep-alive\n\ndata: [DONE]\n\n');
    parser.end();
    expect(events).toHaveLength(3);
    expect(parseChunk(events[0])).toEqual({ type: 'delta', text: 'Hel', finish: null });
    expect(parseChunk(events[2])).toEqual({ type: 'done' });
  });

  it('reports stream errors and ignores junk', () => {
    expect(parseChunk('{"error":{"message":"rate limited"}}')).toEqual({ type: 'error', message: 'rate limited' });
    expect(parseChunk('not json')).toEqual({ type: 'ignore' });
    expect(parseChunk('{"choices":[{"delta":{},"finish_reason":"stop"}]}')).toEqual({ type: 'delta', text: '', finish: 'stop' });
  });

  it('never splits multi-byte characters across chunks', () => {
    const bytes = Array.from(Buffer.from('héllo 👋 done', 'utf8'));
    const decoder = new Utf8StreamDecoder();
    let out = '';
    for (const byte of bytes) out += decoder.decode(new Uint8Array([byte]));
    out += decoder.decode(new Uint8Array(), true);
    expect(out).toBe('héllo 👋 done');
  });
});

describe('sentence chunking', () => {
  it('splits completed sentences and keeps the rest', () => {
    const { sentences, next } = takeSentences('Hi there. How are you? I am', 0);
    expect(sentences).toEqual(['Hi there.', 'How are you?']);
    expect('Hi there. How are you? I am'.slice(next)).toBe('I am');
  });

  it('does not split abbreviations, initials or decimals', () => {
    const text = 'Dr. Smith paid 3.50 dollars, e.g. coffee. J. R. agreed. Next';
    expect(takeSentences(text).sentences).toEqual(['Dr. Smith paid 3.50 dollars, e.g. coffee.', 'J. R. agreed.']);
  });

  it('handles quotes, ellipses and line breaks, and flushes at the end', () => {
    const text = 'She said "wow!" Then… nothing\nNew line';
    expect(takeSentences(text, 0, true).sentences).toEqual(['She said "wow!"', 'Then…', 'nothing', 'New line']);
  });

  it('shows whole words only while streaming and never half an emoji', () => {
    expect(displayText('Hello wor', false)).toBe('Hello ');
    expect(displayText('Hello world.', false)).toBe('Hello world.');
    expect(displayText('Hello wor', true)).toBe('Hello wor');
    const half = 'Hi \ud83d';
    expect(displayText(half, false)).toBe('Hi ');
  });
});

describe('tone heuristic', () => {
  it('stays neutral without signals', () => {
    expect(scoreTone('Here is the next step.').tone).toBe('neutral');
  });

  it('detects enthusiastic and playful tones', () => {
    expect(scoreTone('That is wonderful, I am so glad!').tone).toBe('enthusiastic');
    expect(scoreTone('Haha, fair point.').tone).toBe('playful');
  });

  it('never upgrades a careful sentence to happy', () => {
    expect(scoreTone('Great question! But please be careful here.').tone).toBe('concerned');
    expect(scoreTone("I'm sorry you went through that. That's hard!").tone).toBe('sad');
    expect(scoreTone('This is important, amazing as it sounds!').tone).toBe('serious');
  });
});

describe('tone hysteresis', () => {
  it('commits only at sentence ends with a margin, and holds a minimum time', () => {
    const h = new ToneHysteresis();
    expect(h.update({ tone: 'enthusiastic', confidence: 0.9 }, 0, false)).toBe('neutral');
    expect(h.update({ tone: 'enthusiastic', confidence: 0.9 }, 100, true)).toBe('enthusiastic');
    // Too soon to flip again.
    expect(h.update({ tone: 'concerned', confidence: 0.95 }, 600, true)).toBe('enthusiastic');
    // Weak candidates never win.
    expect(h.update({ tone: 'playful', confidence: 0.5 }, 5000, true)).toBe('enthusiastic');
    expect(h.update({ tone: 'concerned', confidence: 0.95 }, 5000, true)).toBe('concerned');
  });

  it('allows a dwell-based change inside a long clause', () => {
    const h = new ToneHysteresis();
    h.update({ tone: 'serious', confidence: 0.8 }, 0, false);
    expect(h.tone).toBe('neutral');
    expect(h.update({ tone: 'serious', confidence: 0.8 }, 2000, false)).toBe('serious');
  });
});

describe('caption state machine', () => {
  const run = (events: CaptionEvent[]) => events.reduce(captionReducer, initialCaptionSession).state;

  it('muted: streaming → pending → done → idle', () => {
    expect(run([{ type: 'start' }])).toBe('streaming');
    expect(run([{ type: 'start' }, { type: 'streamEnd' }])).toBe('pending');
    expect(run([{ type: 'start' }, { type: 'streamEnd' }, { type: 'read' }])).toBe('done');
    expect(run([{ type: 'start' }, { type: 'streamEnd' }, { type: 'read' }, { type: 'cleared' }])).toBe('idle');
  });

  it('speaking while streaming, then pending after audio ends', () => {
    expect(run([{ type: 'start' }, { type: 'speech', active: true }])).toBe('speaking');
    expect(run([{ type: 'start' }, { type: 'speech', active: true }, { type: 'streamEnd' }])).toBe('speaking');
    expect(run([{ type: 'start' }, { type: 'speech', active: true }, { type: 'speech', active: false }])).toBe('streaming');
    expect(run([{ type: 'start' }, { type: 'speech', active: true }, { type: 'streamEnd' }, { type: 'speech', active: false }])).toBe('pending');
  });

  it('interrupts and errors keep the text in pending', () => {
    const interrupted = [{ type: 'start' }, { type: 'interrupt' }].reduce(captionReducer as any, initialCaptionSession) as any;
    expect(interrupted.state).toBe('pending');
    expect(interrupted.interrupted).toBe(true);
    const failed = captionReducer(captionReducer(initialCaptionSession, { type: 'start' }), { type: 'streamError', message: 'x' });
    expect(failed.state).toBe('pending');
    expect(failed.error).toBe('x');
  });
});

describe('speech queue', () => {
  function engine() {
    const spoken: string[] = [];
    let finish: (() => void) | null = null;
    const e: SpeechEngine & { spoken: string[]; finish: () => void; stops: number } = {
      spoken,
      stops: 0,
      speak(text, cb) { spoken.push(text); finish = cb.onDone; },
      stop() { e.stops += 1; },
      finish: () => finish?.(),
    };
    return e;
  }

  it('speaks sentences in order and reports activity', () => {
    const e = engine();
    const activity: boolean[] = [];
    const q = new SpeechQueue(e, (a) => activity.push(a));
    q.enqueue('One.');
    q.enqueue('Two.');
    expect(e.spoken).toEqual(['One.']);
    e.finish();
    expect(e.spoken).toEqual(['One.', 'Two.']);
    e.finish();
    expect(activity).toEqual([true, false]);
  });

  it('stop clears the queue and ignores late callbacks', () => {
    const e = engine();
    const q = new SpeechQueue(e, () => undefined);
    q.enqueue('One.');
    q.enqueue('Two.');
    q.stop();
    e.finish();
    expect(e.spoken).toEqual(['One.']);
    expect(q.active).toBe(false);
  });
});
