// Finds each of the island's people somewhere to be this match: where they stand at what they do, a crate beside them
// with what they have to give, a bed, and a way to leave by.
import { shuffle } from '../../../kit/math.ts';
import { cast, groundAt, waterAt, type World } from '../../../engine/world.ts';
import { castable, floats, level } from '../parklife/ground.ts';
import type { Spot } from '../parts.ts';
import { chartOf } from '../chart.ts';
import { isRoad } from '../toys/place.ts';
import { landOf } from '../wildlife/land.ts';
import { CASTS, open, patch, stand } from './ground.ts';
import type { Exit, Home, Person } from './people.ts';

export type Place = Spot & { yaw: number };
/** Room that something else takes up, and nobody is to settle in. */
export type Busy = { x: number; z: number; r: number };
export type Site = {
  work: Place;
  crate: Place;
  bed: Place;
  /**
   * How they leave, and where from: where the balloon stands, the cellar's door is, or the boat lies on the water,
   * facing out. `quay` is where they stand to get in.
   */
  how: Exit;
  out: Place;
  quay: Spot;
  /** Every metre they may walk about on at home, nearest their work first. */
  yard: Spot[];
};
/**
 * How far round where they work they go, how much of it there has to be, in metres, and how many places are tried in
 * one home.
 */
const YARD = 15;
const LEAST = 70;
const TRIES = 5;
/** How much room they take up at their work. */
const AT_WORK = 0.9;
const EIGHT = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const SIXTEEN = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const off = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const ahead = (p: { x: number; z: number }, yaw: number, d: number) => ({
  x: p.x - Math.sin(yaw) * d,
  z: p.z - Math.cos(yaw) * d,
});

/**
 * Whether they would be in among something tall there, such as corn, where nobody would see them. One such thing is
 * only a post.
 */
export function overgrown(w: World, p: Spot, r: number): boolean {
  const { thick } = landOf(w);
  const x0 = Math.floor(p.x - r + w.w / 2);
  const x1 = Math.floor(p.x + r + w.w / 2);
  const z0 = Math.floor(p.z - r + w.d / 2);
  const z1 = Math.floor(p.z + r + w.d / 2);
  let n = 0;
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    for (let x = x0 - 1; x <= x1 + 1; x++) n += thick[z * w.w + x] ?? 0;
  }
  return n > 3;
}
/** The way there is most to be seen from there, over whatever is right in front of them. */
function view(w: World, p: Spot): number {
  let best = 0;
  let far = -1;
  for (const a of SIXTEEN) {
    const h = cast(w, p.x, p.y + 1.7, p.z, -Math.sin(a), -0.05, -Math.cos(a), 70);
    const d = h ? h.dist : 70;
    // The first few metres have to be clear whatever there is behind them.
    if (d > far) {
      far = d;
      best = a;
    }
  }
  return best;
}
/** Where a boat can lie next to somebody standing there, with open water ahead of it for as long as it is in sight. */
function mooring(w: World, p: Spot): Place | null {
  for (const yaw of EIGHT) {
    const at = ahead(p, yaw, 2);
    const top = waterAt(w, at.x, groundAt(w, at.x, at.z) + 0.02, at.z);
    if (top === undefined || p.y - top > 1.6 || p.y < top - 0.2) continue;
    let clear = !cast(w, at.x, top + 0.7, at.z, -Math.sin(yaw), 0, -Math.cos(yaw), 44);
    for (let d = 0; clear && d <= 44; d += 2) {
      for (const side of [-0.8, 0.8]) {
        const q = ahead(at, yaw, d);
        const x = q.x + Math.cos(yaw) * side;
        const z = q.z - Math.sin(yaw) * side;
        const bed = groundAt(w, x, z);
        if (Math.abs(x) > w.w / 2 - 2 || Math.abs(z) > w.d / 2 - 2) break;
        if (bed > top - 0.25 || waterAt(w, x, bed + 0.02, z) !== top) {
          clear = false;
          break;
        }
      }
    }
    if (clear) return { ...at, y: top, yaw };
  }
  return null;
}

/** Whether there is room for that much round a spot, without anything else there. */
type Free = (p: Spot, r: number) => boolean;
/** What is free of a home, for whatever else is about. */
function roomIn(w: World, [hx, hz, hr]: Home, busy: readonly Busy[]): Free {
  // Only what is anywhere near is asked after, as this is asked of thousands of spots while the server stands still.
  const far = hr + YARD * 2 + 12;
  const about = busy.filter(b => Math.abs(b.x - hx) < far + b.r && Math.abs(b.z - hz) < far + b.r);
  const loot = chartOf(w).loot.filter(l => Math.abs(l[0] - hx) < far && Math.abs(l[2] - hz) < far);
  return (p, r) =>
    about.every(b => off(b, p) > b.r + r) &&
    loot.every(l => Math.abs(l[1] - p.y) > 2 || Math.abs(l[0] - p.x) > r + 0.5 || Math.abs(l[2] - p.z) > r + 0.5) &&
    !isRoad(w, p.x, p.z) &&
    !overgrown(w, p, r);
}
/** Somewhere to stand at what they do, out of all that is `near`, and the way to face. */
function* workIn(
  w: World,
  k: Person,
  near: readonly Spot[],
  free: Free,
  rnd: () => number,
): Generator<void, Place | null> {
  const spots = shuffle([...near], rnd);
  if (!k.water) {
    const p = spots.slice(0, 160).find(p => free(p, 2) && level(w, p, 1.9) && open(w, p, 30));
    return p ? { ...p, yaw: view(w, p) } : null;
  }
  for (const [n, p] of spots.entries()) {
    if (n % 64 === 63) yield;
    if (!free(p, 1.2) || !open(w, p, 14, 0.6)) continue;
    const yaw = EIGHT.find(a => {
      const rod = { ...p, yaw: a, out: CASTS };
      return floats(w, rod) && castable(w, rod);
    });
    if (yaw !== undefined) return { ...p, yaw };
  }
  return null;
}

/** Sets out what is theirs about where they work, each thing where there is room for it. */
class Pitch {
  private readonly w: World;
  private readonly work: Place;
  private readonly yard: readonly Spot[];
  private readonly free: Free;
  private readonly taken: Busy[];
  constructor(w: World, work: Place, yard: readonly Spot[], free: Free) {
    this.w = w;
    this.work = work;
    this.yard = yard;
    this.free = free;
    this.taken = [{ x: work.x, z: work.z, r: AT_WORK }];
  }
  private isClear(p: Spot, r: number): boolean {
    return this.free(p, r * 0.6) && this.taken.every(t => off(t, p) > t.r + r);
  }
  /** Beside them or behind, never between them and what they look at, or whoever comes that way to look at them. */
  private readonly isPast = (p: Spot) => {
    const { x, z, yaw } = this.work;
    return -Math.sin(yaw) * (p.x - x) - Math.cos(yaw) * (p.z - z) < 0.6;
  };
  /** The first spot in the yard that will do, nearest first, `least` metres from them or more. */
  private find(r: number, least: number, isRight: (p: Spot) => boolean = () => true): Spot | null {
    const p = this.yard.find(
      p => off(p, this.work) >= least && this.isClear(p, r) && level(this.w, p, r) && isRight(p),
    );
    if (p) this.taken.push({ x: p.x, z: p.z, r });
    return p ?? null;
  }
  crate(): Spot | null {
    return this.find(0.7, 1.5, this.isPast);
  }
  bed(): Spot | null {
    return this.find(1.25, 2.6, this.isPast) ?? this.find(1.25, 2.6);
  }
  /** Without water there is always the sky, and without sky there is always down. */
  wayOut(leaves: Exit): Pick<Site, 'how' | 'out' | 'quay'> | null {
    const boat = leaves === 'boat' ? this.boat() : null;
    if (boat) return { how: 'boat', ...boat };
    const isOpen = (p: Spot) => open(this.w, p, 45, 2.6);
    const up =
      leaves === 'cellar'
        ? null
        : (this.find(1.3, 4.5, p => this.isPast(p) && isOpen(p)) ?? this.find(1.3, 4.5, isOpen));
    const spot = up ?? this.find(1.1, 4, this.isPast) ?? this.find(1.1, 4);
    if (!spot) return null;
    const yaw = Math.atan2(spot.x - this.work.x, spot.z - this.work.z);
    return { how: up ? 'balloon' : 'cellar', out: { ...spot, yaw }, quay: spot };
  }
  private boat(): Pick<Site, 'out' | 'quay'> | null {
    for (const quay of this.yard) {
      if (off(quay, this.work) <= 3.5 || !this.isClear(quay, 0.6)) continue;
      const out = mooring(this.w, quay);
      if (!out) continue;
      this.taken.push({ x: quay.x, z: quay.z, r: 1 });
      return { out, quay };
    }
    return null;
  }
  /** What is left of the yard to walk about on. They may always come up to where they work. */
  left(): Spot[] {
    return this.yard.filter(
      p => stand(this.w, p.x, p.z, p.y) !== null && this.taken.every(t => t.r === AT_WORK || off(t, p) > t.r),
    );
  }
}

/**
 * Somewhere for one of them in one of their homes, or null if there is none that is clear of everything else. A step for
 * each place it looks at.
 */
export function* settle(
  w: World,
  k: Person,
  home: Home,
  busy: readonly Busy[],
  rnd: () => number,
): Generator<void, Site | null> {
  const [hx, hz, hr] = home;
  const from = shuffle(
    chartOf(w).havens.filter(([x, , z]) => (x - hx) ** 2 + (z - hz) ** 2 < hr * hr),
    rnd,
  ).slice(0, k.water ? TRIES * 2 : TRIES);
  const free = roomIn(w, home, busy);
  for (const [x, y, z] of from) {
    yield;
    const near = yield* patch(w, { x, y, z }, YARD + 6);
    yield;
    const work = near.length < LEAST ? null : yield* workIn(w, k, near, free, rnd);
    yield;
    const site = work && (yield* pitchBy(w, k, work, free));
    if (site) return site;
  }
  return null;
}
function* pitchBy(w: World, k: Person, work: Place, free: Free): Generator<void, Site | null> {
  const yard = yield* patch(w, work, YARD);
  if (yard.length < LEAST) return null;
  const pitch = new Pitch(w, work, yard, free);
  yield;
  const crate = pitch.crate();
  yield;
  const way = crate && pitch.wayOut(k.leaves);
  yield;
  const bed = way && pitch.bed();
  if (!bed) return null;
  yield;
  // All of it faces the way they do, so that from in front it is all to be seen.
  const { yaw } = work;
  return { work, crate: { ...crate, yaw }, bed: { ...bed, yaw }, ...way, yard: pitch.left() };
}
