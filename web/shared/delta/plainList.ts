// Lists of numbers, strings and booleans, like a position, whose patch is worked out in one walk.
import { isBox } from './json.ts';
import { jsonItem, last, leafCost, text, type Plain, type Snap } from './snapshot.ts';
import { digits, milli, milliLength, stepText, zeroSteps } from './thousandths.ts';

/**
 * How long the numbers of `old` from `from` to `to` that `x` has as they were are in JSON, or NaN if one of them
 * doesn't move by steps.
 */
function keptLength(old: Snap[], x: unknown[], from: number, to: number): number {
  let length = 0;
  for (let i = from; i < to; i++) {
    if (x[i] !== old[i]) continue;
    const m = milli(old[i]);
    if (m !== m) return NaN;
    length += milliLength(m);
  }
  return length;
}

/**
 * The list as steps, as far as it has been walked, and how long that is against the other ways. Whether a number that
 * didn't change moves by steps is seen to only while steps are shorter than member by member so far, and else put off
 * until they are, so that for a change or two in a long list, which go member by member, next to nothing is spent on it.
 */
class Steps {
  /** Whether it can still go as steps. */
  possible = false;
  /** How long it is as steps, [0,k,…]; whole, [[v,…]]; and member by member, {"i":v,…}. */
  private length = 0;
  private wholeLength = 0;
  private membersLength = 0;
  /** The steps, but for the zeros at their end, and how many those are. */
  private written = '';
  private zeros = 0;
  /** Where the numbers put off are. */
  private from = 0;
  private to = 0;

  /** Of a list of `count`, of which the first `same` didn't change. */
  start(possible: boolean, count: number, same: number) {
    this.possible = possible;
    this.length = 3 + 2 * same;
    this.wholeLength = 3 + count;
    this.membersLength = 1;
    this.written = '';
    this.zeros = same;
    this.from = 0;
    this.to = same;
  }

  private see(old: Snap[], x: unknown[]) {
    const length = keptLength(old, x, this.from, this.to);
    this.from = this.to = 0;
    if (length === length) this.wholeLength += length;
    else this.possible = false;
  }

  /** The `i`th didn't change. */
  same(old: Snap[], x: unknown[], i: number) {
    if (typeof x[i] !== 'number') {
      this.possible = false;
      return;
    }
    this.length += 2;
    this.zeros++;
    if (this.from === this.to) this.from = i;
    this.to = i + 1;
    if (this.length < this.membersLength) this.see(old, x);
  }

  /** The `i`th did. */
  changed(i: number, before: unknown, after: unknown) {
    const was = milli(before);
    const now = milli(after);
    if (was !== was || now !== now) {
      this.possible = false;
      return;
    }
    const step = now - was;
    const length = milliLength(now);
    this.wholeLength += length;
    if (step === 0) {
      this.length += 2;
      this.zeros++;
      return;
    }
    this.length += step < 0 ? 2 + digits(-step) : 1 + digits(step);
    this.membersLength += 4 + digits(i) + length;
    this.written += zeroSteps(this.zeros) + stepText(step);
    this.zeros = 0;
  }

  /** Whether this is the shortest way for it to go. */
  shortest(old: Snap[], x: unknown[]) {
    if (this.possible && this.length < this.membersLength && this.from < this.to) this.see(old, x);
    return this.possible && this.length < this.membersLength && this.length < this.wholeLength;
  }
  /** What it costs to send, where whole costs `whole`. */
  cost(whole: number) {
    return (whole * this.length) / this.wholeLength;
  }
  toString() {
    return `[0${this.written}${zeroSteps(this.zeros)}]`;
  }
}
/** Used again for every list, as such a list holds no other. */
const steps = new Steps();
/** Where the list changed, in order, so that it needn't be walked again to write those. */
const changedAt: number[] = [];

/**
 * Makes `old` into `x` and says how, as `diff` does; or null if it holds anything but numbers, strings and booleans.
 * Written whole if most of it changed, as cheap and quicker to read; else member by member. But as long as before and
 * all numbers that move by steps before and after, as how far each moved, [0, k1, …, kn], if that is shorter than
 * either.
 */
export function diffPlainList(old: Snap[], x: unknown[]): string | undefined | null {
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  // Most lists, short ones, didn't change at all: that much is seen to here, small enough to be part of its caller.
  let cost = 1;
  let i = 0;
  for (; i < both; i++) {
    const v = x[i];
    if (v !== old[i]) break;
    cost += leafCost(v as Plain);
  }
  if (i === now && was === now) {
    last.value = old;
    last.cost = cost;
    return undefined;
  }
  // As quick to say no to a list of lists or objects.
  if (i < both && (isBox(old[i]) || isBox(x[i]))) return null;
  return diffFrom(old, x, i, cost);
}

/** The rest of it, from the first place that may have changed, with what those before it cost. */
function diffFrom(old: Snap[], x: unknown[], from: number, costBefore: number): string | undefined | null {
  const was = old.length;
  const now = x.length;
  const both = was < now ? was : now;
  let cost = costBefore;
  let patchCost = 1;
  let changes = 0;
  steps.start(was === now, now, from);
  for (let i = from; i < both; i++) {
    const v = x[i];
    if (v === old[i]) {
      cost += leafCost(v as Plain);
      if (steps.possible) steps.same(old, x, i);
      continue;
    }
    if (isBox(old[i]) || isBox(v)) return null;
    const item = jsonItem(v, i) as Plain;
    const leaf = leafCost(item);
    cost += leaf;
    if (item !== old[i]) {
      patchCost += 1 + leaf;
      changedAt[changes++] = i;
    }
    if (steps.possible) steps.changed(i, old[i], v);
  }
  /** What the strings added cost beyond a unit each, which counts only member by member. */
  let addedText = 0;
  for (let i = was; i < now; i++) {
    const v = x[i];
    if (isBox(v)) return null;
    cost += 1;
    patchCost += 3;
    if (typeof v === 'string') addedText += v.length >> 3;
  }
  if (now < was) patchCost += 2;

  last.value = old;
  last.cost = cost;
  if (was === now && changes === 0) return undefined;
  if (steps.shortest(old, x)) {
    for (let c = 0; c < changes; c++) old[changedAt[c]] = (x[changedAt[c]] as number) + 0;
    last.patchCost = steps.cost(cost + 1);
    return steps.toString();
  }
  if (patchCost < cost) {
    last.cost = cost + addedText;
    last.patchCost = patchCost + addedText;
    return changeMembers(old, x, changes);
  }
  // Most of it changed: kept as it is now, and sent whole.
  for (let i = 0; i < now; i++) old[i] = jsonItem(x[i], i) as Plain;
  old.length = now;
  last.patchCost = cost + 1;
  return `[${JSON.stringify(old)}]`;
}

/** Member by member: the first `changes` places in `changedAt`, those added, and how many are left if there are fewer. */
function changeMembers(old: Snap[], x: unknown[], changes: number) {
  const was = old.length;
  let patch = '';
  for (let c = 0; c < changes; c++) patch += changeMember(old, x, changedAt[c]);
  for (let i = was; i < x.length; i++) patch += changeMember(old, x, i);
  if (x.length < was) {
    old.length = x.length;
    patch += `,"n":${x.length}`;
  }
  return `{${patch.slice(1)}}`;
}
function changeMember(old: Snap[], x: unknown[], i: number) {
  const v = jsonItem(x[i], i) as Plain;
  old[i] = v;
  return `,"${i}":${text(v)}`;
}
