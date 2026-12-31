import { clamp, lerp } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';
import { HULL, middle, rushing, width, type Route, type Spot } from './river.ts';

export type Paddle = { dx: number; dy: number };
export type Control = Paddle & { cast: boolean };
export const IDLE: Control = { dx: 0, dy: 0, cast: false };
export const RANGE = 5.4;
export const PICKUP = 2.25;
export const RETURN = 1.35;
export const launch = () => ({
  x: 0,
  d: 0,
  vx: 0,
  speed: 0,
  lastRock: -1,
  shock: 0,
  bumps: 0,
  saved: 0,
  missed: 0,
  streak: 0,
  best: 0,
  mask: 0,
});
export type Raft = ReturnType<typeof launch>;

/** Ignore resting paddles. A solo player keeps full steering even with seven helpers. */
export function combine(crew: readonly (Paddle & { bot?: boolean })[]): Paddle {
  let x = 0,
    y = 0,
    n = 0,
    bx = 0,
    by = 0,
    bots = 0;
  for (const { dx, dy, bot } of crew) {
    if (!dx && !dy) continue;
    if (bot) {
      bx += dx;
      by += dy;
      bots++;
    } else {
      x += dx;
      y += dy;
      n++;
    }
  }
  return n ? { dx: x / n, dy: y / n } : bots ? { dx: bx / bots, dy: by / bots } : { dx: 0, dy: 0 };
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.d - b.d);
export function closest(r: Route, b: Raft) {
  const i = b.saved + b.missed;
  return r.pups[i] && apart(b, r.pups[i]) <= RANGE ? i : -1;
}
function save(b: Raft, i: number) {
  b.mask |= 1 << i;
  b.saved++;
  b.best = Math.max(b.best, ++b.streak);
  return i;
}
export function cast(r: Route, b: Raft) {
  const i = closest(r, b);
  return i < 0 ? -1 : save(b, i);
}
/** The next pup stays in play a little way behind the boat, until a throw can no longer reach it. */
export function rescue(r: Route, b: Raft) {
  const i = b.saved + b.missed;
  const p = r.pups[i];
  if (!p) return -1;
  if (b.d - p.d > RANGE) {
    b.streak = 0;
    b.missed++;
  } else if (apart(b, p) <= PICKUP) return save(b, i);
  return -1;
}

/** One server tick. The current keeps running even on the brakes. */
export function advance(r: Route, b: Raft, k: Paddle, current: number) {
  const speed = current + clamp(k.dy, -1, 1) * 1.45 + (rushing(r, b.d) ? 1.65 : 0);
  b.shock = Math.max(0, b.shock - TICK);
  b.speed = lerp(b.speed, speed * (b.shock > 0 ? 0.58 : 1), 0.075);
  b.vx = lerp(b.vx, clamp(k.dx, -1, 1) * 6.7, 0.104);
  const oldX = b.x;
  b.d = Math.min(r.length, b.d + TICK * b.speed);
  const centre = middle(r, b.d);
  const limit = width(r, b.d) - HULL;
  const inside = (x: number) => clamp(x, centre - limit, centre + limit);
  b.x = inside(b.x + b.vx * TICK);
  for (let i = 0; i < r.rocks.length; i++) {
    const rock = r.rocks[i];
    const distance = rock.d - b.d;
    if (distance > 4) break;
    const reach = HULL + rock.r;
    if (Math.abs(distance) >= reach) continue;
    const span = Math.sqrt(reach * reach - distance * distance);
    if (Math.abs(b.x - rock.x) >= span) continue;
    const bank = rock.x - middle(r, rock.d);
    const side = Math.abs(bank) > 4 ? -Math.sign(bank) : b.x < rock.x ? -1 : 1;
    const edge = rock.x + side * span;
    // A head-on hit has almost no sideways normal. Ride around the upstream
    // face a little each tick instead of snapping out to its full width.
    const slide = 12 * TICK;
    if (distance > 0 && (edge - oldX) * side > slide) {
      b.x = oldX + side * slide;
      b.d = rock.d - Math.sqrt(Math.max(0, reach * reach - (b.x - rock.x) ** 2));
    } else b.x = inside(edge);
    if (b.lastRock !== i) {
      b.lastRock = i;
      b.shock = 0.58;
      b.vx = side * 4;
      b.bumps++;
      b.streak = 0;
    }
  }
}
