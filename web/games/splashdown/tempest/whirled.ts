// What the twister's wind does to whoever is in it, a tick at a time: it pushes them along on their feet, and near its
// foot takes them off them, round and round and up, and throws them clear with height enough for their canopy. The
// server and browsers both run it.
import type { Control } from '../fight/messages.ts';
import { carried, trigger, type Weapon } from '../fight/guns.ts';
import { ticks } from '../fight/numbers.ts';
import { cast, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { fly, opening, type Air } from '../canopy.ts';
import type { Jumper, Way } from '../jumper.ts';
import { UNDER } from '../steeds/move.ts';
import { push } from '../wave/swept.ts';
import { heldJump, lose, unarmed } from './caught.ts';
import { CORE, LASTS, WIDENS, leanAt, newFoot, newWind, twisterOf, windAt, type Foot, type Wind } from './wind.ts';

/** Going round in it, for `t` ticks so far. Below nothing, that long after it, in which it doesn't take them again. */
export type Whirl = { t: number };

/** Wind this hard takes someone off their feet, in metres a second, and lying low. */
const TAKES = 20.5;
const LOW = 28;
/**
 * The hardest it pushes someone along who still has their feet, as a share of its speed, and how hard it blows then.
 * Less hard, less of a share.
 */
const SHOVES = 0.6;
const HARD = 26;
/** How much of it gets in under a roof, and how far overhead one can be, in metres. */
const INDOORS = 0.15;
const ROOF = 7;
/**
 * How fast they go round and up in it, in metres a second, how far out from the edge of its core, and how quickly it
 * has them going that fast.
 */
const ROUND = 17;
const RISES = 9.5;
const OUT = 2.2;
const GRIPS = 6;
/** Ticks they are in it for at the least, before it lets go of them, and at the most. */
const LEAST = ticks(3);
const MOST = ticks(6.8);
const STEADY = ticks(7);
/** How much of the way they are flung has to be the way they look, for it to let go of them then. */
const SAME = 0.86;
/**
 * How far down it has to be for a canopy to be worth opening, how far for them to be let go, and how fast they leave
 * it, along and up. In metres, and metres a second.
 */
const DROP = 13;
const CLEAR = 24;
const FLUNG = 17;
const TOSSED = 7;
/** The most of its wind a canopy goes along with, in metres a second, across and up. */
const SAIL = 9;
const LIFT = 5;

const foot: Foot = newFoot();
const was: Foot = newFoot();
const wind: Wind = newWind();
/** The wind at their chest. The same object every time. */
function gust(w: World, b: Jumper): Wind {
  if (!b.gale) {
    wind.x = wind.y = wind.z = wind.v = 0;
    return wind;
  }
  return windAt(twisterOf(w, b.gale.id).at(b.gale.t, foot), b.x, b.y + 1, b.z, wind);
}
/** The twister goes on by a tick for them, whatever else they do. */
export function blowsOn(b: Jumper) {
  if (!b.gale) return;
  const t = b.gale.t + 1;
  if (t * TICK < LASTS) b.gale = { id: b.gale.id, t };
  else delete b.gale;
}
/** Whether it has them, for whatever leaves alone whoever is in it. */
export const whirling = (b: Jumper) => !!b.whirl && b.whirl.t >= 0;
function takes(b: Jumper) {
  b.whirl = { t: 0 };
  delete b.air;
  delete b.laid;
  lose(b);
  b.ground = b.climb = b.crouch = b.wade = false;
}
/** A tick less until it can take them again. */
function steadies(b: Jumper) {
  if (!b.whirl || b.whirl.t >= 0) return;
  if (b.whirl.t === -1) delete b.whirl;
  else b.whirl = { t: b.whirl.t + 1 };
}
/**
 * Coming down by canopy, with whatever there is of its wind. If it draws them into its core, it has them again and
 * `b.air` is gone.
 */
export function sailed(w: World, b: Jumper, k: Control): Air | undefined {
  const g = gust(w, b);
  steadies(b);
  if (g.v > TAKES && !b.whirl) {
    takes(b);
    return undefined;
  }
  const h = Math.sqrt(g.x * g.x + g.z * g.z);
  const s = h > SAIL ? SAIL / h : 1;
  const x = g.x * s;
  const y = g.y > LIFT ? LIFT : g.y;
  const z = g.z * s;
  b.vx -= x;
  b.vy -= y;
  b.vz -= z;
  const next = fly(b, b.air!, k, w.w / 2, w.d / 2);
  b.vx += x;
  b.vy += y;
  b.vz += z;
  return next;
}

export const whirled: Way = (w, b, m, k) => {
  if (!b.gale && !b.whirl) return null;
  steadies(b);
  if (b.drive || b.seat || (b.rail && (b.rail.on === 'car' || b.rail.on === 'barrel'))) {
    if (whirling(b)) delete b.whirl;
    return null;
  }
  const g = gust(w, b);
  if (!whirling(b) && !takesHold(w, b, g)) return null;
  // Round with it, near enough to its core to be carried up.
  const t = b.whirl!.t;
  const tw = b.gale && twisterOf(w, b.gale.id);
  if (tw) tw.at(b.gale!.t, foot);
  heldJump(b, k);
  if (!tw || foot.force < 0.25 || letsGo(w, b, k, t)) {
    thrown(w, b, m, k);
    return false;
  }
  tw.at(b.gale!.t - 6, was);
  goesRound(b, t);
  carried(w, b);
  b.ground = false;
  trigger(m, unarmed(k), b);
  b.whirl = { t: t + 1 };
  return false;
};

/** Whether the wind has them off their feet. Where it doesn't, it pushes them along. */
function takesHold(w: World, b: Jumper, g: Wind): boolean {
  if (g.v < 1.5 || b.swim?.under || (b.mount && b.mount.on & UNDER)) return false;
  const roofed = !!cast(w, b.x, b.y + 1, b.z, 0, 1, 0, ROOF);
  const hard = roofed ? g.v * INDOORS : g.v;
  if (!b.whirl && hard > (b.crouch ? LOW : TAKES)) {
    takes(b);
    return true;
  }
  // Hanging from a line, in a shot from a cannon, or on something with four legs, they hold on until they can't.
  if (b.rail || b.mount) return false;
  const l = hard / HARD;
  const by = SHOVES * (l > 1 ? 1 : l * l) * (roofed ? INDOORS : 1) * (b.crouch ? 0.5 : 1) * TICK;
  push(w, b, g.x * by, g.z * by);
  return false;
}

/** Whether it is time for them to leave it: the way they look, once there is a drop under them, or at the latest. */
function letsGo(w: World, b: Jumper, k: Control, t: number): boolean {
  if (t >= MOST) return true;
  if (t < LEAST || cast(w, b.x, b.y + 0.1, b.z, 0, -1, 0, CLEAR)) return false;
  return b.vx * -Math.sin(k.yaw) + b.vz * -Math.cos(k.yaw) > SAME * speedOf(b);
}
/** How fast they go along, or 1 if they don't, to divide by. */
const speedOf = (b: Jumper) => Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1;

/** Out of it, the way they look if they left it to go that way, and their canopy opens if there is room for it. */
function thrown(w: World, b: Jumper, m: Weapon, k: Control) {
  const look = { x: -Math.sin(k.yaw), z: -Math.cos(k.yaw) };
  const v = speedOf(b);
  const same = (b.vx * look.x + b.vz * look.z) / v > 0.5;
  const dx = same ? look.x : b.vx / v;
  const dz = same ? look.z : b.vz / v;
  b.whirl = { t: -STEADY };
  b.vx = dx * FLUNG;
  b.vz = dz * FLUNG;
  b.vy = Math.max(b.vy, TOSSED);
  if (cast(w, b.x, b.y + 0.1, b.z, 0, -1, 0, DROP)) {
    b.rail = { on: 'flung', n: -1, t: 0 };
  } else {
    b.air = opening(k.yaw);
    b.jumping = true;
  }
  trigger(m, unarmed(k), b);
}

/** How fast they go, `t` ticks into it: round the core and up, and along with the foot, which is under way itself. */
function goesRound(b: Jumper, t: number) {
  const up = Math.max(0, b.y - foot.y);
  const lean = leanAt(up);
  const dx = b.x - foot.x - foot.lx * lean;
  const dz = b.z - foot.z - foot.lz * lean;
  const r = Math.sqrt(dx * dx + dz * dz) || 0.001;
  const ux = dx / r;
  const uz = dz / r;
  const at = (CORE + WIDENS * up) * foot.wide + OUT;
  const outward = Math.max(-10, Math.min(10, (at - r) * 2.4));
  const e = 1 - 1 / (1 + GRIPS * TICK);
  b.vx += (-uz * ROUND + ux * outward + (foot.x - was.x) * 10 - b.vx) * e;
  b.vz += (ux * ROUND + uz * outward + (foot.z - was.z) * 10 - b.vz) * e;
  b.vy += ((t < 20 ? RISES * 0.6 : RISES) - b.vy) * e;
}
