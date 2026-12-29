// Swimming and diving, a tick at a time. The server and browsers both run it.
import { CROUCH, JUMP, type Control } from '../fight/messages.ts';
import { eyeOf, fits, heightOf, trigger, unstick, type Weapon } from '../fight/guns.ts';
import { EYE_LOW, GRAVITY, HALF, LOW, STEP_UP, ticks } from '../fight/numbers.ts';
import { AFLOAT, airy, cast, ladderAt, slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ACROSS, ALONG, drift, edgeAt, heading, mount, room, type Edge } from '../gadgets/ledge.ts';
import { burn, hook, refuel } from '../gadgets/step.ts';
import { CRAWL } from '../rescue/rules.ts';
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
const TRY = ticks(1.6);
/** A jetpack under water: how hard and how fast it drives them, and how much of its fuel comes back a tick. */
const JET = 34;
const JETTING = 11;
const DRIP = 0.5;

/** What everyone is told of who wears a tank and who wears fins. */
export const TANK_ON = 1;
export const FIN_ON = 2;

/** Ticks of breath, how much of it comes back a tick, and how many ticks they last without any. */
export const BREATH = ticks(30);
export const LAST = ticks(8);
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
function surfaceOver(w: World, b: Jumper): Surface | null {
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
const vented = (w: World, b: Jumper) =>
  !!w.marks?.some(
    m => m.kind === 'vent' && Math.hypot(m.x - b.x, m.z - b.z) < VENT && Math.abs(m.y - b.y) < VENT + 1.5,
  );

/** How high the bed lies just ahead, where it is shallow enough to wade, or -Infinity. */
function shelf(w: World, b: Jumper, y: number, dx: number, dz: number) {
  const from = y - 0.1;
  const x = b.x + dx * 0.75;
  const z = b.z + dz * 0.75;
  const most = from - b.y;
  if (most <= 0 || !fits(w, x, from, z, LOW)) return -Infinity;
  const d = slide(w, 1, -most, x - HALF, from, z - HALF, x + HALF, from + LOW, z + HALF);
  return d <= -most ? -Infinity : from + d;
}
/** Swimming is as steady as walking to shoot from. */
function shoot(b: Jumper, m: Weapon, k: Control) {
  b.ground = true;
  const ball = trigger(m, k, b);
  b.ground = false;
  return ball;
}
/** Back on their feet, or in the air. */
function ashore(b: Jumper) {
  delete b.swim;
  breathe(b, false);
  return null;
}
/** Notes whether Jump is held, so that each press counts once. */
function heed(b: Jumper, k: Control) {
  if (k.b & JUMP) b.jumping = true;
  else delete b.jumping;
}

/** Up out of the water and onto something, unless they let go or turn away. */
function getOut(w: World, b: Jumper, m: Weapon, k: Control, s: Swim, y: number) {
  const [top, ex, ez] = s.out!;
  const [dx, dz] = heading(k);
  const left = s.left! - 1;
  const how = k.b & CROUCH || left <= 0 || dx * ex + dz * ez < -0.3 ? 'off' : mount(w, b, s.out!, UP);
  heed(b, k);
  breathe(b, eyeOf(b) < y);
  if (how === 'on') {
    delete b.swim;
    return trigger(m, k, b);
  }
  b.climb = how === 'up' && (y === -Infinity || top > y + 0.3);
  b.swim = { t: s.t + 1, ...(s.under ? { under: true as const } : {}), ...(how === 'up' ? { out: s.out, left } : {}) };
  return shoot(b, m, k);
}

/** In water over their depth. */
export const swim: Way = (w, b, m, k) => {
  if (!w.deeps) return null;
  const top = surfaceOver(w, b);
  const had = b.swim;
  if (had?.out) return getOut(w, b, m, k, had, top?.y ?? -Infinity);
  const deep = top ? top.y - b.y : 0;
  if (!top || (had ? deep < 0.4 : deep <= AFLOAT)) return inShallows(w, b, m, k, top);
  const s = had ?? fallIn(b);
  if (isAtLadder(w, b, k)) return ashore(b);
  // The hook works here as anywhere, and then it is what moves them.
  const hauled = hook(w, b, m, k);
  if (hauled === null) return swimOn(w, b, m, k, s, top);
  const y = eyeOf(b);
  delete b.jet;
  b.swim = { t: s.t + 1, ...(y < top.y ? { under: true as const, rise: true as const } : {}) };
  breathe(b, y < top.y && isAirless(w, b, y));
  return hauled;
};
/** Where they can stand, or where there is no water. */
function inShallows(w: World, b: Jumper, m: Weapon, k: Control, top: Surface | null) {
  // Standing in the shallows, a bank that they could swim up to and climb is no higher than it was.
  if (!b.swim && top && b.ground && top.y - b.y > 0.3) {
    const bank = bankAt(w, b, k, top.y);
    if (bank) {
      b.swim = { t: 0, out: bank, left: TRY };
      return getOut(w, b, m, k, b.swim, top.y);
    }
  }
  return b.swim || b.breath !== undefined ? ashore(b) : null;
}
function fallIn(b: Jumper): Swim {
  const s: Swim = { t: 0, ...(b.vy < -3 ? { rise: true as const } : {}) };
  // The sea is the end of a flight on wings.
  if (b.glide) {
    delete b.glide;
    delete b.wings;
  }
  return s;
}
/** Whether they swim up against a ladder, which then takes them. */
function isAtLadder(w: World, b: Jumper, k: Control): boolean {
  const [dx, dz, push] = heading(k);
  const into = push ? ladderAt(w, b.x, b.y, b.z, HALF) : null;
  return !!into && -(dx * into.nx + dz * into.nz) > 0.3;
}
/** Whether there is nothing to breathe where they are, with their eyes at `eye`. */
const isAirless = (w: World, b: Jumper, eye: number) => !airy(w, b.x, eye, b.z) && !vented(w, b);

type Triple = { x: number; y: number; z: number };
/** What someone does in the water this tick. */
type Stroke = {
  k: Control;
  top: Surface;
  /** Ticks afloat so far. */ t: number;
  /** Which way their keys push, along the field's axes, if they do. */ dx: number;
  dz: number;
  push: boolean;
  /** Jump has just been pressed. */ press: boolean;
  /** They want to be under water. */ dive: boolean;
  /** As in Swim, by now. */ under?: true;
  rise?: true;
  /** How fast they swim, in metres a second. */ pace: number;
  /** Their jetpack burns. */ lit: boolean;
  /** Out of breath with nothing over them, so that they are drawn up. */ drawn: boolean;
};
/** Swims for a tick, under the surface or at it, until they are out of the water. */
function swimOn(w: World, b: Jumper, m: Weapon, k: Control, s: Swim, top: Surface) {
  const o = strokeOf(w, b, k, s, top);
  const { under, rise } = o;
  // How fast they go through the water, which may run itself.
  const v: Triple = { x: b.vx - top.vx, y: b.vy, z: b.vz - top.vz };
  const toward = under ? swimUnder(o, v) : swimAtTop(w, b, o, v);
  b.vx = v.x + top.vx;
  b.vy = v.y;
  b.vz = v.z + top.vz;
  const shut = drift(w, b, toward.x, toward.y, toward.z, !under);
  const eye = eyeOf(b);
  const y = seaAt(w, b.x, b.z, b.tide) ? top.y : -Infinity;
  if (!o.drawn) breathe(b, eye < y && isAirless(w, b, eye));
  if (stands(w, b, top.y)) return trigger(m, k, b);
  // Jump gets them up onto what only hangs over the water too.
  const jump = !under && !!(k.b & JUMP);
  const reaches = (jump || shut & (ACROSS | ALONG)) && eye > top.y - 0.6 && !o.dive;
  const out = reaches ? edges(w, b, top.y, o.dx, o.dz, jump ? ACROSS | ALONG : shut) : null;
  b.swim = {
    t: s.t + 1,
    ...(under ? { under } : {}),
    ...(under && rise ? { rise } : {}),
    ...(out ? { out, left: TRY } : {}),
  };
  return shoot(b, m, k);
}
/** Works out what they do, and has them duck, and burn or save fuel, by it. */
function strokeOf(w: World, b: Jumper, k: Control, s: Swim, top: Surface): Stroke {
  const [dx, dz, push] = heading(k);
  const press = !!(k.b & JUMP) && !b.jumping;
  heed(b, k);
  b.ground = b.climb = b.wade = false;
  delete b.ride;
  delete b.tap;
  if (!fits(w, b.x, b.y, b.z, heightOf(b))) unstick(w, b);

  const dive = !!(k.b & CROUCH) || Math.sin(k.pitch) * k.fwd < -DUCK;
  const spent = b.breath !== undefined && b.breath <= 0 && !b.scuba;
  const { under, rise } = depthNow(b, s, top.y, dive);
  if (under) b.crouch = true;
  else if (b.crouch && fits(w, b.x, b.y, b.z)) b.crouch = false;

  const lit = burn(b, k, press);
  if (!lit) refuel(b, DRIP);
  const over = top.y - b.y - EYE_LOW;
  const drawn = spent && !!under && room(w, b, 1, over) >= over - 1e-6;
  return {
    k,
    top,
    t: s.t,
    dx,
    dz,
    push: !!push,
    press,
    dive,
    under,
    rise,
    pace: (b.fins ? FINS : PACE) * (b.floored ? CRAWL : 1),
    lit,
    drawn,
  };
}
/** Whether they are under water by now or at the top, `y` being how high that is, and still on their way up. */
function depthNow(b: Jumper, { under, rise }: Swim, y: number, dive: boolean): Pick<Swim, 'under' | 'rise'> {
  if (dive) return { under: true };
  if (!under) return eyeOf(b) < y - 0.1 ? { under: true, rise: true } : { rise };
  return b.y + EYE_LOW > y - NIGH ? {} : { under, rise };
}
/** How much more the water holds whoever goes faster than they swim. */
const drag = (v: Triple, pace: number) => Math.max(0, Math.hypot(v.x, v.y, v.z) - pace) * DRAG;

/** The way they look, and up or down besides. Changes `v`, and gives which way that is, for drift to go by. */
function swimUnder({ k, pace, lit, rise, drawn }: Stroke, v: Triple): Triple {
  const cp = Math.cos(k.pitch);
  const sp = Math.sin(k.pitch);
  const sy = Math.sin(k.yaw);
  const cy = Math.cos(k.yaw);
  const x = cy * k.side - sy * cp * k.fwd;
  const y = sp * k.fwd + (k.b & JUMP ? 1 : 0) - (k.b & CROUCH ? 1 : 0);
  const z = -sy * k.side - cy * cp * k.fwd;
  const l = Math.hypot(x, y, z);
  const f = l > 1 ? 1 / l : 1;
  const a = { x: x * f, y: y * f, z: z * f };
  const r = 1 + ((l > 0.05 || rise || drawn ? STROKE : COAST) + drag(v, pace)) * TICK;
  let up = a.y * pace;
  // With no breath left they are drawn up, if there is a way.
  if (drawn) up = DRAWN;
  else if (rise) up = Math.max(BUOY, up);
  v.x = a.x * pace + (v.x - a.x * pace) / r;
  v.y = up + (v.y - up) / r;
  v.z = a.z * pace + (v.z - a.z * pace) / r;
  if (lit) {
    // Mostly the way they look, and always somewhat up, for a leap out of the water.
    const jy = sp * 0.8 + 0.6;
    const n = Math.hypot(cp * 0.8, jy) || 1;
    const jx = (-sy * cp * 0.8) / n;
    const jz = (-cy * cp * 0.8) / n;
    if (v.x * jx + (v.y * jy) / n + v.z * jz < JETTING) {
      v.x += jx * JET * TICK;
      v.y += (jy / n) * JET * TICK;
      v.z += jz * JET * TICK;
    }
  }
  if (drawn || rise) a.y = 1;
  return a;
}
/** Along the surface, bobbing on it. The same as swimUnder otherwise. */
function swimAtTop(w: World, b: Jumper, o: Stroke, v: Triple): Triple {
  const { top, dx, dz, push, lit } = o;
  const pace = o.pace * ON_TOP;
  const r = 1 + ((push ? STROKE : COAST) + drag(v, o.pace)) * TICK;
  v.x = dx * pace + (v.x - dx * pace) / r;
  v.z = dz * pace + (v.z - dz * pace) / r;
  const kicks = o.press && !b.jets;
  if (kicks) v.y = Math.max(v.y, KICK);
  if (lit) {
    v.y = Math.min(8, Math.max(0, v.y) + JET * TICK);
  } else if (v.y > LEAPING && !kicks) {
    v.y -= GRAVITY * 0.5 * TICK;
  } else {
    const rest = Math.max(
      top.y - (b.crouch ? TUCKED : HANG) + BOB * Math.sin(o.t * BEAT),
      push ? shelf(w, b, top.y, dx, dz) + 0.01 : -Infinity,
    );
    v.y += Math.max(-GRAVITY, Math.min(PUSH, (rest - b.y) * SPRING - v.y * SETTLE)) * TICK;
  }
  return { x: dx, y: 0, z: dz };
}
/** Puts them on their feet again as soon as they can stand, or up onto whatever they swam up to. */
function stands(w: World, b: Jumper, y: number): boolean {
  if (b.vy > 0.5 || y - b.y >= AFLOAT) return false;
  const down = room(w, b, 1, -0.06);
  if (down <= -0.06 + 1e-9) return false;
  b.y += down;
  b.vy = 0;
  b.ground = true;
  delete b.swim;
  return true;
}
/** Something whoever is wading pushes right up against and could get out onto, if it is more than a step up. */
function bankAt(w: World, b: Jumper, k: Control, y: number): Edge | null {
  const [dx, dz] = heading(k);
  const touch = (axis: 0 | 2, d: number) =>
    Math.abs(d) > 0.35 && Math.abs(room(w, b, axis, Math.sign(d) * 0.05)) < 0.04;
  const shut = (touch(0, dx) ? ACROSS : 0) | (touch(2, dz) ? ALONG : 0);
  const at = shut ? edges(w, b, y, dx, dz, shut) : null;
  return at && at[0] > b.y + STEP_UP ? at : null;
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
