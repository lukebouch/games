// What something eaten does to how they get about, a tick at a time. The server and browsers both run it, so it goes by
// nothing but the world, their body and their controls.
// It is all done round the step on foot: what they ask for is changed before it, and what came of it after. None of it
// takes anyone higher than spring boots would, up a wall, or past the edge of the island.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { groundAt, slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { heading, room } from '../gadgets/ledge.ts';
import type { Jumper } from '../jumper.ts';
import { seaAt } from '../sea/surface.ts';
import { DOWNWIND } from '../skies/today.ts';
import { FROG, FROST, HICCUP, HOP, HOT, ITCH, LIGHT, SLIP, STUCK, lasting, type Effect } from './plants.ts';

/**
 * What they have eaten: its effect, how many ticks are left of how many, and which of plants.ts PLANTS it was. `n`
 * counts whatever the effect has to count, and `up` is there while they are in the air by its doing.
 */
export type Ate = { k: Effect; t: number; of: number; p: number; n: number; up?: true };

/** How much faster a pepper has them run. */
const HURRY = 1.3;
/**
 * As light as a dandelion clock: how much of their weight is gone on the way up, how fast they come down, in metres a
 * second, how hard the air stops them if they fall faster, and how fast the wind takes them along once they are off the
 * ground.
 */
const LIFT = 0.4;
const SINK = 2.4;
const BRAKE = 45;
const WIND = 2.2;
/**
 * How hard the bounds are that they go along in, in metres a second, and how many ticks they touch the ground between
 * two.
 */
const BOUND = 3;
const TOUCH = 3;
/** How high each hop of a jumping bean's is, one after another, as a share of a jump. */
const HOPS = [1, 0.62, 0.86, 0.5, 0.95, 0.7] as const;
/**
 * Nothing to hold on to underfoot: how hard they can push off, how slowly they stop, in metres a second each second,
 * and how much faster than a run they get.
 */
const SHOVE = 7;
const SKID = 1.7;
const FASTER = 1.2;
/** A frog's leap: how fast up and along, in metres a second. It is lower than a jump, and longer. */
const LEAP = 5.4;
const FAR = 10.5;
/**
 * Honey on their boots: how much of their pace is left, how fast they slide down a wall they push up against, and how
 * hard they can jump.
 */
const STICKY = 0.55;
const SLIDE = 0.28;
const HEAVY = 5;
/**
 * Ice under their feet is this far over the water, holds them if they come down onto it, and forms if they are no
 * deeper in it than that, in metres. A sea that runs faster than so many metres a second breaks it.
 */
const OVER = 0.02;
const FORMS = 0.62;
const BREAKS = 1.2;
/** Ticks they can stand still before an itch gets the better of them, and ticks to each side of the jig. */
const BEAR = 36;
const JIG = 9;
/** Ticks between hiccups, and how hard one is. */
export const HIC = 104;
const JOLT = 3.1;

/** They eat something. Whatever they had before is over. */
export function eat(b: Jumper, k: Effect, plant: number) {
  b.ate = { k, t: lasting(k), of: lasting(k), p: plant, n: 0 };
}

/**
 * A tick less of it, whatever they are doing. Water puts out a pepper and washes off honey, and so does an avalanche.
 */
export function digest(w: World, b: Jumper, k: K.Control) {
  const a = b.ate;
  if (!a) return;
  if (a.t <= 1 || ((a.k === HOT || a.k === STUCK) && (b.wade || b.swim || b.tumble || b.snow))) {
    delete b.ate;
    return;
  }
  b.ate = { ...a, t: a.t - 1 };
  // Afloat, a jump gets them up onto ice of their own.
  if (a.k === FROST && b.swim && !b.swim.under && k.b & K.JUMP && !b.jumping) {
    const y = icy(w, b, b.y + 9);
    if (y !== null && P.fits(w, b.x, y, b.z)) {
      delete b.swim;
      b.y = y;
      b.vy = 0;
      b.crouch = false;
      b.ground = b.jumping = true;
    }
  }
}

/** The top of the ice that would bear them there, or null. `from` is how high their feet have been. */
export function icy(w: World, b: Pick<Jumper, 'x' | 'z' | 'tide'>, from: number): number | null {
  const s = seaAt(w, b.x, b.z, b.tide);
  let y = s && s.vx * s.vx + s.vz * s.vz < BREAKS * BREAKS ? s.y : -Infinity;
  if (!s && b.tide) return null;
  for (const q of w.water) {
    if (!q.deep && q.y > y && b.x >= q.x0 && b.x < q.x1 && b.z >= q.z0 && b.z < q.z1 && groundAt(w, b.x, b.z) < q.y)
      y = q.y;
  }
  return from >= y - FORMS && y > -Infinity ? y + OVER : null;
}
/** Which way they push against something upright that is right in front of them. */
function against(w: World, b: Jumper, k: K.Control): boolean {
  const [x, z, l] = heading(k);
  const touch = (axis: 0 | 2, d: number) =>
    Math.abs(d) > 0.35 && Math.abs(room(w, b, axis, Math.sign(d) * 0.06)) < 0.055;
  return l > 0.3 && (touch(0, x) || touch(2, z));
}

/** A step on foot with something at work in them, as each effect is told of it. */
type Stepping = {
  w: World;
  b: Jumper;
  /** What they press, and what is asked of the step on foot instead. */ k: K.Control;
  ask: K.Control;
  /** Which way they mean to go, and how much. */ dx: number;
  dz: number;
  len: number;
  /** Whether they were on the ground before it, and how high they were. */ was: boolean;
  y0: number;
  /** They have only now pressed for a jump, and they hold that or a crouch. */ press: boolean;
  held: boolean;
  /** They have just jumped. */ leapt: boolean;
  /** They hang on to a wall, by the honey on them. */ clings: boolean;
  /** As in Ate. */ t: number;
  n: number;
  up?: true;
};
type Change = (s: Stepping) => void;

/** What each has them do instead of what they ask for. */
const BEFORE: Partial<Record<Effect, Change>> = {
  [HOT](s) {
    const { b, k, len } = s;
    // There is no standing still, nor any creeping.
    s.ask = { ...k, b: k.b & ~K.CROUCH, side: len ? k.side : 0, fwd: len ? k.fwd : 1 };
    const l = Math.sqrt(s.ask.side * s.ask.side + s.ask.fwd * s.ask.fwd);
    s.ask.side /= l;
    s.ask.fwd /= l;
    b.pace = (b.pace ?? 1) * HURRY;
  },
  [LIGHT](s) {
    const { w, b } = s;
    if (s.was || b.climb) return;
    // In one of their own little bounds they can still jump.
    if (s.up && s.press) {
      b.ground = true;
      b.vy = 0;
      s.up = undefined;
    } else if (!b.wade) {
      float(b);
      blown(w, b);
    }
  },
  [SLIP](s) {
    if (s.was && !s.b.wade) s.ask = skid(s.w, s.b, s.k, s.dx, s.dz, s.len);
  },
  [FROG](s) {
    if (!s.was && s.up) s.b.pace = FAR / G.RUN;
  },
  [STUCK](s) {
    const { w, b, k } = s;
    b.pace = (b.pace ?? 1) * STICKY;
    s.clings = !s.was && !b.jet && b.vy < 0.5 && !(k.b & K.CROUCH) && against(w, b, k);
    if (s.clings) b.vy = G.GRAVITY * TICK - SLIDE;
  },
  [ITCH](s) {
    s.n = s.len > 0.1 || !s.was ? 0 : s.n + 1;
    if (s.n > BEAR) s.ask = { ...s.k, side: Math.floor(s.n / JIG) % 2 ? 0.55 : -0.55 };
  },
};
/** What comes of the step for each, once it has been taken. */
const AFTER: Partial<Record<Effect, Change>> = {
  [LIGHT](s) {
    const { b } = s;
    s.n = b.ground ? s.n + 1 : 0;
    // On a stair or a kerb they wait until they are up it.
    if (b.ground && s.n > TOUCH && s.len > 0.3 && !s.held && b.vx * b.vx + b.vz * b.vz > 8) {
      b.vy = BOUND;
      b.ground = false;
      s.up = true;
      s.n = 0;
    }
  },
  [HOP](s) {
    const { b } = s;
    if (!b.ground || s.held || b.wade) return;
    b.vy = G.JUMP * HOPS[s.n % HOPS.length];
    b.ground = false;
    s.n++;
    // There is no time to stop between two, so those who mean to are helped to.
    if (s.len < 0.1) {
      b.vx *= 0.3;
      b.vz *= 0.3;
    }
  },
  [FROG](s) {
    const { b, len } = s;
    if (!s.leapt || len <= 0.2) return;
    b.vy = LEAP;
    b.vx = (s.dx / len) * FAR;
    b.vz = (s.dz / len) * FAR;
    s.up = true;
    s.n++;
  },
  [STUCK](s) {
    const { b } = s;
    if (s.leapt) b.vy = Math.min(b.vy, HEAVY);
    if (s.clings && !b.ground) {
      b.vy = Math.min(b.vy, 0);
      b.climb = true;
    }
  },
  [HICCUP](s) {
    const { b } = s;
    if (s.t % HIC !== HIC >> 1) return;
    s.n++;
    if (b.ground) {
      b.vy = JOLT;
      b.ground = false;
    }
  },
  [FROST](s) {
    const { w, b } = s;
    const y = icy(w, b, s.y0);
    if (y === null || b.y >= y || !P.fits(w, b.x, y, b.z, P.heightOf(b))) {
      s.n = 0;
      return;
    }
    b.y = y;
    b.wade = false;
    if (b.vy <= 0) {
      b.vy = 0;
      b.ground = true;
    }
    s.n++;
  },
};

/** What the step on foot does with their controls, given what they have eaten. `go` is that step. */
export function fed(w: World, b: Jumper, k: K.Control, go: (k: K.Control) => boolean): boolean {
  if (b.ride || b.glide || b.line) return go(k);
  const a = b.ate!;
  const [dx, dz, len] = heading(k);
  const s: Stepping = {
    w,
    b,
    k,
    ask: k,
    dx,
    dz,
    len,
    was: b.ground,
    y0: b.y,
    press: !!(k.b & K.JUMP) && !b.jumping,
    held: !!(k.b & (K.JUMP | K.CROUCH)),
    leapt: false,
    clings: false,
    t: a.t,
    n: a.n,
    up: a.up,
  };
  BEFORE[a.k]?.(s);
  const ball = go(s.ask);
  // Whatever put them out, or in the water, has put an end to this too.
  if (!b.ate) return ball;
  s.leapt = s.was && !b.ground && b.vy > G.JUMP - 1;
  if (b.ground || b.climb || b.wade) s.up = undefined;
  AFTER[a.k]?.(s);
  b.ate = { k: a.k, t: a.t, of: a.of, p: a.p, n: s.n, ...(s.up ? { up: s.up } : {}) };
  return ball;
}
/** Up more slowly than anyone else, and down more slowly still. */
function float(b: Jumper) {
  if (b.vy > 0) {
    if (b.vy <= G.JUMP && !b.boots && !b.jet) b.vy += G.GRAVITY * LIFT * TICK;
  } else if (b.vy < -SINK) {
    b.vy = Math.min(b.vy + BRAKE * TICK, G.GRAVITY * TICK - SINK);
  } else {
    b.vy = Math.max(b.vy + G.GRAVITY * 0.7 * TICK, G.GRAVITY * TICK - SINK);
  }
}
/**
 * On ice, or as good as: they get going slowly, and go on going. What is asked of the step on foot is just what comes
 * of that.
 */
function skid(w: World, b: Jumper, k: K.Control, dx: number, dz: number, len: number): K.Control {
  const top = G.RUN * (b.pace ?? 1) * FASTER;
  const wx = dx * top;
  const wz = dz * top;
  const ex = wx - b.vx;
  const ez = wz - b.vz;
  const e = Math.sqrt(ex * ex + ez * ez);
  const a = (len > 0.05 ? SHOVE : SKID) * TICK;
  const f = e > a ? a / e : 1;
  const vx = b.vx + ex * f;
  const vz = b.vz + ez * f;
  const v = Math.sqrt(vx * vx + vz * vz);
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const low = !!(k.b & K.CROUCH) || (b.crouch && !P.fits(w, b.x, b.y, b.z));
  if (v < 0.05) return { ...k, side: 0, fwd: 0 };
  b.pace = v / (low ? G.CROUCH : G.RUN);
  return { ...k, side: (c * vx - s * vz) / v, fwd: (-s * vx - c * vz) / v };
}
/** Along with the wind, as far as there is room. */
function blown(w: World, b: Jumper) {
  const h = P.heightOf(b);
  const y = b.y + 0.02;
  const r = G.HALF;
  const x = DOWNWIND[0] * WIND * TICK;
  const z = DOWNWIND[1] * WIND * TICK;
  b.x += slide(w, 0, x, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
  b.z += slide(w, 2, z, b.x - r, y, b.z - r, b.x + r, y + h - 0.04, b.z + r);
}
