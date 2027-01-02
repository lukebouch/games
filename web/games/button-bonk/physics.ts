import { TICK } from '../../shared/protocol.ts';

export type Spot = { x: number; y: number };

export const RINGS = [
  { radius: 8, points: 5 },
  { radius: 17, points: 3 },
  { radius: 27, points: 1 },
];

export function points({ x, y }: Spot) {
  const distance = Math.hypot(x, y);
  return RINGS.find(ring => distance <= ring.radius)?.points ?? 0;
}

export type Button = Spot & { vx: number; vy: number; turn: number };
export type Shot = { angle: number; power: number };

const SPEED = 108,
  DRAG = 49;

export function button(place: number): Button {
  const angle = Math.PI / 2 + (place * Math.PI) / 4;
  return { x: 40 * Math.cos(angle), y: 40 * Math.sin(angle), vx: 0, vy: 0, turn: 0 };
}

export function flick(b: Button, { angle, power }: Shot) {
  b.vx = Math.cos(angle) * power * SPEED;
  b.vy = Math.sin(angle) * power * SPEED;
}

function slide(b: Button, dt: number) {
  const speed = Math.hypot(b.vx, b.vy);
  if (!speed) return;
  const next = Math.max(0, speed - DRAG * dt);
  const travel = ((speed + next) * Math.min(dt, speed / DRAG)) / 2;
  b.x += (b.vx / speed) * travel;
  b.y += (b.vy / speed) * travel;
  b.turn += travel / 10;
  b.vx *= next / speed;
  b.vy *= next / speed;
}

export const HALF = 50,
  RADIUS = 4.25,
  SPOOL = 5;
const LIMIT = HALF - RADIUS;
type Strike = (where: Spot, speed: number, button: boolean) => void;

function rail(b: Button, hit?: Strike) {
  for (const axis of ['x', 'y'] as const) {
    const sign = Math.sign(b[axis]);
    if (Math.abs(b[axis]) <= LIMIT) continue;
    const key = axis === 'x' ? 'vx' : 'vy';
    b[axis] = sign * LIMIT;
    if (b[key] * sign > 0) {
      hit?.(b, Math.abs(b[key]), false);
      b[key] *= -0.84;
    }
  }
}

/** Only the speed along the line joining the centers changes hands. A reel never moves. */
function bump(a: Button, other: Spot, b: Button | null, hit?: Strike) {
  const dx = a.x - other.x,
    dy = a.y - other.y;
  const gap = RADIUS + (b ? RADIUS : SPOOL);
  const square = dx * dx + dy * dy;
  if (square >= gap * gap) return;
  const distance = Math.sqrt(square);
  const nx = distance ? dx / distance : 1,
    ny = distance ? dy / distance : 0;
  const share = b ? 0.5 : 1;
  const undo = (gap - distance) * share;
  a.x += nx * undo;
  a.y += ny * undo;
  if (b) {
    b.x -= nx * undo;
    b.y -= ny * undo;
  }
  const approach = ((b?.vx ?? 0) - a.vx) * nx + ((b?.vy ?? 0) - a.vy) * ny;
  if (approach <= 0) return;
  const impulse = approach * share * 1.9;
  a.vx += impulse * nx;
  a.vy += impulse * ny;
  if (b) {
    b.vx -= impulse * nx;
    b.vy -= impulse * ny;
  }
  hit?.({ x: a.x - nx * RADIUS, y: a.y - ny * RADIUS }, approach, !!b);
}

/** A server tick, also used to trace a shot in the browser. */
export function step(buttons: Button[], spools: readonly Spot[], hit?: Strike) {
  for (let n = 0; n < 2; n++) {
    for (const b of buttons) slide(b, TICK / 2);
    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      for (let j = 0; j < i; j++) bump(b, buttons[j], buttons[j], hit);
      for (const spool of spools) bump(b, spool, null, hit);
      rail(b, hit);
    }
  }
}

/** Reels sit well clear of the starts. Their gaps shift between rounds. */
export function spools(table: number, round: number, rounds: number): Spot[] {
  const n = table === 1 ? 4 : table === 2 ? 6 : 0;
  // From a rotating seat the pinwheel advances an equal fraction of its 120° pattern per round.
  const offset = table === 1 ? Math.PI / 8 : Math.PI / 9 + (round - 1) * (Math.PI / 4 - (2 * Math.PI) / 3 / rounds);
  return Array.from({ length: n }, (_, i) => {
    const angle = (i * Math.PI * 2) / n + offset;
    const d = table === 1 ? 22 : i % 2 === 0 ? 20 : 27;
    return { x: d * Math.cos(angle), y: d * Math.sin(angle) };
  });
}

/** Follow a flick in isolation. Other players' aim cannot affect this guide. */
export function trace(start: Spot, shot: Shot, reels: readonly Spot[]): Spot[] {
  const b = { ...button(0), x: start.x, y: start.y };
  const path = [{ x: b.x, y: b.y }];
  const solo = [b];
  flick(b, shot);
  for (let i = 1; i <= 3 / TICK; i++) {
    step(solo, reels);
    if (i % 3 === 0 || (!b.vx && !b.vy)) path.push({ x: b.x, y: b.y });
    if (!b.vx && !b.vy) break;
  }
  return path;
}
