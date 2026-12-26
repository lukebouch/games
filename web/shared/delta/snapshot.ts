// A tracker's copy of the last value it was given.
import { isBox, put } from './json.ts';

/**
 * An object of the copy: its keys in order, and their values, read by place rather than by name, which is what makes
 * walking it quick. JSON writes the whole as the object it stands for.
 */
export class Obj {
  keys: string[];
  vals: Snap[];
  /** Each key as JSON writes it, with its colon, once it was needed. */
  names: (string | undefined)[];
  /** Which of its values move by steps (thousandths.ts), as 1 or 0, once it was needed. */
  steppable: number[] | undefined;
  /** Whether it last went as steps. */
  wentAsSteps = false;
  constructor(keys: string[], vals: Snap[], names: (string | undefined)[]) {
    this.keys = keys;
    this.vals = vals;
    this.names = names;
  }
  nameAt(i: number) {
    return this.names[i] ?? (this.names[i] = nameOf(this.keys[i]));
  }
  toJSON() {
    const o = {} as Record<string, Snap>;
    for (let i = 0; i < this.keys.length; i++) put(o, this.keys[i], this.vals[i]);
    return o;
  }
}
export type Plain = null | boolean | number | string;
export type Snap = Plain | Snap[] | Obj;

export const nameOf = (key: string) => JSON.stringify(key) + ':';

/** What the last diff or copy says, kept here rather than returned so that the walk allocates nothing it doesn't keep. */
export const last = {
  /** Roughly what the value at the place costs to send whole: a unit per leaf, key and pair of brackets. */
  cost: 0,
  /** And what its patch costs. */
  patchCost: 0,
  /** What the copy holds at the place now: the old container, changed in place, or a new one. */
  value: null as Snap,
};
/** A number, string, boolean or null as JSON writes it, once in a template: a number as it is, which is quickest. */
export const text = (v: Plain): Plain => (typeof v === 'string' ? JSON.stringify(v) : v);
export const leafCost = (v: Plain) => (typeof v === 'string' ? 1 + (v.length >> 3) : 1);

/** A member JSON leaves out. */
export const OMIT = Symbol('omit');
/**
 * What JSON makes of a value it finds at `key`: toJSON called, numbers it can't write made null, -0 made 0, and OMIT
 * for what it leaves out.
 */
export function json(v: unknown, key: string | number, called = false): unknown {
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
/** The same in a list, which leaves nothing out. */
export function jsonItem(v: unknown, i: number): unknown {
  const made = json(v, i);
  return made === OMIT ? null : made;
}

/** Immutable view objects and arrays, that are never mutated in place after creation. */
const FIXED = new WeakSet<object>();
/** What each part of a copy was made of, where that was fixed. */
const SOURCE = new WeakMap<object, { source: object; cost: number }>();
/** Marks `x` as immutable so `Tracker` can skip diffing it in O(1) whenever the same reference appears again. */
export function fixed<T extends object>(x: T): T {
  FIXED.add(x);
  return x;
}
/** Remembers what `copied` was made of, if that will never change. */
export function rememberSource(copied: Snap, source: object, cost: number) {
  if (FIXED.has(source) && isBox(copied)) SOURCE.set(copied, { source, cost });
}
/** What `copied` cost if it was made of `source`, which is fixed: nothing in it can have changed. */
export function unchangedCost(copied: Snap, source: object) {
  if (!isBox(copied) || !FIXED.has(source)) return undefined;
  const made = SOURCE.get(copied);
  return made?.source === source ? made.cost : undefined;
}

/** A copy that shares nothing with `v`, which is already as JSON has it at its own level. Sets `last.cost`. */
export function copy(v: unknown): Snap {
  if (!isBox(v)) {
    last.cost = leafCost(v as Plain);
    return v as Plain;
  }
  const made = Array.isArray(v) ? copyList(v) : copyObject(v as Record<string, unknown>);
  rememberSource(made, v, last.cost);
  return made;
}
function copyList(v: unknown[]): Snap[] {
  let cost = 1;
  const made: Snap[] = new Array(v.length);
  for (let i = 0; i < v.length; i++) {
    made[i] = copy(jsonItem(v[i], i));
    cost += last.cost;
  }
  last.cost = cost;
  return made;
}
function copyObject(v: Record<string, unknown>): Obj {
  let cost = 1;
  const keys: string[] = [];
  const vals: Snap[] = [];
  for (const key in v) {
    const member = json(v[key], key);
    if (member === OMIT) continue;
    keys.push(key);
    vals.push(copy(member));
    cost += 1 + last.cost;
  }
  last.cost = cost;
  return new Obj(keys, vals, new Array(keys.length));
}
