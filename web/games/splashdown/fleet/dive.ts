// How a submarine goes, a tick at a time.
import * as K from '../fight/messages.ts';
import { airy } from '../../../engine/world.ts';
import { clamp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Surface } from '../sea/surface.ts';
import { SPEC } from './craft.ts';
import { AGROUND, ALOFT } from './drive.ts';
import { GRAVITY, comeOut, ease, limit, sink, type Fits } from './motion.ts';
import { STUCK, goAlong, pull, turnRound, type Going } from './moves.ts';
import { clear, under, waterAt } from './solid.ts';

/** How far its middle is over the water when it is up: with the bubble well out of it. */
const FLOATS = 0.25;
const spec = SPEC.sub;

/** Motor and rudder: how fast it goes and turns, and how fast it goes the way it points through the water. */
function sails({ q, k, manned }: Going, sea: Surface | null, wet: boolean): number {
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const runX = sea ? sea.vx : 0;
  const runZ = sea ? sea.vz : 0;
  const wx = q.vx - runX;
  const wz = q.vz - runZ;
  let v = wx * fx + wz * fz;
  let side = wx * -fz + wz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(5);
  v = pull(v, manned ? k.fwd : 0, {
    top: wet ? spec.top : 1.2,
    back: wet ? spec.back : 1.2,
    go: spec.go,
    brake: spec.go * 1.6,
    drag: 0.6 + Math.abs(v) * 0.55,
  });
  side *= Math.exp(-(wet ? 2.4 : 6) * TICK);
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * 4, TICK * 4);
  q.turn += (-q.steer * Math.min(1.15, 0.55 + Math.abs(v) * 0.14) * (wet ? 1 : 0.3) - q.turn) * ease(4);
  q.vx = fx * v - fz * side + runX;
  q.vz = fz * v + fx * side + runZ;
  return v;
}
/** How fast it is asked to go up. No further than it floats, however long that is held. */
function asked({ q, k, manned }: Going, top: number): number {
  if (!manned) return 0;
  if (k.b & K.JUMP) return clamp((top - q.y) * 3, 0, 3.4);
  return k.b & K.CROUCH ? -3.4 : 0;
}
/** In the water: up and down as asked, off the bottom, and no higher than `top`, where it floats. */
function buoys(going: Going, top: number, v: number) {
  const { w, q, manned } = going;
  const up = asked(going, top);
  // It keeps off the bottom, and climbs what comes up ahead of it before it gets there, but not out of the water: it
  // would lie there on a dock for good.
  let bed = -Infinity;
  const ahead = v >= 0 ? 1 : -1;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  for (const f of [0, 1.6, 3.2])
    bed = Math.max(bed, under(w, q.x + fx * f * ahead, q.z + fz * f * ahead, q.y + spec.low, 1.2));
  const low = Math.min(top, bed - spec.low + 0.25);
  let want = up;
  if (q.y < low) want = Math.min(4.5, (low - q.y) * 5);
  else if (low + 0.5 > q.y) want = Math.max(up, (low - q.y) * 4);
  q.vy += (want - q.vy) * ease(3.4);
  // Nobody at the wheel, it comes back up.
  if (!manned) q.vy += (0.8 - q.vy) * ease(1.5);
  if (q.y > top - 0.6) {
    const to = (top - q.y) * 3;
    if (q.vy > to) q.vy += (to - q.vy) * ease(12);
  }
}

export function dive(going: Going) {
  const { w, q, tide, near } = going;
  const sea = waterAt(w, q.x, q.z, tide);
  const wet = !!sea && q.y < sea.y + 0.6;
  const v = sails(going, sea, wet);
  const fits: Fits = (x, y, z, yaw) =>
    clear(w, 'sub', x, y, z, yaw) && !airy(w, x - Math.sin(yaw) * 2, y, z - Math.cos(yaw) * 2);
  limit(q, spec.top * 1.12 + (sea ? Math.hypot(sea.vx, sea.vz) : 0));
  if (!wet && q.up < 0.1) {
    q.vx = toward(q.vx, 0, 9 * TICK);
    q.vz = toward(q.vz, 0, 9 * TICK);
  }
  turnRound(q, fits, near);
  goAlong(q, fits, near);
  if (wet) buoys(going, sea.y + FLOATS, v);
  else q.vy = Math.max(-25, q.vy - GRAVITY * TICK);
  const was = q.y;
  sink(q, fits);
  if (!fits(q.x, q.y, q.z, q.yaw)) comeOut(q, fits, STUCK);
  q.up = !wet && q.y < was - 0.001 ? 1 : 0;
  if (!wet) q.on |= q.up ? ALOFT : AGROUND;
  q.pitch += (clamp(q.vy * 0.085 + q.gas * 0.02, -0.4, 0.4) * (wet ? 1 : 0) - q.pitch) * ease(3);
  q.roll += (-q.turn * v * 0.022 - q.roll) * ease(3);
}
