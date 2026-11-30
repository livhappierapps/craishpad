/**
 * Sentence-queued text-to-speech. Captions never wait for audio: sentences are queued as they
 * complete in the stream and spoken one after another.
 */
export interface SpeechEngine {
  speak(text: string, callbacks: { onDone: () => void; onStopped: () => void; onError: () => void }): void;
  stop(): void;
}

export class SpeechQueue {
  private queue: string[] = [];
  private speaking = false;
  private generation = 0;

  constructor(
    private readonly engine: SpeechEngine,
    private readonly onActiveChange: (active: boolean) => void,
    private readonly onSentenceStart: (sentence: string) => void = () => undefined,
  ) {}

  get active() {
    return this.speaking || this.queue.length > 0;
  }

  enqueue(sentence: string) {
    const clean = sentence.trim();
    if (!clean) return;
    this.queue.push(clean);
    if (!this.speaking) this.next();
  }

  stop() {
    this.generation += 1;
    this.queue = [];
    const was = this.speaking;
    this.speaking = false;
    this.engine.stop();
    if (was) this.onActiveChange(false);
  }

  private next() {
    const sentence = this.queue.shift();
    if (sentence === undefined) {
      if (this.speaking) {
        this.speaking = false;
        this.onActiveChange(false);
      }
      return;
    }
    const generation = this.generation;
    if (!this.speaking) {
      this.speaking = true;
      this.onActiveChange(true);
    }
    this.onSentenceStart(sentence);
    const advance = () => {
      if (generation === this.generation) this.next();
    };
    this.engine.speak(sentence, { onDone: advance, onStopped: () => undefined, onError: advance });
  }
}
