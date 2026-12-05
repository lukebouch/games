// What the ground is like anywhere in an arena: how high, how muddy or oily, and what solid is there to hit.
// The physics asks this every tick, and scene.ts may ask it too, so it gives the same answer on both sides.
import type { Arena, Patch, Pt } from './arenas.ts';
import { clamp } from '../../kit/math.ts';

/** Where the floor goes beyond the crumbling edge: far enough down that nothing comes back. */
export const PIT = -40;
/** How much soft edge a patch of mud or oil has, as a share of its size. */
const SOFT = 0.35;
/** A ramp's sides slope down over this many metres, so that driving on from the side is a bump rather than a wall. */
const RAMP_SIDE = 0.6;
/** Past its high end a ramp drops away over this little. */
const RAMP_DROP = 0.08;

/** How far inside a patch a point is: 1 well inside, falling to 0 at its edge. */
function inPatch(p: Patch, x: number, y: number) {
  const dx = x - p.x, dy = y - p.y, c = Math.cos(p.a), s = Math.sin(p.a), u = (dx * c + dy * s) / p.rx, v = (-dx * s + dy * c) / p.ry, d = Math.sqrt(u * u + v * v);
  return d >= 1 ? 0 : d <= 1 - SOFT ? 1 : (1 - d) / SOFT;
}

/** Height of a ramp at a point, or 0 off it. */
function onRamp(a: Arena, x: number, y: number) {
  let z = 0;
  for (const r of a.ramps) {
    const dx = x - r.x, dy = y - r.y, c = Math.cos(r.a), s = Math.sin(r.a), u = dx * c + dy * s + r.len / 2, v = Math.abs(-dx * s + dy * c);
    if (u < 0 || u > r.len + RAMP_DROP || v > r.wide / 2) continue;
    const along = u <= r.len ? u / r.len : 1 - (u - r.len) / RAMP_DROP, side = Math.min(1, (r.wide / 2 - v) / RAMP_SIDE);
    z = Math.max(z, r.high * along * side);
  }
  return z;
}

/** The floor's height. Past a crumbling edge there is none, only the pit. */
export function height(a: Arena, x: number, y: number, edge: number): number {
  if (a.crumble && edge > 0 && x * x + y * y > edge * edge) return PIT;
  let z = 0;
  if (a.bowl) {
    const r = Math.hypot(x, y), b = a.bowl;
    if (r > b.from) { const f = clamp((r - b.from) / (b.r - b.from), 0, 1.2); z += b.rise * f * f; }
  }
  return z + onRamp(a, x, y);
}
/** Which way the floor slopes, as how much it rises per metre east and north. Only the bowl and ramps tilt it. */
export function slope(a: Arena, x: number, y: number, edge: number): [number, number] {
  const e = 0.25, h0 = height(a, x, y, edge);
  if (h0 <= PIT) return [0, 0];
  const hx = height(a, x + e, y, edge), hy = height(a, x, y + e, edge);
  return [hx <= PIT ? 0 : (hx - h0) / e, hy <= PIT ? 0 : (hy - h0) / e];
}
/** How muddy and oily the floor is, 0 to 1 each. */
export function surface(a: Arena, x: number, y: number): { mud: number; oil: number } {
  let mud = a.mud, oil = 0;
  for (const p of a.patches) { const f = inPatch(p, x, y); if (f) mud = Math.max(mud, p.deep * f); }
  for (const p of a.oil) { const f = inPatch(p, x, y); if (f) oil = Math.max(oil, p.deep * f); }
  return { mud, oil };
}
/** On firm ground, not over the pit. */
export function inside(a: Arena, x: number, y: number, edge: number): boolean {
  return !a.crumble || edge <= 0 || x * x + y * y <= edge * edge;
}

/** A piece of wall. `nx`, `ny` face the side cars belong on; a wall that isn't a loop is solid from both sides. */
export type Seg = { ax: number; ay: number; bx: number; by: number; nx: number; ny: number; len: number; both: boolean; kind: 'concrete' | 'tyres' | 'fence' };
/** A wall's corner that points in at the cars, which can poke into a car's side. */
export type Corner = { x: number; y: number; kind: 'concrete' | 'tyres' | 'fence' };
export type Solids = { segs: Seg[]; corners: Corner[] };
const made = new WeakMap<Arena, Solids>();
/** The arena's walls as pieces, worked out once. A loop's inside is the side its middle is on. */
export function solids(a: Arena): Solids {
  let s = made.get(a);
  if (s) return s;
  s = { segs: [], corners: [] };
  for (const w of a.walls) {
    // Points on top of each other, such as where two arcs meet, are one point.
    const pts = w.points.filter((p, i, all) => { const q = all[(i + all.length - 1) % all.length]; return (i === 0 && !w.loop) || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
    const n = pts.length, ends = w.loop ? n : n - 1;
    // Which way round the loop goes: inside is to the left of the way it goes when the area is positive.
    let area = 0;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }
    const left = area > 0 ? 1 : -1;
    for (let i = 0; i < ends; i++) {
      const p = pts[i], q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      s.segs.push({ ax: p[0], ay: p[1], bx: q[0], by: q[1], nx: (-dy / len) * left, ny: (dx / len) * left, len, both: !w.loop, kind: w.kind });
    }
    // A corner pokes in where the wall turns away from the inside.
    for (let i = 0; i < n; i++) {
      if (!w.loop && (i === 0 || i === n - 1)) { s.corners.push({ x: pts[i][0], y: pts[i][1], kind: w.kind }); continue; }
      const o: Pt = pts[(i + n - 1) % n], p = pts[i], q = pts[(i + 1) % n];
      const cross = (p[0] - o[0]) * (q[1] - p[1]) - (p[1] - o[1]) * (q[0] - p[0]);
      if (w.loop && cross * left < -1e-6) s.corners.push({ x: p[0], y: p[1], kind: w.kind });
    }
  }
  made.set(a, s);
  return s;
}
