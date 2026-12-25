// How a small animal goes along with somebody: beside them where there is room, along their own tracks where there
// isn't (tracks.ts), on their shoulder if that is its place, and about its own affairs while they stand still (idle.ts).
import { clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { clear, found, tread } from './ground.ts';
import { capers, idles, roll } from './idle.ts';
import { GREET, LOOK, SLEEP } from './kinds.ts';
import {
  GOING,
  SHAKES,
  SHOULDER,
  aims,
  faces,
  straighten,
  type Lead,
  type Moment,
  type Pal,
  type Spot,
} from './pal.ts';
import { notes, passes, retraces } from './tracks.ts';
import { goes, halts, leapTo, leaps, walk } from './walk.ts';
import { shakes } from './wet.ts';

/**
 * How long it is at one thing before it thinks of another, and how long they have stood still before it gives up on
 * going anywhere, in seconds.
 */
const MULLS = 7;
const SETTLES = 0.35;
/** Seconds from one time it thinks of where it is going to the next. */
const THINKS = 0.1;
/** How fast they go, in metres a second, for it to be going along with them. */
const GOES = 0.7;
/**
 * How far from them it never gets by itself, so that one further off than that has yet to come after them, and how near
 * it comes before it has, unless there is no way, in metres.
 */
const STRAYS = 7.5;
const COMES = 3.2;
/** How far off it loses them for good, and how long it tries to get past something, in metres and seconds. */
const LOSES = 58;
const GIVES_UP = 2.6;
/** Seconds they have stood still before one comes down off their shoulder to have a look round. */
const PERCHES = 3.2;

/** Which of the whiles it has something to do in it is now, each at its own time. */
const epochAt = (p: Pal, tick: number) => Math.floor((tick * TICK) / MULLS + p.n * 0.37);

/** With its person, wherever they are off to. */
export function heels(p: Pal, now: Moment, lead: Lead) {
  const far = Math.hypot(lead.x - p.x, lead.z - p.z);
  notes(p, lead);
  p.still = lead.speed > GOES || !lead.afoot ? 0 : p.still + now.dt;
  const shaking = shakes(p, now);
  if (p.kind.shoulder && rides(p, now, lead)) {
    if (shaking) p.doing = SHAKES;
    return;
  }
  if (shaking) return;
  if (leaps(p, now, null, lead.yaw)) return;
  if ((p.think -= now.dt) <= 0) {
    p.think = THINKS;
    thinks(p, now, lead);
    if (p.leap) return;
  }
  if (far > LOSES || p.stuck > GIVES_UP) p.lost = true;
  else if (p.direct) p.lost = false;
  if (p.doing === GOING) {
    p.since = 0;
    follows(p, now, lead, far);
  } else if (!capers(p, now)) goes(p, now, p.goalX, p.goalZ, 0.25, strolls(p));
}
/** Goes the way they go. */
function follows(p: Pal, now: Moment, lead: Lead, far: number) {
  const { trot, run } = p.kind;
  const dx = p.goalX - p.x;
  const dz = p.goalZ - p.z;
  if (p.direct) {
    // As they go, and a little more of whatever it is short of. Ahead of them it lets them come up.
    const vx = lead.vx + dx * 1.7;
    const vz = lead.vz + dz * 1.7;
    const v = Math.hypot(vx, vz);
    const most = Math.min(run, Math.max(lead.speed * 1.45, trot));
    let k = 1;
    if (v > most) k = most / v;
    else if (v < 0.4) k = 0;
    walk(p, now, vx * k, vz * k);
    return;
  }
  const d = Math.hypot(dx, dz);
  const v = clamp(Math.max(lead.speed * 1.2, far * 1.5), trot, run);
  if (d > 0.1) walk(p, now, (dx / d) * v, (dz / d) * v);
  else halts(p, now);
}
/** How fast it goes to something of its own near by. */
function strolls(p: Pal): number {
  const { walk: slow, trot, run } = p.kind;
  if (!p.direct) return trot;
  const d = Math.hypot(p.goalX - p.x, p.goalZ - p.z);
  if (d > 5) return run * 0.7;
  return d > 2.4 ? trot : slow;
}

/** Works out where it is off to now. */
function thinks(p: Pal, now: Moment, lead: Lead) {
  const far = Math.hypot(lead.x - p.x, lead.z - p.z);
  const going =
    lead.speed > GOES || p.still < SETTLES || far > STRAYS || (p.doing === GOING && far > COMES && p.stuck < 1);
  if (going) {
    p.doing = GOING;
    p.epoch = -1;
    p.faces = false;
    beside(p, lead, now.tick);
  } else {
    const epoch = epochAt(p, now.tick);
    if (p.epoch < 0 || (epoch !== p.epoch && p.doing !== SLEEP)) idles(p, now, lead, epoch);
    const mate = p.doing === GREET ? now.others.find(o => o.n === p.mate) : undefined;
    if (mate) greets(p, mate);
    goal.x = p.goalX;
    goal.z = p.goalZ;
  }
  const { x, z } = goal;
  passes(p);
  p.direct = clear(now.world, p, x, z, now.tide);
  if (!p.direct) {
    retraces(p, now, going);
    return;
  }
  aims(p, x, z);
  p.stuck = 0;
  if (Math.hypot(x - lead.x, z - lead.z) < 5) p.at = Math.max(p.at, p.made - 4);
}
/** Where it would like to be, whether or not there is a way straight there. */
const goal = { x: 0, z: 0 };
/** Its place beside them as they go, never quite the same for long. */
function beside(p: Pal, lead: Lead, tick: number) {
  const [side, ahead, strays] = p.kind.heel;
  const t = tick * TICK * 0.21 + p.n * 1.9;
  const on = ahead + Math.sin(t) * strays - Math.max(0, lead.speed - 6.2) * 1.1;
  const by = side + Math.sin(t * 1.7 + 1) * strays * 0.3;
  const sin = Math.sin(lead.head);
  const cos = Math.cos(lead.head);
  goal.x = lead.x - sin * on + cos * by;
  goal.z = lead.z - cos * on - sin * by;
}
/** Nose to nose, each going half of the way. */
function greets(p: Pal, mate: Pal) {
  const dx = mate.x - p.x;
  const dz = mate.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  const on = d - (mate.doing === GREET ? 0.62 : 0.72);
  aims(p, p.x + (dx / d) * on, p.z + (dz / d) * on);
  faces(p, mate.x, mate.z);
  if (!mate.here || d > 9 || mate.still < 0.5) p.epoch = -1;
}

// ---- On a shoulder
/** Over somebody's shoulder, from the middle of them: how far to the side, and how high up, standing and crouched. */
const BESIDE = 0.34;
export const HIGH = 1.47;
const LOW = 0.95;
const perch: Spot = { x: 0, y: 0, z: 0 };
/** Its own place on them. The same Spot is given every time. */
function shoulderOf(p: Pal, lead: Lead): Spot {
  const side = (p.kind.shoulder ?? 1) * BESIDE;
  perch.x = lead.x + Math.cos(lead.yaw) * side;
  perch.y = lead.y + (lead.crouch ? LOW : HIGH);
  perch.z = lead.z - Math.sin(lead.yaw) * side;
  return perch;
}
/**
 * On their shoulder while they are going anywhere, and off it to have a look round while they aren't. True if that is
 * all there is to it for now.
 */
function rides(p: Pal, now: Moment, lead: Lead): boolean {
  if (p.leap?.to === SHOULDER) {
    leaps(p, now, shoulderOf(p, lead), lead.yaw);
    return true;
  }
  const stands = p.still > PERCHES && lead.afoot && !lead.crouch && lead.on;
  if (p.place === SHOULDER) {
    sits(p, now, lead);
    const epoch = epochAt(p, now.tick);
    if (stands && epoch % 2 === 0) comesDown(p, now, lead, epoch);
    return true;
  }
  // Up again as soon as they are off, or a long way from them.
  if (!p.leap && !stands && (lead.speed > 1.2 || !lead.afoot || lead.crouch)) {
    const { x, y, z } = shoulderOf(p, lead);
    const d = Math.hypot(x - p.x, z - p.z);
    if (p.kind.flies || d < 3 || d > 14) {
      leapTo(p, x, y, z, SHOULDER);
      return true;
    }
  }
  return false;
}
function sits(p: Pal, { dt }: Moment, lead: Lead) {
  const { x, y, z } = shoulderOf(p, lead);
  straighten(p, x, y, z, lead.yaw);
  p.speed = 0;
  p.wet = 0;
  p.swims = false;
  p.doing = LOOK;
  p.since += dt;
  p.lost = false;
}
/** Down to somewhere near by, if there is anywhere dry. */
function comesDown(p: Pal, { world, tide }: Moment, lead: Lead, epoch: number) {
  p.epoch = -1;
  const a = roll(p, epoch, 21) * 6.283;
  const d = 1.4 + roll(p, epoch, 22) * 1.6;
  const x = lead.x + Math.sin(a) * d;
  const z = lead.z + Math.cos(a) * d;
  const y = tread(world, p.kind, x, z, lead.y + (p.kind.flies ? 1.1 : 0), tide);
  if (Number.isNaN(y) || found.swims) return;
  leapTo(p, x, y, z);
  aims(p, x, z);
  p.at = p.made;
}
