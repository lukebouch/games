// How a steed with legs goes, a tick at a time: over the ground, over fences, and through water.
import * as K from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import { angle, clamp, lerp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { GRAVITY, carry, comeOut, ease, scramble, strain, type Fits } from '../fleet/motion.ts';
import { under, waterAt } from '../fleet/solid.ts';
import type { Surface } from '../sea/surface.ts';
import { LOW, STEP, TALL, room } from './ground.ts';
import { SPEC } from './kinds.ts';
import { AFLOAT, ALOFT, BACKS, BALKS, HELD, TUCKED, type Steed } from './move.ts';
import { FALL, STUCK, ask, backs, cowers, giveWay, goAlong, letOut, paced, turnRound, type Going } from './moves.ts';

/**
 * The most it is lifted in a tick, in metres, and as it hauls itself up onto something too high to step on, and how far
 * down its legs reach for the ground before it is falling.
 */
const LIFT = 0.28;
const HAULS = 0.08;
const REACH = 0.42;
/** How high something may be for it to jump over by itself, and how far off it sees that coming, in seconds. */
const FENCE = 1.45;
const SEES = 0.24;

/** What it is in as the tick begins. */
type Stands = {
  sea: Surface | null;
  /** How deep it is in that, in metres, and from dry, 0, to swimming, 1. */
  deep: number;
  wet: number;
  /** Whether it is on its feet, or afloat. */
  ground: boolean;
};

/** Whether it won't go on to `f` metres ahead: it would come down further than it likes, or it is water. */
function shies({ w, q, tide }: Going, { deep }: Stands, v: number): boolean {
  const spec = SPEC[q.kind];
  const jam = scramble(q);
  const brave = spec.brave + jam * 40;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const floor = (f: number) => under(w, q.x + fx * f, q.z + fz * f, q.y, STEP);
  const water = (f: number) => waterAt(w, q.x + fx * f, q.z + fz * f, tide, true);
  /** Water breaks a fall. */
  const sheer = (f: number) => {
    const y = floor(f);
    if (q.y - y <= brave) return false;
    const sea = water(f);
    return !sea || sea.y - y < 1.2 || q.y - sea.y > brave * 2;
  };
  const soaks = (f: number) => {
    if (spec.swim || jam > 0.5) return false;
    const sea = water(f);
    return !!sea && sea.y - floor(f) > spec.float && deep < spec.float;
  };
  return (sheer(spec.long + 0.5 + v * 0.3) && !sheer(spec.posts[0] * 0.6)) || soaks(spec.long + 0.3 + v * 0.3);
}
/** How hard it goes for what it is asked, `v` being how fast it goes the way it faces. */
function goes(going: Going, stands: Stands, v: number): number {
  const { q } = going;
  const off = Math.abs(angle(going.to - q.yaw));
  let go = going.go;
  // It lifts its feet round to face the other way before it is off again.
  if (go > 0 && off > 0.7) go *= clamp(1.35 - off * 0.55, 0.1, 1);
  if (backs(going, go, v, off)) {
    go = -0.7;
    q.on |= BACKS;
  }
  const charges = q.wild && SPEC[q.kind].fright === 'charge';
  if (stands.ground && go > 0 && !charges && shies(going, stands, v)) {
    q.on |= BALKS;
    return 0;
  }
  return go;
}
/** Its new speed over the ground and through water. Gives how fast it goes the way it faces, and how hard it goes. */
function strides(going: Going, stands: Stands): { v: number; go: number } {
  const { q } = going;
  const { sea, deep, wet, ground } = stands;
  const spec = SPEC[q.kind];
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const bolts = q.wild && !cowers(spec.fright);
  const top = lerp(spec.top * (bolts ? 1.12 : 1), Math.max(1.2, spec.swim), wet);
  let v = q.vx * fx + q.vz * fz;
  let side = q.vx * -fz + q.vz * fx;
  const go = goes(going, stands, v);
  if (ground || deep > 0.5) {
    v = paced(v, go, top, spec);
    side *= Math.exp(-9 * TICK);
  }
  // Off the ground it can only reach out ahead a little.
  else if (go > 0 && v < 4.5) v = Math.min(4.5, v + 9 * TICK);
  if (wet > 0) v = toward(v, 0, wet * Math.max(0, Math.abs(v) - top) * 3 * TICK);
  if (q.on & BALKS && v > 0) v = toward(v, 0, 16 * TICK);
  q.vx = fx * v - fz * side;
  q.vz = fz * v + fx * side;
  if (sea) carry(q, sea, deep);
  return { v, go };
}

/** Whether what comes up is something to jump: too high to step over, with room above it and beyond it. */
function fence(w: World, q: Steed, v: number, tilt: number, rider: number): boolean {
  const f = 0.5 + v * SEES;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const x = q.x + fx * f;
  const z = q.z + fz * f;
  const over = q.y + FENCE - STEP * 0.5;
  return (
    !room(w, q.kind, x, q.y, z, q.yaw, tilt, STEP, rider) &&
    room(w, q.kind, x, over, z, q.yaw, 0, 0.05, rider) &&
    room(w, q.kind, q.x + fx * (f + 1), over, q.z + fz * (f + 1), q.yaw, 0, STEP, rider)
  );
}
/** Up over a fence that comes up before it, or whenever it is asked to. */
function jumps({ w, q, from, k }: Going, v: number, go: number, tilt: number, rider: number): boolean {
  const { jump } = SPEC[q.kind];
  if (!jump || q.on & TUCKED) return false;
  if (k.b & K.JUMP && !(from.on & HELD)) return true;
  return go > 0.5 && v > 5.5 && jump > 6 && fence(w, q, v, tilt, rider);
}
/** Up or down onto what would hold it up at `on`, or falling, or off with a jump. */
function rises({ q, from, k }: Going, on: number, jump: boolean, ground: boolean, v: number) {
  const spec = SPEC[q.kind];
  const was = q.y;
  if (jump) {
    q.vy = spec.jump + Math.min(1, Math.abs(v) * 0.06);
    q.y += q.vy * TICK;
  } else if (q.y - on < (ground && from.vy < 3 ? REACH : 0.02) && q.vy < 3.5) {
    // On its feet: it follows the ground, quickly up and as quickly down.
    q.y += clamp((on - q.y) * ease(q.on & AFLOAT ? 6 : 20), -0.24, on - q.y > STEP + 0.15 ? HAULS : LIFT);
    q.vy = (q.y - was) / TICK;
    if (q.vy > 3) q.vy = 3;
  } else {
    const slow = q.vy < 0 && k.b & K.JUMP ? spec.flutter : 1;
    q.vy = Math.max(-FALL * (slow < 1 ? 0.16 : 1), q.vy - GRAVITY * slow * TICK);
    q.y += q.vy * TICK;
    if (q.y < on) {
      q.y = Math.max(on, was - 0.6);
      q.vy = 0;
    }
  }
}
/** Something over it is in the way, or something under its middle: it stays as high as it was, or where it was. */
function holds({ q, from }: Going, was: number, fits: Fits) {
  if (fits(q.x, q.y, q.z, q.yaw)) return;
  const to = q.y;
  q.y = was;
  if (fits(q.x, was, q.z, q.yaw)) q.vy = Math.min(0, q.vy);
  else if (fits(from.x, from.y, from.z, from.yaw)) {
    q.x = from.x;
    q.y = from.y;
    q.z = from.z;
    q.yaw = from.yaw;
    q.vx = q.vz = q.turn = 0;
    q.vy = 0;
  } else {
    q.y = to;
    comeOut(q, fits, STUCK);
  }
}

export function legs(going: Going) {
  const { w, q, k, tide, manned } = going;
  const spec = SPEC[q.kind];
  const sea = waterAt(w, q.x, q.z, tide, true);
  const deep = sea ? sea.y - q.y : 0;
  const ground = q.up < 0.05;
  const wet = clamp((deep - 0.35) / (Math.max(0.5, spec.float) - 0.35), 0, 1);
  ask(going);
  if (q.wild && cowers(spec.fright) && ground) q.on |= TUCKED;
  const { v, go } = strides(going, { sea, deep, wet, ground });

  // Having got nowhere for a while it scrambles, and out of the water it can haul itself up a bank.
  const jam = scramble(q);
  const slow = Math.hypot(q.vx, q.vz) < Math.min(0.6, spec.top * 0.08);
  strain(q, Math.abs(going.go) > 0.3 && slow && !(q.on & TUCKED));
  const climb = Math.max(STEP, wet > 0.3 && sea ? sea.y + 1.15 - q.y : 0) + jam * 1.3;
  const tilt = Math.sin(q.pitch);
  const saddle = k.b & K.CROUCH ? LOW : TALL;
  const rider = manned ? saddle : 0;
  const leant =
    (tilt: number): Fits =>
    (x, y, z, yaw) =>
      room(w, q.kind, x, y, z, yaw, tilt, climb, rider);
  const fits = leant(tilt);
  if (!fits(q.x, q.y, q.z, q.yaw)) comeOut(q, fits, STUCK);
  turnRound(going, v, Math.max(ground ? 1 : 0.12, wet), fits);
  const jump = ground && deep < 0.7 && jumps(going, v, go, tilt, rider);
  giveWay(going, fits);
  goAlong(going, fits);
  if (ground && manned)
    letOut(
      going,
      (x, y, z, yaw) => room(w, q.kind, x, y, z, yaw, 0, STEP, rider),
      (x, z) => under(w, x, z, q.y, 1.5),
    );

  // What it stands on, as its feet feel it, or the water once that is deep enough.
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const fore = spec.posts[0] * 0.6;
  const hind = spec.posts[spec.posts.length - 1] * 0.8;
  const front = under(w, q.x + fx * fore, q.z + fz * fore, q.y + tilt * fore, climb);
  const back = under(w, q.x + fx * hind, q.z + fz * hind, q.y + tilt * hind, climb);
  const mid = (front * -hind + back * fore) / (fore - hind);
  const here = waterAt(w, q.x, q.z, tide, true);
  const afloat = here ? here.y - Math.max(0.6, spec.float) : -Infinity;
  const on = Math.max(mid, under(w, q.x, q.z, q.y, climb) - 0.25, afloat);
  if (afloat > mid && q.y < afloat + 0.4) q.on |= AFLOAT;
  const was = q.y;
  rises(going, on, jump, ground, v);
  holds(going, was, fits);

  const gap = q.y - on;
  const falls = jump || gap > REACH || (gap > 0.02 && !ground);
  q.up = falls ? Math.max(0.06, gap) : 0;
  let nose = q.on & AFLOAT ? 0.08 : Math.atan2(front - back, fore - hind);
  if (falls) {
    q.on |= ALOFT;
    nose = Math.atan2(q.vy, Math.max(7, Math.abs(v))) * 0.55;
  }
  const pitch = q.pitch + (clamp(nose, -0.6, 0.6) - q.pitch) * ease(falls ? 6 : 11);
  if (leant(Math.sin(pitch))(q.x, q.y, q.z, q.yaw)) q.pitch = pitch;
}
