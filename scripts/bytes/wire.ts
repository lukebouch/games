// Counting bytes: how big a message is as sent, and as permessage-deflate would send it.
import zlib from 'node:zlib';

export const utf8 = (s: string) => Buffer.byteLength(s, 'utf8');

/** What the deflated numbers model, written into the results. */
export const DEFLATE_MODEL = 'ws permessage-deflate with context takeover: one raw-deflate stream per recipient (zlib level 6, 15-bit window, memLevel 8), Z_SYNC_FLUSH after every message, trailing 00 00 ff ff dropped. Every message is compressed (no 1 KiB threshold). Payload only, no frame headers.';

/**
 * One raw-deflate stream with context takeover, flushed after each message, as ws keeps one per socket.
 * Node only offers this asynchronously, so this drives zlib's handle by hand, the way zlib's own sync functions do, without closing it.
 */
export function deflater() {
  const d = zlib.createDeflateRaw() as unknown as { _handle: { writeSync(...a: unknown[]): void }; _writeState: Uint32Array };
  const out = Buffer.allocUnsafe(64 * 1024);
  /** The bytes this message adds to the stream. */
  return (s: string) => {
    const input = Buffer.from(s, 'utf8');
    let at = 0, left = input.length, total = 0;
    for (;;) {
      d._handle.writeSync(zlib.constants.Z_SYNC_FLUSH, input, at, left, out, 0, out.length);
      const [outLeft, inLeft] = d._writeState;
      total += out.length - outLeft;
      if (outLeft) break;
      at += left - inLeft; left = inLeft;
    }
    return total - 4;
  };
}

export const sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
export const mean = (l: readonly number[]) => (l.length ? sum(l) / l.length : 0);
/** The nearest-rank percentile. */
export function percentile(l: readonly number[], p: number) {
  if (!l.length) return 0;
  const s = [...l].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))];
}
export const median = (l: readonly number[]) => {
  const s = [...l].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
/** Rounded for the results file, so they read well and never differ in the last digit of a float. */
export const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Where the bytes of a JSON value go: `parts` gives each key's value its bytes, and `overhead` is the braces, commas and
 * key names around them, so that the two add up to the whole. A key whose value is a list of objects is split one level
 * deeper, as `key.sub`, with its brackets, commas, braces and inner key names in `key.[]`.
 */
export function fieldBytes(o: Record<string, unknown>, into: Map<string, number> = new Map(), prefix = ''): Map<string, number> {
  const add = (k: string, n: number) => into.set(k, (into.get(k) ?? 0) + n);
  const keys = Object.keys(o).filter(k => o[k] !== undefined);
  let overhead = 2 + Math.max(0, keys.length - 1); // {} and commas
  for (const k of keys) {
    const v = o[k], name = prefix + k;
    overhead += utf8(JSON.stringify(k)) + 1; // "key":
    if (Array.isArray(v) && v.length && v.every(x => x && typeof x === 'object' && !Array.isArray(x))) {
      let inner = 2 + v.length - 1; // [] and commas
      for (const x of v) {
        const sub = Object.keys(x).filter(s => (x as Record<string, unknown>)[s] !== undefined);
        inner += 2 + Math.max(0, sub.length - 1);
        for (const s of sub) {
          inner += utf8(JSON.stringify(s)) + 1;
          add(`${name}.${s}`, utf8(JSON.stringify((x as Record<string, unknown>)[s])));
        }
      }
      add(`${name}.[]`, inner);
    } else add(name, utf8(JSON.stringify(v ?? null)));
  }
  add(prefix ? `${prefix.slice(0, -1)}.{}` : '{}', overhead);
  return into;
}
