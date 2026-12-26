// Who has moved in near you. It is settled a place at a time as you come near, one try a frame, and those far behind are
// let go.
import type { World } from '../../../engine/world.ts';
import type { Dweller, Try } from './life-dwellers.ts';
import { PATCH, about, patch, type Place } from './life-homes.ts';

/** How near a place has to be for its inhabitants to be settled, and how far off they are forgotten again, in metres. */
const NEAR = 64;
const GONE = 84;
/** Nobody higher than this sees anything in the water. */
const HIGH = 45;
/** Goes at finding somewhere for each, one a frame, before they are given up on. */
const GOES = 9;
/** Seconds between looks at who is near. */
const EVERY = 0.4;

/** A place whose inhabitants are known, or being found somewhere to be. */
type Settled = { x: number; z: number; all: Dweller[] };

export class Settling {
  /** Whether you are anywhere near the sea. */
  near = false;
  private readonly w: World;
  private readonly homes: readonly Place[];
  private readonly deep: World['water'];
  private readonly settled = new Map<string, Settled>();
  /** Those yet to find somewhere, the nearest last, and how many goes they have had. */
  private queue: { tries: Try; go: number; into: Settled }[] = [];
  private look = 0;

  constructor(w: World, homes: readonly Place[]) {
    this.w = w;
    this.homes = homes;
    this.deep = w.water.filter(q => q.deep);
  }

  places() {
    return this.settled.values();
  }
  get waiting() {
    return this.queue.length;
  }

  /** From where you look. */
  step(dt: number, x: number, y: number, z: number) {
    this.look -= dt;
    if (this.look <= 0) {
      this.look = EVERY;
      this.near = y < HIGH && this.isBySea(x, z);
      this.forget(x, z);
      if (this.near) this.survey(x, z);
    }
    if (this.near) this.settle();
  }
  private isBySea(x: number, z: number) {
    return this.deep.some(q => x > q.x0 - NEAR && x < q.x1 + NEAR && z > q.z0 - NEAR && z < q.z1 + NEAR);
  }
  private forget(x: number, z: number) {
    for (const [k, q] of this.settled) {
      if (this.near && Math.hypot(q.x - x, q.z - z) <= GONE) continue;
      this.settled.delete(k);
      this.queue = this.queue.filter(o => o.into !== q);
    }
  }
  /** Whoever lives within reach is asked where they would like to be, nearest first. */
  private survey(x: number, z: number) {
    const { w } = this;
    const off = (q: { x: number; z: number }) => Math.hypot(q.x - x, q.z - z);
    const move = (key: string, at: { x: number; z: number }, who: () => Try[]) => {
      if (this.settled.has(key) || off(at) > NEAR) return;
      const into: Settled = { x: at.x, z: at.z, all: [] };
      this.settled.set(key, into);
      for (const tries of who()) this.queue.push({ tries, go: 0, into });
    };
    this.homes.forEach((q, i) => move(`h${i}`, q, () => about(w, q, i)));
    for (let i = Math.floor((x - NEAR) / PATCH); i <= (x + NEAR) / PATCH; i++) {
      for (let j = Math.floor((z - NEAR) / PATCH); j <= (z + NEAR) / PATCH; j++)
        move(`${i},${j}`, { x: (i + 0.5) * PATCH, z: (j + 0.5) * PATCH }, () => patch(w, i, j));
    }
    this.queue.sort((a, b) => off(b.into) - off(a.into));
  }
  /** One more go for whoever is nearest. */
  private settle() {
    const q = this.queue.at(-1);
    if (!q) return;
    const d = q.tries(this.w, q.go++);
    if (d) q.into.all.push(d);
    if (d || q.go >= GOES) this.queue.pop();
  }
}
