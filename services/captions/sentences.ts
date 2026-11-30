/** Sentence chunking for TTS and screen-reader announcements. */
const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc', 'e.g', 'i.e', 'no', 'approx', 'fig', 'inc', 'ltd', 'co', 'mt', 'ave',
]);

/**
 * Find complete sentences in `text` starting at `from`. A sentence ends at . ! ? or … (plus
 * closing quotes/brackets) followed by whitespace, or at a line break. Abbreviations,
 * initials and decimals do not end a sentence. With `final`, the remainder is flushed too.
 */
export function takeSentences(text: string, from = 0, final = false): { sentences: string[]; next: number } {
  const sentences: string[] = [];
  let start = from;
  const re = /([.!?…]+["'”’)\]]*)(\s+)|(\n+)/g;
  re.lastIndex = from;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const end = match.index + (match[1] ? match[1].length : 0);
    if (match[1] && match[1].startsWith('.') && match[1].length === 1) {
      const before = text.slice(start, match.index);
      const word = (before.match(/([A-Za-z.]+)$/)?.[1] ?? '').toLowerCase();
      if (ABBREVIATIONS.has(word.replace(/\.$/, '')) || /^[a-z]$/i.test(word)) continue;
    }
    const sentence = text.slice(start, end).trim();
    if (sentence) sentences.push(sentence);
    start = match.index + match[0].length;
  }
  if (final) {
    const rest = text.slice(start).trim();
    if (rest) sentences.push(rest);
    start = text.length;
  }
  return { sentences, next: start };
}

/** Text safe to show while streaming: whole words only, never half a surrogate pair. */
export function displayText(raw: string, settled: boolean): string {
  if (settled) return raw;
  const boundary = Math.max(raw.lastIndexOf(' '), raw.lastIndexOf('\n'));
  let cut = boundary === -1 ? 0 : boundary + 1;
  if (/[\s.,!?;:…)]$/.test(raw)) cut = raw.length;
  const code = raw.charCodeAt(cut - 1);
  if (code >= 0xd800 && code <= 0xdbff) cut -= 1;
  return raw.slice(0, cut);
}
