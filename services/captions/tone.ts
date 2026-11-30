/**
 * On-device tone tags for optional avatar reactions. A tiny lexicon + punctuation scorer, no
 * network. Conservative: serious/concerned/sad always beat happy signals; mixed or weak → neutral.
 */
export type AvatarTone = 'neutral' | 'enthusiastic' | 'playful' | 'serious' | 'concerned' | 'sad';
export const AVATAR_TONES: readonly AvatarTone[] = ['neutral', 'enthusiastic', 'playful', 'serious', 'concerned', 'sad'];

export interface ToneScore {
  tone: AvatarTone;
  confidence: number;
}

const LEXICON: Record<Exclude<AvatarTone, 'neutral'>, RegExp[]> = {
  enthusiastic: [/\bwonderful\b/, /\bamazing\b/, /\bso glad\b/, /\bfantastic\b/, /\bcongrat/, /\bexcited\b/, /\blove (it|that)\b/, /\bawesome\b/, /\byes!/],
  playful: [/\bhaha+\b/, /\bheh\b/, /\blol\b/, /\bjust kidding\b/, /\bteas/, /😄|😂|😉|😜/],
  serious: [/\bimportant\b/, /\bhowever\b/, /\bmust\b/, /\bseriously\b/, /\brisk\b/, /\bwarning\b/],
  concerned: [/\bcareful\b/, /\bare you ok(ay)?\b/, /\bworried\b/, /\bconcern/, /\bsafe\b/, /\bif i have this wrong\b/, /\bcheck in\b/],
  sad: [/\bi'?m sorry (you|that|to)\b/, /\bthat'?s (hard|rough|painful)\b/, /\bheartbreak/, /\bgrief\b/, /\bmiss (you|them|her|him)\b/, /\bloss\b/],
};

const CAREFUL: AvatarTone[] = ['concerned', 'sad', 'serious'];

export function scoreTone(text: string): ToneScore {
  const sample = text.slice(-280).toLowerCase().replace(/[’]/g, "'");
  if (!sample.trim()) return { tone: 'neutral', confidence: 0 };
  const scores: Record<AvatarTone, number> = { neutral: 0, enthusiastic: 0, playful: 0, serious: 0, concerned: 0, sad: 0 };
  (Object.keys(LEXICON) as Exclude<AvatarTone, 'neutral'>[]).forEach((tone) => {
    scores[tone] = LEXICON[tone].filter((re) => re.test(sample)).length;
  });
  const bangs = (sample.match(/!/g) ?? []).length;
  if (bangs) {
    if (scores.playful) scores.playful += 0.5;
    else scores.enthusiastic += bangs > 1 ? 1 : 0.5;
  }
  if (/\.\.\.|…/.test(sample) && (scores.sad || scores.concerned)) {
    if (scores.sad >= scores.concerned) scores.sad += 0.5;
    else scores.concerned += 0.5;
  }
  const careful = CAREFUL.filter((tone) => scores[tone] > 0).sort((a, b) => scores[b] - scores[a]);
  if (careful.length) {
    // Never upgrade a careful sentence to a happy one.
    const tone = careful[0];
    const rival = careful[1] ? scores[careful[1]] : 0;
    if (rival && rival === scores[tone] && tone !== 'serious') return { tone: 'concerned', confidence: 0.6 };
    return { tone, confidence: Math.min(1, 0.45 + 0.25 * scores[tone]) };
  }
  const happy = (['enthusiastic', 'playful'] as AvatarTone[]).filter((tone) => scores[tone] > 0).sort((a, b) => scores[b] - scores[a]);
  if (!happy.length) return { tone: 'neutral', confidence: 0.5 };
  if (happy.length === 2 && scores.enthusiastic === scores.playful) return { tone: 'neutral', confidence: 0.4 };
  return { tone: happy[0], confidence: Math.min(1, 0.4 + 0.25 * scores[happy[0]]) };
}

export interface HysteresisOptions {
  minConfidence: number;
  margin: number;
  minHoldMs: number;
  dwellMs: number;
}

export const DEFAULT_HYSTERESIS: HysteresisOptions = { minConfidence: 0.6, margin: 0.2, minHoldMs: 1500, dwellMs: 1500 };

/** Commits a new tone only at a sentence boundary (or after a dwell), with a minimum hold. */
export class ToneHysteresis {
  private current: ToneScore = { tone: 'neutral', confidence: 0 };
  private changedAt = -Infinity;
  private candidateSince: number | null = null;
  private candidate: AvatarTone | null = null;

  constructor(private readonly options: HysteresisOptions = DEFAULT_HYSTERESIS) {}

  get tone() {
    return this.current.tone;
  }

  reset() {
    this.current = { tone: 'neutral', confidence: 0 };
    this.changedAt = -Infinity;
    this.candidate = null;
    this.candidateSince = null;
  }

  update(score: ToneScore, now: number, atSentenceEnd: boolean): AvatarTone {
    if (score.tone === this.current.tone) {
      this.current = { tone: score.tone, confidence: Math.max(this.current.confidence, score.confidence) };
      this.candidate = null;
      this.candidateSince = null;
      return this.current.tone;
    }
    // A finished sentence that does not support the current tone gives it no weight; mid-clause,
    // a newcomer must beat the current tone's confidence by the margin.
    const baseline = atSentenceEnd ? 0 : this.current.confidence;
    const leads = score.confidence >= this.options.minConfidence && score.confidence - baseline >= this.options.margin;
    const neutralFallback = score.tone === 'neutral' && atSentenceEnd;
    if (!leads && !neutralFallback) {
      this.candidate = null;
      this.candidateSince = null;
      return this.current.tone;
    }
    if (this.candidate !== score.tone) {
      this.candidate = score.tone;
      this.candidateSince = now;
    }
    const held = now - this.changedAt >= this.options.minHoldMs;
    const dwelled = this.candidateSince !== null && now - this.candidateSince >= this.options.dwellMs;
    if (held && (atSentenceEnd || dwelled)) {
      this.current = { tone: score.tone, confidence: neutralFallback && !leads ? 0 : score.confidence };
      this.changedAt = now;
      this.candidate = null;
      this.candidateSince = null;
    }
    return this.current.tone;
  }
}
