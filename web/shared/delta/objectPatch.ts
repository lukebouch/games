// An object whose numbers moved can go as how many thousandths each did, [0, k1, …, kn, {…}], with no names, or member
// by member, or whole. Which is shortest is known only once it has been walked, so each is written as far as it may be
// needed, and what isn't used is as little as can be.
import { last, type Obj } from './snapshot.ts';
import { milliLength, milliText, stepText, zeroSteps } from './thousandths.ts';

const add = (list: string | undefined, name: string, value: unknown) =>
  list === undefined ? `{${name}${value}` : `${list},${name}${value}`;

export class ObjectPatch {
  /** What it costs member by member. */
  cost = 1;
  /**
   * An object that last went as steps likely will again. Then the members that moved by a step are left out of `named`
   * and kept aside, so that it is the rest of that patch, and they are put back only if it is shorter member by member
   * after all.
   */
  private keepsAside = false;
  /** Its members by name, but for its last bracket. */
  private named: string | undefined;
  /** The same without those that moved by a step, from the first that did. Only if they aren't kept aside. */
  private rest: string | undefined;
  /** The steps, but for the zeros at their end. */
  private steps = '';
  private stepped = false;
  // The members kept aside, in order: each one's name, how many thousandths it has now, and how far into `named` it
  // goes. Kept from one patch to the next, so that a walk allocates nothing for them.
  private asideNames: string[] = [];
  private asideValues: number[] = [];
  private asideAt: number[] = [];
  private asideCount = 0;
  /** How long they are written member by member, a comma each included. */
  private asideLength = 0;

  start(keepsAside: boolean) {
    this.cost = 1;
    this.keepsAside = keepsAside;
    this.named = this.rest = undefined;
    this.steps = '';
    this.stepped = false;
    this.asideCount = this.asideLength = 0;
  }

  /** A member that goes by name. */
  write(name: string, value: unknown) {
    this.named = add(this.named, name, value);
    if (this.stepped && !this.keepsAside) this.rest = add(this.rest, name, value);
  }

  /** A member that moved from `was` thousandths to `now`, `zeros` after the last that did. */
  step(name: string, was: number, now: number, zeros: number) {
    const step = stepText(now - was);
    this.steps = zeros === 0 ? this.steps + step : this.steps + zeroSteps(zeros) + step;
    if (this.keepsAside) {
      const i = this.asideCount++;
      this.asideNames[i] = name;
      this.asideValues[i] = now;
      this.asideAt[i] = this.named === undefined ? 1 : this.named.length;
      this.asideLength += 1 + name.length + milliLength(now);
    } else {
      if (!this.stepped) this.rest = this.named;
      this.named = add(this.named, name, milliText(now));
    }
    this.stepped = true;
  }

  /**
   * The shortest patch that makes the object into `x`, or undefined if nothing changed. `whole` is what `x` costs, and
   * `zeros` the steps of 0 at the end. Sets `last.patchCost`, and whether `old` went as steps.
   */
  finish(old: Obj, x: object, whole: number, zeros: number): string | undefined {
    if (!this.stepped && this.named === undefined) {
      last.patchCost = this.cost;
      return undefined;
    }
    // Written member by member, an object is a little smaller than whole if every member changed, and the same to read.
    const asWhole = this.cost > whole ? `[${JSON.stringify(x)}]` : undefined;
    const cost = asWhole === undefined ? this.cost : whole + 1;
    last.patchCost = cost;
    if (!this.stepped) return asWhole ?? `${this.named}}`;

    const rest = this.keepsAside ? this.named : this.rest;
    // "[0", the steps, the rest and "]".
    const stepsLength = 3 + this.steps.length + 2 * zeros + (rest === undefined ? 0 : rest.length + 2);
    const otherLength = asWhole === undefined ? this.namedLength : asWhole.length;
    old.wentAsSteps = stepsLength < otherLength;
    if (!old.wentAsSteps) return asWhole ?? this.withAside();
    last.patchCost = (cost * stepsLength) / otherLength;
    return `[0${this.steps}${zeroSteps(zeros)}${rest === undefined ? '' : `,${rest}}`}]`;
  }

  private get namedLength() {
    return (this.named === undefined ? 1 : this.named.length + 1) + this.asideLength;
  }

  /** Member by member after all, with those kept aside in their places. */
  private withAside() {
    const { named } = this;
    let patch = '{';
    /** How far into `named` it is written. */
    let at = 1;
    let first = true;
    const write = (members: string) => {
      patch += first ? members : `,${members}`;
      first = false;
    };
    for (let i = 0; i < this.asideCount; i++) {
      const to = this.asideAt[i];
      if (to > at) {
        // From after the bracket or comma before it.
        write(named!.slice(at === 1 ? 1 : at + 1, to));
        at = to;
      }
      write(this.asideNames[i] + milliText(this.asideValues[i]));
    }
    if (named !== undefined && named.length > at) write(named.slice(at === 1 ? 1 : at + 1));
    return patch + '}';
  }
}

/** One for each object being walked, each inside the one before it, and used again. */
const patches: ObjectPatch[] = [];
let open = 0;
export function openPatch(old: Obj) {
  const patch = (patches[open++] ??= new ObjectPatch());
  patch.start(old.wentAsSteps);
  return patch;
}
export function closePatch() {
  open--;
}
/** Any that a value that can't be written left open. */
export function closeAllPatches() {
  open = 0;
}
