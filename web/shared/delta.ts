// A view sent once in full, and afterwards only what changed. The same on both sides: the room keeps a Tracker per
// thing it
// sends, and a browser rebuilds each view with `apply`.
//
// A patch is for a place whose old value both sides know:
// - a number, string, boolean or null: the new value;
// - [x]: the new value is x, whatever it is;
// - []: only as an object's member: that key is gone;
// - an object: the old value is an object or an array, and each member is a patch for that key or index. For an array
// an
//   index at or past the old length adds to the end, and "n" is the new length when it got shorter;
// - [0, k1, …, kn]: the old value is a list of n numbers, each with at most 3 decimals and less than 1e9 either way,
// and
// each moved by its k, a whole number of thousandths: the new i-th is (Math.round(old_i * 1000) + k_i) / 1000, exactly
//   the number JSON would have given, since a whole number over 1000 is the double nearest that decimal;
// - [0, k1, …, kn] or [0, k1, …, kn, {…}]: the old value is an object, and its n members that are such numbers, in its
// order, each moved by its k as above, 0 if it didn't. The object at the end, if there is one, is then a patch for it
// as
//   above, for the rest: members that are anything else, come or go, or stop being such numbers (their k being 0).
// What both sides end up with is the value as JSON has it: JSON.parse(JSON.stringify(value)), key order included.
//
// What a Tracker takes: plain data, as kit/testing/contract.ts `sound()` asks of every view. That is null, booleans,
// strings,
// finite numbers, arrays, and objects whose prototype is Object.prototype or null, nested as deep as JSON allows. Also
// as
// JSON has them: NaN and the infinities (null), -0 (0), and undefined or functions (left out of an object, null in an
// array). Anything else may come out other than JSON would have it, and nothing is spent on noticing:
// - an object's members are what `for...in` finds, so an enumerable member it inherits is taken, which JSON leaves out;
// - a boxed number, string or boolean is taken as an object with no members;
// - toJSON and getters may be called more than once, when a place goes whole.
// views.test.ts holds every game to this, through the real Room.

/**
 * An object of a tracker's copy: its keys in order, and their values, read by place rather than by name, which is what
 * makes
 * walking it quick. `q` is each key as JSON writes it, once it was needed. JSON writes the whole as the object it
 * stands for.
 */
class Obj {
  keys: string[];
  vals: Snap[];
  q: (string | undefined)[];
  /** Which of its values move by steps (see `steppy`), as 1 or 0, once it was needed. */
  sm: number[] | undefined;
  /** Whether it last went as steps. */
  st = false;
  constructor(keys: string[], vals: Snap[], q: (string | undefined)[]) {
    this.keys = keys;
    this.vals = vals;
    this.q = q;
  }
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
  if (k === '__proto__')
    Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
  else o[k] = v;
}
const isBox = (v: unknown): v is object => v !== null && typeof v === 'object';
const leaf = (v: Prim) => (typeof v === 'string' ? 1 + (v.length >> 3) : 1);
/** A number, string, boolean or null as JSON writes it, once in a template: a number as it is, which is quickest. */
const text = (v: Prim): string | number | boolean | null => (typeof v === 'string' ? JSON.stringify(v) : v);
const FRAC = /* @__PURE__ */ Array.from({ length: 1000 }, (_, f) => (f ? String(f / 1000).slice(1) : ''));
/** A patch that sets a place to `v`, as JSON. */
const whole = (v: unknown) => (isBox(v) ? `[${JSON.stringify(v)}]` : `${text(v as Prim)}`);

/**
 * What JSON makes of a value it finds at `key`: toJSON called, numbers it can't write made null, -0 made 0, and OMIT
 * for what
 * it leaves out.
 */
function json(v: unknown, key: string | number, called = false): unknown {
  switch (typeof v) {
    case 'number':
      return v - v === 0 ? v + 0 : null;
    case 'string':
    case 'boolean':
      return v;
    case 'object':
      if (v === null || called || Array.isArray(v) || typeof (v as { toJSON?: unknown }).toJSON !== 'function')
        return v;
      return json((v as { toJSON(k: string): unknown }).toJSON(String(key)), key, true);
    case 'bigint':
      throw new TypeError('Do not know how to serialize a BigInt');
    default:
      return OMIT;
  }
}
/** A container as it stands, or null for anything else: what the walks below hand to `diff`. Most are, as they are. */
const container = (v: unknown): object | null =>
  typeof v === 'object' && v !== null && (Array.isArray(v) || typeof (v as { toJSON?: unknown }).toJSON !== 'function')
    ? v
    : null;

/** Opt-in marker for immutable view objects/arrays that are never mutated in place after creation. */
const FIXED = new WeakSet<object>();
const SRC = new WeakMap<object, { x: object; cost: number }>();
/** Marks `x` as immutable so `Tracker` can skip diffing it in O(1) whenever the same reference appears again. */
export function fixed<T extends object>(x: T): T {
  FIXED.add(x);
  return x;
}

/** A copy that shares nothing with `v`, which is already as JSON has it at its own level. Sets `cost`. */
function copy(v: unknown): Snap {
  if (!isBox(v)) {
    cost = leaf(v as Prim);
    return v as Prim;
  }
  let c = 1;
  if (Array.isArray(v)) {
    const out: Snap[] = new Array(v.length);
    for (let i = 0; i < v.length; i++) {
      const x = json(v[i], i);
      out[i] = copy(x === OMIT ? null : x);
      c += cost;
    }
    cost = c;
    if (FIXED.has(v)) SRC.set(out, { x: v, cost: c });
    return out;
  }
  const keys: string[] = [];
  const vals: Snap[] = [];
  for (const k in v) {
    const x = json((v as Record<string, unknown>)[k], k);
    if (x === OMIT) continue;
    keys.push(k);
    vals.push(copy(x));
    c += 1 + cost;
  }
  cost = c;
  const out = new Obj(keys, vals, new Array(keys.length));
  if (FIXED.has(v)) SRC.set(out, { x: v, cost: c });
  return out;
}

/**
 * Makes `old`, a container of the copy, into `x`, a container as JSON has it at its own level, and says how: the patch
 * as
 * JSON, or undefined if nothing changed. Sets `fresh`, `cost` and `pcost`.
 */
function diff(old: Snap, x: object): string | undefined {
  const isFixed = FIXED.has(x);
  if (isFixed && isBox(old)) {
    const s = SRC.get(old);
    if (s && s.x === x) {
      fresh = old;
      cost = s.cost;
      return undefined;
    }
  }
  let res: string | undefined;
  if (Array.isArray(x)) {
    if (Array.isArray(old)) {
      res = diffList(old, x);
      if (isFixed && isBox(fresh)) SRC.set(fresh, { x, cost });
      return res;
    }
  } else if (old instanceof Obj) {
    res = diffObject(old, x as Record<string, unknown>);
    if (isFixed && isBox(fresh)) SRC.set(fresh, { x, cost });
    return res;
  }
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
  const a = m < 0 ? -m : m;
  const w = Math.floor(a / 1000);
  return (m < 0 ? 1 : 0) + wide(w) + FL[a - w * 1000];
}
/** How many digits a whole number at least 0 has, by table when it can. */
const wide = (a: number) => (a < 1000 ? WIDE[a] : digits(a));
/**
 * How long JSON writes the numbers of `old` from `lo` to `hi` that `x` has as they were, or NaN if one of them isn't a
 * number
 * of at most 3 decimals.
 */
function kept(old: Snap[], x: unknown[], lo: number, hi: number): number {
  let w = 0;
  for (let i = lo; i < hi; i++) {
    if (x[i] === old[i]) {
      const a = milli(old[i]);
      if (a !== a) return NaN;
      w += mlen(a);
    }
  }
  return w;
}
/** Where `changed` found its list changed, in order, so that it needn't walk it again to write those. */
const CH: number[] = [];

/**
 * A list of numbers, strings and booleans, like a position, as one, in one walk; null if it holds anything else.
 * Written
 * whole if most of it changed, as cheap and quicker to read; else member by member, as `diffList` would. But as long as
 * before and all numbers of at most 3 decimals before and after, as how many thousandths each moved, [0, k1, …, kn], if
 * that
 * is shorter than either.
 */
function flat(old: Snap[], x: unknown[]): string | undefined | null {
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  // Most lists, short ones, didn't change at all: that much is seen to here, small enough to be part of its caller.
  let c = 1;
  let i = 0;
  for (; i < both; i++) {
    const v = x[i];
    if (v !== old[i]) break;
    c += typeof v === 'string' ? 1 + (v.length >> 3) : 1;
  }
  if (i === now && was === now) {
    fresh = old;
    cost = c;
    return undefined;
  }
  // As quick to say no to a list of lists or objects.
  if (i < both && (isBox(old[i]) || (typeof x[i] === 'object' && x[i] !== null))) return null;
  return changed(old, x, i, c);
}

/** The rest of `flat`, from `from`, the first place that may have changed, `c` counted up to it. */
function changed(old: Snap[], x: unknown[], from: number, c: number): string | undefined | null {
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  let pc = 1;
  let ch = 0;
  // While it can still go as steps, how long each way is as text so far: [0,k,…], s, [[v,…]], w, and {"i":v,…}, m; the
  // steps but the zeros at their end, ks, and how many those are, z. Whether a number that didn't change moves by steps
  // is
  // seen to only while steps are shorter than member by member so far, and else left, from `lo` to `hi`, until they
  // are,
  // so that for a change or two in a long list, which go member by member, next to nothing is spent on it.
  let st = was === now;
  let s = 3 + 2 * from;
  let w = 3 + now;
  let m = 1;
  let ks = '';
  let z = from;
  let lo = 0;
  let hi = from;
  for (let i = from; i < both; i++) {
    const v = x[i];
    const o = old[i];
    if (v === o) {
      c += typeof v === 'string' ? 1 + (v.length >> 3) : 1;
      if (!st) continue;
      if (typeof v !== 'number') {
        st = false;
        continue;
      }
      s += 2;
      z++;
      if (s >= m) {
        if (lo === hi) lo = i;
        hi = i + 1;
        continue;
      }
      const l = kept(old, x, lo === hi ? i : lo, i + 1);
      lo = hi = 0;
      if (l === l) w += l;
      else st = false;
      continue;
    }
    if (isBox(o) || (typeof v === 'object' && v !== null)) return null;
    const j = json(v, i);
    const l = leaf(j === OMIT ? null : (j as Prim));
    c += l;
    if (j !== o && !(j === OMIT && o === null)) {
      pc += 1 + l;
      CH[ch++] = i;
    }
    if (!st) continue;
    const b = milli(v);
    const a = milli(o);
    if (b !== b || a !== a) {
      st = false;
      continue;
    }
    const k = b - a;
    const bl = mlen(b);
    w += bl;
    if (k === 0) {
      s += 2;
      z++;
      continue;
    }
    s += k < 0 ? 2 + wide(-k) : 1 + wide(k);
    m += 4 + wide(i) + bl;
    ks = z === 0 ? ks + step(k) : ks + zeros(z) + step(k);
    z = 0;
  }
  let more = 0;
  for (let i = was; i < now; i++) {
    const v = x[i];
    if (typeof v === 'object' && v !== null) return null;
    c += 1;
    pc += 3;
    if (typeof v === 'string') more += v.length >> 3;
  }
  if (now < was) pc += 2;
  else if (now === was) {
    if (pc === 1) {
      fresh = old;
      cost = c;
      return undefined;
    }
    if (st && s < m && lo < hi) {
      const l = kept(old, x, lo, hi);
      if (l === l) w += l;
      else st = false;
    }
    if (st && s < m && s < w) {
      for (let r = 0; r < ch; r++) old[CH[r]] = (x[CH[r]] as number) + 0;
      fresh = old;
      cost = c;
      pcost = ((c + 1) * s) / w;
      return `[0${ks}${zeros(z)}]`;
    }
  }
  fresh = old;
  if (pc < c) {
    // Member by member, as `diffList` writes it, and costs it: there a string added counts as long as it is.
    let p = '';
    for (let r = 0; r < ch; r++) {
      const i = CH[r];
      const j = json(x[i], i);
      const v = j === OMIT ? null : (j as Prim);
      old[i] = v;
      p += `,"${i}":${text(v)}`;
    }
    for (let i = was; i < now; i++) {
      const j = json(x[i], i);
      const v = j === OMIT ? null : (j as Prim);
      old.push(v);
      p += `,"${i}":${text(v)}`;
    }
    if (now < was) {
      old.length = now;
      p += `,"n":${now}`;
    }
    cost = c + more;
    pcost = pc + more;
    return `{${p.slice(1)}}`;
  }
  // Most of it changed: kept as it is now, and sent whole.
  for (let i = 0; i < now; i++) {
    const j = json(x[i], i);
    old[i] = j === OMIT ? null : (j as Prim);
  }
  old.length = now;
  cost = c;
  pcost = c + 1;
  return `[${JSON.stringify(old)}]`;
}

function diffList(old: Snap[], x: unknown[]): string | undefined {
  const quick = flat(old, x);
  if (quick !== null) return quick;
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  let patch: string | undefined;
  let c = 1;
  let pc = 1;
  for (let i = 0; i < both; i++) {
    let v = x[i];
    const o = old[i];
    // The same number, string or boolean: most of what there is.
    if (v === o) {
      c += typeof v === 'string' ? 1 + (v.length >> 3) : 1;
      continue;
    }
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
      old[i] = fresh;
      p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += l;
      if (o === v) continue;
      old[i] = v as Prim;
      p = text(v as Prim);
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
    c += cost;
    pc += 2 + cost;
  }
  if (now < was) {
    old.length = now;
    patch = patch === undefined ? `{"n":${now}` : `${patch},"n":${now}`;
    pc += 2;
  }
  fresh = old;
  cost = c;
  if (patch === undefined) return undefined;
  // Most of it changed, or little of anything: as cheap to send it all.
  if (pc >= c) {
    pcost = c + 1;
    return `[${JSON.stringify(x)}]`;
  }
  pcost = pc;
  return patch + '}';
}

// An object whose numbers moved can go as how many thousandths each did, [0, k1, …, kn, {…}], with no names. The walks
// below
// write the steps as they go, `ks`, but for the zeros at their end, `z`, and the patch member by member, `patch`, as
// before;
// but for an object that last went as steps (`Obj.st`), they leave out of `patch` the members that moved by a step, and
// keep
// them aside, so that it is the rest of the patch, and the patch member by member is written only if that is shorter
// after
// all. Otherwise, from the first member that moved by a step, they write the rest too, `rest`. Each way, what isn't
// used is
// as little as can be:
// - `ml`: how long the members kept aside are written member by member, a comma each included;
// - from `base` to `rtop` in RI, RM and RL, in order: which member it is, how many thousandths it has now, and how far
// into
//   `patch` it goes. A stack, each object's above those it is in, so that a walk allocates nothing for it.
const RI: number[] = [];
const RM: number[] = [];
const RL: number[] = [];
let rtop = 0;
/** Whether a value is a number of at most 3 decimals and less than 1e9 either way: whether it moves by steps. */
export function steppy(v: unknown) {
  const m = milli(v);
  return m === m;
}
/** Which of these values move by steps, as 1 or 0. */
function mask(vals: Snap[]) {
  const sm: number[] = new Array(vals.length);
  for (let i = 0; i < vals.length; i++) sm[i] = steppy(vals[i]) ? 1 : 0;
  return sm;
}
// Tables only a Tracker uses, marked so that a browser, which only applies patches, isn't sent them.
/** ",k" for a step k from -999 to 999, and ",0" over and over, written once. */
const STEP = /* @__PURE__ */ Array.from({ length: 1999 }, (_, i) => `,${i - 999}`);
const ZEROS = /* @__PURE__ */ Array.from({ length: 33 }, (_, i) => ',0'.repeat(i));
const step = (s: number) => (s > -1000 && s < 1000 ? STEP[s + 999] : `,${s}`);
const zeros = (z: number) => (z < 33 ? ZEROS[z] : ',0'.repeat(z));
/** How long a whole number at least 0 below 1000 is, and each 3 decimals. */
const WIDE = /* @__PURE__ */ Uint8Array.from({ length: 1000 }, (_, i) => String(i).length);
const FL = /* @__PURE__ */ Uint8Array.from(FRAC, f => f.length);

function diffObject(old: Obj, x: Record<string, unknown>): string | undefined {
  const keys = old.keys;
  const vals = old.vals;
  const n = keys.length;
  const sm = old.sm ?? (old.sm = mask(vals));
  const aside = old.st;
  const base = rtop;
  let patch: string | undefined;
  let rest: string | undefined;
  let ks = '';
  let stepped = false;
  let both = false;
  let c = 1;
  let pc = 1;
  let i = 0;
  let z = 0;
  let ml = 0;
  for (const k in x) {
    // The same keys in the same order, as nearly always: anything else is left to `reshape`.
    if (i >= n || keys[i] !== k) return reshape(old, x, i, patch, rest, ks, stepped, both, z, ml, base, c, pc);
    let v = x[k];
    const o = vals[i];
    if (v === o) {
      c += typeof v === 'string' ? 2 + (v.length >> 3) : 2;
      z += sm[i];
      i++;
      continue;
    }
    // A number that changed, which is most of what does.
    if (typeof v === 'number' && v - v === 0) {
      vals[i] = v;
      c += 2;
      pc += 2;
      const name = old.q[i] ?? (old.q[i] = JSON.stringify(k) + ':');
      const m = Math.round(v * 1000);
      if (m / 1000 === v && m < 1e12 && m > -1e12) {
        const a = m < 0 ? -m : m;
        const w = Math.floor(a / 1000);
        if (sm[i] === 1) {
          // It moves by a step.
          ks =
            z === 0
              ? ks + step(m - Math.round((o as number) * 1000))
              : ks + zeros(z) + step(m - Math.round((o as number) * 1000));
          z = 0;
          stepped = true;
          if (aside) {
            ml += (m < 0 ? 2 : 1) + name.length + (w < 1000 ? WIDE[w] : digits(w)) + FL[a - w * 1000];
            RI[rtop] = i;
            RM[rtop] = m;
            RL[rtop++] = patch === undefined ? 1 : patch.length;
          } else {
            if (!both) {
              both = true;
              rest = patch;
            }
            patch =
              patch === undefined
                ? `{${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`
                : `${patch},${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`;
          }
          i++;
          continue;
        }
        sm[i] = 1;
        patch =
          patch === undefined
            ? `{${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`
            : `${patch},${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`;
        if (both)
          rest =
            rest === undefined
              ? `{${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`
              : `${rest},${name}${m < 0 ? '-' : ''}${w}${FRAC[a - w * 1000]}`;
      } else {
        if (sm[i] === 1) {
          z++;
          sm[i] = 0;
        }
        patch = patch === undefined ? `{${name}${v}` : `${patch},${name}${v}`;
        if (both) rest = rest === undefined ? `{${name}${v}` : `${rest},${name}${v}`;
      }
      i++;
      continue;
    }
    let box = container(v);
    if (!box) {
      v = json(v, k);
      if (v === OMIT) return reshape(old, x, i, patch, rest, ks, stepped, both, z, ml, base, c, pc);
      box = isBox(v) ? v : null;
    }
    let p: string | number | boolean | null;
    if (box) {
      const d = diff(o, box);
      c += 1 + cost;
      if (d === undefined) {
        i++;
        continue;
      }
      vals[i] = fresh;
      p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += 1 + l;
      if (o === v) {
        z += sm[i];
        i++;
        continue;
      }
      vals[i] = v as Prim;
      p = text(v as Prim);
      pc += 1 + l;
    }
    // Written by name, a zero step if it was a number that could have moved by one; and it may be one now, from toJSON.
    z += sm[i];
    sm[i] = box === null && steppy(v) ? 1 : 0;
    const name = old.q[i] ?? (old.q[i] = JSON.stringify(k) + ':');
    patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
    if (both) rest = rest === undefined ? `{${name}${p}` : `${rest},${name}${p}`;
    i++;
  }
  if (i < n) return reshape(old, x, i, patch, rest, ks, stepped, both, z, ml, base, c, pc);
  fresh = old;
  cost = c;
  if (stepped) return choose(old, old.q, x, patch, rest, ks, z, ml, base, c, pc);
  // Written member by member, an object is a little smaller than whole if every member changed, and the same to read.
  if (patch !== undefined && pc > c) {
    pcost = c + 1;
    return `[${JSON.stringify(x)}]`;
  }
  pcost = pc;
  return patch === undefined ? undefined : patch + '}';
}

/**
 * The patch for an object once walked, some member of which moved by a step: as steps, if that is shorter than member
 * by
 * member or whole, as it would have gone otherwise. `q` is its names before. Sets `pcost` and `old.st`, and gives back
 * the
 * stack.
 */
function choose(
  old: Obj,
  q: (string | undefined)[],
  x: object,
  patch: string | undefined,
  rest: string | undefined,
  ks: string,
  z: number,
  ml: number,
  base: number,
  c: number,
  pc: number,
): string {
  const whole = pc > c ? `[${JSON.stringify(x)}]` : undefined;
  const aside = old.st;
  if (aside) rest = patch;
  // As steps: "[0", the steps, the rest and "]".
  const s = 3 + ks.length + 2 * z + (rest === undefined ? 0 : rest.length + 2);
  const than =
    whole !== undefined ? whole.length : aside ? (patch === undefined ? 1 : patch.length + 1) + ml : patch!.length + 1;
  old.st = s < than;
  if (s < than) {
    rtop = base;
    pcost = ((whole === undefined ? pc : c + 1) * s) / than;
    return `[0${ks}${zeros(z)}${rest === undefined ? '' : `,${rest}}`}]`;
  }
  pcost = whole === undefined ? pc : c + 1;
  if (whole !== undefined || !aside) {
    rtop = base;
    return whole ?? patch! + '}';
  }
  // Member by member after all: the rest, with those kept aside in their places.
  let p = '{';
  let at = 1;
  let some = false;
  for (let r = base; r < rtop; r++) {
    const to = RL[r];
    const m = RM[r];
    const b = m < 0 ? -m : m;
    const w = Math.floor(b / 1000);
    if (to > at) {
      p += some && at === 1 ? `,${patch!.slice(at, to)}` : patch!.slice(at, to);
      some = true;
      at = to;
    }
    p += `${some ? ',' : ''}${q[RI[r]]}${m < 0 ? '-' : ''}${w}${FRAC[b - w * 1000]}`;
    some = true;
  }
  if (patch !== undefined && patch.length > at) p += at === 1 ? `,${patch.slice(1)}` : patch.slice(at);
  rtop = base;
  return p + '}';
}

/**
 * The rest of `diffObject` once its keys differ from before, from the `done`th, the ones before it having been the same
 * and
 * already seen to: a key added, gone, or moved. A patch can't move keys, so then the object goes whole.
 */
function reshape(
  old: Obj,
  x: Record<string, unknown>,
  done: number,
  patch: string | undefined,
  rest: string | undefined,
  ks: string,
  stepped: boolean,
  both: boolean,
  z: number,
  ml: number,
  base: number,
  c: number,
  pc: number,
): string | undefined {
  const keys = old.keys;
  const vals = old.vals;
  const q = old.q;
  const sm = old.sm!;
  const n = keys.length;
  const aside = old.st;
  const nk = keys.slice(0, done);
  const nv = vals.slice(0, done);
  const nq = q.slice(0, done);
  const nm = sm.slice(0, done);
  const kept = new Uint8Array(n);
  /** Where the last kept key was, and whether one was added yet. */
  let index: Map<string, number> | null = null;
  let at = done;
  let added = false;
  let moved = false;
  let skip = done;
  for (const k in x) {
    if (skip > 0) {
      skip--;
      continue;
    }
    const v = json(x[k], k);
    if (v === OMIT) continue;
    // Where it was, if it was, among those not matched before.
    let j: number;
    if (n - done > 16) {
      if (!index) {
        index = new Map();
        for (let r = done; r < n; r++) index.set(keys[r], r);
      }
      j = index.get(k) ?? -1;
    } else {
      j = keys.indexOf(k, done);
    }
    nk.push(k);
    if (j < 0) {
      const name = JSON.stringify(k) + ':';
      const p = whole(v);
      nv.push(copy(v));
      nq.push(name);
      nm.push(steppy(v) ? 1 : 0);
      patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
      if (both) rest = rest === undefined ? `{${name}${p}` : `${rest},${name}${p}`;
      c += 1 + cost;
      pc += 2 + cost;
      added = true;
      continue;
    }
    kept[j] = 1;
    if (j < at || added) {
      moved = true;
    } else {
      for (let r = at; r < j; r++) z += sm[r];
      at = j + 1;
    } // those passed over are gone
    const o = vals[j];
    let p: string | number | boolean | null;
    if (isBox(v)) {
      const d = diff(o, v);
      c += 1 + cost;
      nv.push(fresh);
      nq.push(q[j]);
      nm.push(0);
      z += sm[j];
      if (d === undefined) continue;
      p = d;
      pc += 1 + pcost;
    } else {
      const l = leaf(v as Prim);
      c += 1 + l;
      nv.push(v as Prim);
      nq.push(q[j]);
      if (o === v) {
        nm.push(sm[j]);
        z += sm[j];
        continue;
      }
      p = text(v as Prim);
      pc += 1 + l;
      const now = steppy(v);
      nm.push(now ? 1 : 0);
      if (now && sm[j] === 1) {
        // It moves by a step.
        const m = Math.round((v as number) * 1000);
        const name = q[j] ?? (q[j] = JSON.stringify(k) + ':');
        nq[nq.length - 1] = name;
        ks = ks + zeros(z) + step(m - Math.round((o as number) * 1000));
        z = 0;
        stepped = true;
        if (aside) {
          const b = m < 0 ? -m : m;
          const w = Math.floor(b / 1000);
          ml += (m < 0 ? 2 : 1) + name.length + (w < 1000 ? WIDE[w] : digits(w)) + FL[b - w * 1000];
          RI[rtop] = j;
          RM[rtop] = m;
          RL[rtop++] = patch === undefined ? 1 : patch.length;
        } else {
          if (!both) {
            both = true;
            rest = patch;
          }
          patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
        }
        continue;
      }
      z += sm[j];
    }
    const name = nq[nq.length - 1] ?? (nq[nq.length - 1] = JSON.stringify(k) + ':');
    patch = patch === undefined ? `{${name}${p}` : `${patch},${name}${p}`;
    if (both) rest = rest === undefined ? `{${name}${p}` : `${rest},${name}${p}`;
  }
  // Those not seen again are gone.
  for (let r = done; r < n; r++) {
    if (!kept[r]) {
      const name = q[r] ?? JSON.stringify(keys[r]) + ':';
      patch = patch === undefined ? `{${name}[]` : `${patch},${name}[]`;
      if (both) rest = rest === undefined ? `{${name}[]` : `${rest},${name}[]`;
      pc += 2;
    }
  }
  for (let r = at; r < n; r++) z += sm[r];
  old.keys = nk;
  old.vals = nv;
  old.q = nq;
  old.sm = nm;
  fresh = old;
  cost = c;
  if (moved || (!stepped && patch !== undefined && pc > c)) {
    rtop = base;
    pcost = c + 1;
    return `[${JSON.stringify(x)}]`;
  }
  if (stepped) return choose(old, q, x, patch, rest, ks, z, ml, base, c, pc);
  pcost = pc;
  return patch === undefined ? undefined : patch + '}';
}

/**
 * Keeps a copy of the last value it was given, as JSON has it, and says what changed since. Holds nothing of the value
 * itself.
 */
export class Tracker {
  private snap: Snap = null;
  private had = false;
  /** The last value, for JSON.stringify to write. Not to be changed. */
  get value(): unknown {
    return this.snap;
  }
  /**
   * Takes the next value, and gives the patch that makes the last into it, as JSON, or undefined if they are the same.
   * The
   * first is a patch from nothing.
   */
  update(next: unknown): string | undefined {
    let v = json(next, '');
    if (v === OMIT) v = null;
    rtop = 0;
    if (!this.had) {
      this.had = true;
      this.snap = copy(v);
      return whole(v);
    }
    if (!isBox(v)) {
      const same = this.snap === v;
      this.snap = v as Prim;
      return same ? undefined : `${text(v as Prim)}`;
    }
    const p = diff(this.snap, v);
    this.snap = fresh;
    return p;
  }
}

/**
 * The own value of `o` at `k`, or undefined. Patches and views come from JSON.parse, so never hold undefined or
 * functions.
 */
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
    const k = p[i + 1];
    const m = milli(base[i]) + (k as number);
    if (!Number.isInteger(k) || !(m < 1e12 && m > -1e12)) throw new Error('Not a number to move');
    out[i] = m / 1000;
  }
  return out;
}

/** The object a [0, k1, …, kn] or [0, k1, …, kn, {…}] patch makes of `base`. */
function stepped(base: unknown, p: unknown[]): Record<string, unknown> {
  if (!isBox(base) || Array.isArray(base)) throw new Error('Not an object to move');
  const last = p[p.length - 1];
  const rest = isBox(last) && !Array.isArray(last) ? (last as Record<string, unknown>) : null;
  const n = p.length - (rest ? 2 : 1);
  const out = {} as Record<string, unknown>;
  let j = 0;
  for (const k in base) {
    let v = (base as Record<string, unknown>)[k];
    const a = milli(v);
    if (a === a) {
      const s = p[++j];
      const m = a + (s as number);
      if (j > n || !Number.isInteger(s) || !(m < 1e12 && m > -1e12)) throw new Error('Not a number to move');
      v = m / 1000;
    }
    const q = rest === null ? undefined : own(rest, k);
    if (q === undefined) put(out, k, v);
    else if (!(Array.isArray(q) && q.length === 0)) put(out, k, apply(v, q));
  }
  if (j !== n) throw new Error('Not as many to move');
  if (rest) {
    for (const k in rest) {
      if (!Object.hasOwn(base, k)) put(out, k, value(rest[k]));
    }
  }
  return out;
}

/**
 * The value `patch` makes of `base`, as a new value: `base` and everything in it stay as they were, and what didn't
 * change is
 * shared with it. Throws on a patch that doesn't fit `base`.
 */
export function apply(base: unknown, patch: unknown): unknown {
  if (Array.isArray(patch) && patch.length > 1 && patch[0] === 0)
    return Array.isArray(base) ? moved(base, patch) : stepped(base, patch);
  if (!isBox(patch) || Array.isArray(patch)) return value(patch);
  if (Array.isArray(base)) {
    const p = patch as Record<string, unknown>;
    const n = own(p, 'n');
    const was = base.length;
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
  const out = {} as Record<string, unknown>;
  const p = patch as Record<string, unknown>;
  for (const k in base) {
    const q = own(p, k);
    const v = (base as Record<string, unknown>)[k];
    if (q === undefined) put(out, k, v);
    else if (!(Array.isArray(q) && q.length === 0)) put(out, k, apply(v, q));
  }
  for (const k in p) {
    if (!Object.hasOwn(base, k)) put(out, k, value(p[k]));
  }
  return out;
}
