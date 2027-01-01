// Where the instruments were left, worked out from the island as it stands when a match starts, so that whatever is
// built or moved on it brings its own places along. Only the server asks, and what it finds is tried against the world
// first: whatever isn't as expected is left out.
import { angle, shuffle } from '../../../kit/math.ts';
import { fits } from '../../../engine/body.ts';
import { spin } from '../../../engine/kit.ts';
import type { Placed } from '../../../engine/level.ts';
import type { Box, World } from '../../../engine/world.ts';
import { BOXES } from '../scenery.ts';
import { QUARTER, ashore, floor, indoors, named, outward, spare, toward, type Clutter, type Place } from './ground.ts';
import type { Kind } from './kinds.ts';

export { make } from './made.ts';
export { sits, type Sit } from './seats.ts';

/** An instrument left somewhere, and where whoever plays it stands or sits. */
export type Left = { kind: Kind; x: number; y: number; z: number; yaw: number; look: number };
/**
 * Where people would have been playing together, by what is there: the piece, how far round it, and what they would
 * have brought. The first few of those are the likeliest.
 */
type Gathering = {
  at: string;
  from: readonly [x: number, z: number];
  near: number;
  far: number;
  of: readonly Kind[];
};
const GATHER: readonly Gathering[] = [
  { at: 'campfire', from: [0, 0], near: 1.9, far: 4.2, of: ['guitar', 'fiddle', 'bass', 'washboard', 'accordion'] },
  { at: 'saloon', from: [0, 11.5], near: 0.4, far: 5, of: ['bass', 'washboard', 'guitar', 'fiddle'] },
  { at: 'red-barn', from: [0, 12.5], near: 0.4, far: 5.5, of: ['fiddle', 'guitar', 'bass', 'accordion'] },
  { at: 'lost-temple', from: [0, 18], near: 1, far: 6.5, of: ['drums', 'pan', 'conch', 'accordion'] },
  { at: 'beach-umbrella', from: [0, 6], near: 1, far: 6, of: ['pan', 'drums', 'guitar', 'bass'] },
  { at: 'fish-auction', from: [0, 0], near: 1, far: 11, of: ['accordion', 'washboard', 'fiddle', 'bass'] },
  { at: 'plaza-fountain', from: [0, 0], near: 3, far: 8, of: ['accordion', 'pan', 'bass', 'fiddle'] },
  { at: 'great-lodge', from: [0, 10], near: 0.5, far: 6, of: ['accordion', 'guitar', 'fiddle', 'bass'] },
];
/** And where one alone would be. */
type Haunt = readonly [piece: string, x: number, z: number, far: number];
const LONE: Partial<Record<Kind, readonly Haunt[]>> = {
  guitar: [
    ['castaway-camp', 0, 0, 6],
    ['camper-trailer', 0, 4, 5],
    ['swing-tree', 4, 2, 5],
    ['canvas-tent', 0, 4, 4],
  ],
  bass: [
    ['frontier-shop', 0, 7, 5],
    ['grandstand', 0, 6, 5],
  ],
  washboard: [
    ['sawmill', 0, 9, 7],
    ['sluice-box', 0, 3, 5],
    ['cottage', 0, 6, 5],
  ],
  pan: [
    ['lifeguard-tower', 0, 4, 6],
    ['beach-huts', 0, 5, 5],
    ['pirate-wreck', 0, 12, 9],
  ],
  fiddle: [
    ['hay-barn', 0, 9, 5],
    ['cottage', 0, 6, 5],
    ['feast-table', 0, 3, 4],
  ],
  alphorn: [
    ['summit-cross', 0, 2, 7],
    ['fire-lookout', 0, 4, 8],
    ['park-lookout', 0, 6, 8],
    ['observatory', 0, 10, 8],
  ],
  organ: [['chapel', 2.2, -4.35, 0.5]],
  drums: [
    ['standing-stones', 0, 0, 5],
    ['castaway-camp', 0, 0, 7],
    ['fallen-colossus', 0, 8, 8],
  ],
  accordion: [
    ['lighthouse', 0, 8, 7],
    ['fishing-spot', 0, 0, 5],
  ],
  conch: [
    ['lighthouse', 0, 10, 14],
    ['skull-rock', 0, 9, 12],
    ['sea-cave', 0, 4, 10],
    ['pirate-wreck', 0, 14, 12],
    ['steamer-wreck', 0, 12, 14],
  ],
};
/** How much room each needs round whoever plays it, in metres. */
export const ROOM: Record<Kind, number> = {
  guitar: 0.7,
  bass: 0.7,
  washboard: 0.65,
  pan: 0.85,
  fiddle: 0.6,
  alphorn: 1,
  organ: 0.6,
  drums: 1.05,
  accordion: 0.6,
  conch: 0.65,
};
/** The most places there are with enough of them for a band. */
const BANDS = 3;
/**
 * Deals out a match's instruments, in a few steps: two or three places with enough of them for a band, and the rest here
 * and there.
 */
export function* deal(w: World, rnd: () => number, not: readonly Clutter[] = []): Generator<void, Left[]> {
  const by = new Dealer(w, rnd, not);
  yield* by.bands();
  yield;
  yield* by.horns();
  yield;
  yield* by.lone();
  return by.all;
}
/** Which boxes of an island are horns, as it has far too many to go through for every match. */
const horns = new WeakMap<World, number[]>();
function* hornsOn(w: World): Generator<void, Box[]> {
  const island = w.under ?? w;
  const isHorn = (b: Box) => b.voice === 'alphorn';
  let all = horns.get(island);
  if (!all) {
    all = [];
    for (const [i, b] of island.boxes.entries()) {
      if (i % BOXES === BOXES - 1) yield;
      if (isHorn(b)) all.push(i);
    }
    horns.set(island, all);
  }
  // They keep their numbers whatever is put about for a match, but may be put away.
  return all.map(i => w.boxes[i]).filter(isHorn);
}
class Dealer {
  readonly all: Left[] = [];
  private readonly busy: Clutter[];
  private readonly w: World;
  private readonly rnd: () => number;
  constructor(w: World, rnd: () => number, not: readonly Clutter[]) {
    this.w = w;
    this.rnd = rnd;
    this.busy = [...not];
  }
  private put(kind: Kind, at: Place, yaw: number) {
    this.all.push({ kind, ...at, yaw, look: Math.floor(this.rnd() * 4) });
    this.busy.push({ x: at.x, z: at.z, r: ROOM[kind] });
  }

  *bands(): Generator<void> {
    const gone = new Set<string>();
    const spots = GATHER.flatMap(g =>
      named(this.w, g.at)
        .slice(0, g.at === 'beach-umbrella' ? 12 : 99)
        .map(p => ({ g, p })),
    );
    for (const { g, p } of shuffle(spots, this.rnd)) {
      if (gone.size === BANDS || gone.has(g.at)) continue;
      if (this.band(g, p)) gone.add(g.at);
      yield;
    }
  }
  /** Leaves some at a piece where a band would have been, unless there is room for no more than one. */
  private band(g: Gathering, p: Placed): boolean {
    const { w, rnd } = this;
    const [dx, dz] = spin(...g.from, p.turn ?? 0);
    const x = p.x + dx;
    const z = p.z + dz;
    const kinds = g.of.filter((_, i) => i < 2 || rnd() < 0.75).slice(0, 4);
    const got: [Kind, Place][] = [];
    const not = [...this.busy];
    for (const kind of kinds) {
      const at = spare(w, x, z, { near: g.near, far: g.far, room: ROOM[kind], not }, rnd);
      if (!at) continue;
      got.push([kind, at]);
      not.push({ x: at.x, z: at.z, r: ROOM[kind] + 0.25 });
    }
    if (got.length < 2) return false;
    // Turned to each other, and a little out to whoever may be listening.
    const mx = got.reduce((sum, [, at]) => sum + at.x, 0) / got.length;
    const mz = got.reduce((sum, [, at]) => sum + at.z, 0) / got.length;
    const fire = g.at === 'campfire';
    for (const [kind, at] of got) {
      const yaw = fire ? toward(p.x - at.x + 0.01, p.z - at.z) : toward(mx - at.x + 0.01, mz - at.z + 1.2);
      this.put(kind, at, yaw);
    }
    return true;
  }

  /** The island's own alphorn is always there to be blown. */
  *horns(): Generator<void> {
    const { w } = this;
    for (const p of named(w, 'alphorn')) {
      const horn = (yield* hornsOn(w)).find(b => Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z) < 3);
      if (!horn) continue;
      const [dx, dz] = spin(-2.15, 0, p.turn ?? 0);
      const [fx, fz] = spin(1, 0, p.turn ?? 0);
      const x = p.x + dx;
      const z = p.z + dz;
      const y = floor(w, x, horn.y0 + 1, z, 2.2);
      if (y !== null && fits(w, x, y + 0.03, z))
        this.all.push({ kind: 'alphorn', x, y, z, yaw: toward(fx, fz), look: -1 });
    }
  }

  /** The rest, each on its own, but for those there are enough of already. */
  *lone(): Generator<void> {
    const { rnd } = this;
    for (const kind of shuffle(Object.keys(LONE) as Kind[], rnd)) {
      const had = this.all.some(q => q.kind === kind && q.look >= 0);
      if ((had && rnd() < 0.7) || (kind !== 'organ' && rnd() < 0.15)) continue;
      for (const at of shuffle(LONE[kind]!, rnd)) {
        if (this.leave(kind, at)) break;
      }
      yield;
    }
  }
  /** Leaves one by a piece, if it can be. */
  private leave(kind: Kind, [piece, x, z, far]: Haunt): boolean {
    const { w, rnd } = this;
    const all = named(w, piece);
    if (!all.length) return false;
    const p = all[Math.floor(rnd() * all.length)];
    const [dx, dz] = spin(x, z, p.turn ?? 0);
    const px = p.x + dx;
    const pz = p.z + dz;
    const at =
      kind === 'organ'
        ? indoors(w, p, px, pz)
        : spare(w, px, pz, { near: 0, far, room: ROOM[kind], not: this.busy }, rnd);
    if (!at || (kind === 'conch' && !ashore(w, at.x, at.z))) return false;
    const yaw = this.facing(kind, at, p);
    if (yaw === null) return false;
    this.put(kind, at, yaw);
    return true;
  }
  /** Which way whoever plays it there faces, or null if there is no way to. */
  private facing(kind: Kind, at: Place, p: Placed): number | null {
    if (kind === 'alphorn') return outward(this.w, at);
    if (kind === 'organ') return angle(0 - (p.turn ?? 0) * QUARTER);
    if (kind === 'conch') return toward(at.x, at.z);
    const x = at.x - p.x;
    const z = at.z - p.z;
    return Math.hypot(x, z) > 1.5 ? toward(x, z) : toward(0, 1);
  }
}
