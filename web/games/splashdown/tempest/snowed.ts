// What an avalanche does to whoever is in its way, a tick at a time: it takes them off their feet and along with it,
// sunk in it to the chest, and sets round them where it stops, until they have dug themselves out. The server and
// browsers both run it.
import { JUMP, type Control } from '../fight/messages.ts';
import { carried, fits, trigger, unstick, type Weapon } from '../fight/guns.ts';
import { GRAVITY, HALF, ticks } from '../fight/numbers.ts';
import { clamp } from '../../../kit/math.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { push } from '../wave/swept.ts';
import { heldJump, lose, struggle, unarmed } from './caught.ts';
import { LASTS, snowAt, type Slip, type Snow } from './slide.ts';

export type { Slip };
/**
 * Taken along by it for `t` ticks so far, or stuck where it set, `-1`, and then how high they have worked their feet,
 * and how many ticks ago they last kicked, or have been over it rather than in it.
 */
export type Snowed = { t: number; y: number; since: number };

/** How deep it has to be, in metres, and how fast, in metres a second, to take someone off their feet. */
const DEEP = 0.42;
const FAST = 2.4;
/** How deep it has to be to have them off an animal's back. */
const BELLY = 0.8;
/**
 * How deep they are in it at the most, in metres, with their eyes just out, and how much of that they keep out of by
 * swimming for it.
 */
const SUNK = 1.38;
const SWIMS = 0.55;
/**
 * How quickly it has them going at its own speed, and how fast they can work their way across it, in metres a second.
 */
const GRIPS = 7;
const STRUGGLE = 2.4;
/**
 * Slower than this, in metres a second, it has set, for them. Less of it than this over their feet, in metres, and they
 * just step out.
 */
const SETS = 1;
const SHALLOW = 0.4;
/** How far up each kick gets them, in metres, and ticks between two while the button is held. */
const KICK = 0.26;
const AGAIN = ticks(0.3);
/** Ticks they fly on with it when it drops away under them, over a step, before it has let go of them for good. */
const HOLDS = 14;
/** How much of their pace wading through what still moves costs them. */
const SLOWS = 0.55;
/** Deeper in it than this, in metres, they can't lift a gun. */
const ARMS = 1.15;

/** The avalanche goes on by a tick for them, whatever else they do. */
export function slidesOn(b: Jumper) {
  if (!b.slip) return;
  const { id, face, t } = b.slip;
  if (t + 1 < LASTS) b.slip = { id, face, t: t + 1 };
  else delete b.slip;
}
/** Whether they are being swept along. */
export const sliding = (b: Jumper) => !!b.snow && b.snow.t >= 0;
/** Whether they are stuck in it. */
export const buried = (b: Jumper) => !!b.snow && b.snow.t < 0;

const loose = new WeakMap<World, World>();
/** The same field without what snow has set on it, for whoever is in that. */
function under(w: World): World {
  let l = loose.get(w);
  if (!l) {
    loose.set(w, (l = { ...w }));
    delete l.high;
  }
  return l;
}
/** The highest snow that has set within their reach there, or the ground. */
function topOf(w: World, x: number, z: number) {
  const r = HALF - 0.02;
  return Math.max(
    groundAt(w, x - r, z - r),
    groundAt(w, x + r, z - r),
    groundAt(w, x - r, z + r),
    groundAt(w, x + r, z + r),
  );
}

export const snowed: Way = (w, b, m, k) => {
  if (!b.slip && !b.snow) return null;
  if (elsewhere(b)) {
    delete b.snow;
    return null;
  }
  if (buried(b)) return digs(w, b, m, k, b.snow!);
  const snow = b.slip && snowAt(w, b.x, b.z, b.slip);
  const speed = snow ? Math.sqrt(snow.vx * snow.vx + snow.vz * snow.vz) : 0;
  if (!b.snow) {
    if (!snow || !knocks(w, b, snow, speed)) return null;
    lose(b);
    b.snow = { t: 0, y: b.y, since: 0 };
  }
  heldJump(b, k);
  const over = !snow || snow.y - b.y < 0.15;
  if (over && !b.ground && b.snow.since < HOLDS) return flies(w, b, b.snow);
  if (over || speed < SETS) {
    // It has run out, or run on without them, or sets round them.
    if (!over && snow.y - b.y > SHALLOW && b.snow.t > 10) return sets(w, b, m, k);
    delete b.snow;
    return null;
  }
  return goesAlong(w, b, m, k, snow, b.snow.t);
};
/** Whether they are in or on something that it doesn't have them out of. */
const elsewhere = (b: Jumper) =>
  !!b.drive || !!b.seat || (!!b.rail && b.rail.on !== 'flung') || (!!b.whirl && b.whirl.t >= 0);

/** Whether snow that moves has them off their feet. Shallow or slow, it only holds up whoever wades in it. */
function knocks(w: World, b: Jumper, snow: Snow, speed: number) {
  if ((b.mount ?? b).y > snow.y - 0.12 || speed < 0.6) return false;
  if (snow.deep >= (b.mount ? BELLY : DEEP) && speed >= FAST) return true;
  // What they ride wades on through it.
  if (!b.mount) wades(w, b, snow);
  return false;
}

/** Up to the shins in it they are slowed, and carried a little. */
function wades(w: World, b: Jumper, snow: Snow) {
  const f = Math.min(1, snow.deep / DEEP);
  b.pace = (b.pace ?? 1) * (1 - SLOWS * f);
  push(under(w), b, snow.vx * f * 0.35 * TICK, snow.vz * f * 0.35 * TICK);
}

/** On through the air with it, where it has dropped away under them. */
function flies(w: World, b: Jumper, { t, since }: Snowed) {
  b.vy = Math.max(-16, b.vy - GRAVITY * TICK);
  carried(under(w), b);
  b.snow = { t: t + 1, y: b.y, since: since + 1 };
  return false;
}

/** It comes to rest round them, and from now on they have to dig. */
function sets(w: World, b: Jumper, m: Weapon, k: Control) {
  b.snow = { t: -1, y: b.y, since: 0 };
  b.vx = b.vy = b.vz = 0;
  b.ground = true;
  return digs(w, b, m, { ...k, b: k.b & ~JUMP }, b.snow);
}

/** Swept along, for `t` ticks so far, in snow that is on the move. */
function goesAlong(w: World, b: Jumper, m: Weapon, k: Control, snow: Snow, t: number) {
  const way = struggle(k);
  const e = 1 - 1 / (1 + GRIPS * TICK);
  b.vx += (snow.vx + way.x * STRUGGLE - b.vx) * e;
  b.vz += (snow.vz + way.z * STRUGGLE - b.vz) * e;
  // As deep as it lets them sink, and less if they swim for it.
  const want = snow.y - Math.min(snow.deep, SUNK) * (k.b & JUMP ? SWIMS : 1);
  b.vy = clamp((want - b.y) * 9, -16, 11);
  carried(under(w), b);
  b.wade = false;
  trigger(m, unarmed(k), b);
  b.snow = { t: t + 1, y: b.y, since: 0 };
  return false;
}
/** Stuck where it set: each kick gets them a little further up, until they are out on top of it. */
function digs(w: World, b: Jumper, m: Weapon, k: Control, had: Snowed): boolean {
  const press = !!(k.b & JUMP) && (!b.jumping || had.since >= AGAIN);
  const snow = b.slip && snowAt(w, b.x, b.z, b.slip);
  const top = Math.max(topOf(w, b.x, b.z), snow ? snow.y : -1e9);
  heldJump(b, k);
  // Never so deep that their eyes are under.
  let y = Math.max(had.y, top - SUNK);
  if (press) y += KICK;
  b.vx = b.vy = b.vz = 0;
  b.ground = true;
  b.climb = b.crouch = b.wade = false;
  if (y > top - 0.12) {
    delete b.snow;
    b.y = top + 0.01;
    if (!fits(w, b.x, b.y, b.z)) unstick(w, b);
    // Out with a hop.
    if (press) {
      b.vy = 3.2;
      b.ground = false;
    }
    return trigger(m, k, b);
  }
  // Eased up, rather than all at once.
  b.y += Math.min(y - b.y, 3 * TICK);
  b.snow = { t: -1, y, since: press ? 0 : had.since + 1 };
  return trigger(m, top - b.y > ARMS ? unarmed(k) : k, b);
}
