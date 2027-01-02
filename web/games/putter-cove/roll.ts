// A ball rolls independently. Four small steps at the match's 60 Hz keep
// even a full putt from missing a rail, a tunnel or the cup between frames.
import { BALL, CUP, TUNNEL, type Hole, type Point } from './course.ts';
import { clamp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';

const SPEED = 810;
const DRAG = 300;
const CATCH = 265;
const STEPS = 4;
const DT = TICK / STEPS;
export type Shot = { angle: number; power: number };
export type Ball = Point & { vx: number; vy: number; in: boolean; locked: boolean; trips: number; hits: number };
export function ballAt(p: Point): Ball {
  return { x: p.x, y: p.y, vx: 0, vy: 0, in: false, locked: false, trips: 0, hits: 0 };
}
export const resting = (b: Ball) => b.vx === 0 && b.vy === 0;
export function aimAt(b: Point, p: Point): Shot {
  const x = p.x - b.x,
    y = p.y - b.y;
  return { angle: Math.atan2(y, x), power: Math.min(1, Math.sqrt(2 * DRAG * Math.hypot(x, y)) / SPEED) };
}
export function putt(b: Ball, shot: Shot) {
  const speed = SPEED * clamp(shot.power, 0, 1);
  b.vx = Math.cos(shot.angle) * speed;
  b.vy = Math.sin(shot.angle) * speed;
}

/** Vector from the nearest point on the centre line to p. */
function offLine(h: Hole, p: Point, out: Point) {
  let best = Infinity;
  for (let i = 1; i < h.route.length; i++) {
    const a = h.route[i - 1],
      z = h.route[i];
    const x = z.x - a.x,
      y = z.y - a.y;
    const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y), 0, 1);
    const dx = p.x - a.x - x * t,
      dy = p.y - a.y - y * t;
    const d = dx * dx + dy * dy;
    if (d < best) {
      best = d;
      out.x = dx;
      out.y = dy;
    }
  }
  return best;
}
const near = (a: Point, b: Point, r: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
const delta = { x: 0, y: 0 };
export function inside(h: Hole, p: Point) {
  return offLine(h, p, delta) <= (h.width / 2 - BALL + 1e-6) ** 2 && !h.buoys.some(d => near(d, p, d.r + BALL - 1e-6));
}

function bounce(b: Ball, x: number, y: number, depth: number, spring: number) {
  b.x += x * depth;
  b.y += y * depth;
  const approach = b.vx * x + b.vy * y;
  if (approach >= 0) return;
  b.vx -= (1 + spring) * approach * x;
  b.vy -= (1 + spring) * approach * y;
  if (approach < -45) b.hits++;
}

function banks(h: Hole, b: Ball) {
  const edge = h.width / 2 - BALL;
  const d2 = offLine(h, b, delta);
  if (d2 > edge * edge) {
    const d = Math.sqrt(d2);
    bounce(b, -delta.x / d, -delta.y / d, d - edge, 0.78);
  }
  for (const o of h.buoys) {
    if (!near(o, b, o.r + BALL)) continue;
    const x = b.x - o.x,
      y = b.y - o.y,
      d = Math.hypot(x, y);
    bounce(b, x / d, y / d, o.r + BALL - d, 0.95);
  }
}

function tunnel(b: Ball, [a, z]: [Point, Point]) {
  const from = near(a, b, TUNNEL) ? a : near(z, b, TUNNEL) ? z : null;
  if (!from) {
    b.locked = false;
  } else if (!b.locked) {
    const to = from === a ? z : a;
    b.x = to.x;
    b.y = to.y;
    b.locked = true;
    b.trips++;
  }
}

export function move(h: Hole, b: Ball) {
  for (let k = 0; k < STEPS && !resting(b); k++) {
    let drag = DRAG;
    for (const s of h.sand) if (near(s, b, s.r)) drag = DRAG * 3;
    const speed = Math.hypot(b.vx, b.vy);
    const dt = Math.min(DT, speed / drag);
    const f = Math.max(0, 1 - (drag * DT) / speed);
    // Mean speed during the step, including a partial last step to rest.
    b.x += (b.vx * dt * (1 + f)) / 2;
    b.y += (b.vy * dt * (1 + f)) / 2;
    b.vx *= f;
    b.vy *= f;
    banks(h, b);
    if (h.pipes) tunnel(b, h.pipes);
    if (speed <= CATCH && near(b, h.cup, CUP - 2)) {
      b.x = h.cup.x;
      b.y = h.cup.y;
      b.vx = b.vy = 0;
      b.in = true;
      return;
    }
  }
}
