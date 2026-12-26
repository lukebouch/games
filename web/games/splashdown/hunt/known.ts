// What there is on the island that people would know in a sketch.
import type { Placed } from '../../../engine/level.ts';
import { groundAt, type Box, type World } from '../../../engine/world.ts';
import { isLeaf } from './pen/tone.ts';

/**
 * What there is on the island that people know, by its piece: how far from its middle all of it is, in metres, and how
 * surely anyone who has been about a little would know which one it is, 0 to 1.
 */
const KNOWN: Record<string, readonly [r: number, sure: number]> = {
  lighthouse: [6, 1],
  'ferris-wheel': [16, 1],
  windmill: [7, 1],
  'lost-temple': [16, 1],
  'sea-fort': [17, 1],
  'flying-saucer': [8, 1],
  'crashed-plane': [11, 1],
  'steamer-wreck': [13, 1],
  observatory: [9, 1],
  'great-lodge': [13, 0.9],
  'giant-slide': [6, 1],
  carousel: [7, 1],
  'haunted-mansion': [10, 1],
  'swing-ride': [7, 0.9],
  'boardwalk-gate': [7, 0.95],
  'water-tower': [4, 1],
  'mine-headframe': [4, 0.9],
  'standing-stones': [9, 1],
  'gas-station': [8, 0.9],
  'whale-bones': [11, 1],
  sawmill: [10, 0.9],
  chapel: [8, 1],
  'gun-battery': [10, 0.8],
  'skull-rock': [9, 1],
  'pirate-wreck': [11, 1],
  submarine: [8, 1],
  treehouse: [6, 0.9],
  'red-barn': [9, 1],
  silo: [3, 0.7],
  saloon: [9, 0.85],
  'cliff-houses': [12, 0.85],
  'radio-mast': [3, 0.9],
  scoreboard: [6, 0.9],
  grandstand: [9, 0.85],
  'school-bus': [5, 0.75],
  'balloon-wreck': [6, 0.8],
  igloo: [5, 0.9],
  'park-lookout': [5, 0.9],
  'park-covered-bridge': [10, 0.95],
  'fish-auction': [8, 0.8],
  'wayside-chapel': [5, 0.85],
  'castaway-camp': [7, 0.85],
  'totem-pole': [2.5, 0.55],
  'windmill-pump': [3, 0.65],
  'sea-arch': [8, 0.55],
  'rock-arch': [8, 0.45],
  'turf-hut': [5, 0.6],
  'bone-dig': [8, 0.85],
  'hay-barn': [9, 0.7],
  'mine-mouth': [7, 0.8],
  'pleasure-pier': [12, 0.65],
  'beach-huts': [7, 0.8],
  'cable-station': [7, 0.65],
  'crystal-outcrop': [4, 0.85],
  'summit-cross': [3, 0.9],
  'frontier-office': [6, 0.75],
  'canyon-trestle': [14, 0.85],
  'hidden-shrine': [5, 0.8],
  cottage: [6, 0.6],
  'giant-mushrooms': [5, 0.8],
  snowman: [2, 0.6],
  'phone-box': [2, 0.5],
};
/** What is only itself from the front, the way it was built to face. */
const FACED = new Set(['skull-rock', 'scoreboard', 'frontier-office']);
/** One of them on this island: its middle, how far from there all of it is, and what it is built of. */
export type Thing = {
  /** Its piece. */ of: string;
  /** Which way its front faces, if that is the side to know it by. */ front: number | null;
  x: number;
  z: number;
  r: number;
  sure: number;
  low: number;
  top: number;
  boxes: Set<number>;
  /** The same boxes in a list. */ list: number[];
};
function thingOf(w: World, p: Placed): Thing[] {
  const known = KNOWN[p.piece];
  if (!known) return [];
  return [
    {
      of: p.piece,
      front: FACED.has(p.piece) ? (-(p.turn ?? 0) * Math.PI) / 2 : null,
      x: p.x,
      z: p.z,
      r: known[0],
      sure: known[1],
      low: groundAt(w, p.x, p.z),
      top: -Infinity,
      boxes: new Set(),
      list: [],
    },
  ];
}

/** Which things might have a box in each square of so many metres, so that not every box is held up to every thing. */
const CELL = 16;
class Squares {
  private readonly across: number;
  private readonly down: number;
  private readonly halfW: number;
  private readonly halfD: number;
  private readonly cells: (Thing[] | undefined)[];
  constructor(w: World, all: readonly Thing[]) {
    this.halfW = w.w / 2;
    this.halfD = w.d / 2;
    this.across = Math.ceil(w.w / CELL);
    this.down = Math.ceil(w.d / CELL);
    this.cells = new Array(this.across * this.down);
    for (const t of all) this.add(t);
  }
  private add(t: Thing) {
    const i0 = Math.max(0, Math.floor((t.x - t.r + this.halfW) / CELL));
    const i1 = Math.min(this.across - 1, Math.floor((t.x + t.r + this.halfW) / CELL));
    const k0 = Math.max(0, Math.floor((t.z - t.r + this.halfD) / CELL));
    const k1 = Math.min(this.down - 1, Math.floor((t.z + t.r + this.halfD) / CELL));
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) (this.cells[k * this.across + i] ??= []).push(t);
    }
  }
  near(x: number, z: number): readonly Thing[] | undefined {
    const i = Math.floor((x + this.halfW) / CELL);
    const k = Math.floor((z + this.halfD) / CELL);
    return i >= 0 && k >= 0 && i < this.across && k < this.down ? this.cells[k * this.across + i] : undefined;
  }
}
/** Gives a box to every thing it is a part of. */
function claim(squares: Squares, b: Box, i: number) {
  if (b.hide || b.veil || (b.breeze && isLeaf(b.c))) return;
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  const near = squares.near(x, z);
  if (!near) return;
  for (const t of near) {
    const dx = x - t.x;
    const dz = z - t.z;
    if (dx * dx + dz * dz >= t.r * t.r || b.y1 <= t.low - 1.5) continue;
    t.boxes.add(i);
    if (b.y1 > t.top) t.top = b.y1;
  }
}
/** All that is known on this island, with how high each stands. */
export function* knownOn(w: World, pieces: readonly Placed[]): Generator<void, Thing[]> {
  const all = pieces.flatMap(p => thingOf(w, p));
  const squares = new Squares(w, all);
  for (let i = 0; i < w.boxes.length; i++) {
    claim(squares, w.boxes[i], i);
    if (i % 12000 === 11999) yield;
  }
  for (const t of all) t.list = [...t.boxes];
  return all.filter(t => t.list.length);
}
