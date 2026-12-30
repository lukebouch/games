// Finds somewhere for every toy at the start of a match, on the server: near the places its kind belongs at, on clear,
// level, dry ground that can be walked to, and somewhere else each time.
// Looking takes a while, so an island is surveyed once and matches choose among what was found.
import { seeded, shuffle } from '../../../kit/math.ts';
import { fits } from '../../../engine/body.ts';
import { spin } from '../../../engine/kit.ts';
import { cast, groundAt, overlaps, waterAt, type World } from '../../../engine/world.ts';
import type { Placed } from '../../../engine/level.ts';
import { chartOf } from '../chart.ts';
import { onTrack } from '../railway/line.ts';
import { cents, newToy, type Kind, type Toy, type Where } from './toy.ts';

/** What the ground is made of, by the colours scripts/splashdown-island/land.mjs paints it. */
const GROUND: Record<string, readonly string[]> = {
  road: ['#666b76', '#f0c94a', '#8b8580'],
  grass: ['#8fcb57', '#74b54c', '#8dc958', '#84c050', '#97b565', '#b9c572', '#6fa24c', '#628f48', '#7d9a4a', '#cdbd72'],
  sand: ['#f0d9a0', '#e6cb8e', '#b9c572'],
  snow: ['#f4f8fc', '#dfe9f3'],
};
const road = new Set(GROUND.road);
const capAt = (w: World, x: number, z: number) =>
  w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)] ?? '';
export const isRoad = (w: World, x: number, z: number) => road.has(capAt(w, x, z));
const inside = (w: World, x: number, z: number, edge = 12) =>
  Math.abs(x) < w.w / 2 - edge && Math.abs(z) < w.d / 2 - edge;
/** How high the sea stands. */
const SEA = -0.6;
/** Metres kept between toys, from anything to pick up, and from the middle of a ride. */
const APART = 7;
const LEFT = 1.6;
const RIDE = 3;

/** A step up or down that anyone takes in their stride, in metres. */
const STEP = 0.55;

type Spot = { x: number; y: number; z: number };
/** Level, clear and dry for `room` metres round, with nobody's doorway or path squeezed by it, and open overhead. */
function clear(w: World, x: number, z: number, { room, tall, ground, hung }: Where): number | null {
  if (!inside(w, x, z)) return null;
  const y = groundAt(w, x, z);
  const r = room + 0.25;
  if (waterAt(w, x, y + 0.02, z) !== undefined || y < SEA + 0.4 || onTrack(w, x, y, z, r)) return null;
  if (ground && !ground.some(g => GROUND[g].includes(capAt(w, x, z)))) return null;
  // Every metre column under it is as high, and none of them is road.
  for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) {
    for (let b = Math.floor(z - r); b <= Math.floor(z + r); b++) {
      if (groundAt(w, a + 0.5, b + 0.5) !== y || isRoad(w, a + 0.5, b + 0.5)) return null;
    }
  }
  // Room to walk round it, and to stand in front of a door however near one is.
  const g = hung ? room : room + 0.9;
  if (overlaps(w, x - g, y + 0.05, z - g, x + g, y + Math.max(tall, 2), z + g)) return null;
  return y;
}
/** Whether someone can walk straight there, a step up or down at a time. */
export function walkable(w: World, from: Spot, x: number, z: number): boolean {
  const dx = x - from.x;
  const dz = z - from.z;
  const n = Math.ceil(Math.hypot(dx, dz) / 0.5);
  let y = groundAt(w, from.x, from.z);
  for (let i = 1; i <= n; i++) {
    const a = from.x + (dx * i) / n;
    const b = from.z + (dz * i) / n;
    const h = groundAt(w, a, b);
    if (Math.abs(h - y) > STEP || !fits(w, a, h + 0.56, b)) return false;
    y = h;
  }
  return true;
}
/** Whatever is overhead, at least `low` metres up and at most `high`. */
function overhead(w: World, x: number, y: number, z: number, low: number, high: number): number | null {
  const hit = cast(w, x, y + 1, z, 0, 1, 0, high - 1);
  return hit && hit.y - y >= low ? hit.y : null;
}

/**
 * Everywhere someone is known to be able to walk to that is out on the ground: what is for finding lies there, and
 * people come in there.
 */
export function starts(w: World): Spot[] {
  const all = [...chartOf(w).loot.map(([x, y, z]) => ({ x, y, z })), ...w.scattered];
  return all.filter(s => Math.abs(groundAt(w, s.x, s.z) - s.y) < 0.3 && waterAt(w, s.x, s.y, s.z) === undefined);
}
/** Where on the island a piece of it stands, and which way it faces. */
export type Standing = Placed & { y: number };

/**
 * Somewhere a kind would do: which way it would face there, and how long a rope it would hang by, in tenths of a metre.
 */
type Site = Spot & { yaw: number; rope: number };
/** The sites found near one place, by its number in PLACES, or -1 for anywhere at all. */
type Near = { town: number; l: Site[] };
/** Finding `want` sites for one of a kind's `where` near one place, with the tries still `left` this round. */
type Search = { q: Where; near: Near; tries: number; want: number; left: number };
/**
 * Sites to find near each place a kind belongs, which is also the rounds they are looked for in, one a round for each
 * place. For a kind that belongs nowhere in particular it is so many times what a match has of it.
 */
const EACH = 8;
const WIDE = 12;
/** Rounds after which a match can start without waiting for the rest. */
const ENOUGH = 2;
/** Steps of the search between looks at the clock. */
const LOOKS = 6;
/**
 * Everywhere that each kind could stand. Finding them all takes a good part of a second, so it is done once for an
 * island, a little at a time while people are choosing what to play, and a match only picks among them.
 * It comes out the same every time, so once it is done a match can be played over from its seed.
 */
class Survey {
  /** By kind and by which of its `where`, then by place, in the order Where names them. */
  readonly sites = new Map<Where, Near[]>();
  private readonly steps: Generator<void>;
  private rounds = 0;
  private done = false;
  /** Somebody is looking a little at a time, so there may be no need to finish. */
  private begun = false;
  readonly kinds: readonly Kind[];
  private readonly w: World;
  constructor(kinds: readonly Kind[], w: World) {
    this.kinds = kinds;
    this.w = w;
    this.steps = this.look();
  }
  /** Looks for that many milliseconds at the most. */
  work(ms: number) {
    this.begun = true;
    for (const t = performance.now(); !this.done && performance.now() - t < ms;) this.step();
    return this.done;
  }
  finish() {
    while (!this.done && (!this.begun || this.rounds < ENOUGH)) this.step();
  }
  private step() {
    this.done = !!this.steps.next().done;
  }

  /** Everything there is to look for, with a list in `sites` for each to fill. */
  private searches(): Search[] {
    const all: Search[] = [];
    for (const q of this.kinds.flatMap(k => k.where)) {
      if (q.on) continue;
      const tries = triesFor(q);
      const towns = q.at
        ? chartOf(this.w).places.flatMap((p, i) => (q.at!.includes(p.like ?? p.name) ? [i] : []))
        : [-1];
      const sites = towns.map((town): Near => ({ town, l: [] }));
      this.sites.set(q, sites);
      const most = typeof q.n === 'number' ? q.n : q.n[1];
      for (const near of sites) all.push({ q, near, tries, want: near.town < 0 ? WIDE * most : EACH, left: 0 });
    }
    return all;
  }
  private *look(): Generator<void> {
    const { w } = this;
    const rnd = seeded(20261);
    const seeds = starts(w);
    const { places } = chartOf(w);
    const wild = seeds.filter(s => places.every(p => Math.hypot(p.x - s.x, p.z - s.z) > p.r + 8));
    const byPlace = places.map(p => seeds.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < p.r));
    const feet = new Map<number, Spot[]>();
    const searches = this.searches();
    for (const { q, near } of searches) {
      if (q.by === 'cliff' && !feet.has(near.town)) feet.set(near.town, yield* foot(w, places[near.town], rnd));
    }
    /** Where to set out from. */
    const from = ({ q, near }: Search) => {
      if (q.by === 'woods') return wild;
      if (q.by === 'cliff') return feet.get(near.town)!;
      return near.town < 0 ? seeds : byPlace[near.town];
    };
    let n = 0;
    for (; this.rounds < EACH; this.rounds++) {
      for (const j of searches) {
        // So many tries a round, whatever they come to, and those not needed go to the next.
        const upTo = Math.ceil((j.want * (this.rounds + 1)) / EACH);
        const { l } = j.near;
        const spots = from(j);
        const sea = j.q.by === 'sea';
        j.left += (j.tries * j.want) / EACH;
        for (; j.left > 0 && l.length < upTo && (spots.length || sea); j.left--) {
          const at = sea ? afloat(w, rnd) : attempt(w, j.q, spots[Math.floor(rnd() * spots.length)], rnd);
          if (at && l.every(o => Math.hypot(o.x - at.x, o.z - at.z) > 2)) l.push(at);
          if (++n % LOOKS === 0) yield;
        }
      }
    }
  }
}
/**
 * How many tries in all. Verges are narrow, there is little snow, and not much under a cliff or a roof high enough to
 * hang from, so those take more finding, as does what belongs in one place alone.
 */
function triesFor({ by, hung, ground, at }: Where): number {
  const rare = by === 'road' || by === 'cliff' || by === 'sea' || hung || ground;
  return (rare ? 1400 : 240) * (at?.length === 1 ? 8 : 1);
}
/**
 * Spots all over a place with room to walk about, for what goes under cliffs, as little that is for finding lies there.
 */
function* foot(w: World, p: { x: number; z: number; r: number }, rnd: () => number): Generator<void, Spot[]> {
  const l: Spot[] = [];
  for (let i = 0; i < 260; i++) {
    if (i % LOOKS === 0) yield;
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * p.r;
    const x = p.x + Math.cos(a) * d;
    const z = p.z + Math.sin(a) * d;
    if (!inside(w, x, z)) continue;
    const s = { x, y: groundAt(w, x, z), z };
    let ways = 0;
    for (let k = 0; k < 8; k++) {
      if (walkable(w, s, x + Math.cos((k * Math.PI) / 4) * 6, z + Math.sin((k * Math.PI) / 4) * 6)) ways++;
    }
    if (ways >= 3 && waterAt(w, x, s.y + 0.02, z) === undefined) l.push(s);
  }
  return l;
}
/**
 * Clear of whatever there is to pick up, and of whatever throws people about or picks them up, which works from a spot
 * that nothing is built on.
 */
const unclaimed = (w: World, x: number, z: number, room: number) =>
  chartOf(w).loot.every(l => Math.abs(l[0] - x) > LEFT + room || Math.abs(l[2] - z) > LEFT + room) &&
  !w.marks?.some(m => Math.hypot(m.x - x, m.z - z) < RIDE + room);
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/**
 * What a wall or a cliff must be like to stand against: how much further than the toy it goes on either side, the
 * heights at which it must be there, how far behind the toy it may be at the most, and how far out from it the ground
 * must be level.
 */
type Back = { box: number; past: number; heights: readonly number[]; give: number; level: readonly number[] };
/** A cliff may be the ground itself, going up, which `cast` calls box -1. */
const backOf = ({ by, tall }: Where): Back =>
  by === 'cliff'
    ? { box: -1, past: 0.2, heights: [0.4, 1.5, tall * 0.4, tall * 0.75], give: 0.8, level: [0, 0.8, 2, 2.8] }
    : { box: 0, past: 0.75, heights: [0.4, 1.2, Math.min(tall, 2.4)], give: 0.2, level: [0.8] };

/** One attempt from somewhere people get to. */
function attempt(w: World, q: Where, s: Spot, rnd: () => number): Site | null {
  const way = rnd() * Math.PI * 2;
  return q.by === 'wall' || q.by === 'cliff' ? against(w, q, s, rnd) : inTheOpen(w, q, s, way, rnd);
}
/** Straight at whatever is one way from there, and then flat against it. */
function against(w: World, q: Where, s: Spot, rnd: () => number): Site | null {
  const [dx, dz] = SIDES[Math.floor(rnd() * 4)];
  const off = (rnd() - 0.5) * 8;
  const ox = s.x + dz * off;
  const oz = s.z + dx * off;
  const y = groundAt(w, ox, oz);
  if (!inside(w, ox, oz) || !walkable(w, s, ox, oz)) return null;
  const back = backOf(q);
  const hit = cast(w, ox, y + 1.2, oz, dx, 0, dz, 12);
  if (!hit || hit.box < back.box || hit.dist < q.room + 1.4) return null;
  const x = hit.x - dx * (q.room + 0.04);
  const z = hit.z - dz * (q.room + 0.04);
  const g = groundAt(w, x, z);
  if (g !== y || waterAt(w, x, g, z) !== undefined || isRoad(w, x, z) || !unclaimed(w, x, z, q.room)) return null;
  if (!backed(w, { x, y: g, z }, dx, dz, q.room, back)) return null;
  const r = q.room - 0.02;
  if (overlaps(w, x - r, g + 0.05, z - r, x + r, g + q.tall, z + r)) return null;
  if (!fits(w, x - dx * (q.room + 0.6), g + 0.02, z - dz * (q.room + 0.6))) return null;
  return { x, y: g, z, yaw: Math.atan2(-dx, -dz), rope: 0 };
}
/**
 * Whether the wall `dx`, `dz` of there goes on far enough either side, high and low, that this is no doorway or
 * window, and the ground in front of it is level.
 */
function backed(w: World, { x, y, z }: Spot, dx: number, dz: number, room: number, back: Back): boolean {
  const side = room + back.past;
  for (const u of [-side, 0, side]) {
    for (const v of back.heights) {
      const at = cast(w, x + dz * u, y + v, z + dx * u, dx, 0, dz, room + back.give);
      if (!at || at.box < back.box || at.dist < room - 0.1) return false;
    }
  }
  for (const u of [-side, 0, side]) {
    for (const v of back.level) {
      if (groundAt(w, x + dz * u - dx * v, z + dx * u - dz * v) !== y) return false;
    }
  }
  return true;
}
/** Whether there is a road a little further out than the toy needs. */
function byRoad(w: World, x: number, z: number, room: number): boolean {
  for (let i = 0; i < 16; i++) {
    if (isRoad(w, x + Math.cos(i * 0.39) * (room + 2.5), z + Math.sin(i * 0.39) * (room + 2.5))) return true;
  }
  return false;
}
/** Somewhere off that `way`, on clear ground or hung over it. */
function inTheOpen(w: World, q: Where, s: Spot, way: number, rnd: () => number): Site | null {
  const far = 2 + rnd() * (q.by === 'woods' ? 26 : 15);
  const x = s.x + Math.cos(way) * far;
  const z = s.z + Math.sin(way) * far;
  const y = clear(w, x, z, q);
  if (y === null || !unclaimed(w, x, z, q.room)) return null;
  if (q.by === 'road' && !byRoad(w, x, z, q.room)) return null;
  if (!walkable(w, s, x, z)) return null;
  if (q.hung) {
    const top = overhead(w, x, y, z, q.hung + 1.2, 9);
    return top === null ? null : { x, y: y + q.hung, z, yaw: way, rope: Math.round((top - y - q.hung) * 10) };
  }
  // Under nothing lower than a treetop, so never indoors or in a cave.
  if (cast(w, x, y + 0.5, z, 0, 1, 0, 4) || (q.tall > 3 && cast(w, x, y + 0.5, z, 0, 1, 0, q.tall + 1))) return null;
  // It faces the way people come from, near enough.
  return { x, y, z, yaw: Math.atan2(s.x - x, s.z - z) + (rnd() - 0.5) * 0.7, rope: 0 };
}
/** Out at sea, where it is deep enough. */
function afloat(w: World, rnd: () => number): Site | null {
  const x = (rnd() - 0.5) * (w.w - 40);
  const z = (rnd() - 0.5) * (w.d - 40);
  if (Math.abs((waterAt(w, x, SEA - 0.1, z) ?? 9) - SEA) > 0.01) return null;
  for (const a of [0, 1, 2, 3, 4, 5]) {
    if (groundAt(w, x + Math.cos(a) * 4, z + Math.sin(a) * 4) > SEA - 1.6) return null;
  }
  // Near enough to shore that somebody can see it from there.
  let shore = false;
  for (let i = 0; i < 12 && !shore; i++)
    shore = groundAt(w, x + Math.cos(i * 0.52) * 45, z + Math.sin(i * 0.52) * 45) > 0;
  return !shore || overlaps(w, x - 3, SEA - 1, z - 3, x + 3, 4, z + 3)
    ? null
    : { x, y: SEA, z, yaw: rnd() * 6, rope: 0 };
}

/** By the land they are of, which every match on an island shares. */
const surveys = new WeakMap<object, Survey>();
/** The island as it is with nobody visiting. */
const bare = (w: World): World => (w.under ? bare(w.under) : w);
function surveyOf(kinds: readonly Kind[], w: World): Survey {
  const b = bare(w);
  let s = surveys.get(b.terrain);
  if (!s || s.kinds !== kinds) surveys.set(b.terrain, (s = new Survey(kinds, b)));
  return s;
}
/** Gets on with looking for places on an island for that many milliseconds. True once there is no more to do. */
export const scout = (kinds: readonly Kind[], w: World, ms: number) => surveyOf(kinds, w).work(ms);

/** Deals out the places of one match. */
class Dealer {
  readonly toys: Toy[] = [];
  private readonly w: World;
  private readonly rnd: () => number;
  constructor(w: World, rnd: () => number) {
    this.w = w;
    this.rnd = rnd;
  }
  private howMany(n: Where['n']) {
    return typeof n === 'number' ? n : n[0] + Math.floor(this.rnd() * (n[1] - n[0] + 1));
  }
  /** `length` is how long its rope is or the legs under it are, if it has either: otherwise it is dealt a way to come. */
  private put(k: Kind, q: Where, at: Spot, yaw: number, length: number) {
    const is = length || (q.ways ? Math.floor(this.rnd() * q.ways) : 0);
    this.toys.push(newToy(this.toys.length, k, { x: cents(at.x), y: cents(at.y), z: cents(at.z) }, cents(yaw), is));
  }
  /** Nothing else of ours near, nor anything of whoever is visiting. */
  private free({ x, y, z }: Spot, q: Where) {
    const apart = q.by === 'sea' ? APART + 5 : APART + q.room - 1;
    for (const t of this.toys) {
      const dx = t.x - x;
      const dz = t.z - z;
      if (dx * dx + dz * dz < apart * apart) return false;
    }
    const { w } = this;
    if (!w.under) return true;
    const up = y - (q.hung ?? 0);
    const r = girth(q);
    return !overlaps(w, x - r, up + 0.05, z - r, x + r, up + Math.max(q.tall, 2), z + r);
  }
  /** On pieces that are already part of the island. */
  onPieces(k: Kind, q: Where, pieces: readonly Placed[]) {
    const all = shuffle(
      pieces.filter(p => p.piece === q.on),
      this.rnd,
    );
    const n = Math.min(all.length, this.howMany(q.n));
    const [x, y, z] = q.off ?? [0, 0, 0];
    for (const p of all.slice(0, n)) {
      const turn = p.turn ?? 0;
      const [ox, oz] = spin(x, z, turn);
      const at = { x: p.x + ox, y: standsAt(this.w, p) + y, z: p.z + oz };
      this.put(k, q, at, (-turn * Math.PI) / 2, q.legs ? Math.round(Number(p.set?.legs ?? q.legs) * 10) : 0);
    }
  }
  /** On sites that were found for it, in a different place for each until they run out. */
  onSites(k: Kind, q: Where, found: readonly Near[]) {
    const towns = shuffle(
      found.filter(t => t.l.length),
      this.rnd,
    );
    if (!towns.length) return;
    for (let i = 0, n = this.howMany(q.n); i < n; i++) {
      const at = this.room(q, towns, i);
      if (at) this.put(k, q, at, at.yaw, at.rope);
    }
  }
  /** A site at the `i`th place, or the next one that has room. */
  private room(q: Where, towns: readonly Near[], i: number): Site | null {
    for (let j = 0; j < towns.length; j++) {
      const { l } = towns[(i + j) % towns.length];
      const first = Math.floor(this.rnd() * l.length);
      for (let m = 0; m < l.length; m++) {
        const site = l[(first + m) % l.length];
        if (this.free(site, q)) return site;
      }
    }
    return null;
  }
}
/** How far out from its middle nobody visiting may stand, in metres. */
function girth({ by, room, hung }: Where): number {
  if (by === 'wall' || by === 'cliff') return room - 0.02;
  return hung ? room : room + 0.9;
}

/** Picks a place for everything there is to be this match. */
export function placeAll(kinds: readonly Kind[], w: World, pieces: readonly Placed[], rnd: () => number): Toy[] {
  const survey = surveyOf(kinds, w);
  survey.finish();
  const dealer = new Dealer(w, rnd);
  // Those on pieces first, and then the largest, while there is still room for them.
  const jobs = kinds
    .flatMap(k => k.where.map(q => ({ k, q })))
    .sort((a, b) => +!!b.q.on - +!!a.q.on || b.q.room - a.q.room);
  for (const { k, q } of jobs) {
    if (q.on) dealer.onPieces(k, q, pieces);
    else dealer.onSites(k, q, survey.sites.get(q)!);
  }
  return dealer.toys;
}
/** How high a piece of the island was put down. */
const standsAt = (w: World, p: Placed) =>
  (w.terrain.lie ? w.terrain.lie[Math.floor(p.z + w.d / 2) * w.w + Math.floor(p.x + w.w / 2)] : groundAt(w, p.x, p.z)) +
  (p.y ?? 0);
/** Somewhere near for one that gets up and goes: clear, level, a short walk off, and out of everyone's sight. */
export function elsewhere(
  w: World,
  t: Toy,
  q: Where,
  rnd: () => number,
  ok: (x: number, y: number, z: number) => boolean,
): Spot | null {
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 2.5 + rnd() * 7;
    const x = t.x + Math.cos(a) * d;
    const z = t.z + Math.sin(a) * d;
    const y = clear(w, x, z, q);
    if (y !== null && ok(x, y, z) && walkable(w, t, x, z)) return { x: cents(x), y, z: cents(z) };
  }
  return null;
}
