// Riding an animal, a tick at a time: how it goes for whoever is on it, asking to get on and off, and being pushed
// aside by one on foot. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { slide, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { meet, out, waterAt } from '../fleet/solid.ts';
import { breathe } from '../sea/swim.ts';
import { struck } from '../railway/shunt.ts';
import { HERD, LOW, TALL, shapeOf, type Herd } from './ground.ts';
import { whirling } from '../tempest/whirled.ts';
import { KINDS, SPEC } from './kinds.ts';
import { ALOFT, TUCKED, moveOn, type Steed } from './move.ts';

/** How far from the side of one they can still get on, in metres. */
export const REACH = 1.7;
/** How high their hips are over their feet, sat down. */
export const HIPS = 0.68;
/**
 * What throws a rider: this much more speed than their steed's, up or along, in metres a second, or water that runs
 * this fast this deep.
 */
const HARD = 3.5;
const RUNS = 6.5;
const DEEP = 0.9;

const tips = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
/** Ticks one takes to sit down, and to get up again. */
const SITS = 16;
/** How far down it has sat, 0 to 1. */
const sat = (q: Steed) =>
  q.on & TUCKED ? Math.min(1, (SPEC[q.kind].scared / TICK - q.wild) / SITS, q.wild / SITS) : 0;
/** Where the hips of whoever is on one are. It tips about its own, over feet that stay under it. */
export function saddle(q: Steed, to?: { x: number; y: number; z: number }) {
  const {
    seat: [x, y, z],
    hip,
    sinks,
  } = SPEC[q.kind];
  tips.x = q.x;
  tips.y = q.y + hip - sinks * Math.max(0, sat(q));
  tips.z = q.z;
  tips.yaw = q.yaw;
  tips.pitch = q.pitch;
  return out(tips, x, y - hip, z, to);
}
const at = { x: 0, y: 0, z: 0 };
/** Puts someone in the saddle, going as it goes. */
export function sit(b: Jumper, q: Steed, low = false) {
  saddle(q, at);
  b.x = at.x;
  b.y = at.y - HIPS;
  b.z = at.z;
  b.vx = q.vx;
  b.vy = q.vy;
  b.vz = q.vz;
  // In the air their aim is as bad as anyone's.
  b.ground = !(q.on & ALOFT);
  b.crouch = low;
  b.climb = b.wade = false;
}
/** How far a point is from the side of one, on the level: 0 inside it. */
export function besideOf(kind: number, qx: number, qz: number, yaw: number, x: number, z: number): number {
  const s = shapeOf(kind);
  const sn = Math.sin(yaw);
  const cs = Math.cos(yaw);
  const dx = x - qx;
  const dz = z - qz;
  return Math.hypot(
    Math.max(0, Math.abs(dx * cs - dz * sn) - s.wide),
    Math.max(0, Math.abs(dx * sn + dz * cs) - s.long),
  );
}
/** Whether they are where they could get on at all, whatever they stand on, hang from or fly with. */
export const free = (b: Jumper) =>
  !b.mount && !b.aboard && !b.air && !b.rail && !b.drive && !b.seat && !b.ride && !b.tumble && !b.snow && !whirling(b);
/** Which of those near somebody they would get on, by its id, or -1. From above too: anyone can drop into a saddle. */
export function within(b: Jumper, herd: Herd | undefined): number {
  if (!herd || !free(b)) return -1;
  let best = -1;
  let near = REACH;
  for (let i = 0; i < herd.length; i += HERD) {
    if (!herd[i + 8]) continue;
    const k = herd[i + 1];
    const y = herd[i + 3];
    const d = besideOf(k, herd[i + 2], herd[i + 4], herd[i + 5], b.x, b.z);
    if (d < near && b.y > y - 1.9 && b.y < y + SPEC[KINDS[k]].high + 0.8) {
      near = d;
      best = herd[i];
    }
  }
  return best;
}

/** The most they are pushed out of one in a tick, and how far they slip along its side as they walk into it. */
const SHOVE = 0.15;
const SLIP = 0.035;
/** Ticks of breath whoever is on a dolphin has left when it takes them up. */
const SHORT = 150;
const n = { x: 0, z: 0 };
/** On foot nobody walks through one, and one that is heavy and going fast throws them. It never splats anyone. */
function clearOf(w: World, b: Jumper, herd: Herd) {
  const h = P.heightOf(b);
  for (let i = 0; i < herd.length; i += HERD) {
    const kind = herd[i + 1];
    const s = shapeOf(kind);
    const x = herd[i + 2];
    const y = herd[i + 3];
    const z = herd[i + 4];
    const vx = herd[i + 6];
    const vz = herd[i + 7];
    const toss = kind < KINDS.length ? SPEC[KINDS[kind]].toss : 0;
    // Over its back there is room, and to one side of its head.
    if (
      b.y >= y + (kind < KINDS.length ? Math.min(s.high, SPEC[KINDS[kind]].seat[1]) : s.high) - 0.1 ||
      b.y + h <= y ||
      KINDS[kind] === 'dolphin'
    )
      continue;
    const deep = meet(b.x, b.z, 0, 0.26, 0.26, x, z, herd[i + 5], s.wide, s.long, n);
    if (!deep) continue;
    const comes = vx * n.x + vz * n.z;
    const hit = comes - b.vx * n.x - b.vz * n.z;
    const go = Math.min(deep, SHOVE + Math.max(0, hit) * TICK);
    const past = b.vz * n.x - b.vx * n.z;
    const side = Math.abs(past) > 0.5 ? past : n.x * (b.z - z) - n.z * (b.x - x);
    const slip = b.vx * n.x + b.vz * n.z < -1 ? (side < 0 ? -SLIP : SLIP) : 0;
    b.x += slide(w, 0, n.x * go - n.z * slip, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
    b.z += slide(w, 2, n.z * go + n.x * slip, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
    const fast = Math.hypot(vx, vz);
    if (toss && fast > 4 && b.ground && !b.swim) {
      const k = toss * Math.min(1, fast / 9);
      b.vx = vx * 0.55 + n.x * k * 0.75;
      b.vz = vz * 0.55 + n.z * k * 0.75;
      b.vy = k * 0.62 + 1;
      b.ground = false;
    }
  }
}

export const mounted: Way = (w, b, m, k) => {
  if (!b.mount) {
    if (b.herd && free(b)) clearOf(w, b, b.herd);
    return null;
  }
  const q = b.mount;
  const sea = q.kind === 'dolphin' ? null : waterAt(w, b.x, b.z, b.tide);
  // Something has flung them off: a bull that charged, a legend, or the great wave.
  if (
    b.vy - q.vy > HARD ||
    Math.hypot(b.vx - q.vx, b.vz - q.vz) > HARD + 1 ||
    (sea && sea.y - q.y > DEEP && Math.hypot(sea.vx, sea.vz) > RUNS)
  ) {
    delete b.mount;
    b.ground = false;
    if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
    return null;
  }
  // Their hook stays on their belt, and isn't thrown the moment they are down either.
  if (k.b & K.GADGET) b.gripped = true;
  else delete b.gripped;
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  delete b.swim;
  delete b.glide;
  delete b.line;
  delete b.jet;
  // A dolphin knows when somebody needs air better than they do.
  const up = q.kind === 'dolphin' && b.breath !== undefined && b.breath < SHORT;
  const on = moveOn(w, q, up ? { ...k, b: k.b & ~K.CROUCH } : k, b.tide, b.herd, b.near);
  const to = struck(w, on, b.train?.t, k.b & K.CROUCH ? LOW : TALL) ?? on;
  b.mount = to;
  sit(b, to, !!(k.b & K.CROUCH) && to.kind !== 'dolphin');
  const top = to.kind === 'dolphin' ? waterAt(w, b.x, b.z, b.tide) : sea;
  if (b.breath !== undefined || top) breathe(b, !!top && P.eyeOf(b) < top.y);
  return P.trigger(m, k, b);
};
