import { isBox, put } from './json.ts';
import { milli } from './thousandths.ts';

type Fields = Record<string, unknown>;

/**
 * The own value of `o` at `key`, or undefined. Patches and views come from JSON.parse, so never hold undefined or
 * functions.
 */
function own(o: Fields, key: string): unknown {
  const v = o[key];
  const inherited = typeof v === 'function' || (key === '__proto__' && !Object.hasOwn(o, key));
  return inherited ? undefined : v;
}
/** The value a patch for a new place gives. */
function value(patch: unknown): unknown {
  if (!isBox(patch)) return patch;
  if (!Array.isArray(patch) || patch.length !== 1) throw new Error('Not a value');
  return patch[0];
}

/** Sets `key` of `out` to what `patch` makes of `was`: as it was with none, and left out if it is gone. */
function putPatched(out: Fields, key: string, was: unknown, patch: unknown) {
  if (patch === undefined) put(out, key, was);
  else if (!(Array.isArray(patch) && patch.length === 0)) put(out, key, apply(was, patch));
}
function putNew(out: Fields, base: Fields, patch: Fields) {
  for (const key in patch) {
    if (!Object.hasOwn(base, key)) put(out, key, value(patch[key]));
  }
}

/** The number of `thousandths` once moved by `step`. */
function move(thousandths: number, step: unknown) {
  const m = thousandths + (step as number);
  if (!Number.isInteger(step) || !(m < 1e12 && m > -1e12)) throw new Error('Not a number to move');
  return m / 1000;
}

/** The list a [0, k1, …, kn] patch makes of `base`. */
function moveList(base: unknown[], patch: unknown[]): number[] {
  if (base.length !== patch.length - 1) throw new Error('Not a list to move');
  const out = new Array<number>(base.length);
  for (let i = 0; i < out.length; i++) out[i] = move(milli(base[i]), patch[i + 1]);
  return out;
}

/** The object a [0, k1, …, kn] or [0, k1, …, kn, {…}] patch makes of `base`. */
function moveObject(base: unknown, patch: unknown[]): Fields {
  if (!isBox(base)) throw new Error('Not an object to move');
  const fields = base as Fields;
  const end = patch[patch.length - 1];
  const rest = isBox(end) && !Array.isArray(end) ? (end as Fields) : null;
  const steps = patch.length - (rest ? 2 : 1);
  const out: Fields = {};
  let step = 0;
  for (const key in fields) {
    let v = fields[key];
    const thousandths = milli(v);
    if (thousandths === thousandths) {
      if (++step > steps) throw new Error('Not a number to move');
      v = move(thousandths, patch[step]);
    }
    putPatched(out, key, v, rest === null ? undefined : own(rest, key));
  }
  if (step !== steps) throw new Error('Not as many to move');
  if (rest) putNew(out, fields, rest);
  return out;
}

function applyToList(base: unknown[], patch: Fields): unknown[] {
  const length = own(patch, 'n');
  const was = base.length;
  if (length !== undefined && (typeof length !== 'number' || !(length >= 0 && length < was)))
    throw new Error('Bad length');
  const out = length === undefined ? base.slice() : base.slice(0, length);
  for (const key in patch) {
    if (key === 'n') continue;
    const i = Number(key);
    if (i < was) out[i] = apply(base[i], patch[key]);
    else if (i === out.length) out.push(value(patch[key]));
    else throw new Error('Bad index');
  }
  return out;
}

function applyToObject(base: Fields, patch: Fields): Fields {
  const out: Fields = {};
  for (const key in base) putPatched(out, key, base[key], own(patch, key));
  putNew(out, base, patch);
  return out;
}

/**
 * The value `patch` makes of `base`, as a new value: `base` and everything in it stay as they were, and what didn't
 * change is shared with it. Throws on a patch that doesn't fit `base`.
 */
export function apply(base: unknown, patch: unknown): unknown {
  if (Array.isArray(patch) && patch.length > 1 && patch[0] === 0)
    return Array.isArray(base) ? moveList(base, patch) : moveObject(base, patch);
  if (!isBox(patch) || Array.isArray(patch)) return value(patch);
  if (Array.isArray(base)) return applyToList(base, patch as Fields);
  if (!isBox(base)) throw new Error('Nothing to patch');
  return applyToObject(base as Fields, patch as Fields);
}
