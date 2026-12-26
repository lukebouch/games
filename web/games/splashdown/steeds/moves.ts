// What all steeds have in common in how they go: which way they are asked to and how hard, turning, going along, and
// getting out of where they are shut in. How each goes is in legs.ts and fins.ts.
import type * as K from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import { angle, clamp, lerp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import {
  BIT,
  JAMMED,
  PIVOTS,
  TOUCHES,
  ease,
  pivot,
  pivotTo,
  slideAlong,
  type Fits,
  type Search,
} from '../fleet/motion.ts';
import type { Near } from '../fleet/solid.ts';
import type { Tide } from '../sea/surface.ts';
import { against, met, type Herd } from './ground.ts';
import { SPEC, type Spec } from './kinds.ts';
import { BACKS, type Steed } from './move.ts';

/** One tick of a steed. `q` is a copy of `from`, and is changed. `herd` and `craft` are what is about it. */
export type Going = {
  readonly w: World;
  readonly q: Steed;
  readonly from: Readonly<Steed>;
  readonly k: K.Control;
  readonly tide: Tide | undefined;
  readonly herd: Herd | undefined;
  readonly craft: Near | undefined;
  /** Whether anyone rides it. */
  readonly manned: boolean;
  /** Which way it is asked to go, and how hard: 1 all out, down to -1 for stepping back. */
  to: number;
  go: number;
  /** How sharply it may turn now, as a share of its best. */
  sharp: number;
  /** Whether it has come up against anything this tick. */
  bumped: boolean;
};

/** How far down anything falls in a second, at the most. */
export const FALL = 28;
export const STUCK: Search = { out: 6, top: 120, turned: true };
/** The most it is pushed out of something in a tick. */
const PUSH = 0.16;
/** How far round it has yet to go, in radians, for it to be worth stepping back when there is no room to turn. */
const COMES_ABOUT = 0.5;
/** How fast it turns to get past something round, in radians a second. */
const VEERS = 2;

/** Works out which way whoever rides it wants to go, and what it makes of that. */
export function ask(going: Going) {
  const { q, k } = going;
  const hard = Math.min(1, Math.hypot(k.side, k.fwd));
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  // Pulling back while looking the way it goes is for slowing down, and then a step or two back. Otherwise it comes
  // about.
  const back = k.fwd < -0.3 && Math.abs(angle(k.yaw - q.yaw)) < 1.2;
  const asked = hard >= 0.08;
  going.to = back || !asked ? q.yaw : Math.atan2(s * k.fwd - c * k.side, c * k.fwd + s * k.side);
  going.go = 0;
  if (asked) going.go = back ? -hard : hard;
  if (q.wild) panics(going, hard > 0.08 && !back);
}
/** Frightened, it has a mind of its own, though it still listens a little. */
function panics(going: Going, listens: boolean) {
  const { q } = going;
  const { fright } = SPEC[q.kind];
  if (cowers(fright)) {
    going.go = 0;
    going.to = q.yaw;
    return;
  }
  const own = angle(q.flee - q.yaw);
  const heard = listens ? angle(going.to - q.yaw) : 0;
  const dart = fright === 'dash' ? Math.sin(q.wild * 0.19) * 0.9 : 0;
  going.to = q.yaw + own * 0.7 + clamp(heard, -1, 1) * 0.5 + dart;
  going.go = 1;
  if (fright === 'charge') going.sharp = 0.6;
}
/** Whether it stays where it is when it has a fright. */
export const cowers = (fright: Spec['fright']) => fright === 'tuck' || fright === 'sit';

/** Its new speed the way it faces, `top` being the most it does here. */
export function paced(v: number, go: number, top: number, s: Spec): number {
  const want = go > 0 ? top * go : s.back * go;
  if (go * v < -0.2 || !go) return toward(v, 0, (go ? s.stop * 1.25 : s.stop) * TICK);
  if (Math.abs(v) > Math.abs(want))
    return v - Math.sign(v) * Math.min(Math.abs(v) - Math.abs(want), s.stop * 0.7 * TICK);
  // It sets off with a will, and gains the last of its speed slowly.
  const share = v / (go > 0 ? top : s.back);
  return v + Math.sign(go) * Math.min(Math.abs(want - v), s.go * TICK * (1.15 - 0.85 * share ** 2));
}
/**
 * Whether it goes backward now, as it had no room to come about, until it faces the way it is asked to or has nothing
 * behind it but a wall. `off` is how far round that is.
 */
export const backs = ({ q, from }: Going, go: number, v: number, off: number) =>
  !!(from.on & BACKS) && go > 0 && v < 1.2 && off > COMES_ABOUT && q.jam < 50;

/** Brings its head round, and its body if there is room for that. `hold` is how well it can, from 0 to 1. */
export function turnRound(going: Going, v: number, hold: number, fits: Fits) {
  const { w, q, from, herd, craft } = going;
  const spec = SPEC[q.kind];
  const rate = lerp(spec.spin, spec.wheel, clamp(Math.abs(v) / spec.top, 0, 1));
  const off = angle(going.to - q.yaw);
  const want = clamp(off * 5, -rate, rate) * going.sharp;
  q.turn += (want - q.turn) * ease(9 * hold + 0.5);
  if (Math.abs(q.turn) < 1e-4) {
    q.turn = 0;
    return;
  }
  const yaw = angle(q.yaw + q.turn * TICK);
  const was = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
  const reach = spec.long * 0.6;
  for (let i = 0; i < PIVOTS; i++) {
    pivotTo(q, yaw, reach, i);
    const { x, z } = pivot;
    if (against(w, q.kind, x, q.y, z, yaw, herd, craft) > Math.max(was, 0.01) || !fits(x, q.y, z, yaw)) continue;
    q.x = x;
    q.z = z;
    q.yaw = yaw;
    return;
  }
  q.turn *= 0.3;
  going.bumped = true;
  // It sets about stepping back afresh, however long it has pushed at something, and by turns with scrambling if
  // neither helps.
  if (Math.abs(off) > COMES_ABOUT) {
    if (!(from.on & BACKS) || q.jam >= JAMMED) q.jam = 0;
    q.on |= BACKS;
  }
}

const step = { x: 0, z: 0 };
/** Takes it along as far as there is room, and slides it along what is in the way. */
export function goAlong(going: Going, fits: Fits) {
  const { w, q, herd, craft } = going;
  const far = Math.max(Math.abs(q.vx), Math.abs(q.vz)) * TICK;
  if (far < 1e-6) return;
  const bits = Math.ceil(far / BIT);
  const ahead = q.vx * -Math.sin(q.yaw) + q.vz * -Math.cos(q.yaw) > 0;
  let was = 0;
  const ok = (x: number, z: number) =>
    against(w, q.kind, x, q.y, z, q.yaw, herd, craft) <= Math.max(was - 0.0001, TOUCHES) && fits(x, q.y, z, q.yaw);
  step.x = (q.vx * TICK) / bits;
  step.z = (q.vz * TICK) / bits;
  for (let i = 0; i < bits; i++) {
    was = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
    if (ok(q.x + step.x, q.z + step.z)) {
      q.x += step.x;
      q.z += step.z;
      continue;
    }
    going.bumped = true;
    if (against(w, q.kind, q.x + step.x, q.y, q.z + step.z, q.yaw, herd, craft) > TOUCHES) {
      runsInto(q, ahead);
      step.x = (q.vx * TICK) / bits;
      step.z = (q.vz * TICK) / bits;
      const into = Math.min(0, step.x * met.x + step.z * met.z);
      const x = q.x + step.x - met.x * into;
      const z = q.z + step.z - met.z * into;
      if (ok(x, z)) {
        q.x = x;
        q.z = z;
      }
    } else if (!slideAlong(q, step, ok, 0)) {
      q.vx = q.vz = 0;
      break;
    }
  }
}
/** Loses what speed it has into what it has met, and turns its head to whichever side gets it past. */
function runsInto(q: Steed, ahead: boolean) {
  const { mass } = SPEC[q.kind];
  if (met.round && ahead) {
    const right = met.z * Math.sin(q.yaw) + met.x * -Math.cos(q.yaw) < 0;
    q.turn += ((right ? -VEERS : VEERS) - q.turn) * 0.5;
  }
  const into = (q.vx - met.vx) * met.x + (q.vz - met.vz) * met.z;
  if (into >= 0) return;
  // The heavier it is beside what it has met, the less that takes off it.
  const keeps = met.mass === Infinity ? 0 : clamp(mass / (mass + met.mass) - 0.15, 0, 0.7);
  q.vx -= met.x * into * (1 - keeps);
  q.vz -= met.z * into * (1 - keeps);
}
/** Whatever has come into it, a cart or another steed, puts it aside. */
export function giveWay({ w, q, herd, craft }: Going, fits: Fits) {
  const deep = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
  if (deep < 0.02) return;
  const go = Math.min(deep, PUSH);
  const x = q.x + met.x * go;
  const z = q.z + met.z * go;
  if (fits(x, q.y, z, q.yaw)) {
    q.x = x;
    q.z = z;
  }
}

/**
 * Ticks it tries to be off from about one place, each that it is up against something there counting as BUMP, and how
 * many ways it has tried by then, before it is taken to be shut in there; how far off it is once it has got away; and
 * how far it may be put to be out of that.
 */
const SHUT_IN = 540;
const BUMP = 3;
const TRIED = 4;
const AWAY = 4;
const OUT = 8;
const EIGHTH = Math.PI / 4;
const HEADINGS = [0, 1, -1, 2, -2, 3, -3, 4].map(n => (n * Math.PI) / 4);
const EIGHTS = [0, 1, 2, 3, 4, 5, 6, 7];
/** Counts how long it has been shut in, and gives whether that is long enough. */
function shutIn({ q, to, go, bumped }: Going): boolean {
  if (Math.hypot(q.x - q.px, q.z - q.pz) > AWAY) {
    q.px = q.x;
    q.pz = q.z;
    q.held = q.ways = 0;
    return false;
  }
  if ((!bumped && !q.held) || Math.abs(go) < 0.3) return false;
  q.held += bumped ? BUMP : 1;
  q.ways |= 1 << (Math.round(to / EIGHTH) & 7);
  return q.held >= SHUT_IN && EIGHTS.filter(n => (q.ways >> n) & 1).length >= TRIED;
}
/**
 * Should it have got itself into a place that it can't turn round in or back out of, it is let out of there at last,
 * the nearest way to the one it is asked to go. `floor` is how high it would stand at a place.
 */
export function letOut(going: Going, fits: Fits, floor: (x: number, z: number) => number) {
  if (!shutIn(going)) return;
  const { q, to } = going;
  q.held = 0;
  const ok = (x: number, z: number, yaw: number) => {
    const y = floor(x, z);
    return Math.abs(y - q.y) < 3 && fits(x, y + 0.02, z, yaw);
  };
  const goes = (x: number, z: number, yaw: number) =>
    [1.5, 3, 4.5].every(d => ok(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, yaw));
  // Often it only has to be turned round where it is.
  for (let far = 0; far <= OUT; far += 0.5) {
    for (const a of HEADINGS) {
      const yaw = angle(to + a);
      const x = q.x - Math.sin(yaw) * far;
      const z = q.z - Math.cos(yaw) * far;
      // Somewhere it can go on from, straight ahead and at least one other way.
      if (!ok(x, z, yaw) || !goes(x, z, yaw) || HEADINGS.filter(b => goes(x, z, yaw + b)).length < 2) continue;
      q.y = floor(x, z) + 0.02;
      q.x = q.px = x;
      q.z = q.pz = z;
      q.yaw = yaw;
      q.vx = q.vy = q.vz = q.turn = q.pitch = 0;
      q.jam = q.ways = 0;
      return;
    }
  }
}
