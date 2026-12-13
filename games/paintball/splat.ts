// A splash is a patch of adjoining squares, smaller flecks and, on walls, runs of paint.
import { inside } from './bake.ts';
import { chance } from './chance.ts';
import { wadeDepth, type Box, type World } from './world.ts';

type Deco = (x: number, z: number) => Box[];
type Point = [number, number, number];
/** u runs across the wall, v up it (along z for a floor). */
export function plane(n: readonly number[]) {
  const ax = Math.abs(n[0]) > 0.5 ? 0 : Math.abs(n[1]) > 0.5 ? 1 : 2;
  return { ax, sign: n[ax] > 0 ? 1 : -1, u: ax === 0 ? 2 : 0, v: ax === 1 ? 2 : 1 };
}
export type Tile = {
  p: Point; w: number; h: number;
  /** Exposed edges in order -u, +u, -v, +v. */
  edges: number;
  /** A drip stretches from this height over the given number of seconds. */
  run?: { top: number; seconds: number };
};

/** Check all four corners and move the tile out onto any trim that covers it. */
function place(w: World, deco: Deco, face: ReturnType<typeof plane>, p: Point, size: number, water: boolean) {
  const { ax, sign, u, v } = face, e = size * 0.49, at = p[ax];
  for (let i = 0; i < 4; i++) {
    const a = i & 1 ? e : -e, b = i & 2 ? e : -e;
    p[u] += a; p[v] += b;
    if (Math.abs(p[0]) > w.w / 2 || Math.abs(p[2]) > w.d / 2) return false;
    if (water) {
      if (!wadeDepth(w, p[0], at - 0.01, p[2]) || inside(w, ...p)) return false;
    } else {
      p[ax] = at - sign * 0.02;
      if (!inside(w, ...p)) return false;
      p[ax] = at + sign * 0.02;
      if (inside(w, ...p)) return false;
      p[ax] = at;
    }
    p[u] -= a; p[v] -= b;
  }
  if (water) return true;
  for (const b of deco(p[0], p[2])) {
    const lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
    if (p[u] < lo[u] - e || p[u] > hi[u] + e || p[v] < lo[v] - e || p[v] > hi[v] + e) continue;
    const out = sign > 0 ? hi[ax] : lo[ax], back = sign > 0 ? lo[ax] : hi[ax];
    if ((out - p[ax]) * sign <= 0 || (back - p[ax]) * sign > 0.01) continue;
    if ((out - at) * sign > 0.2 || p[u] - e < lo[u] || p[u] + e > hi[u] || p[v] - e < lo[v] || p[v] + e > hi[v]) return false;
    p[ax] = out;
  }
  return true;
}

/** Seeded so a restored splash has the same outline and dried runs as the original. */
export function splash(w: World, deco: Deco, seed: number, at: readonly number[], n: readonly number[], water = false, fleck = 0) {
  const face = plane(n), { ax, u, v } = face, tiles: Tile[] = [];
  const point = (x: number, y: number, size: number) => {
    const p: Point = [at[0], at[1], at[2]];
    p[u] += x; p[v] += y;
    return place(w, deco, face, p, size, water) ? p : null;
  };
  if (fleck) {
    const p = point(0, 0, fleck);
    if (p) tiles.push({ p, w: fleck, h: fleck, edges: 15 });
    return tiles;
  }
  const r = chance(seed), s = 0.09 + r() * 0.05, angle = r() * Math.PI * 2, lobes = 3 + Math.floor(r() * 4);
  const body = new Map<number, Tile>();
  // A solid core, with longer fingers radiating out at different angles on each hit.
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const a = Math.atan2(j, i) + angle, d = Math.hypot(i, j);
    const radius = 2.8 + 0.45 * Math.cos(2 * a) + 1.45 * Math.max(0, Math.cos(lobes * a)) ** 3 + (r() - 0.5) * 1.2;
    if (d > radius && (d > 6 || r() > (d < radius + 0.9 ? 0.24 : 0.12))) continue;
    const size = d <= radius ? s : s * (0.23 + r() * 0.49);
    const jitter = s - size;
    const p = point(i * s + (r() - 0.5) * jitter, j * s + (r() - 0.5) * jitter, size);
    if (!p) continue;
    const tile = { p, w: size, h: size, edges: 15 };
    tiles.push(tile);
    if (size === s) body.set(i * 16 + j, tile);
  }
  const neighbours = [-16, 16, -1, 1];
  for (const [k, t] of body) for (let i = 0; i < 4; i++) {
    if (body.get(k + neighbours[i])?.p[ax] === t.p[ax]) t.edges &= ~(1 << i);
  }
  if (ax === 1) return tiles;

  // Follow the wall down in small steps. Stop at the first gap, ledge or change of trim.
  for (const i of [r() < 0.5 ? -2 : -1, 0, r() < 0.5 ? 2 : 1]) {
    if (i && r() < 0.4) continue;
    let k = i * 16;
    if (!body.has(k)) continue;
    while (body.has(k - 1)) k--;
    const t = body.get(k)!, top = t.p[1] - s / 2, width = s * (0.44 + 0.29 * r());
    const steps = Math.floor(3 + r() * (i ? 4 : 7));
    let len = 0;
    for (let j = 0; j < steps; j++) {
      const p = point(i * s, top - at[1] - len - width / 2, width);
      if (!p || p[ax] !== t.p[ax]) break;
      len += width;
    }
    if (len < 2 * width) continue;
    const run = { top, seconds: 0.65 + 2.5 * len + r() * 0.6 };
    const middle = (y: number): Point => [t.p[0], y, t.p[2]];
    tiles.push({ p: middle(top - (len - width) / 2), w: width * 0.62, h: len - width, edges: 3, run });
    tiles.push({ p: middle(top - len + width / 2), w: width, h: width, edges: 7, run });
  }
  return tiles;
}
