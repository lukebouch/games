// Finding each kind somewhere to be: pasture, shallows, ledges, perches, burrows and the ways out of caves. Worked out
// from the island as it is when a match starts, so nothing here has to change when the island does.
import { overlaps, type World } from '../../../engine/world.ts';
import { can, cellAt, depthAt, floorAt, walks, type Land, type Needs } from './land.ts';
import type { Home, Kind } from './kinds.ts';

export type Place = { x: number; z: number };
export type Perch = Place & { y: number; yaw: number };
/** How far it is from one place to another over the ground. */
export const gap = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
export const middle = (l: Land, c: number): Place => ({
  x: (c % l.w) + 0.5 - l.w / 2,
  z: Math.floor(c / l.w) + 0.5 - l.d / 2,
});
const within = ([x, z, r]: Home, rnd: () => number): Place => {
  const a = rnd() * Math.PI * 2;
  const d = Math.sqrt(rnd()) * r;
  return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
};
/** Every metre within a home, by its place in the land. */
export function* cells(l: Land, [x, z, r]: Home): Generator<number> {
  for (let k = Math.max(0, Math.floor(z - r + l.d / 2)); k <= Math.min(l.d - 1, z + r + l.d / 2); k++) {
    for (let i = Math.max(0, Math.floor(x - r + l.w / 2)); i <= Math.min(l.w - 1, x + r + l.w / 2); i++) {
      const dx = i + 0.5 - l.w / 2 - x;
      const dz = k + 0.5 - l.d / 2 - z;
      if (dx * dx + dz * dz <= r * r) yield k * l.w + i;
    }
  }
}
/** Out under the sky and not in among the corn, on ground it likes. */
const likes = (l: Land, k: Kind, c: number) =>
  can(l, k.needs, c) && l.head[c] > 40 && !l.thick[c] && (!k.on.length || k.on.includes(l.of[c]));
/**
 * Somewhere in a home with room for a herd of `n`: the place with the most good ground about it, of a few looked at.
 * Null if the home is no good to them.
 */
export function pasture(l: Land, k: Kind, home: Home, n: number, rnd: () => number, tries = 26): Place | null {
  let best: Place | null = null;
  let most = 0;
  const r = 2 + Math.sqrt(n) * k.size[0];
  for (let i = 0; i < tries; i++) {
    const p = within(home, rnd);
    const c = cellAt(l, p.x, p.z);
    if (c < 0 || !likes(l, k, c)) continue;
    let good = 0;
    for (let j = 0; j < 14; j++) {
      const a = j * 2.4;
      const d = r * Math.sqrt((j + 1) / 14);
      if (likes(l, k, cellAt(l, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d))) good++;
    }
    if (good > most) {
      most = good;
      best = p;
    }
  }
  return most >= Math.min(8, 3 + n) ? best : null;
}
/** Somewhere to stand within `r` of a place that can be walked straight to from it, or null. */
export function beside(l: Land, n: Needs, at: Place, r: number, rnd: () => number, least = 0): Place | null {
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const d = least + Math.sqrt(rnd()) * (r - least);
    const x = at.x + Math.cos(a) * d;
    const z = at.z + Math.sin(a) * d;
    if (can(l, n, cellAt(l, x, z)) && walks(l, n, at.x, at.z, x, z) === 1) return { x, z };
  }
  return null;
}
/** The edge of some water within `r`: where to stand to drink, facing it. */
export function brink(l: Land, n: Needs, at: Place, r: number, rnd: () => number): { from: Place; to: Place } | null {
  const first = rnd() * Math.PI * 2;
  for (let i = 0; i < 12; i++) {
    const a = first + (i * Math.PI) / 6;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (let d = 2; d < r; d++) {
      const x = at.x + dx * d;
      const z = at.z + dz * d;
      const c = cellAt(l, x, z);
      if (c < 0) break;
      if (depthAt(l, c) > 0.1) {
        const from = { x: x - dx * 1.4, z: z - dz * 1.4 };
        if (can(l, n, cellAt(l, from.x, from.z)) && walks(l, n, at.x, at.z, from.x, from.z) === 1)
          return { from, to: { x, z } };
        break;
      }
    }
  }
  return null;
}
/** Dry places by water deep enough to go under in, each with where that is, for whoever lies on the shore. */
export function shores(l: Land, k: Kind, home: Home, n: number, rnd: () => number): { dry: Place; deep: Place }[] {
  const all: { dry: Place; deep: Place }[] = [];
  for (const c of cells(l, home)) {
    if (
      depthAt(l, c) > 0 ||
      !can(l, k.needs, c) ||
      l.head[c] < 40 ||
      (k.on.length && !k.on.includes(l.of[c])) ||
      rnd() > 0.3
    )
      continue;
    const dry = middle(l, c);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      let deep: Place | null = null;
      for (let d = 3; d <= 13; d += 2) {
        const x = dry.x + Math.cos(a) * d;
        const z = dry.z + Math.sin(a) * d;
        if (depthAt(l, cellAt(l, x, z)) > 0.85) {
          deep = { x, z };
          break;
        }
      }
      if (deep && walks(l, k.needs, dry.x, dry.z, deep.x, deep.z) === 1) {
        all.push({ dry, deep });
        break;
      }
    }
  }
  if (!all.length) return [];
  // Hauled out together.
  const first = all[Math.floor(rnd() * all.length)];
  return all
    .sort(
      (a, b) =>
        Math.hypot(a.dry.x - first.dry.x, a.dry.z - first.dry.z) -
        Math.hypot(b.dry.x - first.dry.x, b.dry.z - first.dry.z),
    )
    .filter((s, i, l) => l.findIndex(o => Math.hypot(o.dry.x - s.dry.x, o.dry.z - s.dry.z) < k.size[0] * 0.9) === i)
    .slice(0, n * 2);
}
/** Ledges to stand on with a long way down beside them, for whoever is not afraid of that. */
export function ledges(l: Land, k: Kind, home: Home, rnd: () => number): Place[] {
  const out: Place[] = [];
  for (const c of cells(l, home)) {
    const y = l.y[c];
    if (y < 6 || l.head[c] < 40 || !k.on.includes(l.of[c]) || depthAt(l, c)) continue;
    let down = 0;
    let up = 0;
    for (const o of [2, -2, 2 * l.w, -2 * l.w]) {
      const at = l.y[c + o];
      if (at === undefined) continue;
      if (y - at > 1.9) down++;
      if (at - y > 1.9) up++;
    }
    // A drop on one side, and more often than not a wall on another.
    if (down && (up || rnd() < 0.3)) out.push(middle(l, c));
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.filter(
    (p, i) => i < 1400 && out.findIndex(o => Math.abs(o.x - p.x) < 1.6 && Math.abs(o.z - p.z) < 1.6) === i,
  );
}
/** Whether a spring from one place to another clears what is between. */
export function springs(l: Land, a: Place, b: Place): boolean {
  const y0 = floorAt(l, a.x, a.z);
  const y1 = floorAt(l, b.x, b.z);
  const high = 0.7 + Math.max(0, y1 - y0) * 0.35;
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  if (d < 1.6 || d > 6.5 || y1 - y0 > 4 || y0 - y1 > 7) return false;
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    if (floorAt(l, a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u) > y0 + (y1 - y0) * u + 4 * high * u * (1 - u) + 0.25)
      return false;
  }
  return true;
}
/** Tops of things to sit up on, well clear of the ground. */
export function perches(w: World, l: Land, home: Home, n: number, rnd: () => number): Perch[] {
  const out: Perch[] = [];
  const [hx, hz, r] = home;
  for (let i = Math.floor(rnd() * 50); i < w.boxes.length; i++) {
    const b = w.boxes[i];
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    if (
      b.deco ||
      b.hide ||
      (x - hx) ** 2 + (z - hz) ** 2 > r * r ||
      b.x1 - b.x0 < 0.35 ||
      b.z1 - b.z0 < 0.35 ||
      b.x1 - b.x0 > 14 ||
      b.z1 - b.z0 > 14
    )
      continue;
    // At an edge of it, looking out.
    const side = Math.floor(rnd() * 4);
    const sx = side === 0 ? 1 : side === 1 ? -1 : 0;
    const sz = side === 2 ? 1 : side === 3 ? -1 : 0;
    const px = sx ? (sx > 0 ? b.x1 - 0.2 : b.x0 + 0.2) : b.x0 + 0.2 + rnd() * (b.x1 - b.x0 - 0.4);
    const pz = sz ? (sz > 0 ? b.z1 - 0.2 : b.z0 + 0.2) : b.z0 + 0.2 + rnd() * (b.z1 - b.z0 - 0.4);
    const floor = floorAt(l, px, pz);
    if (
      b.y1 < floor + 2 ||
      b.y1 > floor + 24 ||
      overlaps(w, px - 0.3, b.y1 + 0.03, pz - 0.3, px + 0.3, b.y1 + 1, pz + 0.3)
    )
      continue;
    out.push({ x: px, y: b.y1, z: pz, yaw: Math.atan2(-sx, -sz) });
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.filter((p, i) => out.findIndex(o => Math.hypot(o.x - p.x, o.z - p.z, o.y - p.y) < 0.9) === i).slice(0, n);
}
/** The highest ground within a home, for those who circle over it. */
export function summit(l: Land, home: Home): number {
  let top = 0;
  for (const c of cells(l, home)) {
    if (l.y[c] > top) top = l.y[c];
  }
  return top;
}

export type Cave = {
  roof: Perch[];
  /** From the middle of them to over the mouth, x, z and y of each corner. */
  out: number[];
};
/** Places to hang under the roof of a cave, and the way out of it. Null where there is no cave. */
export function cave(w: World, l: Land, home: Home, n: number, rnd: () => number): Cave | null {
  const lie = w.terrain.lie;
  const inside: number[] = [];
  if (!lie) return null;
  const roofed = (c: number) => lie[c] - l.y[c] > 2.2 && l.head[c] >= 19 && l.head[c] < 110;
  for (const c of cells(l, home)) {
    if (roofed(c)) inside.push(c);
  }
  if (inside.length < 20) return null;
  // The darkest part: as far as can be from the open, a metre at a time from every way out of it.
  const from = new Map<number, number>();
  const queue: number[] = [];
  for (const c of inside) {
    if (!queue.length || rnd() < 0.02) queue.splice(0, queue.length, c);
  }
  const start = queue[0];
  from.set(start, -1);
  let mouth = -1;
  for (let q = 0; q < queue.length && q < 3000 && mouth < 0; q++) {
    const c = queue[q];
    for (const o of [1, -1, l.w, -l.w]) {
      const t = c + o;
      if (t < 0 || t >= l.y.length || from.has(t) || Math.abs(l.y[t] - l.y[c]) > 1.1 || l.head[t] < 16) continue;
      from.set(t, c);
      queue.push(t);
      if (l.head[t] === 255 && l.head[t + 2 * o] === 255) {
        mouth = t;
        break;
      }
    }
  }
  if (mouth < 0) return null;
  const way: number[] = [];
  for (let c = mouth; c >= 0; c = from.get(c)!) way.push(c);
  way.reverse();
  const out: number[] = [];
  const up = (c: number) => l.y[c] + Math.min((l.head[c] / 10) * 0.55, 2.4);
  const each = Math.max(1, Math.ceil(way.length / 7));
  for (let i = 0; i < way.length; i += each) {
    const p = middle(l, way[i]);
    out.push(p.x, p.z, up(way[i]));
  }
  const p = middle(l, mouth);
  out.push(p.x, p.z, up(mouth), p.x, p.z, lie[mouth] + 9);
  const at = middle(l, start);
  const near = inside.filter(c => {
    const q = middle(l, c);
    return Math.hypot(q.x - at.x, q.z - at.z) < 7 && l.head[c] < 80;
  });
  if (near.length < 4) return null;
  const roof = Array.from({ length: n }, () => {
    const c = near[Math.floor(rnd() * near.length)];
    const q = middle(l, c);
    return { x: q.x + rnd() * 0.8 - 0.4, z: q.z + rnd() * 0.8 - 0.4, y: l.y[c] + l.head[c] / 10, yaw: rnd() * 6 };
  });
  return { roof, out };
}
