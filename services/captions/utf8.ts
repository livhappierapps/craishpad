/**
 * Streaming UTF-8 decoder that never splits a multi-byte character across chunks.
 * Hermes does not guarantee TextDecoder with `stream: true`, so this is self-contained.
 */
export class Utf8StreamDecoder {
  private carry: number[] = [];

  decode(chunk: Uint8Array, final = false): string {
    const bytes = this.carry.length ? [...this.carry, ...chunk] : Array.from(chunk);
    this.carry = [];
    let out = '';
    let i = 0;
    while (i < bytes.length) {
      const b0 = bytes[i];
      const need = b0 < 0x80 ? 1 : b0 >= 0xf0 ? 4 : b0 >= 0xe0 ? 3 : b0 >= 0xc0 ? 2 : 0;
      if (need === 0) { out += '\uFFFD'; i += 1; continue; }
      if (i + need > bytes.length) {
        if (final) out += '\uFFFD';
        else this.carry = bytes.slice(i);
        break;
      }
      let cp = need === 1 ? b0 : b0 & (0xff >> (need + 1));
      let valid = true;
      for (let k = 1; k < need; k += 1) {
        const b = bytes[i + k];
        if ((b & 0xc0) !== 0x80) { valid = false; break; }
        cp = (cp << 6) | (b & 0x3f);
      }
      if (!valid || cp > 0x10ffff) { out += '\uFFFD'; i += 1; continue; }
      out += String.fromCodePoint(cp);
      i += need;
    }
    return out;
  }
}
