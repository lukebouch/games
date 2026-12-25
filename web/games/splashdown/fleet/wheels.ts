// How a cart and a buggy go, a tick at a time.
import * as K from '../fight/messages.ts';
import { clamp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC, WHEELS } from './craft.ts';
import { ALOFT, SKID } from './drive.ts';
import { GRAVITY, carry, ease, limit, type Fits } from './motion.ts';
import { bob, boosting, climbsMore, goAlong, pull, settle, turnRound, type Going } from './moves.ts';
import { CLIMB, loose, room, under, waterAt } from './solid.ts';

/** How high it is with its roof brushing through leaves. */
const DUCKED = 1.25;
/** How far under the water its wheels are as it floats, low, in metres. */
const FLOATS = 0.62;
/**
 * What each is like on its tyres: how fast the wheel turns, how they grip and grip sand, how tight it turns while it is
 * slow, and how hard they hold once it is fast, how much of its speed sand leaves it, and how it leans in a turn.
 */
const TYRES = {
  buggy: { wheel: 7, grip: 7.5, sandy: 3.4, tight: 3.7, holds: 17, wades: 1, leans: 0.0075 },
  cart: { wheel: 6, grip: 11, sandy: 6, tight: 2.7, holds: 12, wades: 0.85, leans: 0.011 },
} as const;

/** Motor, brakes, tyres and wheel: how fast it goes and turns, and how fast it goes the way it points. */
function rolls({ w, q, k, manned }: Going, wet: number): number {
  const spec = SPEC[q.kind];
  const tyres = TYRES[q.kind as keyof typeof TYRES];
  const hold = q.up < 0.14 ? 1 : 1 - clamp((q.up - 0.14) / 0.35, 0, 1);
  const boost = boosting(q, k, spec.boost > 1 && wet < 0.5);
  const slip = manned && q.kind === 'buggy' && !!(k.b & K.CROUCH);
  const sand = loose(w, q.x, q.z);
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  let v = q.vx * fx + q.vz * fz;
  let side = q.vx * -fz + q.vz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(12);
  if (hold > 0) {
    // Hills slow it going up and speed it going down, but it stays where it is left.
    const slope = -Math.sin(q.pitch) * GRAVITY * 0.32;
    v = pull(v, manned ? k.fwd * hold : 0, {
      top: spec.top * (boost ? spec.boost : 1) * (sand ? tyres.wades : 1) * (1 - wet * 0.82),
      back: spec.back * (1 - wet * 0.5),
      go: spec.go * (boost ? 1.7 : 1) * (1 - wet * 0.6),
      brake: 17,
      drag: manned ? 2.4 : 5,
    });
    if (Math.abs(v) > 0.6 || (manned && Math.abs(k.fwd) > 0.05)) v += slope * TICK * hold * (1 - wet);
    else v = toward(v, 0, 6 * TICK);
    if (slip) v = toward(v, 0, 6.5 * TICK);
    v = toward(v, 0, wet * Math.abs(v) * 2.6 * TICK);
    const grip = (sand ? tyres.sandy : tyres.grip) * (slip ? 0.28 : 1) * (1 - wet * 0.75);
    side *= Math.exp(-grip * hold * TICK);
    const slides = Math.abs(side) > 2.4 && hold > 0.5;
    if (wet < 0.5 && (slides || (slip && Math.abs(v) > 4))) q.on |= SKID;
  }
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * tyres.wheel, TICK * tyres.wheel);
  // As tight as its wheels turn while it is slow, and as its tyres hold once it is fast.
  const held = tyres.holds * (slip ? 1.5 : 1);
  const rate = Math.sign(v) * Math.min(Math.abs(v) / tyres.tight, held / Math.max(1, Math.abs(v))) * (1 - wet * 0.4);
  q.turn += (-q.steer * rate - q.turn) * ease(11) * hold;
  if (hold < 0.2) q.turn *= Math.exp(-0.6 * TICK);
  q.vx = fx * v - fz * side;
  q.vz = fz * v + fx * side;
  return v;
}

export function wheel(going: Going) {
  const { w, q, tide, near } = going;
  const spec = SPEC[q.kind];
  const sea = waterAt(w, q.x, q.z, tide, true);
  const deep = sea ? sea.y - q.y : 0;
  // Up to its axles it only slows. Then the water has it, and it floats, low, paddling along with its wheels.
  const wet = clamp((deep - 0.35) / 0.4, 0, 1);
  const v = rolls(going, wet);
  if (sea) carry(q, sea, deep);
  const fast = limit(q, spec.top * spec.boost * 1.12 + (sea ? Math.hypot(sea.vx, sea.vz) : 0));

  // Out of the water it can haul itself up a bank it couldn't climb on land, but not up through a roof.
  const more = climbsMore(going);
  const built = CLIMB + more;
  const climb = (wet > 0.3 && sea ? Math.max(CLIMB, sea.y + 1.15 - q.y) : CLIMB) + more;
  const level = climb - more;
  const rise = Math.sin(q.pitch);
  // Jammed, or under a branch already, it ducks: its roof brushes through what is over it.
  const ducks = more > 0 || !room(w, q.kind, q.x, q.y, q.z, q.yaw, rise, level, CLIMB);
  const tilted =
    (rise: number): Fits =>
    (x, y, z, yaw) =>
      room(w, q.kind, x, y, z, yaw, rise, climb, built) ||
      (ducks && room(w, q.kind, x, y, z, yaw, rise, level, CLIMB, DUCKED));
  const fits = tilted(rise);
  turnRound(q, fits, near);
  goAlong(q, fits, near);

  // What each wheel stands on.
  const [axle, front, back] = WHEELS[q.kind]!;
  const track = Math.min(axle, spec.post - 0.06);
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const lean = Math.sin(q.roll);
  const at = (x: number, f: number) =>
    under(w, q.x + fx * f - fz * x, q.z + fz * f + fx * x, q.y + rise * f - lean * x, climb, built);
  const frontLeft = at(-track, front);
  const frontRight = at(track, front);
  const backLeft = at(-track, back);
  const backRight = at(track, back);
  let on = (frontLeft + frontRight + backLeft + backRight) / 4;
  const here = waterAt(w, q.x, q.z, tide, true);
  const floats = !!here && here.y - FLOATS > on;
  if (floats) on = here.y - FLOATS;
  // Nor does its belly go through what is between its wheels.
  for (const p of spec.posts)
    on = Math.max(on, under(w, q.x + fx * p, q.z + fz * p, q.y + rise * p, climb, built) - rise * p - 0.12);
  const was = q.y - q.up;
  bob(q, on, clamp((on - was) / TICK, -fast - 1, fast * 0.75 + 1), floats ? AFLOAT_ON : SPRINGS);
  if (q.up > 0.3) q.on |= ALOFT;

  // It tips with the ground, or the way it flies.
  const air = clamp(q.up / 0.3, 0, 1);
  const lands = air < 1;
  const e = lands ? ease(13 - 11 * air) : ease(1.6);
  let nose = Math.atan2(q.vy, Math.max(6, fast)) * 0.8;
  let over = 0;
  if (floats) nose = 0.05 * q.gas;
  else if (lands) {
    nose = Math.atan2(frontLeft + frontRight - backLeft - backRight, 2 * (front - back));
    const { leans } = TYRES[q.kind as keyof typeof TYRES];
    over =
      Math.atan2(frontLeft + backLeft - frontRight - backRight, 4 * track) + clamp(q.turn * v * leans, -0.13, 0.13);
  }
  settle(going, on, q.pitch + (clamp(nose, -0.7, 0.7) - q.pitch) * e, fits, tilted);
  q.roll += (clamp(over, -0.5, 0.5) - q.roll) * e;
}
const SPRINGS = { stiff: 11, damp: 0.62, give: 0.2 };
const AFLOAT_ON = { stiff: 5, damp: 0.62, give: 0.5 };
