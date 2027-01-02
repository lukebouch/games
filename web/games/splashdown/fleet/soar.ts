// How a flying carpet goes, a tick at a time: it hangs in the air wherever it is left, keeps off whatever is under it, and
// comes down by itself once nobody steers it.
import * as K from '../fight/messages.ts';
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC } from './craft.ts';
import { comeOut, ease, limit, sink, type Fits } from './motion.ts';
import { STUCK, goAlong, pull, turnRound, type Going } from './moves.ts';
import { clear, under, waterAt } from './solid.ts';

const spec = SPEC.carpet;
/** How high over what is under it it goes at the most, and how low with somebody steering, in metres. */
export const HIGHEST = 24;
const LOWEST = 0.45;
/** How fast it climbs and comes down when asked to, and comes down by itself, in metres a second. */
const CLIMBS = 6;
const DROPS = 7;
const SETTLES = 1.8;
/** How high a step of anything built may be and still be something to rise over, and how far ahead it looks, in seconds. */
const STEP = 0.6;
const AHEAD = 0.35;

/** How fast it goes and turns, and how fast it goes the way it points. */
function glides({ q, k, manned }: Going): number {
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const fwd = manned ? k.fwd : 0;
  const v = pull(q.vx * fx + q.vz * fz, fwd, {
    top: spec.top,
    back: spec.back,
    go: spec.go,
    brake: spec.go * 1.8,
    drag: manned ? 4 : 7,
  });
  const side = (q.vx * -fz + q.vz * fx) * Math.exp(-2.6 * TICK);
  q.gas += (fwd - q.gas) * ease(6);
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * 5, TICK * 5);
  q.turn += (-q.steer * 1.9 - q.turn) * ease(5);
  q.vx = fx * v - fz * side;
  q.vz = fz * v + fx * side;
  return v;
}
/** The highest of what is under it and just ahead of it, land or water. */
function floorOf({ w, q, tide }: Going, v: number): number {
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const ahead = (v < 0 ? -1 : 1) * (spec.long + Math.abs(v) * AHEAD);
  let floor = -Infinity;
  for (const f of [0, -Math.sign(ahead) * spec.long * 0.8, Math.sign(ahead) * spec.long * 0.8, ahead]) {
    const x = q.x + fx * f;
    const z = q.z + fz * f;
    floor = Math.max(floor, under(w, x, z, q.y, STEP), waterAt(w, x, z, tide, true)?.y ?? -Infinity);
  }
  return floor;
}
/** Up and down as asked, no lower than `floor` lets it and no higher than it goes. */
function rises({ q, k, manned }: Going, floor: number) {
  let want = manned ? 0 : -SETTLES;
  if (manned && k.b & K.JUMP) want = CLIMBS;
  else if (manned && k.b & K.CROUCH) want = -DROPS;
  want = Math.min(want, Math.max(-DROPS, (floor + HIGHEST - q.y) * 2));
  const low = floor + (manned ? LOWEST : 0);
  want = Math.max(want, Math.min(CLIMBS * 1.5, (low - q.y) * 5));
  q.vy += (want - q.vy) * ease(5);
}

export function soar(going: Going) {
  const { w, q, near, manned } = going;
  const v = glides(going);
  limit(q, spec.top * 1.12);
  const fits: Fits = (x, y, z, yaw) => clear(w, 'carpet', x, y, z, yaw);
  turnRound(q, fits, near);
  goAlong(q, fits, near);
  const floor = floorOf(going, v);
  rises(going, floor);
  sink(q, fits);
  if (!fits(q.x, q.y, q.z, q.yaw)) comeOut(q, fits, STUCK);
  // By itself, held up by the corner of a step, it has come to rest as much as on the level.
  q.up = !manned && Math.abs(q.vy) < 0.05 ? 0 : Math.max(0, q.y - floor);
  q.pitch += (clamp(q.vy * 0.05 - q.gas * 0.05, -0.35, 0.35) - q.pitch) * ease(4);
  q.roll += (clamp(-q.turn * (0.06 + Math.abs(v) * 0.016), -0.45, 0.45) - q.roll) * ease(4);
}
