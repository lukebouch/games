// Counting bytes: how big a message is as sent, and as permessage-deflate would send it.
import zlib from 'node:zlib';
import { steppy } from '../../shared/delta.ts';
import { DEFLATE } from '../../shared/server/deflate.ts';

export const utf8 = (s: string) => Buffer.byteLength(s, 'utf8');

/** What the deflated numbers model, written into the results. */
export const DEFLATE_MODEL = `What goes over the socket, which main.ts compresses (ws permessage-deflate with context takeover): one raw-deflate stream per recipient (zlib level ${DEFLATE.level}, ${DEFLATE.windowBits}-bit window, memLevel ${DEFLATE.memLevel}, as shared/server/deflate.ts), Z_SYNC_FLUSH after every message, trailing 00 00 ff ff dropped. Every message is compressed. Payload only, no frame headers. Up, it is the browser that compresses, modelled as zlib's defaults (level 6, 15-bit window, memLevel 8).`;
/** zlib's own settings, as a browser compresses what it sends. */
export const BROWSER = { level: 6, windowBits: 15, memLevel: 8 } as const;

/**
 * One raw-deflate stream with context takeover, flushed after each message, as ws keeps one per socket.
 * Node only offers this asynchronously, so this drives zlib's handle by hand, the way zlib's own sync functions do, without closing it.
 */
export function deflater(how: zlib.ZlibOptions = DEFLATE) {
  const d = zlib.createDeflateRaw(how) as unknown as { _handle: { writeSync(...a: unknown[]): void }; _writeState: Uint32Array };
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

type Add = (field: string, bytes: number) => void;
const adder = (into: Map<string, number>): Add => (k, n) => { into.set(k, (into.get(k) ?? 0) + n); };
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** A list of objects, which is split one level deeper. */
const isList = (v: unknown): v is Record<string, unknown>[] => Array.isArray(v) && !!v.length && v.every(isObject);
const bytes = (v: unknown) => utf8(JSON.stringify(v ?? null));
/** Gives each member's bytes to `name.key`, and says how many the braces, commas and key names around them take. */
function members(o: Record<string, unknown>, name: string, add: Add) {
  const keys = Object.keys(o).filter(k => o[k] !== undefined);
  let around = 2 + Math.max(0, keys.length - 1);
  for (const k of keys) { around += utf8(JSON.stringify(k)) + 1; add(`${name}.${k}`, bytes(o[k])); }
  return around;
}
/** A list of objects: its members' bytes by key, and the rest in `name.[]`. */
function list(v: Record<string, unknown>[], name: string, add: Add) {
  let inner = 2 + v.length - 1;
  for (const x of v) inner += members(x, name, add);
  add(`${name}.[]`, inner);
}

/** A patch that moves an object's numbers by steps, [0, k1, …, kn] or [0, k1, …, kn, {…}] (shared/delta.ts). */
const isSteps = (q: unknown, was: unknown): q is unknown[] => Array.isArray(q) && q.length > 1 && q[0] === 0 && isObject(was);
/**
 * Gives each step's bytes to `name.key`, the key of the member of `was` it moves, and the patch at the end, if any, as
 * `members` would; and says how many the brackets, the 0, commas and what `members` says of the patch at the end take.
 */
function steps(q: unknown[], was: Record<string, unknown>, name: string, add: Add) {
  const last = q[q.length - 1], rest = isObject(last) ? last : null, n = q.length - (rest ? 2 : 1);
  let j = 0, around = 3 + n;
  for (const k of Object.keys(was)) if (steppy(was[k])) add(`${name}.${k}`, bytes(q[++j]));
  if (rest) around += 1 + members(rest, name, add);
  return around;
}

/**
 * Where the bytes of a JSON value go: `parts` gives each key's value its bytes, and `overhead` is the braces, commas and
 * key names around them, so that the two add up to the whole. A key whose value is a list of objects is split one level
 * deeper, as `key.sub`, with its brackets, commas, braces and inner key names in `key.[]`.
 */
export function fieldBytes(o: Record<string, unknown>, into: Map<string, number> = new Map(), prefix = ''): Map<string, number> {
  const add = adder(into), keys = Object.keys(o).filter(k => o[k] !== undefined);
  let overhead = 2 + Math.max(0, keys.length - 1); // {} and commas
  for (const k of keys) {
    const v = o[k], name = prefix + k;
    overhead += utf8(JSON.stringify(k)) + 1; // "key":
    if (isList(v)) list(v, name, add);
    else add(name, bytes(v));
  }
  add(prefix ? `${prefix.slice(0, -1)}.{}` : '{}', overhead);
  return into;
}

/**
 * The same for a patch (shared/delta.ts) of such a value, `now` being the value it made from `was`: each field gets the
 * bytes of its part of the patch. A list of objects that is patched item by item gives each item's patched members to
 * `key.sub`, and its indices and punctuation to `key.[]`. A number moved by a step is that number's field's.
 */
export function patchBytes(p: unknown, now: unknown, into: Map<string, number> = new Map(), prefix = '', was?: unknown): Map<string, number> {
  const add = adder(into), top = prefix ? `${prefix.slice(0, -1)}.{}` : '{}';
  if (Array.isArray(p) && p.length === 1 && isObject(p[0])) { add(top, 2); return fieldBytes(p[0], into, prefix); }
  if (isSteps(p, was)) {
    const last = p[p.length - 1], rest = isObject(last) ? last : null, n = p.length - (rest ? 2 : 1), o = was as Record<string, unknown>;
    let j = 0;
    for (const k of Object.keys(o)) if (steppy(o[k])) add(prefix + k, bytes(p[++j]));
    add(top, 3 + n + (rest ? 1 : 0));
    return rest ? patchBytes(rest, now, into, prefix, was) : into;
  }
  if (!isObject(p) || !isObject(now)) { add(top, bytes(p)); return into; }
  const keys = Object.keys(p);
  let overhead = 2 + Math.max(0, keys.length - 1);
  const before = isObject(was) ? was : {};
  for (const k of keys) {
    const q = p[k], name = prefix + k, v = now[k], old = before[k];
    overhead += utf8(JSON.stringify(k)) + 1;
    if (!isList(v)) add(name, bytes(q));
    else if (Array.isArray(q)) { add(`${name}.[]`, 2); list(v, name, add); } // the whole list, [[...]]
    else if (!isObject(q)) add(name, bytes(q));
    else {
      const at = Object.keys(q);
      let inner = 2 + Math.max(0, at.length - 1);
      for (const i of at) {
        const e = q[i];
        inner += utf8(JSON.stringify(i)) + 1;
        if (isObject(e)) inner += members(e, name, add);
        else if (Array.isArray(old) && isSteps(e, old[Number(i)])) inner += steps(e, old[Number(i)] as Record<string, unknown>, name, add);
        else if (Array.isArray(e) && e.length === 1 && isObject(e[0])) inner += 2 + members(e[0], name, add);
        else inner += bytes(e);
      }
      add(`${name}.[]`, inner);
    }
  }
  add(top, overhead);
  return into;
}
