import { isBox } from './json.ts';
import { ObjectPatch, closePatch, closeAllPatches, openPatch } from './objectPatch.ts';
import { diffPlainList } from './plainList.ts';
import {
  OMIT,
  Obj,
  copy,
  json,
  jsonItem,
  last,
  leafCost,
  nameOf,
  rememberSource,
  text,
  unchangedCost,
  type Plain,
  type Snap,
} from './snapshot.ts';
import { milli, steppy } from './thousandths.ts';

/** A patch that sets a place to `v`, as JSON. */
const whole = (v: unknown) => (isBox(v) ? `[${JSON.stringify(v)}]` : `${text(v as Plain)}`);

/**
 * Makes `old`, a container of the copy, into `x`, a container as JSON has it at its own level, and says how: the patch
 * as JSON, or undefined if nothing changed. Sets all of `last`.
 */
function diff(old: Snap, x: object): string | undefined {
  const unchanged = unchangedCost(old, x);
  if (unchanged !== undefined) {
    last.value = old;
    last.cost = unchanged;
    return undefined;
  }
  let patch: string | undefined;
  if (Array.isArray(x)) {
    if (!Array.isArray(old)) return replace(x);
    patch = diffList(old, x);
  } else {
    if (!(old instanceof Obj)) return replace(x);
    patch = diffObject(old, x as Record<string, unknown>);
  }
  rememberSource(last.value, x, last.cost);
  return patch;
}
function replace(x: object) {
  last.value = copy(x);
  last.patchCost = last.cost + 1;
  return whole(x);
}

const addItem = (patch: string | undefined, key: number | 'n', value: unknown) =>
  patch === undefined ? `{"${key}":${value}` : `${patch},"${key}":${value}`;

function diffList(old: Snap[], x: unknown[]): string | undefined {
  const plain = diffPlainList(old, x);
  if (plain !== null) return plain;
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  let patch: string | undefined;
  let cost = 1;
  let patchCost = 1;
  for (let i = 0; i < both; i++) {
    const v = x[i];
    // The same number, string or boolean: most of what there is.
    if (v === old[i]) {
      cost += leafCost(v as Plain);
      continue;
    }
    const item = jsonItem(v, i);
    if (isBox(item)) {
      const change = diff(old[i], item);
      cost += last.cost;
      if (change === undefined) continue;
      old[i] = last.value;
      patch = addItem(patch, i, change);
      patchCost += 1 + last.patchCost;
    } else {
      const leaf = leafCost(item as Plain);
      cost += leaf;
      if (old[i] === item) continue;
      old[i] = item as Plain;
      patch = addItem(patch, i, text(item as Plain));
      patchCost += 1 + leaf;
    }
  }
  for (let i = was; i < now; i++) {
    const item = jsonItem(x[i], i);
    old.push(copy(item));
    patch = addItem(patch, i, whole(item));
    cost += last.cost;
    patchCost += 2 + last.cost;
  }
  if (now < was) {
    old.length = now;
    patch = addItem(patch, 'n', now);
    patchCost += 2;
  }
  last.value = old;
  last.cost = cost;
  if (patch === undefined) return undefined;
  // Most of it changed, or little of anything: as cheap to send it all.
  if (patchCost >= cost) {
    last.patchCost = cost + 1;
    return whole(x);
  }
  last.patchCost = patchCost;
  return patch + '}';
}

const maskOf = (vals: Snap[]) => {
  const steppable: number[] = new Array(vals.length);
  for (let i = 0; i < vals.length; i++) steppable[i] = steppy(vals[i]) ? 1 : 0;
  return steppable;
};

function diffObject(old: Obj, x: Record<string, unknown>): string | undefined {
  const { keys, vals } = old;
  const steppable = (old.steppable ??= maskOf(vals));
  const n = keys.length;
  /** Only once something changed, as most objects don't. */
  let patch: ObjectPatch | null = null;
  let cost = 1;
  /** Steps of 0 since the last that wasn't. */
  let zeros = 0;
  let i = 0;
  for (const key in x) {
    // The same keys in the same order, as nearly always: anything else is left to `Reshape`.
    if (i >= n || keys[i] !== key) return new Reshape(old, x, i, patch, cost, zeros).run();
    const v = x[key];
    const o = vals[i];
    if (v === o) {
      cost += 1 + leafCost(v as Plain);
      zeros += steppable[i++];
      continue;
    }
    // A number that moved by a step, which is most of what changes.
    if (steppable[i] === 1) {
      const now = milli(v);
      if (now === now) {
        vals[i] = v as number;
        cost += 2;
        patch ??= openPatch(old);
        patch.cost += 2;
        patch.step(old.nameAt(i++), milli(o), now, zeros);
        zeros = 0;
        continue;
      }
    }
    const member = json(v, key);
    if (member === OMIT) return new Reshape(old, x, i, patch, cost, zeros).run();
    if (isBox(member)) {
      const change = diff(o, member);
      cost += 1 + last.cost;
      if (change !== undefined) {
        vals[i] = last.value;
        patch ??= openPatch(old);
        patch.cost += 1 + last.patchCost;
        patch.write(old.nameAt(i), change);
        zeros += steppable[i];
        steppable[i] = 0;
      }
    } else {
      const leaf = leafCost(member as Plain);
      cost += 1 + leaf;
      if (o === member) {
        zeros += steppable[i];
      } else {
        vals[i] = member as Plain;
        patch ??= openPatch(old);
        patch.cost += 1 + leaf;
        patch.write(old.nameAt(i), text(member as Plain));
        // A zero step if it was a number that could have moved by one; and it may be one now.
        zeros += steppable[i];
        steppable[i] = steppy(member) ? 1 : 0;
      }
    }
    i++;
  }
  if (i < n) return new Reshape(old, x, i, patch, cost, zeros).run();
  last.value = old;
  last.cost = cost;
  if (patch === null) return undefined;
  closePatch();
  return patch.finish(old, x, cost, zeros);
}

/** Up to this many keys are looked for one by one. */
const FEW_KEYS = 16;

/**
 * The rest of `diffObject` once its keys differ from before, from the `done`th, the ones before it having been the same
 * and already seen to: a key added, gone, or moved. A patch can't move keys, so then the object goes whole.
 */
class Reshape {
  private old: Obj;
  private x: Record<string, unknown>;
  private done: number;
  private patch: ObjectPatch;
  private cost: number;
  private zeros: number;
  /** The object as it is becoming. */
  private keys: string[];
  private vals: Snap[];
  private names: (string | undefined)[];
  private steppable: number[];
  /** Which of the old keys are still there, as 1 or 0. */
  private kept: Uint8Array;
  private places: Map<string, number> | null = null;
  /** After where the last kept key was. */
  private after: number;
  private added = false;
  private moved = false;

  constructor(
    old: Obj,
    x: Record<string, unknown>,
    done: number,
    patch: ObjectPatch | null,
    cost: number,
    zeros: number,
  ) {
    this.old = old;
    this.x = x;
    this.done = this.after = done;
    this.patch = patch ?? openPatch(old);
    this.cost = cost;
    this.zeros = zeros;
    this.keys = old.keys.slice(0, done);
    this.vals = old.vals.slice(0, done);
    this.names = old.names.slice(0, done);
    this.steppable = old.steppable!.slice(0, done);
    this.kept = new Uint8Array(old.keys.length);
  }

  run(): string | undefined {
    const { old, x, patch } = this;
    let skip = this.done;
    for (const key in x) {
      if (skip > 0) {
        skip--;
        continue;
      }
      const v = json(x[key], key);
      if (v === OMIT) continue;
      const place = this.placeOf(key);
      this.keys.push(key);
      if (place < 0) this.add(key, v);
      else this.keep(place, v);
    }
    this.dropRest();
    old.keys = this.keys;
    old.vals = this.vals;
    old.names = this.names;
    old.steppable = this.steppable;
    last.value = old;
    last.cost = this.cost;
    closePatch();
    if (!this.moved) return patch.finish(old, x, this.cost, this.zeros);
    last.patchCost = this.cost + 1;
    return whole(x);
  }

  /** Where a key was, if it was, among those not matched before; else -1. */
  private placeOf(key: string) {
    const { keys } = this.old;
    if (keys.length - this.done <= FEW_KEYS) return keys.indexOf(key, this.done);
    if (!this.places) {
      this.places = new Map();
      for (let i = this.done; i < keys.length; i++) this.places.set(keys[i], i);
    }
    return this.places.get(key) ?? -1;
  }

  private add(key: string, v: unknown) {
    const name = nameOf(key);
    this.vals.push(copy(v));
    this.names.push(name);
    this.steppable.push(steppy(v) ? 1 : 0);
    this.patch.write(name, whole(v));
    this.cost += 1 + last.cost;
    this.patch.cost += 2 + last.cost;
    this.added = true;
  }

  /** A key that was at `place`, and has the value `v` now. */
  private keep(place: number, v: unknown) {
    const { old, patch } = this;
    const couldStep = old.steppable![place];
    this.kept[place] = 1;
    if (place < this.after || this.added) {
      this.moved = true;
    } else {
      // Those passed over are gone.
      this.passOver(place);
      this.after = place + 1;
    }
    const o = old.vals[place];
    let change: Plain | undefined;
    let canStep = 0;
    if (isBox(v)) {
      change = diff(o, v);
      this.cost += 1 + last.cost;
      this.vals.push(last.value);
      if (change !== undefined) patch.cost += 1 + last.patchCost;
    } else {
      const leaf = leafCost(v as Plain);
      this.cost += 1 + leaf;
      this.vals.push(v as Plain);
      canStep = o === v ? couldStep : steppy(v) ? 1 : 0;
      if (o !== v) {
        change = text(v as Plain);
        patch.cost += 1 + leaf;
      }
    }
    this.steppable.push(canStep);
    this.names.push(change === undefined ? old.names[place] : old.nameAt(place));
    if (change !== undefined && canStep === 1 && couldStep === 1) {
      patch.step(old.nameAt(place), milli(o), milli(v), this.zeros);
      this.zeros = 0;
      return;
    }
    this.zeros += couldStep;
    if (change !== undefined) patch.write(old.nameAt(place), change);
  }

  private passOver(to: number) {
    const steppable = this.old.steppable!;
    for (let i = this.after; i < to; i++) this.zeros += steppable[i];
  }

  /** Those not seen again are gone. */
  private dropRest() {
    const { keys } = this.old;
    for (let i = this.done; i < keys.length; i++) {
      if (this.kept[i]) continue;
      this.patch.write(this.old.nameAt(i), '[]');
      this.patch.cost += 2;
    }
    this.passOver(keys.length);
  }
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
   * The first is a patch from nothing.
   */
  update(next: unknown): string | undefined {
    const v = jsonItem(next, 0);
    closeAllPatches();
    if (!this.had) {
      this.had = true;
      this.snap = copy(v);
      return whole(v);
    }
    if (!isBox(v)) {
      const same = this.snap === v;
      this.snap = v as Plain;
      return same ? undefined : `${text(v as Plain)}`;
    }
    const patch = diff(this.snap, v);
    this.snap = last.value;
    return patch;
  }
}
