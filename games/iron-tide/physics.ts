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
  reload = 1.65,
  velocity = 138;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const bearing = (s: Ship, p: Point) => wrap(Math.atan2(p.x - s.x, s.y - p.y) - s.angle);
export const idle = { dx: 0, dy: 0, fire: false };
export function spawn(slot: number) {
  const angle = ([0, 4, 2, 6, 1, 5, 3, 7][slot] * Math.PI) / 4;
  return { slot, angle, x: -235 * Math.sin(angle), y: 235 * Math.cos(angle), hp: 100, speed: 8, reload: 0, sunk: 0, shield: 0 };
}
export function clear(s: Point, p: Point, land: number[][]) {
  const dx = p.x - s.x, dy = p.y - s.y;
  return !land.some(([x, y, r]) => {
    const t = clamp(((x - s.x) * dx + (y - s.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(s.x + t * dx - x, s.y + t * dy - y) < r;
  });
}
export function target(s: Ship, ships: Ship[], land: number[][]) {
  let best = 0.51,
    lock: Ship | undefined;
  for (const p of ships) {
    if (p === s || p.sunk || p.shield) continue;
    const off = Math.abs(bearing(s, p));
    if (off < best && clear(s, p, land)) {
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
}
export function separate(s: Ship, x: number, y: number, gap: number) {
  const d = Math.hypot(s.x - x, s.y - y);
  if (d >= gap) return;
  const a = Math.atan2(s.y - y, s.x - x);
  s.x = x + gap * Math.cos(a);
  s.y = y + gap * Math.sin(a);
}
export function think(s: Ship, ships: Ship[], land: number[][]) {
  const rivals = ships.filter(p => p !== s && !p.sunk).sort((a, b) => distance(s, a) - distance(s, b));
  const goal = rivals[0] ?? { x: 0, y: 0 };
  let turn = bearing(s, goal);
  const near = land.find(([x, y, r]) => Math.hypot(s.x - x, s.y - y) < r + 33 && Math.abs(bearing(s, { x, y })) < 1.25);
  if (near) turn = bearing(s, { x: near[0], y: near[1] }) > 0 ? -1 : 1;
  return { dx: clamp(turn * 2, -1, 1), dy: distance(s, goal) < 45 ? 0.55 : -0.3, fire: !!target(s, ships, land) };
}
