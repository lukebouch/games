// Swimming and diving, a tick at a time. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { AFLOAT, airy, cast, ladderAt, slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ACROSS, ALONG, drift, edgeAt, heading, mount, room, type Edge } from '../gadgets/ledge.ts';
import { burn, hook, refuel } from '../gadgets/step.ts';
import type { Jumper, Way } from '../jumper.ts';
import { seaAt, type Surface } from './surface.ts';
import { LUNGS } from '../forage/plants.ts';

/** How they swim, while they are out of their depth. */
export type Swim = {
  /** Beneath the surface rather than at it. */ under?: true;
  /** Ticks afloat, which they bob by. */ t: number;
  /** They fell in, or water came over them, and they come back up by themselves unless they swim down. */ rise?: true;
  /** Getting out onto this edge, and for how many ticks more at most. */ out?: Edge;
  left?: number;
};

/** Metres a second, bare and with fins, and how much of it they manage at the surface. */
export const PACE = 3.2;
export const FINS = 5.5;
const ON_TOP = 0.95;
/**
 * How quickly water takes them to the speed they swim at, how slowly it stops them once they don't, and how much more
 * it holds whatever goes faster than a swimmer.
 */
const STROKE = 3.6;
const COAST = 2;
const DRAG = 0.32;
/**
 * How deep their feet hang at the surface, upright and doubled up, which puts their eyes a third of a metre over it.
 */
const HANG = 1.3;
const TUCKED = 0.7;
/** The spring that holds them there, how fast it settles, and the hardest it pushes. */
const SPRING = 18;
const SETTLE = 6;
const PUSH = 17;
/** How far and how fast they bob. */
const BOB = 0.05;
const BEAT = 2.3 * TICK;
/** How far down they have to look, as they swim on, to go under: about 24 degrees. */
const DUCK = 0.4;
/** Eyes nearer the surface than this come out of it. */
const NIGH = 0.35;
/** How fast they come up by themselves after falling in, and once their breath is gone. */
const BUOY = 2.6;
const DRAWN = 4;
/** Going up faster than this they leap out rather than stop at the top. */
const LEAPING = 3;
/** A kick up, for a better look or a shot over something. */
const KICK = 3.6;
/** How high over the water something may be for them to get up onto it, how fast they do, and how long they try. */
export const REACH = 1.2;
const UP = 4.2;
const TRY = G.ticks(1.6);
/** A jetpack under water: how hard and how fast it drives them, and how much of its fuel comes back a tick. */
const JET = 34;
const JETTING = 11;
const DRIP = 0.5;

/** What everyone is told of who wears a tank and who wears fins. */
export const TANK_ON = 1;
export const FIN_ON = 2;

/** Ticks of breath, how much of it comes back a tick, and how many ticks they last without any. */
export const BREATH = G.ticks(30);
export const LAST = G.ticks(8);
const GASP = 12;
/** How near bubbles from the sea bed they can breathe, in metres. */
export const VENT = 2.2;
/**
 * A tick of breath, used up while they are `under`, or else coming back. Below nothing it counts what they have left to
 * live, down to -LAST.
 */
export function breathe(b: Jumper, under: boolean) {
  if (under && !b.scuba && b.ate?.k !== LUNGS) b.breath = Math.max(-LAST, (b.breath ?? BREATH) - 1);
  else if (b.breath !== undefined) {
    const n = Math.max(0, b.breath) + GASP;
    if (n >= BREATH) delete b.breath;
    else b.breath = n;
  }
}
/**
 * The surface over whoever has their feet in deep water, or null for anyone who hasn't. In the way into a room of air
 * it is level with the floor there.
 */
export function surfaceOver(w: World, b: Jumper): Surface | null {
  const s = seaAt(w, b.x, b.z, b.tide);
  if (!s || b.y >= s.y) return null;
  if (w.airs) {
    for (const a of w.airs) {
      if (b.x > a.x0 && b.x < a.x1 && b.z > a.z0 && b.z < a.z1 && b.y < a.y1 && a.y0 < s.y) {
        if (airy(w, b.x, b.y, b.z)) return null;
        const up = a.y0 - b.y - 0.1;
        if (up < 4 && (up <= 0 || !cast(w, b.x, b.y + 0.05, b.z, 0, 1, 0, up))) return { y: a.y0, vx: 0, vz: 0 };
      }
    }
  }
  return s;
}
/** Whether they can breathe where they are, with their eyes under water. */
export const vented = (w: World, b: Jumper) =>
  !!w.marks?.some(
    m => m.kind === 'vent' && Math.hypot(m.x - b.x, m.z - b.z) < VENT && Math.abs(m.y - b.y) < VENT + 1.5,
  );

/** How high the bed lies just ahead, where it is shallow enough to wade, or -Infinity. */
function shelf(w: World, b: Jumper, y: number, dx: number, dz: number) {
  const from = y - 0.1;
  const x = b.x + dx * 0.75;
  const z = b.z + dz * 0.75;
  const most = from - b.y;
  if (most <= 0 || !P.fits(w, x, from, z, G.LOW)) return -Infinity;
  const d = slide(w, 1, -most, x - G.HALF, from, z - G.HALF, x + G.HALF, from + G.LOW, z + G.HALF);
  return d <= -most ? -Infinity : from + d;
}
/** Swimming is as steady as walking to shoot from. */
function shoot(b: Jumper, m: P.Weapon, k: K.Control) {
  b.ground = true;
  const ball = P.trigger(m, k, b);
  b.ground = false;
  return ball;
}
/** Back on their feet, or in the air. */
function ashore(b: Jumper) {
  delete b.swim;
  breathe(b, false);
  return null;
}

/** Up out of the water and onto something, unless they let go or turn away. */
function getOut(w: World, b: Jumper, m: P.Weapon, k: K.Control, s: Swim, y: number) {
  const [top, ex, ez] = s.out!;
  const [dx, dz] = heading(k);
  const left = s.left! - 1;
  const how = k.b & K.CROUCH || left <= 0 || dx * ex + dz * ez < -0.3 ? 'off' : mount(w, b, s.out!, UP);
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  breathe(b, P.eyeOf(b) < y);
  if (how === 'on') {
    delete b.swim;
    return P.trigger(m, k, b);
  }
  b.climb = how === 'up' && (y === -Infinity || top > y + 0.3);
  b.swim = { t: s.t + 1, ...(s.under ? { under: true as const } : {}), ...(how === 'up' ? { out: s.out, left } : {}) };
  return shoot(b, m, k);
}

/** In water over their depth. */
export const swim: Way = (w, b, m, k) => {
  if (!w.deeps) return null;
  const top = surfaceOver(w, b);
  let s = b.swim;
  const deep = top ? top.y - b.y : 0;
  if (s?.out) return getOut(w, b, m, k, s, top?.y ?? -Infinity);
  if (!top || (s ? deep < 0.4 : deep <= AFLOAT)) {
    // Standing in the shallows, a bank that they could swim up to and climb is no higher than it was.
    const bank = !s && top && b.ground && deep > 0.3 ? bankAt(w, b, k, top.y) : null;
    if (bank) {
      b.swim = { t: 0, out: bank, left: TRY };
      return getOut(w, b, m, k, b.swim, top!.y);
    }
    return s || b.breath !== undefined ? ashore(b) : null;
  }
  if (!s) {
    s = { t: 0, ...(b.vy < -3 ? { rise: true as const } : {}) };
    // The sea is the end of a flight on wings.
    if (b.glide) {
      delete b.glide;
      delete b.wings;
    }
  }
  const [dx, dz, push] = heading(k);
  const into = push ? ladderAt(w, b.x, b.y, b.z, G.HALF) : null;
  if (into && -(dx * into.nx + dz * into.nz) > 0.3) return ashore(b);
  // The hook works here as anywhere, and then it is what moves them.
  const hauled = hook(w, b, m, k);
  if (hauled !== null) {
    const y = P.eyeOf(b);
    delete b.jet;
    b.swim = { t: s.t + 1, ...(y < top.y ? { under: true as const, rise: true as const } : {}) };
    breathe(b, y < top.y && !airy(w, b.x, y, b.z) && !vented(w, b));
    return hauled;
  }
  const press = !!(k.b & K.JUMP) && !b.jumping;
  const duck = !!(k.b & K.CROUCH);
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  b.ground = b.climb = b.wade = false;
  delete b.ride;
  delete b.tap;
  if (!P.fits(w, b.x, b.y, b.z, P.heightOf(b))) P.unstick(w, b);

  // Under or at the top.
  const dive = duck || Math.sin(k.pitch) * k.fwd < -DUCK;
  const spent = b.breath !== undefined && b.breath <= 0 && !b.scuba;
  let { under, rise } = s;
  if (!under && (dive || P.eyeOf(b) < top.y - 0.1)) {
    under = true;
    if (!dive) rise = true;
  } else if (under && !dive && b.y + G.EYE_LOW > top.y - NIGH) {
    under = undefined;
    rise = undefined;
  }
  if (dive) rise = undefined;
  if (under) b.crouch = true;
  else if (b.crouch && P.fits(w, b.x, b.y, b.z)) b.crouch = false;

  const pace = b.fins ? FINS : PACE;
  const lit = burn(b, k, press);
  if (!lit) refuel(b, DRIP);
  let vx = b.vx - top.vx;
  let vy = b.vy;
  let vz = b.vz - top.vz;
  let ax = dx;
  let ay = 0;
  let az = dz;
  let float = false;
  const quick = Math.max(0, Math.hypot(vx, vy, vz) - pace) * DRAG;
  // With no breath left they are drawn up, if there is a way.
  const clear = spent && !!under && room(w, b, 1, top.y - b.y - G.EYE_LOW) >= top.y - b.y - G.EYE_LOW - 1e-6;
  if (under) {
    const cp = Math.cos(k.pitch);
    const sp = Math.sin(k.pitch);
    const sy = Math.sin(k.yaw);
    const cy = Math.cos(k.yaw);
    ax = cy * k.side - sy * cp * k.fwd;
    ay = sp * k.fwd + (k.b & K.JUMP ? 1 : 0) - (duck ? 1 : 0);
    az = -sy * k.side - cy * cp * k.fwd;
    const l = Math.hypot(ax, ay, az);
    const f = l > 1 ? 1 / l : 1;
    ax *= f;
    ay *= f;
    az *= f;
    const up = clear ? DRAWN : rise ? Math.max(BUOY, ay * pace) : ay * pace;
    const r = 1 + ((l > 0.05 || rise || clear ? STROKE : COAST) + quick) * TICK;
    vx = ax * pace + (vx - ax * pace) / r;
    vy = up + (vy - up) / r;
    vz = az * pace + (vz - az * pace) / r;
    if (lit) {
      // Mostly the way they look, and always somewhat up, for a leap out of the water.
      const jy = sp * 0.8 + 0.6;
      const n = Math.hypot(cp * 0.8, jy) || 1;
      const jx = (-sy * cp * 0.8) / n;
      const jz = (-cy * cp * 0.8) / n;
      if (vx * jx + (vy * jy) / n + vz * jz < JETTING) {
        vx += jx * JET * TICK;
        vy += (jy / n) * JET * TICK;
        vz += jz * JET * TICK;
      }
    }
    if (clear || rise) ay = 1;
  } else {
    const v = pace * ON_TOP;
    const r = 1 + ((push ? STROKE : COAST) + quick) * TICK;
    vx = dx * v + (vx - dx * v) / r;
    vz = dz * v + (vz - dz * v) / r;
    if (press && !b.jets) vy = Math.max(vy, KICK);
    if (lit) vy = Math.min(8, Math.max(0, vy) + JET * TICK);
    else if (vy > LEAPING && !(press && !b.jets)) {
      vy -= G.GRAVITY * 0.5 * TICK;
    } else {
      const rest = Math.max(
        top.y - (b.crouch ? TUCKED : HANG) + BOB * Math.sin(s.t * BEAT),
        push ? shelf(w, b, top.y, dx, dz) + 0.01 : -Infinity,
      );
      vy += Math.max(-G.GRAVITY, Math.min(PUSH, (rest - b.y) * SPRING - vy * SETTLE)) * TICK;
    }
    float = true;
  }
  b.vx = vx + top.vx;
  b.vy = vy;
  b.vz = vz + top.vz;
  const shut = drift(w, b, ax, ay, az, float);
  const eye = P.eyeOf(b);
  const y = seaAt(w, b.x, b.z, b.tide) ? top.y : -Infinity;
  if (!(spent && clear)) breathe(b, eye < y && !airy(w, b.x, eye, b.z) && !vented(w, b));

  // On their feet again as soon as they can stand, or up onto whatever they swam up to.
  if (b.vy <= 0.5 && top.y - b.y < AFLOAT && room(w, b, 1, -0.06) > -0.06 + 1e-9) {
    b.y += room(w, b, 1, -0.06);
    b.vy = 0;
    b.ground = true;
    delete b.swim;
    return P.trigger(m, k, b);
  }
  // Jump gets them up onto what only hangs over the water too.
  const jump = !under && !!(k.b & K.JUMP);
  const out =
    (jump || shut & (ACROSS | ALONG)) && eye > top.y - 0.6 && !dive
      ? edges(w, b, top.y, dx, dz, jump ? ACROSS | ALONG : shut)
      : null;
  b.swim = {
    t: s.t + 1,
    ...(under ? { under } : {}),
    ...(under && rise ? { rise } : {}),
    ...(out ? { out, left: TRY } : {}),
  };
  return shoot(b, m, k);
};
/** The same for whoever is wading right up against it, if it is more than a step up. */
function bankAt(w: World, b: Jumper, k: K.Control, y: number): Edge | null {
  const [dx, dz] = heading(k);
  const touch = (axis: 0 | 2, d: number) =>
    Math.abs(d) > 0.35 && Math.abs(room(w, b, axis, Math.sign(d) * 0.05)) < 0.04;
  const shut = (touch(0, dx) ? ACROSS : 0) | (touch(2, dz) ? ALONG : 0);
  const at = shut ? edges(w, b, y, dx, dz, shut) : null;
  return at && at[0] > b.y + G.STEP_UP ? at : null;
}
/** Something they are pushing at and could get out onto. */
function edges(w: World, b: Jumper, y: number, dx: number, dz: number, shut = ACROSS | ALONG): Edge | null {
  const x = shut & ACROSS && Math.abs(dx) > 0.35;
  const z = shut & ALONG && Math.abs(dz) > 0.35;
  const first = x && (!z || Math.abs(dx) >= Math.abs(dz));
  const one = x ? edgeAt(w, b, Math.sign(dx), 0, y + REACH) : null;
  if (first && one) return one;
  return (z ? edgeAt(w, b, 0, Math.sign(dz), y + REACH) : null) ?? one;
}
