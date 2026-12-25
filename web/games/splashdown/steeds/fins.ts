// How the dolphin goes, a tick at a time: along the top of the sea, under it, and out of it.
import * as K from '../fight/messages.ts';
import { airy, groundAt } from '../../../engine/world.ts';
import { angle, clamp, toward } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { comeOut, ease, sink, strain, type Fits } from '../fleet/motion.ts';
import { under, waterAt } from '../fleet/solid.ts';
import type { Surface } from '../sea/surface.ts';
import { TALL, clear } from './ground.ts';
import { SPEC } from './kinds.ts';
import { AFLOAT, ALOFT, BACKS, HELD, UNDER } from './move.ts';
import { FALL, STUCK, ask, backs, giveWay, goAlong, letOut, paced, turnRound, type Going } from './moves.ts';

/** How far under the surface its middle is as it goes along at the top, and the least water it needs. */
const RIDES = 0.02;
const LEAST = 0.95;
/** How far over the surface its middle may be while it is still in the water. */
const OUT = 0.12;
/** How far down it ducks to get under something, in metres. */
const DUCKS = 1.3;
const spec = SPEC.dolphin;

/**
 * Its new speed. Gives how fast it goes the way it faces, and whether it goes down under: as asked, for fright, or as
 * it or whoever is on it would run into something that it has room to go under.
 */
function swims(going: Going, sea: Surface | null, wet: boolean, lies: boolean, hasRoom: Fits) {
  const { q, k, manned } = going;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const runX = sea ? sea.vx : 0;
  const runZ = sea ? sea.vz : 0;
  let v = (q.vx - runX) * fx + (q.vz - runZ) * fz;
  let side = (q.vx - runX) * -fz + (q.vz - runZ) * fx;
  const off = Math.abs(angle(going.to - q.yaw));
  let go = going.go;
  if (go > 0 && off > 0.9) go *= clamp(1.5 - off * 0.55, 0.15, 1);
  if (wet && backs(going, go, v, off)) {
    go = -0.7;
    q.on |= BACKS;
  }
  const low = (f: number) =>
    !hasRoom(q.x + fx * f, q.y, q.z + fz * f, q.yaw) && hasRoom(q.x + fx * f, q.y - DUCKS, q.z + fz * f, q.yaw);
  const asked = !!(k.b & K.CROUCH);
  const dives = q.wild > 0 || (manned && (asked || (wet && go > 0 && low(0.4 + Math.max(0, v) * 0.2))));
  if (wet) {
    v = paced(v, go, spec.top * (q.wild ? 1.1 : 1), spec);
    side *= Math.exp(-4.5 * TICK);
  }
  // Come down on a beach or a pier, it flops along until it is off that.
  else if (!sea || lies) {
    v = toward(v, 0, 7 * TICK);
    side = toward(side, 0, 7 * TICK);
    if (go > 0) v = Math.max(v, 1.4);
  }
  q.vx = fx * v - fz * side + runX;
  q.vz = fz * v + fx * side + runZ;
  return { v, dives };
}

/** In the water: along the top of it, down under it, or up out of it with a leap. */
function buoys({ q, from, k, manned }: Going, sea: Surface, bed: number, v: number, dives: boolean) {
  const top = sea.y - RIDES;
  const floor = bed + 0.6;
  const leap = !!(k.b & K.JUMP) && !(from.on & HELD) && manned;
  // Clear of the water with whatever speed it has, from the top or on its way up from below.
  if (leap && q.y > top - 2.5) {
    q.vy = spec.jump * (0.62 + 0.38 * clamp(Math.abs(v) / 9, 0, 1)) + (top - q.y) * 1.5;
  } else {
    const rises = q.vy > 4 && !dives;
    let want = dives ? -5.5 : (top - q.y) * 4.5;
    if (q.y < floor && floor < top) want = Math.max(2, (floor - q.y) * 5);
    if (!(rises && q.y > top - 0.9)) q.vy += (clamp(want, -6, 7.5) - q.vy) * ease(dives || q.vy > want ? 5 : 9);
  }
  if (q.y < top - 0.45) q.on |= UNDER;
  q.on |= AFLOAT;
}

export function fins(going: Going) {
  const { w, q, from, tide, manned } = going;
  const sea = waterAt(w, q.x, q.z, tide);
  const wet = !!sea && q.y < sea.y + OUT;
  const lies = !wet && from.vy === 0;
  const rider = manned ? TALL : 0;
  const hasRoom: Fits = (x, y, z, yaw) => clear(w, 'dolphin', x, y, z, yaw, rider);
  ask(going);
  const { v, dives } = swims(going, sea, wet, lies, hasRoom);

  const bed = (x: number, z: number) => under(w, x, z, q.y - 0.3, 0.3);
  /** Only where there is water enough, or it would lie on a beach; but never held where there is none. */
  const deepEnough = (x: number, z: number) => {
    const water = waterAt(w, x, z, tide);
    return !!water && water.y - Math.max(bed(x, z), groundAt(w, x, z)) > LEAST;
  };
  const ashore = !deepEnough(q.x - Math.sin(q.yaw) * 0.9, q.z - Math.cos(q.yaw) * 0.9);
  const fits: Fits = (x, y, z, yaw) =>
    hasRoom(x, y, z, yaw) &&
    (ashore || deepEnough(x - Math.sin(yaw) * 0.9, z - Math.cos(yaw) * 0.9)) &&
    !airy(w, x, y, z);
  if (!hasRoom(q.x, q.y, q.z, q.yaw)) comeOut(q, hasRoom, STUCK);
  turnRound(going, v, wet ? 1 : 0.15, fits);
  giveWay(going, fits);
  goAlong(going, fits);
  if (manned && (wet || lies))
    letOut(
      going,
      (x, y, z, yaw) => hasRoom(x, y, z, yaw) && deepEnough(x, z),
      () => q.y,
    );

  const here = waterAt(w, q.x, q.z, tide);
  if (here && q.y < here.y + OUT) {
    const ahead = bed(q.x - Math.sin(q.yaw) * 2, q.z - Math.cos(q.yaw) * 2);
    buoys(going, here, Math.max(bed(q.x, q.z), ahead), v, dives);
  } else {
    q.vy = Math.max(-FALL, q.vy - 17 * TICK);
  }
  strain(q, Math.abs(going.go) > 0.3 && Math.hypot(q.vx, q.vz) < 0.6);
  sink(q, hasRoom);

  q.up = here ? Math.max(0, q.y - here.y) : 0;
  if (q.up > OUT) q.on |= ALOFT;
  const aloft = !!(q.on & ALOFT);
  const steep = aloft ? Math.atan2(q.vy, Math.max(4, Math.abs(v))) : clamp(q.vy * 0.09, -0.6, 0.6);
  q.pitch += (clamp(steep, -1, 1) - q.pitch) * ease(aloft ? 9 : 5);
}
