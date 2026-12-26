// What the twister and an avalanche do to whatever there is to drive, with someone at the wheel or without: carts,
// boats and the balloon are pushed about by the wind, the light ones go up in it, and snow takes along what it meets.
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC } from '../fleet/craft.ts';
import type { Drive } from '../fleet/drive.ts';
import { snowAt, type Slip } from './slide.ts';
import { CORE, WIDENS, leanAt, newFoot, newWind, twisterOf, windAt, type Gale } from './wind.ts';

/** What is on now in a match, for what nobody is in: the server's. */
export type Now = { gale?: Gale; slip?: Slip };
const nows = new WeakMap<World, Now>();
export const nowOf = (w: World): Now | undefined => nows.get(w);
export function setNow(w: World, now: Now) {
  nows.set(w, { ...nows.get(w), ...now });
}

/** Heavier than this, beside the others, it stays down whatever blows. */
const HEAVY = 2.5;
/** Wind this hard takes a light one up, in metres a second, and lets it go this high over the foot, in metres. */
const TAKES = 20;
const LETS = 30;
/** How fast it then goes round and up, in metres a second. */
const ROUND = 14;
const RISES = 8;
/** How deep snow has to be to take one along, in metres. */
const DEEP = 0.4;

/** Snow that goes faster than this takes one along, by the square of its speed, and how fast it lifts it, in m/s. */
const RUNS = 0.4;
const LIFTS = 6;

// Used again for every question.
const foot = newFoot();
const air = newWind();
/** How hard it blows at one there, with where the twister stands left in `foot`, and the wind in `air`. */
function blowsAt(w: World, q: Drive, gale: Gale) {
  return windAt(twisterOf(w, gale.id).at(gale.t, foot), q.x, q.y + 0.8, q.z, air).v;
}
/** Whether either of them has anything to do with one there, asleep or not. */
export function stirs(w: World, q: Drive): boolean {
  const now = nows.get(w);
  if (now?.gale && blowsAt(w, q, now.gale) > 5) return true;
  const snow = now?.slip && snowAt(w, q.x, q.z, now.slip);
  return !!snow && snow.deep > DEEP && snow.vx * snow.vx + snow.vz * snow.vz > RUNS;
}
/** Whether it blows too hard there for anyone to keep their seat. */
export const torn = (w: World, q: Drive) => {
  const gale = nows.get(w)?.gale;
  return !!gale && q.kind !== 'sub' && blowsAt(w, q, gale) > TAKES + 1;
};

/** `q` as those leave it, after a tick of its own. It is changed, and given back. */
export function sway(w: World, q: Drive, gale?: Gale, slip?: Slip): Drive {
  if (gale && q.kind !== 'sub') blow(w, q, gale);
  if (slip) sweep(w, q, slip);
  return q;
}
function blow(w: World, q: Drive, gale: Gale) {
  const hard = blowsAt(w, q, gale);
  if (hard <= 3) return;
  const { mass } = SPEC[q.kind];
  const up = q.y - foot.y;
  if (hard > TAKES && mass < HEAVY && up < LETS) {
    whirl(q, up > 0 ? up : 0);
    return;
  }
  // What has wheels or a keel only gives way to it.
  const e = Math.min(1, ((Math.min(1, hard / 24) * 2.2) / mass) * TICK);
  q.vx += (air.x - q.vx) * e;
  q.vz += (air.z - q.vz) * e;
}
/** Takes it up and round the twister, `up` metres over the foot. */
function whirl(q: Drive, up: number) {
  const lean = leanAt(up);
  const dx = q.x - foot.x - foot.lx * lean;
  const dz = q.z - foot.z - foot.lz * lean;
  const r = Math.sqrt(dx * dx + dz * dz) || 0.001;
  const ux = dx / r;
  const uz = dz / r;
  const circle = (CORE + WIDENS * up) * foot.wide + 3;
  const outward = Math.max(-8, Math.min(8, (circle - r) * 2));
  const e = 5 * TICK;
  q.vx += (-uz * ROUND + ux * outward - q.vx) * e;
  q.vz += (ux * ROUND + uz * outward - q.vz) * e;
  q.vy += (RISES + 3 - q.vy) * e;
  q.turn += (3.2 - q.turn) * 2 * TICK;
}
/** Takes it along with the snow it stands in, and up on top of that. */
function sweep(w: World, q: Drive, slip: Slip) {
  const snow = snowAt(w, q.x, q.z, slip);
  if (!snow || snow.deep <= DEEP || q.y >= snow.y - 0.1) return;
  if (snow.vx * snow.vx + snow.vz * snow.vz <= RUNS) return;
  const e = Math.min(1, 5 * TICK * Math.min(1, snow.deep));
  q.vx += (snow.vx - q.vx) * e;
  q.vz += (snow.vz - q.vz) * e;
  const want = snow.y - Math.min(snow.deep, 0.5);
  if (q.y < want) {
    q.y = Math.min(want, q.y + LIFTS * TICK);
    q.vy = Math.max(q.vy, 0);
  }
}
