// What an avalanche does to whoever is in its way, a tick at a time: it takes them off their feet and along with it,
// sunk in it to the chest, and sets round them where it stops, until they have dug themselves out. The server and
// browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { push } from '../wave/swept.ts';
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
const AGAIN = G.ticks(0.3);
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
  const r = G.HALF - 0.02;
  return Math.max(
    groundAt(w, x - r, z - r),
    groundAt(w, x + r, z - r),
    groundAt(w, x - r, z + r),
    groundAt(w, x + r, z + r),
  );
}

export const snowed: Way = (w, b, m, k) => {
  const u = b.snow;
  if (!b.slip && !u) return null;
  if (b.drive || b.seat || (b.rail && b.rail.on !== 'flung') || (b.whirl && b.whirl.t >= 0)) {
    delete b.snow;
    return null;
  }
  if (u && u.t < 0) return digs(w, b, m, k, u);
  const s = b.slip && snowAt(w, b.x, b.z, b.slip);
  const v = s ? Math.sqrt(s.vx * s.vx + s.vz * s.vz) : 0;
  if (!u) {
    if (!s || (b.mount ?? b).y > s.y - 0.12 || v < 0.6) return null;
    if (s.deep < (b.mount ? BELLY : DEEP) || v < FAST) {
      // What they ride wades on through it.
      if (b.mount) return null;
      // Up to the shins in it they are slowed, and carried a little.
      const f = Math.min(1, s.deep / DEEP);
      b.pace = (b.pace ?? 1) * (1 - SLOWS * f);
      push(under(w), b, s.vx * f * 0.35 * TICK, s.vz * f * 0.35 * TICK);
      return null;
    }
    delete b.swim;
    delete b.glide;
    delete b.line;
    delete b.rail;
    delete b.mount;
    delete b.perch;
    b.snow = { t: 0, y: b.y, since: 0 };
  }
  const t = b.snow!.t;
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  const out = !s || s.y - b.y < 0.15;
  if (out || v < SETS) {
    // It has run out, or run on without them, or sets round them.
    if (out && !b.ground && b.snow!.since < HOLDS) {
      b.vy = Math.max(-16, b.vy - G.GRAVITY * TICK);
      P.carried(under(w), b);
      b.snow = { t: t + 1, y: b.y, since: b.snow!.since + 1 };
      return false;
    }
    if (!out && s.y - b.y > SHALLOW && t > 10) {
      b.snow = { t: -1, y: b.y, since: 0 };
      b.vx = b.vy = b.vz = 0;
      b.ground = true;
      return digs(w, b, m, { ...k, b: k.b & ~K.JUMP }, b.snow);
    }
    delete b.snow;
    return null;
  }
  const sin = Math.sin(k.yaw);
  const cos = Math.cos(k.yaw);
  const l = Math.max(1, Math.sqrt(k.side * k.side + k.fwd * k.fwd));
  const dx = (cos * k.side - sin * k.fwd) / l;
  const dz = (-sin * k.side - cos * k.fwd) / l;
  const e = 1 - 1 / (1 + GRIPS * TICK);
  b.vx += (s.vx + dx * STRUGGLE - b.vx) * e;
  b.vz += (s.vz + dz * STRUGGLE - b.vz) * e;
  // As deep as it lets them sink, and less if they swim for it.
  const want = s.y - Math.min(s.deep, SUNK) * (k.b & K.JUMP ? SWIMS : 1);
  const up = (want - b.y) * 9;
  b.vy = up > 11 ? 11 : up < -16 ? -16 : up;
  P.carried(under(w), b);
  b.wade = false;
  P.trigger(m, { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) }, b);
  b.snow = { t: t + 1, y: b.y, since: 0 };
  return false;
};
/** Stuck where it set: each kick gets them a little further up, until they are out on top of it. */
function digs(w: World, b: Jumper, m: P.Weapon, k: K.Control, u: Snowed): boolean {
  const press = !!(k.b & K.JUMP) && (!b.jumping || u.since >= AGAIN);
  const s: Snow | null | undefined = b.slip && snowAt(w, b.x, b.z, b.slip);
  const top = Math.max(topOf(w, b.x, b.z), s ? s.y : -1e9);
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  // Never so deep that their eyes are under.
  let y = Math.max(u.y, top - SUNK);
  if (press) y += KICK;
  b.vx = b.vy = b.vz = 0;
  b.ground = true;
  b.climb = b.crouch = b.wade = false;
  if (y > top - 0.12) {
    delete b.snow;
    b.y = top + 0.01;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
    // Out with a hop.
    if (press) {
      b.vy = 3.2;
      b.ground = false;
    }
    return P.trigger(m, k, b);
  }
  // Eased up, rather than all at once.
  b.y += Math.min(y - b.y, 3 * TICK);
  b.snow = { t: -1, y, since: press ? 0 : u.since + 1 };
  return P.trigger(m, top - b.y > ARMS ? { ...k, b: k.b & ~(K.FIRE | K.USE | K.ZOOM) } : k, b);
}
