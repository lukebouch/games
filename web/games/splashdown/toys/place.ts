// Finds somewhere for every toy at the start of a match, on the server: near the places its kind belongs at, on clear, level, dry ground that can be walked to, and somewhere else each time.
import { shuffle } from '../../../kit/math.ts';
import { fits } from '../../paintball/physics.ts';
import { spin } from '../../paintball/kit.ts';
import { cast, groundAt, overlaps, waterAt, type World } from '../../paintball/world.ts';
import type { Placed } from '../../paintball/level.ts';
import { LOOT, PLACES } from '../places.ts';
import { newToy, type Kind, type Toy, type Where } from './toy.ts';

/** What the ground is made of, by the colours scripts/splashdown-island/land.mjs paints it. */
const GROUND: Record<string, readonly string[]> = {
  road: ['#666b76', '#f0c94a', '#8b8580'],
  grass: ['#8fcb57', '#74b54c', '#8dc958', '#84c050', '#97b565', '#b9c572', '#6fa24c', '#628f48', '#7d9a4a', '#cdbd72'],
  sand: ['#f0d9a0', '#e6cb8e', '#b9c572'],
  snow: ['#f4f8fc', '#dfe9f3'],
};
const road = new Set(GROUND.road);
const capAt = (w: World, x: number, z: number) => w.terrain.cap[Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2)] ?? '';
const isRoad = (w: World, x: number, z: number) => road.has(capAt(w, x, z));
const inside = (w: World, x: number, z: number, edge = 12) => Math.abs(x) < w.w / 2 - edge && Math.abs(z) < w.d / 2 - edge;
/** How high the sea stands. */
const SEA = -0.6;
/** Metres kept between toys, and from anything to pick up. */
const APART = 7, LEFT = 1.6;

type Spot = { x: number; y: number; z: number };
/** Level, clear and dry for `room` metres round, with nobody's doorway or path squeezed by it, and open overhead. */
function clear(w: World, x: number, z: number, { room, tall, ground, hung }: Where): number | null {
  if (!inside(w, x, z)) return null;
  const y = groundAt(w, x, z), r = room + 0.25;
  if (waterAt(w, x, y + 0.02, z) !== undefined || y < SEA + 0.4) return null;
  if (ground && !ground.some(g => GROUND[g].includes(capAt(w, x, z)))) return null;
  // Every metre column under it is as high, and none of them is road.
  for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) for (let b = Math.floor(z - r); b <= Math.floor(z + r); b++) if (groundAt(w, a + 0.5, b + 0.5) !== y || isRoad(w, a + 0.5, b + 0.5)) return null;
  // Room to walk round it, and to stand in front of a door however near one is.
  const g = hung ? room : room + 0.9;
  if (overlaps(w, x - g, y + 0.05, z - g, x + g, y + Math.max(tall, 2), z + g)) return null;
  return y;
}
/** Whether someone can walk straight there, a step up or down at a time. */
function walkable(w: World, from: Spot, x: number, z: number): boolean {
  const dx = x - from.x, dz = z - from.z, n = Math.ceil(Math.hypot(dx, dz) / 0.5);
  let y = groundAt(w, from.x, from.z);
  for (let i = 1; i <= n; i++) {
    const a = from.x + dx * i / n, b = from.z + dz * i / n, h = groundAt(w, a, b);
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

/** Everywhere someone is known to be able to walk to that is out on the ground: what is for finding lies there, and people come in there. */
function starts(w: World): Spot[] {
  const all = [...LOOT.map(([x, y, z]) => ({ x, y, z })), ...w.scattered];
  return all.filter(s => Math.abs(groundAt(w, s.x, s.z) - s.y) < 0.3 && waterAt(w, s.x, s.y, s.z) === undefined);
}
/** Where on the island a piece of it stands, and which way it faces. */
export type Standing = Placed & { y: number };

export function placeAll(kinds: readonly Kind[], w: World, pieces: readonly Placed[], rnd: () => number): Toy[] {
  const toys: Toy[] = [], seeds = starts(w), mm = (n: number) => Math.round(n * 100) / 100;
  const between = (n: Where['n']) => typeof n === 'number' ? n : n[0] + Math.floor(rnd() * (n[1] - n[0] + 1));
  const wild = seeds.filter(s => PLACES.every(p => Math.hypot(p.x - s.x, p.z - s.z) > p.r + 8));
  const free = (x: number, z: number, room: number) => toys.every(t => Math.hypot(t.x - x, t.z - z) > APART + room - 1) && LOOT.every(l => Math.abs(l[0] - x) > LEFT + room || Math.abs(l[2] - z) > LEFT + room);
  const put = (k: Kind, at: Spot, yaw: number, is: number) => { toys.push(newToy(toys.length, k, { x: mm(at.x), y: mm(at.y), z: mm(at.z) }, mm(yaw), is)); };
  /** Which way it came, or for one that hangs, how long its rope is. */
  const way = (q: Where) => q.ways ? Math.floor(rnd() * q.ways) : 0;

  /** Spots all over a place with room to walk about, for what goes under cliffs, as little that is for finding lies there. */
  const foot = (p: { x: number; z: number; r: number }) => {
    const l: Spot[] = [];
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * p.r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (!inside(w, x, z)) continue;
      const s = { x, y: groundAt(w, x, z), z };
      let ways = 0; for (let k = 0; k < 8; k++) if (walkable(w, s, x + Math.cos(k * Math.PI / 4) * 6, z + Math.sin(k * Math.PI / 4) * 6)) ways++;
      if (ways >= 3 && waterAt(w, x, s.y + 0.02, z) === undefined) l.push(s);
    }
    return l;
  };
  /** One attempt from somewhere people get to. */
  function attempt(k: Kind, q: Where, s: Spot): boolean {
    const a = rnd() * Math.PI * 2;
    if (q.by === 'wall' || q.by === 'cliff') {
      // Straight at whatever is that way, and then flat against it. A cliff may be the ground itself, going up.
      const cliff = q.by === 'cliff';
      const [dx, dz] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)], off = (rnd() - 0.5) * 8, ox = s.x + dz * off, oz = s.z + dx * off, y = groundAt(w, ox, oz);
      if (!inside(w, ox, oz) || !walkable(w, s, ox, oz)) return false;
      const hit = cast(w, ox, y + 1.2, oz, dx, 0, dz, 12);
      if (!hit || hit.box < (cliff ? -1 : 0) || hit.dist < q.room + 1.4) return false;
      const x = hit.x - dx * (q.room + 0.04), z = hit.z - dz * (q.room + 0.04), g = groundAt(w, x, z), side = q.room + (cliff ? 0.2 : 0.75);
      if (g !== y || waterAt(w, x, g, z) !== undefined || isRoad(w, x, z) || !free(x, z, q.room)) return false;
      // The wall goes on far enough either side, high and low, that this is no doorway or window.
      for (const u of [-side, 0, side]) for (const v of cliff ? [0.4, 1.5, q.tall * 0.4, q.tall * 0.75] : [0.4, 1.2, Math.min(q.tall, 2.4)]) { const at = cast(w, x + dz * u, g + v, z + dx * u, dx, 0, dz, q.room + (cliff ? 0.8 : 0.2)); if (!at || at.box < (cliff ? -1 : 0) || at.dist < q.room - 0.1) return false; }
      for (const u of [-side, 0, side]) for (const v of cliff ? [0, 0.8, 2, 2.8] : [0.8]) if (groundAt(w, x + dz * u - dx * v, z + dx * u - dz * v) !== g) return false;
      const r = q.room - 0.02;
      if (overlaps(w, x - r, g + 0.05, z - r, x + r, g + q.tall, z + r)) return false;
      if (!fits(w, x - dx * (q.room + 0.6), g + 0.02, z - dz * (q.room + 0.6))) return false;
      put(k, { x, y: g, z }, Math.atan2(-dx, -dz), way(q));
      return true;
    }
    const far = 2 + rnd() * (q.by === 'woods' ? 26 : 15), x = s.x + Math.cos(a) * far, z = s.z + Math.sin(a) * far, y = clear(w, x, z, q);
    if (y === null || !free(x, z, q.room)) return false;
    if (q.by === 'road') { let by = false; for (let i = 0; i < 16 && !by; i++) by = isRoad(w, x + Math.cos(i * 0.39) * (q.room + 2.5), z + Math.sin(i * 0.39) * (q.room + 2.5)); if (!by) return false; }
    if (!walkable(w, s, x, z)) return false;
    if (q.hung) {
      const top = overhead(w, x, y, z, q.hung + 1.2, 9);
      if (top === null) return false;
      put(k, { x, y: y + q.hung, z }, a, Math.round((top - y - q.hung) * 10));
      return true;
    }
    // Under nothing lower than a treetop, so never indoors or in a cave.
    if (cast(w, x, y + 0.5, z, 0, 1, 0, 4) || q.tall > 3 && cast(w, x, y + 0.5, z, 0, 1, 0, q.tall + 1)) return false;
    // It faces the way people come from, near enough.
    put(k, { x, y, z }, Math.atan2(s.x - x, s.z - z) + (rnd() - 0.5) * 0.7, way(q));
    return true;
  }
  function afloat(k: Kind, q: Where): boolean {
    const x = (rnd() - 0.5) * (w.w - 40), z = (rnd() - 0.5) * (w.d - 40);
    if (waterAt(w, x, SEA - 0.1, z) !== SEA && Math.abs((waterAt(w, x, SEA - 0.1, z) ?? 9) - SEA) > 0.01) return false;
    for (const a of [0, 1, 2, 3, 4, 5]) if (groundAt(w, x + Math.cos(a) * 4, z + Math.sin(a) * 4) > SEA - 1.6) return false;
    // Near enough to shore that somebody can see it from there.
    let shore = false; for (let i = 0; i < 12 && !shore; i++) shore = groundAt(w, x + Math.cos(i * 0.52) * 45, z + Math.sin(i * 0.52) * 45) > 0;
    if (!shore || overlaps(w, x - 3, SEA - 1, z - 3, x + 3, 4, z + 3) || !free(x, z, 6)) return false;
    put(k, { x, y: SEA, z }, rnd() * 6, way(q));
    return true;
  }

  // The largest first, while there is still room for them.
  const jobs = kinds.flatMap(k => k.where.map(q => ({ k, q }))).sort((a, b) => +!!b.q.on - +!!a.q.on || b.q.room - a.q.room);
  for (const { k, q } of jobs) {
    if (q.on) {
      const all = shuffle(pieces.filter(p => p.piece === q.on), rnd), n = Math.min(all.length, between(q.n));
      for (const p of all.slice(0, n)) {
        const [x, y, z] = q.off ?? [0, 0, 0], [ox, oz] = spin(x, z, p.turn ?? 0);
        put(k, { x: p.x + ox, y: standsAt(w, p) + y, z: p.z + oz }, -(p.turn ?? 0) * Math.PI / 2, way(q));
      }
      continue;
    }
    const towns = shuffle(PLACES.filter(p => !p.sea).filter(p => !q.at || q.at.includes(p.name)), rnd);
    for (let i = 0, n = between(q.n); i < n; i++) {
      if (q.by === 'sea') { for (let t = 0; t < 400 && !afloat(k, q); t++); continue; }
      const p = towns[i % towns.length], near = q.by === 'woods' ? wild : q.by === 'cliff' ? foot(p) : q.at ? seeds.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < p.r) : seeds;
      // Verges are narrow and there is little snow and not much under a cliff, so those take more finding.
      const tries = q.by === 'road' || q.by === 'cliff' || q.ground ? 900 : 160; let done = false;
      for (let t = 0; t < tries && !done && near.length; t++) done = attempt(k, q, near[Math.floor(rnd() * near.length)]);
      // No room there after all, so anywhere it belongs, or failing that anywhere at all.
      const others = q.at ? seeds.filter(s => towns.some(p => Math.hypot(s.x - p.x, s.z - p.z) < p.r + 12)) : seeds;
      for (let t = 0; t < tries * 2 && !done; t++) { const from = t < tries && others.length ? others : seeds; done = attempt(k, q, from[Math.floor(rnd() * from.length)]); }
    }
  }
  return toys;
}
/** How high a piece of the island was put down. */
const standsAt = (w: World, p: Placed) => (w.terrain.lie ? w.terrain.lie[Math.floor(p.z + w.d / 2) * w.w + Math.floor(p.x + w.w / 2)] : groundAt(w, p.x, p.z)) + (p.y ?? 0);
/** Somewhere near for one that gets up and goes: clear, level, a short walk off, and out of everyone's sight. */
export function elsewhere(w: World, t: Toy, q: Where, rnd: () => number, ok: (x: number, y: number, z: number) => boolean): Spot | null {
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2, d = 2.5 + rnd() * 7, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, y = clear(w, x, z, q);
    if (y !== null && ok(x, y, z) && walkable(w, t, x, z)) return { x: Math.round(x * 100) / 100, y, z: Math.round(z * 100) / 100 };
  }
  return null;
}
