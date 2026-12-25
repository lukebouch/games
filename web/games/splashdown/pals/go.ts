// How a small animal gets about: led by its chest, its hips coming after as a trailer does, so that it turns as an
// animal turns. And how one goes along with somebody: beside them where there is room, along their own tracks where
// there isn't, a jump up or down where they made one, and about its own affairs while they stand still.
// The server and every browser run this for themselves from where its person is, and never tell each other how it came
// out. None of it matters to the inch: nothing collides with one, and water goes through it, though not without wetting
// it.
import { TICK } from '../../../shared/protocol.ts';
import { cast, type World } from '../../../engine/world.ts';
import { hash } from '../../../engine/kit.ts';
import { seaAt, type Tide } from '../sea/surface.ts';
import { cellAt, landOf } from '../wildlife/land.ts';
import {
  BEG,
  DIG,
  GREET,
  HOP,
  LIE,
  LOOK,
  ROLL,
  SCRATCH,
  SIT,
  SLEEP,
  SNIFF,
  SPIN,
  STRETCH,
  type Doing,
  type Kind,
} from './kinds.ts';
import { LEAST, lineBy, type Line } from './train.ts';
import { AWAY, BUTT, COWER, GLAD, HEEL, POINT, RIDE, ROOT, STAY, WAIT, WAY, type Act } from './told.ts';

/**
 * Its person, as whoever runs this knows them. `v` is how fast they go over the ground and `head` the way they do, `on`
 * whether there is something under their feet or they swim at the top, and `afoot` whether nothing carries them.
 */
export type Lead = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  v: number;
  head: number;
  yaw: number;
  on: boolean;
  afoot: boolean;
  crouch: boolean;
};
export type Spot = { x: number; y: number; z: number };
/** Where it is: on its own feet, on a shoulder, or in something of the fleet's or a car of the train. */
export const GROUND = 0;
export const SHOULDER = 1;
export const ABOARD = 2;
/**
 * What it is at besides what kinds.ts says: going somewhere, holding still at something it has noticed, being glad,
 * missing somebody, rooting for something, and shaking itself.
 */
export const GOING = -1;
export const POINTS = -2;
export const GLADLY = -3;
export const MOPES = -4;
export const ROOTS = -5;
export const SHAKES = -6;
/**
 * Seconds from getting out of the water, or being soaked, until it shakes itself, how long that takes, and how long it
 * is damp after.
 */
const DRIPS = 1.1;
const SHAKING = 1.15;
const DAMP = 16;
type Leap = Spot & { t: number; long: number; up: number; tx: number; ty: number; tz: number; to: number };
/** Tracks that are kept, and metres between two of them. */
const TRACKS = 128;
const APART = 0.55;

export type Pal = {
  kind: Kind;
  n: number;
  /** Its chest, on the ground, and its hips. */
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  /** The way its chest faces, how fast it goes, and how much water it stands in. */
  yaw: number;
  v: number;
  wet: number;
  swims: boolean;
  place: number;
  leap: Leap | null;
  doing: Doing;
  /** Seconds it has been at that, once there. */
  since: number;
  /** Seconds its person has stood still. */
  still: number;
  epoch: number;
  mate: number;
  /**
   * Where it is off to, whether it has that in sight, whom it turns to face there, and until when it leaves off
   * thinking of it again.
   */
  gx: number;
  gz: number;
  direct: boolean;
  fx: number;
  fz: number;
  faces: boolean;
  turning: boolean;
  think: number;
  /** Its person's tracks, round and round, how many there have been, and which it is at. */
  track: Float32Array;
  made: number;
  at: number;
  stuck: number;
  /** It has lost them. */
  lost: boolean;
  /** How wet it is, 0 to 1, how long until it is done shaking, or 0, and when it was last soaked. */
  damp: number;
  due: number;
  soaked: number;
  act: Act;
  leg: number;
  /** It is somewhere, rather than nowhere at all. */
  here: boolean;
  /** Seconds it has gone about. */
  t: number;
};
export const newPal = (kind: Kind, n: number): Pal => ({
  kind,
  n,
  x: 0,
  y: 0,
  z: 0,
  hx: 0,
  hy: 0,
  hz: 0,
  yaw: 0,
  v: 0,
  wet: 0,
  swims: false,
  place: GROUND,
  leap: null,
  doing: SIT,
  since: 0,
  still: 0,
  epoch: -1,
  mate: -1,
  gx: 0,
  gz: 0,
  direct: true,
  fx: 0,
  fz: 0,
  faces: false,
  turning: false,
  think: 0,
  track: new Float32Array(TRACKS * 3),
  made: 0,
  at: 0,
  stuck: 0,
  lost: false,
  damp: 0,
  due: 0,
  soaked: 0,
  act: [AWAY, 0],
  leg: 0,
  here: false,
  t: n * 3.7,
});

export const newLead = (): Lead => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vz: 0,
  v: 0,
  head: 0,
  yaw: 0,
  on: false,
  afoot: false,
  crouch: false,
});
/**
 * Keeps up with where they are and how they go, `dt` seconds since the last time. Whether they walk, ride or fly comes
 * of how far off the ground they are, which everybody knows.
 */
export function follows(
  l: Lead,
  w: World,
  k: Kind,
  x: number,
  y: number,
  z: number,
  yaw: number,
  crouch: boolean,
  dt: number,
  tide?: Tide,
) {
  const jumped = Math.abs(x - l.x) + Math.abs(z - l.z) > 9;
  const ease = 1 - Math.exp(-dt * 14);
  if (jumped || dt <= 0) {
    if (jumped) l.vx = l.vz = 0;
  } else {
    l.vx += ((x - l.x) / dt - l.vx) * ease;
    l.vz += ((z - l.z) / dt - l.vz) * ease;
  }
  l.x = x;
  l.z = z;
  l.v = Math.sqrt(l.vx * l.vx + l.vz * l.vz);
  if (l.v > 0.8) l.head = Math.atan2(-l.vx, -l.vz);
  l.yaw = yaw;
  l.crouch = crouch;
  // Swimming, their feet are a good way under the top.
  const floor = tread(w, k, x, z, y + 0.1, tide);
  const under = y - floor;
  l.on = under < 0.4 && under > (found.swims ? -2.2 : -0.5);
  l.afoot = under < 1.7 && under > -2.2;
  l.y = l.on ? floor : y;
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (n: number, a: number, b: number) => (n < a ? a : n > b ? b : n);
/** The way it lies, from its hips to its chest. */
export const lies = (p: Pal) => Math.atan2(p.hx - p.x, p.hz - p.z);
/** Puts it down somewhere, facing some way. */
export function put(p: Pal, x: number, y: number, z: number, yaw: number) {
  p.x = x;
  p.y = p.hy = y;
  p.z = z;
  p.yaw = yaw;
  p.hx = x + Math.sin(yaw) * p.kind.long;
  p.hz = z + Math.cos(yaw) * p.kind.long;
  p.v = 0;
  p.leap = null;
  p.place = GROUND;
  p.here = true;
  p.stuck = 0;
  p.lost = false;
  p.made = p.at = 0;
  p.think = 0;
  p.epoch = -1;
  p.gx = x;
  p.gz = z;
  p.direct = true;
}

// ---- The ground
/** The highest step it takes, and the furthest down it just hops, in metres. */
const STEP = 0.62;
const DROP = 1.4;
/** What `tread` found besides how high the floor is: how deep the water is there, and whether it is afloat in that. */
const found = { wet: 0, swims: false };
/** The match's tick, for wherever the train is. */
let clock = 0;
/**
 * How high its feet are there, from about `y`, on whatever is under them or afloat, or NaN where there is no room or
 * nothing to stand on.
 */
export function tread(w: World, k: Kind, x: number, z: number, y: number, tide?: Tide): number {
  const h = cast(w, x, y + STEP, z, 0, -1, 0, STEP + DROP);
  const l = landOf(w);
  const c = cellAt(l, x, z);
  const top = tide ? (seaAt(w, x, z, tide)?.y ?? -1000) : c < 0 ? -1000 : l.water[c];
  const floats = k.float ?? k.hip * 1.15;
  found.wet = 0;
  found.swims = false;
  if (c < 0 || (h && h.dist < 1e-6)) return NaN;
  const floor = h ? h.y : -Infinity;
  // Water a long way down is nothing to jump to, and there may be none at all.
  if (top > floor + 0.02 && top < y + 2.6 && top > y - 6) {
    found.wet = Math.min(top - floor, floats);
    if (top - floats > floor) {
      found.swims = true;
      return top - floats;
    }
  }
  return h ? floor : NaN;
}
/** Whether it can go straight there, on foot, or in the water for one that swims, from where it is. */
export function clear(
  w: World,
  p: Pal,
  x: number,
  z: number,
  tide?: Tide,
  from: { x: number; y: number; z: number } = p,
): boolean {
  const dx = x - from.x;
  const dz = z - from.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const n = Math.ceil(d / 0.3);
  const dry = p.kind.float === undefined && !p.swims;
  let y = from.y;
  for (let i = 1; i <= n; i++) {
    const next = tread(w, p.kind, from.x + (dx * i) / n, from.z + (dz * i) / n, y, tide);
    if (!(Math.abs(next - y) <= STEP) || (found.swims && dry)) return false;
    // Nor through anything thinner than that.
    if (i % 2 === 0 || i === n) {
      const back = i === n && n % 2 ? 1 : Math.min(2, i);
      const ax = from.x + (dx * (i - back)) / n;
      const az = from.z + (dz * (i - back)) / n;
      const l = (d * back) / n;
      const h = l > 0 ? cast(w, ax, Math.max(y, next) + 0.3, az, dx / d, 0, dz / d, l) : null;
      if (h && h.box >= -1 && h.dist < l - 0.02) return false;
    }
    y = next;
  }
  return true;
}

// ---- On its feet
/**
 * How fast it gathers speed and loses it, in metres a second each second, and how far its chest may turn from its hips,
 * in radians.
 */
const GATHERS = 15;
const SLOWS = 22;
const BENDS = 1;
/** One step the way it wants to go, `vx` and `vz` in metres a second, as far as the ground lets it. */
function walk(w: World, p: Pal, dt: number, vx: number, vz: number, tide?: Tide) {
  // Whatever it was about to do, it stays off the line while the train goes by, and jumps off if it is on it.
  const by = lineBy(w, p.x, p.y, p.z, clock);
  if (by) {
    if (by.out < by.keeps - LEAST - 0.1 && flees(w, p, by, tide)) return;
    const least = (by.keeps - by.out) * 2.2;
    const o = vx * by.nx + vz * by.nz;
    if (o < least) {
      vx += by.nx * (least - o);
      vz += by.nz * (least - o);
    }
  }
  const { run } = p.kind;
  const wants = Math.sqrt(vx * vx + vz * vz);
  let to = 0;
  if (wants > 0.05) {
    // Slow while it faces some other way, but never stopped: it walks round, on its own feet, to where it faces it.
    const off = angle(Math.atan2(-vx, -vz) - p.yaw);
    const side = Math.abs(off);
    const rate = 8.5 - 3.5 * Math.min(1, p.v / run);
    p.yaw += clamp(off, -rate * dt, rate * dt);
    to = side < 0.6 ? wants : side < 1.3 ? Math.min(wants, 0.6 + wants * 0.45) : Math.min(wants, 0.6);
  }
  p.v += clamp(to - p.v, -SLOWS * dt, GATHERS * dt);
  const lie = lies(p);
  const bend = angle(p.yaw - lie);
  if (Math.abs(bend) > BENDS) p.yaw = lie + clamp(bend, -BENDS, BENDS);
  if (p.v > 0.01) {
    let dx = -Math.sin(p.yaw) * p.v * dt;
    let dz = -Math.cos(p.yaw) * p.v * dt;
    let hit = true;
    if (by) {
      const o = dx * by.nx + dz * by.nz;
      if (o < 0 && by.out + o < by.keeps - LEAST) {
        dx -= by.nx * o;
        dz -= by.nz * o;
      }
    }
    // Along whatever is in the way, if not straight on.
    for (let i = 0; i < 3; i++) {
      const x = i < 2 ? dx : 0;
      const z = i === 1 ? 0 : dz;
      const y = tread(w, p.kind, p.x + x, p.z + z, p.y, tide);
      if (!(y - p.y <= STEP) || (found.swims && !p.swims && p.kind.float === undefined)) continue;
      if (p.y - y > STEP) {
        leapTo(p, p.x + x * 5, y, p.z + z * 5);
        return;
      }
      p.x += x;
      p.z += z;
      p.y = y;
      p.wet = found.wet;
      p.swims = found.swims;
      hit = x !== dx || z !== dz;
      break;
    }
    if (hit) p.v *= Math.exp(-dt * 6);
  } else {
    const y = tread(w, p.kind, p.x, p.z, p.y, tide);
    if (!Number.isNaN(y)) {
      p.y = y;
      p.wet = found.wet;
      p.swims = found.swims;
    }
  }
  trails(w, p, tide);
}
/**
 * Off the line to whichever side it is nearer, or to the other, up onto a platform or down a bank. False where there is
 * nowhere to go, as on a bridge.
 */
function flees(w: World, p: Pal, by: Line, tide?: Tide): boolean {
  const { out, nx, nz, keeps } = by;
  for (const d of [keeps + 0.2 - out, -keeps - 0.2 - out]) {
    for (const up of [1, 0, -1.6, -3]) {
      const x = p.x + nx * d;
      const z = p.z + nz * d;
      const y = tread(w, p.kind, x, z, p.y + up, tide);
      const way = Math.sign(d);
      if (
        Number.isNaN(y) ||
        (found.swims && p.kind.float === undefined) ||
        cast(w, p.x, Math.max(p.y, y) + 0.45, p.z, nx * way, 0, nz * way, Math.abs(d))
      )
        continue;
      leapTo(p, x, y, z);
      p.gx = x;
      p.gz = z;
      return true;
    }
  }
  return false;
}
/** Its hips come after its chest, always as far off. */
function trails(w: World, p: Pal, tide?: Tide) {
  const { long } = p.kind;
  const dx = p.hx - p.x;
  const dz = p.hz - p.z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  p.hx = p.x + (dx / d) * long;
  p.hz = p.z + (dz / d) * long;
  const wet = found.wet;
  const swims = found.swims;
  const y = tread(w, p.kind, p.hx, p.hz, (p.y + p.hy) / 2, tide);
  found.wet = wet;
  found.swims = swims;
  p.hy = Number.isNaN(y) ? p.y : clamp(y, p.y - long * 1.4, p.y + long * 1.4);
}

// ---- Off its feet
/** Up and over to a place. */
export function leapTo(p: Pal, x: number, y: number, z: number, to = GROUND) {
  const d = Math.hypot(x - p.x, z - p.z);
  const rise = y - p.y;
  const flies = !!p.kind.flies;
  p.leap = {
    t: 0,
    long: flies
      ? Math.max(0.5, Math.hypot(d, rise) / 6.5)
      : clamp(0.26 + d * 0.075 + Math.abs(rise) * 0.07, 0.28, 0.85),
    up: flies ? 0.35 + d * 0.06 : 0.22 + Math.max(0, rise) * 0.28 + d * 0.05,
    x: p.x,
    y: p.y,
    z: p.z,
    tx: x,
    ty: y,
    tz: z,
    to,
  };
  p.place = GROUND;
  p.swims = false;
  p.wet = 0;
}
/** Over somebody's shoulder, from the middle of them: how far to the side, and how high up, standing and crouched. */
const BESIDE = 0.34;
const HIGH = 1.47;
const LOW = 0.95;
const perch: Spot = { x: 0, y: 0, z: 0 };
export function shoulderOf(p: Pal, l: Lead): Spot {
  const s = (p.kind.shoulder ?? 1) * BESIDE;
  perch.x = l.x + Math.cos(l.yaw) * s;
  perch.y = l.y + (l.crouch ? LOW : HIGH);
  perch.z = l.z - Math.sin(l.yaw) * s;
  return perch;
}
/**
 * Goes on with the jump it is in. `end` is where that comes down, for one that is after something that moves. True
 * until it is there.
 */
function leaps(w: World, p: Pal, dt: number, end: Spot | null, yaw: number, tide?: Tide): boolean {
  const j = p.leap;
  if (!j) return false;
  if (end) {
    j.tx = end.x;
    j.ty = end.y;
    j.tz = end.z;
  }
  j.t += dt;
  const u = Math.min(1, j.t / j.long);
  const x = j.x + (j.tx - j.x) * u;
  const z = j.z + (j.tz - j.z) * u;
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 1e-3) p.yaw += angle(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, dt * 14);
  p.x = x;
  p.z = z;
  p.y = j.y + (j.ty - j.y) * u + 4 * j.up * u * (1 - u);
  const was = lies(p);
  const to = was + angle(p.yaw - was) * Math.min(1, dt * 12);
  p.hx = x + Math.sin(to) * p.kind.long;
  p.hz = z + Math.cos(to) * p.kind.long;
  p.hy = p.y;
  p.v = d / Math.max(dt, 1e-3);
  if (u < 1) return true;
  p.leap = null;
  p.place = j.to;
  p.v = Math.min(p.v, p.kind.run * 0.6);
  if (j.to === GROUND) {
    const y = tread(w, p.kind, p.x, p.z, p.y + 0.1, tide);
    if (!Number.isNaN(y)) p.y = p.hy = y;
    p.swims = found.swims;
    p.wet = found.wet;
  } else {
    p.yaw = yaw;
  }
  return false;
}

// ---- Along with somebody
/**
 * How long it is at one thing before it thinks of another, how long they have stood still before it gives up on going
 * anywhere, and then before it goes to sleep, in seconds.
 */
const MULLS = 7;
const SETTLES = 0.35;
const DOZES = 30;
/**
 * How far from them it never gets by itself, so that one further off than that has yet to come after them, and how near
 * it comes before it has, unless there is no way, in metres.
 */
const STRAYS = 7.5;
const COMES = 3.2;
/**
 * How far off it loses them for good, how long it tries to get past something, in metres and seconds, and how far and
 * high it jumps to where they went.
 */
const LOSES = 58;
const GIVES_UP = 2.6;
const JUMPS = 4.6;
const JUMPS_UP = 1.8;
const JUMPS_DOWN = 5;
const crumb = (p: Pal, i: number, o: Spot) => {
  const c = (i % TRACKS) * 3;
  o.x = p.track[c];
  o.y = p.track[c + 1];
  o.z = p.track[c + 2];
  return o;
};
const here: Spot = { x: 0, y: 0, z: 0 };
/** Notes where they have been. */
function tracks(p: Pal, l: Lead) {
  if (!l.on) return;
  const last = p.made ? crumb(p, p.made - 1, here) : null;
  const d = last ? Math.hypot(l.x - last.x, l.y - last.y, l.z - last.z) : Infinity;
  if (d < APART) return;
  // Somewhere else altogether all at once: there are no tracks to that.
  if (last && d > 9) {
    p.at = p.made;
    if (Math.hypot(l.x - p.x, l.z - p.z) > 12) p.lost = true;
  }
  const c = (p.made++ % TRACKS) * 3;
  p.track[c] = l.x;
  p.track[c + 1] = l.y;
  p.track[c + 2] = l.z;
  if (p.at < p.made - TRACKS + 2) p.at = p.made - TRACKS + 2;
}
const roll = (p: Pal, e: number, k: number) => hash(p.n * 31 + 7, e, k);
/**
 * What it does with itself for the next while, now that nobody is going anywhere, and where. `fire` is one to lie down
 * by.
 */
function idles(w: World, p: Pal, l: Lead, e: number, others: readonly Pal[], fire: Spot | null, tide?: Tide) {
  const first = p.epoch < 0;
  const k = p.kind;
  p.epoch = e;
  p.since = 0;
  p.mate = -1;
  p.faces = false;
  const off = Math.hypot(p.x - l.x, p.z - l.z);
  // The first thing is only to sit down where it is and look at them.
  if (first && off < 3.4) {
    p.doing = k.shoulder ? LOOK : roll(p, e, 1) < 0.6 ? SIT : LOOK;
    p.gx = p.x;
    p.gz = p.z;
    p.fx = l.x;
    p.fz = l.z;
    p.faces = true;
    return;
  }
  const mate =
    roll(p, e, 2) < 0.5
      ? others.find(
          o =>
            o !== p &&
            o.here &&
            o.place === GROUND &&
            !o.leap &&
            o.still > 1 &&
            !o.kind.flies &&
            Math.hypot(o.x - p.x, o.z - p.z) < 6 &&
            Math.abs(o.y - p.y) < 1,
        )
      : undefined;
  if (mate && !k.flies) {
    p.doing = GREET;
    p.mate = mate.n;
    return;
  }
  let sum = 0;
  let all = 0;
  for (const [, n] of k.idles) all += n;
  const at = roll(p, e, 3) * all;
  p.doing = SIT;
  for (const [d, n] of k.idles) {
    sum += n;
    if (at < sum) {
      p.doing = d;
      break;
    }
  }
  if (p.still > DOZES && !k.shoulder) p.doing = SLEEP;
  if (k.climbs && !fire && p.doing !== SLEEP && roll(p, e, 5) < 0.4 && high(w, p, e)) {
    p.doing = LOOK;
    leapTo(p, here.x, here.y, here.z);
    p.gx = here.x;
    p.gz = here.z;
    return;
  }
  const wide = p.doing === SNIFF || p.doing === DIG ? 3.6 : 2.2;
  for (let i = 0; i < 4; i++) {
    const a = roll(p, e, 4 + i) * 6.283;
    const d = 1.2 + roll(p, e, 8 + i) * (wide - 1.2);
    const by = fire && p.doing !== DIG ? fire : l;
    const r = by === fire ? 1.35 : d;
    const x = by.x + Math.sin(a) * r;
    const z = by.z + Math.cos(a) * r;
    if (k.flies || (clear(w, p, x, z, tide) && !found.swims)) {
      p.gx = x;
      p.gz = z;
      break;
    }
    p.gx = p.x;
    p.gz = p.z;
  }
  // By a fire it hopes for some of whatever that is, and then lies down, and that is the last anybody hears of it.
  if (fire && p.doing !== DIG) {
    p.doing = k.shoulder ? SIT : p.still > 16 ? SLEEP : p.still > 8 ? LIE : k.long < 0.3 ? SIT : BEG;
    p.fx = fire.x;
    p.fz = fire.z;
    p.faces = p.doing !== SLEEP;
  } else if (p.doing === SIT || p.doing === BEG) {
    p.fx = l.x;
    p.fz = l.z;
    p.faces = true;
  } else if (p.doing === LOOK) {
    p.fx = p.gx * 2 - l.x;
    p.fz = p.gz * 2 - l.z;
    p.faces = true;
  }
}
/** Works out where it is off to now. */
function thinks(w: World, p: Pal, l: Lead, tick: number, others: readonly Pal[], fire: Spot | null, tide?: Tide) {
  const {
    heel: [side, ahead, strays],
  } = p.kind;
  const far = Math.hypot(l.x - p.x, l.z - p.z);
  const going = l.v > 0.7 || p.still < SETTLES || far > STRAYS || (p.doing === GOING && far > COMES && p.stuck < 1);
  let x: number, z: number;
  if (going) {
    p.doing = GOING;
    p.epoch = -1;
    p.faces = false;
    const t = tick * TICK * 0.21 + p.n * 1.9;
    const on = ahead + Math.sin(t) * strays - Math.max(0, l.v - 6.2) * 1.1;
    const by = side + Math.sin(t * 1.7 + 1) * strays * 0.3;
    const s = Math.sin(l.head);
    const c = Math.cos(l.head);
    x = l.x - s * on + c * by;
    z = l.z - c * on - s * by;
  } else {
    const e = Math.floor((tick * TICK) / MULLS + p.n * 0.37);
    if (p.epoch < 0 || (e !== p.epoch && !(p.doing === SLEEP))) idles(w, p, l, e, others, fire, tide);
    const mate = p.doing === GREET ? others.find(o => o.n === p.mate) : undefined;
    if (mate) {
      // Nose to nose, each going half of the way.
      const dx = mate.x - p.x;
      const dz = mate.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const go = d - (mate.doing === GREET ? 0.62 : 0.72);
      p.gx = p.x + (dx / d) * go;
      p.gz = p.z + (dz / d) * go;
      p.fx = mate.x;
      p.fz = mate.z;
      p.faces = true;
      if (!mate.here || d > 9 || mate.still < 0.5) p.epoch = -1;
    }
    x = p.gx;
    z = p.gz;
  }
  while (p.at < p.made && Math.hypot(crumb(p, p.at, here).x - p.x, here.z - p.z) < 0.75 && Math.abs(here.y - p.y) < 0.7)
    p.at++;
  p.direct = clear(w, p, x, z, tide);
  if (p.direct) {
    p.gx = x;
    p.gz = z;
    p.stuck = 0;
    if (Math.hypot(x - l.x, z - l.z) < 5) p.at = Math.max(p.at, p.made - 4);
    return;
  }
  // Not that way, so by the furthest of their tracks it can get straight to.
  for (const back of [1, 3, 6, 10, 16, 24, 34]) {
    const i = p.made - back;
    if (i < p.at) break;
    crumb(p, i, here);
    if (
      Math.abs(here.y - p.y) < 6 &&
      Math.hypot(here.x - p.x, here.z - p.z) < 14 &&
      clear(w, p, here.x, here.z, tide) &&
      Math.abs(here.y - p.y) < 6
    ) {
      p.gx = here.x;
      p.gz = here.z;
      p.stuck = 0;
      p.at = Math.max(p.at, i - 1);
      return;
    }
  }
  if (p.at >= p.made) {
    p.gx = p.x;
    p.gz = p.z;
    if (!going) {
      p.epoch = p.epoch < 0 ? -1 : p.epoch;
      return;
    }
    p.stuck += 0.1;
    return;
  }
  // Where they jumped, or climbed, or came down, so does it, if that is no more than it can, and not in front of the
  // train.
  const by = lineBy(w, p.x, p.y, p.z, clock);
  for (let i = Math.min(p.made - 1, p.at + 6); i >= p.at; i--) {
    crumb(p, i, here);
    const d = Math.hypot(here.x - p.x, here.z - p.z);
    const up = here.y - p.y;
    if (
      d > JUMPS ||
      up > JUMPS_UP ||
      up < -JUMPS_DOWN ||
      (p.swims && up > 1) ||
      (by && by.out + (here.x - p.x) * by.nx + (here.z - p.z) * by.nz < by.keeps - LEAST)
    )
      continue;
    const roof = cast(w, p.x, p.y + 0.3, p.z, 0, 1, 0, Math.max(0.1, up + 0.4));
    const over = Math.max(p.y, here.y) + 0.45;
    const wall = d > 0.05 && cast(w, p.x, over, p.z, (here.x - p.x) / d, 0, (here.z - p.z) / d, d);
    if (roof || wall) continue;
    const y = tread(w, p.kind, here.x, here.z, here.y + 0.05, tide);
    if (Number.isNaN(y) || (found.swims && p.kind.float === undefined)) continue;
    leapTo(p, here.x, y, here.z);
    p.at = i + 1;
    p.stuck = 0;
    return;
  }
  crumb(p, p.at, here);
  p.gx = here.x;
  p.gz = here.z;
  if (!by) p.stuck += 0.1;
}
/** Somewhere near by to get up on, for one that would sooner stand on something: `here` is filled in with where. */
function high(w: World, p: Pal, e: number): boolean {
  for (let i = 0; i < 9; i++) {
    const a = roll(p, e, 30 + i) * 6.283;
    const d = 1.1 + roll(p, e, 40 + i) * 2.1;
    const x = p.x + Math.sin(a) * d;
    const z = p.z + Math.cos(a) * d;
    const h = cast(w, x, p.y + 1.8, z, 0, -1, 0, 1.45);
    if (!h || h.dist < 0.05) continue;
    const mid = (q: number) => cast(w, p.x + (x - p.x) * q, h.y + 0.75, p.z + (z - p.z) * q, 0, -1, 0, 0.55);
    // With room for all four feet, and nothing between here and there that is higher.
    const flat = (dx: number, dz: number) => {
      const g = cast(w, x + dx, h.y + 0.3, z + dz, 0, -1, 0, 0.5);
      return !!g && Math.abs(g.y - h.y) < 0.06;
    };
    if (flat(0.17, 0) && flat(-0.17, 0) && flat(0, 0.17) && flat(0, -0.17) && !mid(0.35) && !mid(0.65)) {
      here.x = x;
      here.y = h.y;
      here.z = z;
      return true;
    }
  }
  return false;
}
/**
 * Seconds from one leap for joy to the next, and how long it goes on with that, or with going round after its own tail.
 */
const BOUNCES = 0.7;
const CAPERS = 3.6;
const ROUND = 2.8;
/** Leaps about for no reason at all, or goes round after its own tail. True while it does. */
function capers(w: World, p: Pal, dt: number, tide?: Tide): boolean {
  if (p.since <= 0 || p.kind.long < 0.3) return false;
  if (p.doing === SPIN && p.since < ROUND) {
    const a = p.yaw + (p.n & 1 ? 1.2 : -1.2);
    walk(w, p, dt, -Math.sin(a) * 0.95, -Math.cos(a) * 0.95, tide);
    p.gx = p.x;
    p.gz = p.z;
    p.since += dt;
    return true;
  }
  if (p.doing !== HOP || p.since > CAPERS) return false;
  const was = Math.floor(p.since / BOUNCES);
  p.since += dt;
  walk(w, p, dt, 0, 0, tide);
  if (Math.floor(p.since / BOUNCES) === was) return true;
  // A fox comes down on whatever it heard under the grass, and the rest only like to be in the air.
  const e = p.epoch * 8 + was;
  const pounce = p.kind.hip < 0.34 && p.kind.long > 0.4;
  const a = p.yaw + (roll(p, e, 50) - 0.5) * (pounce ? 1.2 : 4);
  const d = pounce ? 1.3 : 0.3 + roll(p, e, 51) * 0.5;
  const x = p.x - Math.sin(a) * d;
  const z = p.z - Math.cos(a) * d;
  if (pounce && was % 2) return true;
  if (!clear(w, p, x, z, tide) || found.swims) return true;
  leapTo(p, x, tread(w, p.kind, x, z, p.y, tide), z);
  if (p.leap) p.leap.up += pounce ? 0.42 : 0.1 + roll(p, e, 52) * 0.16;
  p.gx = x;
  p.gz = z;
  return true;
}
/** Goes after `x`, `z`, no faster than `most`, and stands there facing what it is to face. True once it does. */
function goes(w: World, p: Pal, dt: number, x: number, z: number, near: number, most: number, tide?: Tide): boolean {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > (p.v > 0.1 || p.since === 0 ? near : near + 0.3)) {
    const v = Math.min(most, 0.35 + (d - near) * 2.6);
    p.since = 0;
    walk(w, p, dt, (dx / d) * v, (dz / d) * v, tide);
    return false;
  }
  if (p.faces) {
    const off = angle(Math.atan2(p.x - p.fx, p.z - p.fz) - p.yaw);
    const away = Math.abs(off);
    p.turning = away > (p.turning ? 0.16 : 0.55);
    if (p.turning) {
      const a = p.yaw + off;
      walk(w, p, dt, -Math.sin(a) * 0.5, -Math.cos(a) * 0.5, tide);
      return false;
    }
  }
  walk(w, p, dt, 0, 0, tide);
  // Its chest comes round to be in line with the rest of it again.
  p.yaw += angle(lies(p) - p.yaw) * Math.min(1, dt * 2);
  if (p.v < 0.05) p.since += dt;
  return p.v < 0.05;
}
/**
 * Wet through, it goes on for a moment, and then it has to stop and shake itself from its nose to its tail, whatever is
 * going on. True while it does.
 */
function shakes(w: World, p: Pal, dt: number, tide?: Tide): boolean {
  if (p.swims) {
    p.damp = 1;
    p.due = DRIPS + SHAKING;
    return false;
  }
  if (p.due <= 0 || p.leap || (p.place === GROUND && p.wet > p.kind.hip * 0.5)) return false;
  const was = p.due;
  p.due -= dt;
  if (p.due > SHAKING) return false;
  if (was > SHAKING || p.doing !== SHAKES) {
    p.doing = SHAKES;
    p.since = 0;
    p.epoch = -1;
  }
  p.since += dt;
  p.damp = Math.max(0.4, p.damp - dt * 0.55);
  if (p.place === GROUND) walk(w, p, dt, 0, 0, tide);
  return p.due > 0;
}
/** With its person, wherever they are off to. */
function heels(
  w: World,
  p: Pal,
  l: Lead,
  dt: number,
  tick: number,
  others: readonly Pal[],
  fire: Spot | null,
  tide?: Tide,
) {
  const k = p.kind;
  const far = Math.hypot(l.x - p.x, l.z - p.z);
  tracks(p, l);
  p.still = l.v > 0.7 || !l.afoot ? 0 : p.still + dt;
  const shaking = shakes(w, p, dt, tide);
  if (k.shoulder && rides(w, p, l, dt, tick, others, fire, tide)) {
    if (shaking) p.doing = SHAKES;
    return;
  }
  if (shaking) return;
  if (leaps(w, p, dt, null, l.yaw, tide)) return;
  if ((p.think -= dt) <= 0) {
    p.think = 0.1;
    thinks(w, p, l, tick, others, fire, tide);
    if (p.leap) return;
  }
  if (far > LOSES || p.stuck > GIVES_UP) p.lost = true;
  else if (p.direct) p.lost = false;
  if (p.doing === GOING) {
    p.since = 0;
    const dx = p.gx - p.x;
    const dz = p.gz - p.z;
    const d = Math.hypot(dx, dz);
    if (p.direct) {
      // As they go, and a little more of whatever it is short of. Ahead of them it lets them come up.
      const vx = l.vx + dx * 1.7;
      const vz = l.vz + dz * 1.7;
      const v = Math.hypot(vx, vz);
      const most = Math.min(k.run, Math.max(l.v * 1.45, k.trot));
      const q = v > most ? most / v : v < 0.4 ? 0 : 1;
      walk(w, p, dt, vx * q, vz * q, tide);
    } else {
      const v = clamp(Math.max(l.v * 1.2, far * 1.5), k.trot, k.run);
      if (d > 0.1) walk(w, p, dt, (dx / d) * v, (dz / d) * v, tide);
      else walk(w, p, dt, 0, 0, tide);
    }
    return;
  }
  if (capers(w, p, dt, tide)) return;
  const d = Math.hypot(p.gx - p.x, p.gz - p.z);
  goes(w, p, dt, p.gx, p.gz, 0.25, p.direct ? (d > 5 ? k.run * 0.7 : d > 2.4 ? k.trot : k.walk) : k.trot, tide);
}
/**
 * On their shoulder while they are going anywhere, and off it to have a look round while they aren't. True if that is
 * all there is to it for now.
 */
function rides(
  w: World,
  p: Pal,
  l: Lead,
  dt: number,
  tick: number,
  others: readonly Pal[],
  fire: Spot | null,
  tide?: Tide,
): boolean {
  const stays = p.still > 3.2 && l.afoot && !l.crouch && l.on;
  if (p.leap?.to === SHOULDER) {
    leaps(w, p, dt, shoulderOf(p, l), l.yaw, tide);
    return true;
  }
  if (p.place === SHOULDER) {
    const s = shoulderOf(p, l);
    p.x = s.x;
    p.y = p.hy = s.y;
    p.z = s.z;
    p.yaw = l.yaw;
    p.hx = s.x + Math.sin(l.yaw) * p.kind.long;
    p.hz = s.z + Math.cos(l.yaw) * p.kind.long;
    p.v = 0;
    p.wet = 0;
    p.swims = false;
    p.doing = LOOK;
    p.since += dt;
    p.lost = false;
    const e = Math.floor((tick * TICK) / MULLS + p.n * 0.37);
    if (!stays || e % 2) return true;
    // Down to somewhere near by.
    p.epoch = -1;
    const a = roll(p, e, 21) * 6.283;
    const r = 1.4 + roll(p, e, 22) * 1.6;
    const x = l.x + Math.sin(a) * r;
    const z = l.z + Math.cos(a) * r;
    const y = tread(w, p.kind, x, z, l.y + (p.kind.flies ? 1.1 : 0), tide);
    if (Number.isNaN(y) || found.swims) return true;
    leapTo(p, x, y, z);
    p.gx = x;
    p.gz = z;
    p.at = p.made;
    return true;
  }
  // Up again as soon as they are off, or a long way from them.
  if (!p.leap && !stays && (l.v > 1.2 || !l.afoot || l.crouch)) {
    const s = shoulderOf(p, l);
    if (p.kind.flies || Math.hypot(s.x - p.x, s.z - p.z) < 3 || Math.hypot(s.x - p.x, s.z - p.z) > 14) {
      leapTo(p, s.x, s.y, s.z, SHOULDER);
      return true;
    }
  }
  return false;
}

/** Down to them, off whatever it was up on, or out of whatever it was in. */
function down(w: World, p: Pal, l: Lead, tide?: Tide) {
  const dx = p.x - l.x;
  const dz = p.z - l.z;
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (
    !p.here ||
    p.place !== GROUND ||
    p.leap ||
    d > 3.5 ||
    (Math.abs(p.y - l.y) < 0.3 && clear(w, p, l.x + (dx / d) * 0.7, l.z + (dz / d) * 0.7, tide))
  )
    return;
  const x = l.x + (dx / d) * 0.75;
  const z = l.z + (dz / d) * 0.75;
  const y = tread(w, p.kind, x, z, l.y, tide);
  if (!Number.isNaN(y)) leapTo(p, x, y, z);
}
/**
 * What it is about this moment, one step of it, `dt` seconds. `wet` is the tick it was last soaked at, `seat` where its
 * place is in whatever it rides in, `foe` whoever it has had enough of, and `fire` one that is lit, close by its
 * person.
 */
export function go(
  w: World,
  p: Pal,
  act: Act,
  wet: number,
  l: Lead | null,
  dt: number,
  tick: number,
  others: readonly Pal[],
  seat: (Spot & { yaw: number }) | null,
  foe: Spot | null,
  fire: Spot | null,
  tide?: Tide,
) {
  const k = p.kind;
  const what = act[0];
  clock = tick;
  p.t += dt;
  p.damp = Math.max(0, p.damp - dt / DAMP);
  if (wet !== p.soaked) {
    p.soaked = wet;
    if (wet && tick - wet < 240) {
      p.damp = 1;
      p.due = DRIPS + SHAKING;
    }
  }
  if (act !== p.act) {
    p.act = act;
    p.leg = 0;
    p.think = 0;
    if (what === WAY && (!p.here || Math.hypot(p.x - act[2] / 10, p.z - act[3] / 10) > 8)) {
      const x = act[2] / 10;
      const z = act[3] / 10;
      const l = landOf(w);
      const c = cellAt(l, x, z);
      put(
        p,
        x,
        c < 0 ? 0 : Math.max(l.y[c], tide ? -99 : l.water[c] - (k.float ?? 0)),
        z,
        act.length > 5 ? Math.atan2(act[2] - act[4], act[3] - act[5]) : 0,
      );
    }
    if (what === HEEL || what === GLAD) {
      p.lost = false;
      p.stuck = 0;
    }
    if (what !== HEEL && what !== GLAD) p.still = 0;
    if (what === GLAD && l) down(w, p, l, tide);
    // Out of one car of the train and into another.
    if (what === RIDE && p.place === ABOARD) p.place = GROUND;
  }
  if (what === AWAY) {
    p.here = false;
    return;
  }
  if (what === WAIT) return;
  if (!p.here) {
    // Nobody saw how it got here: beside them, or on them.
    if (!l) return;
    put(p, l.x + Math.cos(l.yaw) * 1.1, l.y, l.z - Math.sin(l.yaw) * 1.1, l.yaw);
    const y = tread(w, k, p.x, p.z, l.y, tide);
    if (Number.isNaN(y)) put(p, l.x, l.y, l.z, l.yaw);
    else p.y = p.hy = y;
    if (k.shoulder) p.place = SHOULDER;
  }
  if (what === RIDE) {
    if (p.leap?.to === ABOARD) {
      leaps(w, p, dt, seat, seat?.yaw ?? p.yaw, tide);
      return;
    }
    if (!seat) return;
    if (p.place !== ABOARD) {
      p.leap = null;
      leapTo(p, seat.x, seat.y, seat.z, ABOARD);
      return;
    }
    p.x = seat.x;
    p.y = p.hy = seat.y;
    p.z = seat.z;
    p.yaw = seat.yaw;
    p.hx = p.x + Math.sin(p.yaw) * k.long;
    p.hz = p.z + Math.cos(p.yaw) * k.long;
    p.v = 0;
    p.doing = SIT;
    p.since += dt;
    p.wet = 0;
    p.swims = false;
    p.still = 0;
    return;
  }
  // Out again after them.
  if (p.place === ABOARD) {
    p.place = GROUND;
    p.made = p.at = 0;
    if (l) leapTo(p, l.x + Math.cos(l.yaw) * 0.9, l.y, l.z - Math.sin(l.yaw) * 0.9);
  }
  if (what === HEEL) {
    if (l) heels(w, p, l, dt, tick, others, fire, tide);
    return;
  }
  // Off somebody's shoulder for anything else.
  if (p.place === SHOULDER) {
    const y = l ? l.y : p.y - HIGH;
    leapTo(p, p.x - Math.sin(p.yaw) * 0.7, y, p.z - Math.cos(p.yaw) * 0.7);
  }
  if (l) tracks(p, l);
  if (leaps(w, p, dt, null, p.yaw, tide)) return;
  if (what === GLAD) {
    p.doing = GLADLY;
    if (l) {
      p.fx = l.x;
      p.fz = l.z;
      p.faces = true;
    }
    goes(w, p, dt, p.x, p.z, 0.5, 0, tide);
    p.since += dt;
    return;
  }
  if (what === POINT) {
    p.doing = POINTS;
    p.fx = act[2] / 10;
    p.fz = act[3] / 10;
    p.faces = true;
    goes(w, p, dt, p.x, p.z, 0.5, 0, tide);
    return;
  }
  if (what === ROOT) {
    p.doing = ROOTS;
    p.fx = act[2] / 10;
    p.fz = act[3] / 10;
    p.faces = true;
    goes(w, p, dt, p.fx, p.fz, 0.42, k.trot, tide);
    return;
  }
  // Flat on the ground, until it has gone by.
  if (what === COWER) {
    p.doing = MOPES;
    p.faces = false;
    goes(w, p, dt, p.x, p.z, 0.5, 0, tide);
    return;
  }
  if (what === STAY) {
    p.doing = MOPES;
    p.fx = act[2] / 10;
    p.fz = act[3] / 10;
    p.faces = true;
    const d = Math.hypot(p.fx - p.x, p.fz - p.z);
    goes(w, p, dt, p.fx, p.fz, 0.95, d > 5 ? k.run * 0.8 : k.trot, tide);
    return;
  }
  if (what === BUTT) {
    p.doing = GOING;
    // It gives fair warning, a hoof going at the ground, and then it comes.
    const t = (tick - act[1]) * TICK;
    if (!foe || t < BRACES) {
      p.doing = POINTS;
      if (foe) {
        p.fx = foe.x;
        p.fz = foe.z;
        p.faces = true;
      }
      goes(w, p, dt, p.x, p.z, 0.5, 0, tide);
      return;
    }
    const dx = foe.x - p.x;
    const dz = foe.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    if (t < BRACES + 0.7 && d > 0.5) walk(w, p, dt, (dx / d) * k.run, (dz / d) * k.run, tide);
    else walk(w, p, dt, 0, 0, tide);
    return;
  }
  if (what === WAY) {
    p.doing = GOING;
    const last = act.length - 2;
    const i = Math.min(last, 4 + p.leg * 2);
    const x = act[i] / 10;
    const z = act[i + 1] / 10;
    const d = Math.hypot(x - p.x, z - p.z);
    if (i < last && d < 0.8) p.leg++;
    if (i === last && d < 0.6) {
      walk(w, p, dt, 0, 0, tide);
      p.since += dt;
      return;
    }
    p.since = 0;
    const v = Math.min(k.run * 0.55, k.trot * 1.5);
    walk(w, p, dt, ((x - p.x) / d) * v, ((z - p.z) / d) * v, tide);
  }
}
/** Seconds the goat paws the ground before it comes. */
export const BRACES = 0.55;
/** What is done sitting, lying and so on, rather than on its feet, for anything that has to know how low it is. */
export const isDown = (d: Doing) => d === LIE || d === SLEEP || d === ROLL || d === MOPES;
export { BEG, HOP, SCRATCH, SPIN, STRETCH };
