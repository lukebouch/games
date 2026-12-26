// Finds somewhere for every toy at the start of a match, on the server: near the places its kind belongs at, on clear,
// level, dry ground that can be walked to, and somewhere else each time.
// Looking takes a while, so an island is surveyed once and matches choose among what was found.
import { seeded, shuffle } from '../../../kit/math.ts';
import { fits } from '../../../engine/body.ts';
import { spin } from '../../../engine/kit.ts';
import { cast, groundAt, overlaps, waterAt, type World } from '../../../engine/world.ts';
import type { Placed } from '../../../engine/level.ts';
import { LOOT, PLACES } from '../places.ts';
import { inTheWay } from '../railway/line.ts';
import { newToy, type Kind, type Toy, type Where } from './toy.ts';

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

type Spot = { x: number; y: number; z: number };
/** Level, clear and dry for `room` metres round, with nobody's doorway or path squeezed by it, and open overhead. */
function clear(w: World, x: number, z: number, { room, tall, ground, hung }: Where): number | null {
  if (!inside(w, x, z)) return null;
  const y = groundAt(w, x, z);
  const r = room + 0.25;
  if (waterAt(w, x, y + 0.02, z) !== undefined || y < SEA + 0.4 || inTheWay(x, y, z, r)) return null;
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
    if (Math.abs(h - y) > 0.55 || !fits(w, a, h + 0.56, b)) return false;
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
  const all = [...LOOT.map(([x, y, z]) => ({ x, y, z })), ...w.scattered];
  return all.filter(s => Math.abs(groundAt(w, s.x, s.z) - s.y) < 0.3 && waterAt(w, s.x, s.y, s.z) === undefined);
}
/** Where on the island a piece of it stands, and which way it faces. */
export type Standing = Placed & { y: number };

/**
 * Somewhere a kind would do: which way it would face there, and how long a rope it would hang by, in tenths of a metre.
 */
type Site = Spot & { yaw: number; rope: number };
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
  readonly sites = new Map<Where, { town: number; l: Site[] }[]>();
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

  private *look(): Generator<void> {
    const { w } = this;
    const rnd = seeded(20261);
    const seeds = starts(w);
    const wild = seeds.filter(s => PLACES.every(p => Math.hypot(p.x - s.x, p.z - s.z) > p.r + 8));
    const near = PLACES.map(p => seeds.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < p.r));
    const feet = new Map<number, Spot[]>();
    type Job = { q: Where; l: Site[]; town: number; tries: number; want: number; left: number };
    const jobs: Job[] = [];
    for (const k of this.kinds) {
      for (const q of k.where) {
        if (q.on) continue;
        // Verges are narrow, there is little snow, and not much under a cliff or a roof high enough to hang from, so
        // those take more finding, as does what belongs in one place alone.
        const tries =
          (q.by === 'road' || q.by === 'cliff' || q.by === 'sea' || q.hung || q.ground ? 1400 : 240) *
          (q.at?.length === 1 ? 8 : 1);
        const towns = q.at ? PLACES.flatMap((p, i) => (q.at!.includes(p.name) ? [i] : [])) : [-1];
        const l = towns.map(town => ({ town, l: [] as Site[] }));
        this.sites.set(q, l);
        for (const t of l)
          jobs.push({
            q,
            l: t.l,
            town: t.town,
            tries,
            want: t.town < 0 ? WIDE * (typeof q.n === 'number' ? q.n : q.n[1]) : EACH,
            left: 0,
          });
      }
    }
    for (const j of jobs) {
      if (j.q.by === 'cliff' && !feet.has(j.town)) feet.set(j.town, yield* foot(w, PLACES[j.town], rnd));
    }
    let n = 0;
    for (; this.rounds < EACH; this.rounds++) {
      for (const j of jobs) {
        // So many tries a round, whatever they come to, and those not needed go to the next.
        const upTo = Math.ceil((j.want * (this.rounds + 1)) / EACH);
        const from =
          j.q.by === 'woods' ? wild : j.q.by === 'cliff' ? feet.get(j.town)! : j.town < 0 ? seeds : near[j.town];
        j.left += (j.tries * j.want) / EACH;
        for (; j.left > 0 && j.l.length < upTo && (from.length || j.q.by === 'sea'); j.left--) {
          const at = j.q.by === 'sea' ? afloat(w, rnd) : attempt(w, j.q, from[Math.floor(rnd() * from.length)], rnd);
          if (at && j.l.every(o => Math.hypot(o.x - at.x, o.z - at.z) > 2)) j.l.push(at);
          if (++n % LOOKS === 0) yield;
        }
      }
    }
  }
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
  LOOT.every(l => Math.abs(l[0] - x) > LEFT + room || Math.abs(l[2] - z) > LEFT + room) &&
  !w.marks?.some(m => Math.hypot(m.x - x, m.z - z) < RIDE + room);
/** One attempt from somewhere people get to. */
function attempt(w: World, q: Where, s: Spot, rnd: () => number): Site | null {
  const a = rnd() * Math.PI * 2;
  if (q.by === 'wall' || q.by === 'cliff') {
    // Straight at whatever is that way, and then flat against it. A cliff may be the ground itself, going up.
    const cliff = q.by === 'cliff';
    const [dx, dz] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ][Math.floor(rnd() * 4)];
    const off = (rnd() - 0.5) * 8;
    const ox = s.x + dz * off;
    const oz = s.z + dx * off;
    const y = groundAt(w, ox, oz);
    if (!inside(w, ox, oz) || !walkable(w, s, ox, oz)) return null;
    const hit = cast(w, ox, y + 1.2, oz, dx, 0, dz, 12);
    if (!hit || hit.box < (cliff ? -1 : 0) || hit.dist < q.room + 1.4) return null;
    const x = hit.x - dx * (q.room + 0.04);
    const z = hit.z - dz * (q.room + 0.04);
    const g = groundAt(w, x, z);
    const side = q.room + (cliff ? 0.2 : 0.75);
    if (g !== y || waterAt(w, x, g, z) !== undefined || isRoad(w, x, z) || !unclaimed(w, x, z, q.room)) return null;
    // The wall goes on far enough either side, high and low, that this is no doorway or window.
    for (const u of [-side, 0, side]) {
      for (const v of cliff ? [0.4, 1.5, q.tall * 0.4, q.tall * 0.75] : [0.4, 1.2, Math.min(q.tall, 2.4)]) {
        const at = cast(w, x + dz * u, g + v, z + dx * u, dx, 0, dz, q.room + (cliff ? 0.8 : 0.2));
        if (!at || at.box < (cliff ? -1 : 0) || at.dist < q.room - 0.1) return null;
      }
    }
    for (const u of [-side, 0, side]) {
      for (const v of cliff ? [0, 0.8, 2, 2.8] : [0.8]) {
        if (groundAt(w, x + dz * u - dx * v, z + dx * u - dz * v) !== g) return null;
      }
    }
    const r = q.room - 0.02;
    if (overlaps(w, x - r, g + 0.05, z - r, x + r, g + q.tall, z + r)) return null;
    if (!fits(w, x - dx * (q.room + 0.6), g + 0.02, z - dz * (q.room + 0.6))) return null;
    return { x, y: g, z, yaw: Math.atan2(-dx, -dz), rope: 0 };
  }
  const far = 2 + rnd() * (q.by === 'woods' ? 26 : 15);
  const x = s.x + Math.cos(a) * far;
  const z = s.z + Math.sin(a) * far;
  const y = clear(w, x, z, q);
  if (y === null || !unclaimed(w, x, z, q.room)) return null;
  if (q.by === 'road') {
    let by = false;
    for (let i = 0; i < 16 && !by; i++)
      by = isRoad(w, x + Math.cos(i * 0.39) * (q.room + 2.5), z + Math.sin(i * 0.39) * (q.room + 2.5));
    if (!by) return null;
  }
  if (!walkable(w, s, x, z)) return null;
  if (q.hung) {
    const top = overhead(w, x, y, z, q.hung + 1.2, 9);
    return top === null ? null : { x, y: y + q.hung, z, yaw: a, rope: Math.round((top - y - q.hung) * 10) };
  }
  // Under nothing lower than a treetop, so never indoors or in a cave.
  if (cast(w, x, y + 0.5, z, 0, 1, 0, 4) || (q.tall > 3 && cast(w, x, y + 0.5, z, 0, 1, 0, q.tall + 1))) return null;
  // It faces the way people come from, near enough.
  return { x, y, z, yaw: Math.atan2(s.x - x, s.z - z) + (rnd() - 0.5) * 0.7, rope: 0 };
}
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

/** Picks a place for everything there is to be this match. */
export function placeAll(kinds: readonly Kind[], w: World, pieces: readonly Placed[], rnd: () => number): Toy[] {
  const toys: Toy[] = [];
  const survey = surveyOf(kinds, w);
  const visited = !!w.under;
  const mm = (n: number) => Math.round(n * 100) / 100;
  survey.finish();
  const between = (n: Where['n']) => (typeof n === 'number' ? n : n[0] + Math.floor(rnd() * (n[1] - n[0] + 1)));
  const put = (k: Kind, at: Spot, yaw: number, is: number) => {
    toys.push(newToy(toys.length, k, { x: mm(at.x), y: mm(at.y), z: mm(at.z) }, mm(yaw), is));
  };
  /** Nothing else of ours near, nor anything of whoever is visiting. */
  function free({ x, y, z }: Spot, q: Where) {
    const apart = q.by === 'sea' ? APART + 5 : APART + q.room - 1;
    const up = y - (q.hung ?? 0);
    const r = q.by === 'wall' || q.by === 'cliff' ? q.room - 0.02 : q.hung ? q.room : q.room + 0.9;
    for (const t of toys) {
      const dx = t.x - x;
      const dz = t.z - z;
      if (dx * dx + dz * dz < apart * apart) return false;
    }
    return !visited || !overlaps(w, x - r, up + 0.05, z - r, x + r, up + Math.max(q.tall, 2), z + r);
  }
  // The largest first, while there is still room for them.
  const jobs = kinds
    .flatMap(k => k.where.map(q => ({ k, q })))
    .sort((a, b) => +!!b.q.on - +!!a.q.on || b.q.room - a.q.room);
  for (const { k, q } of jobs) {
    /** Which way it comes, or how long its rope is or the legs under it are. */
    const way = (rope: number) => rope || (q.ways ? Math.floor(rnd() * q.ways) : 0);
    if (q.on) {
      const all = shuffle(
        pieces.filter(p => p.piece === q.on),
        rnd,
      );
      const n = Math.min(all.length, between(q.n));
      for (const p of all.slice(0, n)) {
        const [x, y, z] = q.off ?? [0, 0, 0];
        const [ox, oz] = spin(x, z, p.turn ?? 0);
        put(
          k,
          { x: p.x + ox, y: standsAt(w, p) + y, z: p.z + oz },
          (-(p.turn ?? 0) * Math.PI) / 2,
          way(q.legs ? Math.round(Number(p.set?.legs ?? q.legs) * 10) : 0),
        );
      }
      continue;
    }
    const towns = shuffle(
      survey.sites.get(q)!.filter(t => t.l.length),
      rnd,
    );
    for (let i = 0, n = towns.length ? between(q.n) : 0; i < n; i++) {
      // A different place for each until they run out, or the next one that has room.
      let at: Site | undefined;
      for (let j = 0; j < towns.length && !at; j++) {
        const { l } = towns[(i + j) % towns.length];
        const first = Math.floor(rnd() * l.length);
        for (let m = 0; m < l.length && !at; m++) {
          const o = l[(first + m) % l.length];
          if (free(o, q)) at = o;
        }
      }
      if (at) put(k, at, at.yaw, way(at.rope));
    }
  }
  return toys;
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
    if (y !== null && ok(x, y, z) && walkable(w, t, x, z))
      return { x: Math.round(x * 100) / 100, y, z: Math.round(z * 100) / 100 };
  }
  return null;
}
