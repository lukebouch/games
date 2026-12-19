import type { Point, Ship } from './rules.ts';
import { clamp } from '../../kit/math.ts';

export const islands = [
  [-92, 57, 43],
  [105, 5, 49],
  [-54, -139, 35],
  [45, 163, 29],
  [-200, -67, 52],
  [225, -107, 45],
  [-111, 258, 43],
  [247, 105, 45],
];
export const radius = 285,
  reload = 4,
  robotReload = 6.5,
  /** How fast a shell leaves the guns, and how fast it falls back. */
  muzzle = 148,
  gravity = 52,
  /** The nearest and farthest a volley can be laid, the farthest with the guns at 45 degrees. */
  closest = 25,
  farthest = (muzzle * muzzle) / gravity,
  /** How fast the guns rise and fall, in radians a second. */
  lift = 0.6,
  /** How far either side of the bow the guns turn, short of firing through their own funnels. */
  arc = 2.6,
  /** How fast the guns turn, in radians a second. */
  traverse = Math.PI / 2;
export const broadside = (s: Ship) => Math.abs(s.turret) >= Math.PI - arc;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The way from one spot to another, as a heading: 0 is up the map, turning clockwise. */
export const heading = (s: Point, p: Point) => Math.atan2(p.x - s.x, s.y - p.y);
export const bearing = (s: Ship, p: Point) => wrap(heading(s, p) - s.angle);
/** The elevation that lays a volley `range` off, on the low arc. */
export const elevationFor = (range: number) => Math.asin(clamp(range, closest, farthest) / farthest) / 2;
/** How far off a volley fired at this elevation comes down. */
export const rangeOf = (elevation: number) => farthest * Math.sin(2 * elevation);
/** How long a volley laid `range` off is in the air. */
export const flight = (range: number) => (2 * muzzle * Math.sin(elevationFor(range))) / gravity;
/** Where a rival will be when a shell fired now reaches it, near enough. `skill` 1 leads it fully. */
export function lead(s: Point, p: Ship, skill = 1) {
  const t = flight(distance(s, p)) * skill;
  return { x: p.x + Math.sin(p.angle) * p.speed * t, y: p.y - Math.cos(p.angle) * p.speed * t };
}
/** `aim` is the heading the captain wants the guns on and `range` how far off, or null to leave them be. */
export const idle = { dx: 0, dy: 0, fire: false, aim: null as number | null, range: null as number | null };
export function spawn(slot: number) {
  const angle = ([0, 4, 2, 6, 1, 5, 3, 7][slot] * Math.PI) / 4;
  return { slot, angle, x: -235 * Math.sin(angle), y: 235 * Math.cos(angle), hp: 100, speed: 8, reload: 0, sunk: 0, shield: 0, turret: 0, elevation: elevationFor(120) };
}
export function clear(s: Point, p: Point, land: number[][]) {
  const dx = p.x - s.x, dy = p.y - s.y;
  return !land.some(([x, y, r]) => {
    const t = clamp(((x - s.x) * dx + (y - s.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(s.x + t * dx - x, s.y + t * dy - y) < r;
  });
}
/** Lock when the sight crosses the predicted hull. A stick can use a wider cone to help aim. */
export function target(s: Ship, ships: Ship[], land: number[][], way: number, assist = 0) {
  let best = Infinity,
    lock: Ship | undefined;
  for (const p of ships) {
    if (p === s || p.sunk || p.shield) continue;
    const point = lead(s, p), range = distance(s, point);
    const off = Math.abs(wrap(heading(s, point) - way));
    const width = 2.5 + 11 * Math.abs(Math.sin(p.angle - way));
    if (off < best && range <= farthest && off < Math.max(assist, Math.atan2(width, range)) && clear(s, p, land)) {
      best = off;
      lock = p;
    }
  }
  return lock;
}
export function steer(s: Ship, k: typeof idle, land: number[][], dt: number) {
  s.angle += k.dx * dt * 0.84;
  s.speed += clamp(11 - 15 * k.dy - s.speed, -12 * dt, 8 * dt);
  s.x += s.speed * Math.sin(s.angle) * dt;
  s.y -= s.speed * Math.cos(s.angle) * dt;
  const d = Math.hypot(s.x, s.y);
  if (d > radius) {
    s.x *= radius / d;
    s.y *= radius / d;
  }
  for (const [x, y, r] of land) separate(s, x, y, r + 11);
  if (k.aim !== null) {
    // Kept within the arc, the guns go round the bow and never across the stern.
    const want = clamp(wrap(k.aim - s.angle), -arc, arc);
    s.turret += clamp(want - s.turret, -traverse * dt, traverse * dt);
  }
  if (k.range !== null) s.elevation += clamp(elevationFor(k.range) - s.elevation, -lift * dt, lift * dt);
}
export function separate(s: Ship, x: number, y: number, gap: number) {
  const d = Math.hypot(s.x - x, s.y - y);
  if (d >= gap) return;
  const a = Math.atan2(s.y - y, s.x - x);
  s.x = x + gap * Math.cos(a);
  s.y = y + gap * Math.sin(a);
}
/** Leave room for both bows head-on while keeping the old clearance when passing alongside. */
export function separateShips(s: Ship, other: Ship) {
  if (distance(s, other) >= 30) return;
  const way = heading(s, other);
  const length = 15 * (Math.abs(Math.cos(way - s.angle)) + Math.abs(Math.cos(way - other.angle)));
  separate(s, other.x, other.y, Math.max(18, length));
}
export function think(s: Ship, ships: Ship[], land: number[][]) {
  const rivals = ships.filter(p => p !== s && !p.sunk).sort((a, b) => distance(s, a) - distance(s, b));
  const goal = rivals[0] ?? { x: 0, y: 0 };
  let turn = bearing(s, goal);
  const near = land.find(([x, y, r]) => Math.hypot(s.x - x, s.y - y) < r + 33 && Math.abs(bearing(s, { x, y })) < 1.25);
  if (near) turn = bearing(s, { x: near[0], y: near[1] }) > 0 ? -1 : 1;
  // The guns go on the nearest rival they can see, leading it less well than a person would.
  const mark = rivals.find(p => !p.shield && distance(s, p) < 260 && clear(s, p, land));
  const spot = mark && lead(s, mark, 0.6),
    aim = spot ? heading(s, spot) : null,
    range = spot ? distance(s, spot) : null;
  const on =
    aim !== null &&
    range !== null &&
    Math.abs(wrap(aim - s.angle)) <= arc &&
    Math.abs(wrap(aim - s.angle - s.turret)) < 0.06 &&
    Math.abs(elevationFor(range) - s.elevation) < 0.015;
  return { dx: clamp(turn * 2, -1, 1), dy: distance(s, goal) < 45 ? 0.55 : -0.3, fire: on, aim, range };
}
