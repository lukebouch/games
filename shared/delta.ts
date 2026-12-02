// A view sent once in full, and afterwards only what changed. The same on both sides: the room keeps a Tracker per thing it
// sends, and a browser rebuilds each view with `apply`.
//
// A patch is for a place whose old value both sides know:
// - a number, string, boolean or null: the new value;
// - [x]: the new value is x, whatever it is;
// - []: only as an object's member: that key is gone;
// - an object: the old value is an object or an array, and each member is a patch for that key or index. For an array an
//   index at or past the old length adds to the end, and "n" is the new length when it got shorter;
// - [0, k1, …, kn]: the old value is a list of n numbers, each with at most 3 decimals and less than 1e9 either way, and
//   each moved by its k, a whole number of thousandths: the new i-th is (Math.round(old_i * 1000) + k_i) / 1000, exactly
//   the number JSON would have given, since a whole number over 1000 is the double nearest that decimal.
// What both sides end up with is the value as JSON has it: JSON.parse(JSON.stringify(value)), key order included.
//
// What a Tracker takes: plain data, as kit/testing/contract.ts `sound()` asks of every view. That is null, booleans, strings,
// finite numbers, arrays, and objects whose prototype is Object.prototype or null, nested as deep as JSON allows. Also as
// JSON has them: NaN and the infinities (null), -0 (0), and undefined or functions (left out of an object, null in an
// array). Anything else may come out other than JSON would have it, and nothing is spent on noticing:
// - an object's members are what `for...in` finds, so an enumerable member it inherits is taken, which JSON leaves out;
// - a boxed number, string or boolean is taken as an object with no members;
// - toJSON and getters may be called more than once, when a place goes whole.
// views.test.ts holds every game to this, through the real Room.

/**
 * An object of a tracker's copy: its keys in order, and their values, read by place rather than by name, which is what makes
 * walking it quick. `q` is each key as JSON writes it, once it was needed. JSON writes the whole as the object it stands for.
 */
class Obj {
  keys: string[];
  vals: Snap[];
  q: (string | undefined)[];
  constructor(keys: string[], vals: Snap[], q: (string | undefined)[]) { this.keys = keys; this.vals = vals; this.q = q; }
  toJSON() {
    const o = {} as Record<string, Snap>;
    for (let i = 0; i < this.keys.length; i++) put(o, this.keys[i], this.vals[i]);
    return o;
  }
}
type Snap = null | boolean | number | string | Snap[] | Obj;
type Prim = null | boolean | number | string;

/** A member JSON leaves out. */
const OMIT = Symbol('omit');

// What the last diff or copy says, kept here rather than returned so that the walk allocates nothing it doesn't keep.
/** Roughly what the value at the place costs to send whole: a unit per leaf, key and pair of brackets. */
let cost = 0;
/** And what its patch costs. */
let pcost = 0;
/** What the copy holds at the place now: the old container, changed in place, or a new one. */
let fresh: Snap = null;

/** Sets a key, `__proto__` included, as JSON.parse would: as the object's own. */
function put(o: Record<string, unknown>, k: string, v: unknown) {
  if (k === '__proto__') Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
  else o[k] = v;
}
const isBox = (v: unknown): v is object => v !== null && typeof v === 'object';
const leaf = (v: Prim) => (typeof v === 'string' ? 1 + (v.length >> 3) : 1);
/** A number, string, boolean or null as JSON writes it, once in a template: a number as it is, which is quickest. */
const text = (v: Prim): string | number | boolean | null => (typeof v === 'string' ? JSON.stringify(v) : v);
const FRAC = Array.from({ length: 1000 }, (_, f) => (f ? String(f / 1000).slice(1) : ''));
/** A patch that sets a place to `v`, as JSON. */
const whole = (v: unknown) => (isBox(v) ? `[${JSON.stringify(v)}]` : `${text(v as Prim)}`);

/**
 * What JSON makes of a value it finds at `key`: toJSON called, numbers it can't write made null, -0 made 0, and OMIT for what
 * it leaves out.
 */
function json(v: unknown, key: string | number, called = false): unknown {
  switch (typeof v) {
    case 'number': return v - v === 0 ? v + 0 : null;
    case 'string': case 'boolean': return v;
    case 'object':
      if (v === null || called || Array.isArray(v) || typeof (v as { toJSON?: unknown }).toJSON !== 'function') return v;
      return json((v as { toJSON(k: string): unknown }).toJSON(String(key)), key, true);
    case 'bigint': throw new TypeError('Do not know how to serialize a BigInt');
    default: return OMIT;
  }
}
/** A container as it stands, or null for anything else: what the walks below hand to `diff`. Most are, as they are. */
const container = (v: unknown): object | null =>
  typeof v === 'object' && v !== null && (Array.isArray(v) || typeof (v as { toJSON?: unknown }).toJSON !== 'function') ? v : null;

/** A copy that shares nothing with `v`, which is already as JSON has it at its own level. Sets `cost`. */
function copy(v: unknown): Snap {
  if (!isBox(v)) { cost = leaf(v as Prim); return v as Prim; }
  let c = 1;
  if (Array.isArray(v)) {
    const out: Snap[] = new Array(v.length);
    for (let i = 0; i < v.length; i++) {
      const x = json(v[i], i);
      out[i] = copy(x === OMIT ? null : x);
      c += cost;
    }
    cost = c;
    return out;
  }
  const keys: string[] = [], vals: Snap[] = [];
  for (const k in v) {
    const x = json((v as Record<string, unknown>)[k], k);
    if (x === OMIT) continue;
    keys.push(k); vals.push(copy(x));
    c += 1 + cost;
  }
  cost = c;
  return new Obj(keys, vals, new Array(keys.length));
}

/**
 * Makes `old`, a container of the copy, into `x`, a container as JSON has it at its own level, and says how: the patch as
 * JSON, or undefined if nothing changed. Sets `fresh`, `cost` and `pcost`.
 */
function diff(old: Snap, x: object): string | undefined {
  if (Array.isArray(x)) { if (Array.isArray(old)) return diffList(old, x); }
  else if (old instanceof Obj) return diffObject(old, x as Record<string, unknown>);
  fresh = copy(x);
  pcost = cost + 1;
  return `[${JSON.stringify(x)}]`;
}

/** How many digits a whole number at least 0 has. */
function digits(a: number) {
  let d = 1;
  for (let p = 10; a >= p; p *= 10) d++;
  return d;
}
/** As many thousandths as a number has, if it has no more than 3 decimals and is less than 1e9 either way; else NaN. */
function milli(v: unknown): number {
  if (typeof v !== 'number') return NaN;
  const m = Math.round(v * 1000);
  return m / 1000 === v && m < 1e12 && m > -1e12 ? m : NaN;
}
/** How long JSON writes the number of `m` thousandths. */
function mlen(m: number) {
  const a = m < 0 ? -m : m, w = Math.floor(a / 1000);
  return (m < 0 ? 1 : 0) + digits(w) + FRAC[a - w * 1000].length;
}

/**
 * The rest of `flat` for a list as long as before, something in it changed, whose `c` is counted: if it is all numbers of
 * at most 3 decimals before and after, and saying how many thousandths each moved is shorter than either other way to
 * write it, that patch, with `old` made into `x`; else null, and nothing touched.
 */
function steps(old: Snap[], x: unknown[], c: number): string | null {
  const n = old.length;
  // How long each way is as text: [0,k,…], [[v,…]] and {"i":v,…}.
  let s = 3 + n, w = 3 + n, m = 1;
  for (let i = 0; i < n; i++) {
    const a = milli(old[i]), b = milli(x[i]);
    if (b !== b || a !== a) return null;
    const k = b - a, l = mlen(b);
    s += (k < 0 ? 1 + digits(-k) : digits(k));
    w += l;
    if (k !== 0) m += 4 + digits(i) + l;
  }
  if (s >= w || s >= m) return null;
  let p = '[0';
  for (let i = 0; i < n; i++) {
    const v = x[i] as number, o = old[i] as number;
    p += `,${Math.round(v * 1000) - Math.round(o * 1000)}`;
    old[i] = v + 0;
  }
  fresh = old; cost = c; pcost = (c + 1) * s / w;
  return p + ']';
}

/**
 * A list of numbers, strings and booleans, like a position, as one: how much changed is counted first, so that one most of
 * which changed is written once, whole, rather than item by item and then whole. Null if it holds anything else.
 */
function flat(old: Snap[], x: unknown[]): string | undefined | null {
  const was = old.length, now = x.length, both = was < now ? was : now;
  let c = 1, pc = 1;
  for (let i = 0; i < both; i++) {
    const v = x[i], o = old[i];
    if (v === o) { c += typeof v === 'string' ? 1 + (v.length >> 3) : 1; continue; }
    if (isBox(o) || (typeof v === 'object' && v !== null)) return null;
    const w = json(v, i);
    if (isBox(w)) return null;
    const l = leaf(w === OMIT ? null : w as Prim);
    c += l;
    if (w !== o && !(w === OMIT && o === null)) pc += 1 + l;
  }
  for (let i = was; i < now; i++) { const v = x[i]; if (typeof v === 'object' && v !== null) return null; c += 1; pc += 3; }
  if (now < was) pc += 2;
  else if (now === was) {
    if (pc === 1) { fresh = old; cost = c; return undefined; }
    const s = steps(old, x, c);
    if (s !== null) return s;
  }
  if (pc < c) return null;
  // Most of it changed: kept as it is now, and sent whole.
  for (let i = 0; i < now; i++) { const w = json(x[i], i); old[i] = w === OMIT ? null : w as Prim; }
  old.length = now;
  fresh = old; cost = c; pcost = c + 1;
  return `[${JSON.stringify(old)}]`;
}

function diffList(old: Snap[], x: unknown[]): string | undefined {
  const quick = flat(old, x);
  if (quick !== null) return quick;
  const was = old.length, now = x.length, both = was < now ? was : now;
  let patch: string | undefined, c = 1, pc = 1;
  for (let i = 0; i < both; i++) {
    let v = x[i];
    const o = old[i];
    // The same number, string or boolean: most of what there is.
    if (v === o) { c += typeof v === 'string' ? 1 + (v.length >> 3) : 1; continue; }
    let box = container(v);
    if (!box) {
      v = json(v, i);
      if (v === OMIT) v = null;
      box = isBox(v) ? v : null;
    }
    let p: string | number | boolean | null;
    if (box) {
      const d = diff(o, box);
      c += cost;
      if (d === undefined) continue;
      old[i] = fresh; p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += l;
      if (o === v) continue;
      old[i] = v as Prim; p = text(v as Prim);
      pc += 1 + l;
    }
    patch = patch === undefined ? `{"${i}":${p}` : `${patch},"${i}":${p}`;
  }
  for (let i = was; i < now; i++) {
    let v = json(x[i], i);
    if (v === OMIT) v = null;
    old.push(copy(v));
    const p = whole(v);
    patch = patch === undefined ? `{"${i}":${p}` : `${patch},"${i}":${p}`;
    c += cost; pc += 2 + cost;
  }
  if (now < was) { old.length = now; patch = patch === undefined ? `{"n":${now}` : `${patch},"n":${now}`; pc += 2; }
  fresh = old; cost = c;
  if (patch === undefined) return undefined;
  // Most of it changed, or little of anything: as cheap to send it all.
  if (pc >= c) { pcost = c + 1; return `[${JSON.stringify(x)}]`; }
  pcost = pc;
  return patch + '}';
}

function diffObject(old: Obj, x: Record<string, unknown>): string | undefined {
  const keys = old.keys, vals = old.vals, n = keys.length;
  let patch: string | undefined, c = 1, pc = 1, i = 0;
  for (const k in x) {
    // The same keys in the same order, as nearly always: anything else is left to `reshape`.
    if (i >= n || keys[i] !== k) return reshape(old, x, i, patch, c, pc);
    let v = x[k];
    const o = vals[i];
    if (v === o) { c += typeof v === 'string' ? 2 + (v.length >> 3) : 2; i++; continue; }
    // A number that changed, which is most of what does.
    if (typeof v === 'number' && v - v === 0) {
      vals[i] = v; c += 2; pc += 2;
      const name = old.q[i] ?? (old.q[i] = JSON.stringify(k) + ':');
      const m = Math.round(v * 1000);
      if (m / 1000 === v && m < 1e9 && m > -1e9) {
        const a = m < 0 ? -m : m, w = Math.floor(a / 1000);
        patch = patch === undefined ? `{${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}` : `${patch},${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`;
      } else patch = patch === undefined ? `{${name}${v}` : `${patch},${name}${v}`;
      i++;
      continue;
    }
    let box = container(v);
    if (!box) {
      v = json(v, k);
      if (v === OMIT) return reshape(old, x, i, patch, c, pc);
      box = isBox(v) ? v : null;
    }
    let p: string | number | boolean | null;
    if (box) {
      const d = diff(o, box);
      c += 1 + cost;
      if (d === undefined) { i++; continue; }
      vals[i] = fresh; p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += 1 + l;
      if (o === v) { i++; continue; }
      vals[i] = v as Prim; p = text(v as Prim);
      pc += 1 + l;
    }
    const name = old.q[i] ?? (old.q[i] = JSON.stringify(k) + ':');
    patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
    i++;
  }
  if (i < n) return reshape(old, x, i, patch, c, pc);
  fresh = old; cost = c;
  // Written member by member, an object is a little smaller than whole if every member changed, and the same to read.
  if (patch !== undefined && pc > c) { pcost = c + 1; return `[${JSON.stringify(x)}]`; }
  pcost = pc;
  return patch === undefined ? undefined : patch + '}';
}

/**
 * The rest of `diffObject` once its keys differ from before, from the `done`th, the ones before it having been the same and
 * already seen to: a key added, gone, or moved. A patch can't move keys, so then the object goes whole.
 */
function reshape(old: Obj, x: Record<string, unknown>, done: number, patch: string | undefined, c: number, pc: number): string | undefined {
  const keys = old.keys, vals = old.vals, q = old.q, n = keys.length;
  const nk = keys.slice(0, done), nv = vals.slice(0, done), nq = q.slice(0, done), kept = new Uint8Array(n);
  /** Where the last kept key was, and whether one was added yet. */
  let index: Map<string, number> | null = null, at = done, added = false, moved = false, skip = done;
  for (const k in x) {
    if (skip > 0) { skip--; continue; }
    const v = json(x[k], k);
    if (v === OMIT) continue;
    // Where it was, if it was, among those not matched before.
    let j: number;
    if (n - done > 16) {
      if (!index) { index = new Map(); for (let r = done; r < n; r++) index.set(keys[r], r); }
      j = index.get(k) ?? -1;
    } else j = keys.indexOf(k, done);
    nk.push(k);
    if (j < 0) {
      const name = JSON.stringify(k) + ':', p = whole(v);
      nv.push(copy(v)); nq.push(name);
      patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
      c += 1 + cost; pc += 2 + cost;
      added = true;
      continue;
    }
    kept[j] = 1;
    if (j < at || added) moved = true; else at = j + 1;
    const o = vals[j];
    let p: string | number | boolean | null;
    if (isBox(v)) {
      const d = diff(o, v);
      c += 1 + cost;
      nv.push(fresh); nq.push(q[j]);
      if (d === undefined) continue;
      p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += 1 + l;
      nv.push(v as Prim); nq.push(q[j]);
      if (o === v) continue;
      p = text(v as Prim);
      pc += 1 + l;
    }
    const name = nq[nq.length - 1] ?? (nq[nq.length - 1] = JSON.stringify(k) + ':');
    patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
  }
  // Those not seen again are gone.
  for (let r = done; r < n; r++) if (!kept[r]) {
    const name = q[r] ?? JSON.stringify(keys[r]) + ':';
    patch = patch === undefined ? `{${name}[]` : `${patch},${name}[]`;
    pc += 2;
  }
  old.keys = nk; old.vals = nv; old.q = nq;
  fresh = old; cost = c;
  if (moved || (patch !== undefined && pc > c)) { pcost = c + 1; return `[${JSON.stringify(x)}]`; }
  pcost = pc;
  return patch === undefined ? undefined : patch + '}';
}

/** Keeps a copy of the last value it was given, as JSON has it, and says what changed since. Holds nothing of the value itself. */
export class Tracker {
  private snap: Snap = null;
  private had = false;
  /** The last value, for JSON.stringify to write. Not to be changed. */
  get value(): unknown { return this.snap; }
  /**
   * Takes the next value, and gives the patch that makes the last into it, as JSON, or undefined if they are the same. The
   * first is a patch from nothing.
   */
  update(next: unknown): string | undefined {
    let v = json(next, '');
    if (v === OMIT) v = null;
    if (!this.had) { this.had = true; this.snap = copy(v); return whole(v); }
    if (!isBox(v)) { const same = this.snap === v; this.snap = v as Prim; return same ? undefined : `${text(v as Prim)}`; }
    const p = diff(this.snap, v);
    this.snap = fresh;
    return p;
  }
}

/** The own value of `o` at `k`, or undefined. Patches and views come from JSON.parse, so never hold undefined or functions. */
function own(o: object, k: string): unknown {
  const v = (o as Record<string, unknown>)[k];
  return v === undefined || typeof v === 'function' || (k === '__proto__' && !Object.hasOwn(o, k)) ? undefined : v;
}
/** The value a patch for a new place gives. */
function value(p: unknown): unknown {
  if (!isBox(p)) return p;
  if (!Array.isArray(p) || p.length !== 1) throw new Error('Not a value');
  return p[0];
}

/** The list a [0, k1, …, kn] patch makes of `base`. */
function moved(base: unknown, p: unknown[]): number[] {
  if (!Array.isArray(base) || base.length !== p.length - 1) throw new Error('Not a list to move');
  const out = new Array<number>(base.length);
  for (let i = 0; i < out.length; i++) {
    const k = p[i + 1], m = milli(base[i]) + (k as number);
    if (!Number.isInteger(k) || !(m < 1e12 && m > -1e12)) throw new Error('Not a number to move');
    out[i] = m / 1000;
  }
  return out;
}

/**
 * The value `patch` makes of `base`, as a new value: `base` and everything in it stay as they were, and what didn't change is
 * shared with it. Throws on a patch that doesn't fit `base`.
 */
export function apply(base: unknown, patch: unknown): unknown {
  if (Array.isArray(patch) && patch.length > 1 && patch[0] === 0) return moved(base, patch);
  if (!isBox(patch) || Array.isArray(patch)) return value(patch);
  if (Array.isArray(base)) {
    const p = patch as Record<string, unknown>, n = own(p, 'n'), was = base.length;
    if (n !== undefined && (typeof n !== 'number' || !(n >= 0 && n < was))) throw new Error('Bad length');
    const out = n === undefined ? base.slice() : base.slice(0, n as number);
    for (const k in p) {
      if (k === 'n') continue;
      const i = Number(k);
      if (i < was) out[i] = apply(base[i], p[k]);
      else if (i === out.length) out.push(value(p[k]));
      else throw new Error('Bad index');
    }
    return out;
  }
  if (!isBox(base)) throw new Error('Nothing to patch');
  const out = {} as Record<string, unknown>, p = patch as Record<string, unknown>;
  for (const k in base) {
    const q = own(p, k), v = (base as Record<string, unknown>)[k];
    if (q === undefined) put(out, k, v);
    else if (!(Array.isArray(q) && q.length === 0)) put(out, k, apply(v, q));
  }
  for (const k in p) if (!Object.hasOwn(base, k)) put(out, k, value(p[k]));
  return out;
}
