// How squirrels move. Browsers run this ahead of the server, so it must come out the same on both: no luck, no clock,
// and nothing that isn't in a Body or a Control.
import { clamp, toward } from '../../kit/math.ts';

export type Spot = { x: number; y: number };
export type Control = { dx: number; dy: number; dash: boolean };
/** `rest` is how long until they can dash again, and `slot` which stump is theirs. */
export type Body = Spot & { id: number; vx: number; vy: number; rest: number; carry: number; slot: number };
export type Hit =
  | { e: 'dash'; id: number; x: number; y: number }
  | { e: 'bump'; id: number; to: number; x: number; y: number };

/** The field, in metres. */
export const W = 16;
export const H = 9;
export const RADIUS = 0.4;
/** How many acorns fit in a squirrel's cheeks. */
export const MOST = 3;
/** How near something has to be to be picked up, and how near home to unload. */
export const REACH = 0.65;
export const DOOR = 0.85;
/** Seconds from one dash to the next. */
export const REST = 1.3;
/** How fast they run, how fast they get there, and what each acorn takes off it. */
const SPEED = 4.6;
const GRIP = 34;
const BURDEN = 0.13;
/** How fast a dash is, for how long, and how fast it sends whoever it hits. */
const DASH = 10;
const DASHING = 0.22;
const KNOCK = 7;
export const IDLE: Control = { dx: 0, dy: 0, dash: false };

/** Where each slot's stump is: round the edge, far from each other for the first few. */
const HOMES: readonly (readonly [x: number, y: number])[] = [
  [1.2, 1.2],
  [14.8, 7.8],
  [14.8, 1.2],
  [1.2, 7.8],
  [8, 1.2],
  [8, 7.8],
  [1.2, 4.5],
  [14.8, 4.5],
];
export const home = (slot: number): Spot => {
  const [x, y] = HOMES[slot % HOMES.length];
  return { x, y };
};
export const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const newBody = (id: number, slot: number): Body => ({
  id,
  slot,
  ...home(slot),
  vx: 0,
  vy: 0,
  rest: 0,
  carry: 0,
});
export const dashing = (b: Body) => b.rest > REST - DASHING;

/** One tick of everybody. Moves them in place, and says what happened. */
export function step(bodies: readonly Body[], control: (id: number) => Control, dt: number): Hit[] {
  const hits: Hit[] = [];
  for (const b of bodies) run(b, control(b.id), dt, hits);
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) part(bodies[i], bodies[j], hits);
  }
  return hits;
}
function run(b: Body, { dx, dy, dash }: Control, dt: number, hits: Hit[]) {
  const push = Math.hypot(dx, dy);
  b.rest = Math.max(0, b.rest - dt);
  if (dash && !b.rest && push > 0.2) {
    b.vx = (dx / push) * DASH;
    b.vy = (dy / push) * DASH;
    b.rest = REST;
    hits.push({ e: 'dash', id: b.id, x: b.x, y: b.y });
  }
  if (!dashing(b)) {
    const top = SPEED * (1 - BURDEN * b.carry);
    const over = Math.max(1, push); // a diagonal is no faster
    b.vx = toward(b.vx, (dx / over) * top, GRIP * dt);
    b.vy = toward(b.vy, (dy / over) * top, GRIP * dt);
  }
  b.x = clamp(b.x + b.vx * dt, RADIUS, W - RADIUS);
  b.y = clamp(b.y + b.vy * dt, RADIUS, H - RADIUS);
}
/** Pushes two that overlap apart, and knocks one back if the other dashed into it. */
function part(a: Body, b: Body, hits: Hit[]) {
  const d = apart(a, b);
  if (d >= RADIUS * 2) return;
  // Right on top of each other, any way out will do.
  const nx = d ? (b.x - a.x) / d : 1;
  const ny = d ? (b.y - a.y) / d : 0;
  const by = RADIUS - d / 2;
  a.x -= nx * by;
  a.y -= ny * by;
  b.x += nx * by;
  b.y += ny * by;
  if (dashing(a) !== dashing(b)) hits.push(dashing(a) ? knock(a, b, nx, ny) : knock(b, a, -nx, -ny));
}
/** `a` dashes into `b`, along `nx` and `ny`. */
function knock(a: Body, b: Body, nx: number, ny: number): Hit {
  b.vx = nx * KNOCK;
  b.vy = ny * KNOCK;
  a.vx *= 0.2;
  a.vy *= 0.2;
  a.rest = REST - DASHING; // a dash is over when it hits something
  return { e: 'bump', id: a.id, to: b.id, x: b.x, y: b.y };
}
