// The jetpack and the grappling hook, a tick at a time. The server and browsers both run it.
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { cast, sunk, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper, Way } from '../jumper.ts';
import { ACROSS, ALONG, UPWARD, drift, edgeAt, heading, mount, room, type Edge } from './ledge.ts';

/**
 * The line of the hook they threw. Where it will catch, or the furthest it gets, for how many ticks it has been out,
 * and how many it takes to get there.
 */
export type Line = {
  x: number;
  y: number;
  z: number;
  t: number;
  n: number;
  /** It catches there, on something that faces this way. */ on?: readonly [nx: number, ny: number, nz: number];
  /** The nearest it has pulled them so far, and for how many ticks no nearer. */ near?: number;
  slow?: number;
  /** An edge it is getting them up onto. */ up?: Edge;
  /** Where they swing out to, from under something that hangs over them, to get up over the lip of it. */ out?: readonly [
    x: number,
    z: number,
    up: Edge,
  ];
};

// ---- The jetpack
/** Ticks of fuel in a full jetpack. */
export const FUEL = G.ticks(2.5);
/**
 * How fast it takes them up and along at most, in metres a second, and how hard it pushes, up against gravity too,
 * harder to break a fall, and along.
 */
const RISE = 7.5;
const ALONG_TOP = 13;
const LIFT = 40;
const CATCH = 62;
const SHOVE = 26;
/** How hard it drives whoever is on wings, the way they look. */
const DRIVE = 20;
/** Fuel comes back this many times as fast as it goes. */
const REFILL = 1;

/**
 * Burns a tick of fuel if they are asking for it: Jump pressed or held in the air, once a jump's own rise is nearly
 * over.
 */
export function burn(b: Jumper, k: K.Control, press: boolean): boolean {
  const left = b.fuel ?? FUEL;
  if (!b.jets || !(k.b & K.JUMP) || left <= 0 || b.ground || b.climb || b.ride || !(b.jet || press || b.vy < 2)) {
    delete b.jet;
    return false;
  }
  b.jet = true;
  b.fuel = left - 1;
  return true;
}
export function refuel(b: Jumper, n = REFILL) {
  if (b.fuel === undefined) return;
  if (b.fuel + n >= FUEL) delete b.fuel;
  else b.fuel += n;
}
function thrust(b: Jumper, k: K.Control) {
  if (b.glide) {
    const c = Math.cos(k.pitch) * DRIVE * TICK;
    b.vx -= Math.sin(k.yaw) * c;
    b.vz -= Math.cos(k.yaw) * c;
    b.vy += Math.sin(k.pitch) * DRIVE * TICK;
    return;
  }
  if (b.vy < RISE) b.vy = Math.min(RISE, b.vy + (b.vy < 0 ? CATCH : LIFT) * TICK);
  const [x, z, l] = heading(k);
  if (l && b.vx * x + b.vz * z < ALONG_TOP * l) {
    b.vx += x * SHOVE * TICK;
    b.vz += z * SHOVE * TICK;
  }
}

// ---- The hook
/** How far it goes, in metres, and how fast. */
export const REACH = 38;
const THROW = 85;
/** Ticks that a throw which caught nothing takes to come back. */
const BACK = G.ticks(0.25);
/**
 * How fast it pulls, how hard, how much a swing to the side dies down in a second, and what weight they still have on
 * it.
 */
const PULL = 17;
const HAUL = 58;
const SWING = 2.2;
const WEIGHT = 10;
/**
 * How far over their feet their hands are on it, how fast it gets them up onto an edge, and how far above where it
 * caught that edge may be.
 */
const HANDS = 1.45;
const UP = 11;
const OVER = 2;
/** How far out it swings them round what hangs over them, in metres, and how fast. */
const LIP = 2.4;
const ROUND = 8;
/** Ticks of getting nowhere before it is let go. */
const STUCK = G.ticks(0.4);
/** The hop as they get there, and what a jump off it adds. */
const HOP = 4.2;
const LEAP = 5.5;

/** Leaves let it through. In every level it is what stirs in the wind and is solid all the same. */
const leafy = (w: World, box: number) => box >= 0 && !!w.boxes[box].off && w.boxes[box].breeze !== undefined;
/** Where a hook thrown now would end up. */
export function throwOf(w: World, b: Jumper, k: K.Control): Line {
  const c = Math.cos(k.pitch);
  const dx = -Math.sin(k.yaw) * c;
  const dy = Math.sin(k.pitch);
  const dz = -Math.cos(k.yaw) * c;
  const oy = P.eyeOf(b);
  let far = 0;
  let on: Line['on'];
  for (let i = 0; i < 8 && far < REACH; i++) {
    const hit = cast(w, b.x + dx * far, oy + dy * far, b.z + dz * far, dx, dy, dz, REACH - far);
    if (!hit) {
      far = REACH;
      break;
    }
    far += hit.dist;
    if (!leafy(w, hit.box)) {
      on = [hit.nx, hit.ny, hit.nz];
      break;
    }
    // On from the far side of the leaves.
    const q = w.boxes[hit.box];
    const out = (o: number, d: number, lo: number, hi: number) =>
      d > 0 ? (hi - o) / d : d < 0 ? (lo - o) / d : Infinity;
    far = Math.max(far, Math.min(out(b.x, dx, q.x0, q.x1), out(oy, dy, q.y0, q.y1), out(b.z, dz, q.z0, q.z1))) + 0.01;
  }
  // From above, the sea swallows it.
  if (dy < 0 && w.deeps) {
    for (const q of w.deeps) {
      const t = (q.y - oy) / dy;
      if (t >= 0 && t < far && sunk(w, b.x + dx * t, q.y - 0.01, b.z + dz * t)) {
        far = t;
        on = undefined;
      }
    }
  }
  far = Math.min(far, REACH);
  return {
    x: b.x + dx * far,
    y: oy + dy * far,
    z: b.z + dz * far,
    t: 0,
    n: Math.max(1, Math.ceil(far / THROW / TICK)),
    ...(on ? { on } : {}),
  };
}
/** Where the hook is now, on its way out, caught, or on its way back to their hands. */
export function endOf(b: Jumper, l: Line) {
  const f = l.t <= l.n ? l.t / l.n : l.on ? 1 : Math.max(0, 1 - (l.t - l.n) / BACK);
  const y = b.y + HANDS;
  return { x: b.x + (l.x - b.x) * f, y: y + (l.y - y) * f, z: b.z + (l.z - b.z) * f };
}
/** Whether their hook has hold of something and is pulling them there. */
export const pulled = (b: Jumper) => !!b.line?.on && b.line.t >= b.line.n;

/** Throws, lets go and pulls. Null unless it moved them, and otherwise whether a ball left their gun. */
export function hook(w: World, b: Jumper, m: P.Weapon, k: K.Control): boolean | null {
  const press = !!(k.b & K.GADGET) && !b.gripped;
  if (k.b & K.GADGET) b.gripped = true;
  else delete b.gripped;
  if (!b.hook) {
    delete b.line;
    return null;
  }
  if (press) {
    if (b.line) delete b.line;
    else b.line = throwOf(w, b, k);
  }
  const l = b.line;
  if (!l) return null;
  const t = l.t + 1;
  if (t < l.n || !l.on) {
    if (t > l.n + BACK) delete b.line;
    else b.line = { ...l, t };
    return null;
  }
  if (k.b & K.JUMP && !b.jumping) {
    delete b.line;
    b.vy = Math.max(b.vy, 0) + LEAP;
    b.jumping = true;
    return null;
  }
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  haul(w, b, { ...l, t });
  return P.trigger(m, k, b);
}
/**
 * The shortest way out from under what is over their head, to where there is an edge to get up onto, with nothing in
 * the way there.
 */
function lipOver(w: World, b: Jumper, l: Line): Line['out'] {
  let least = LIP;
  let out: Line['out'];
  for (const [dx, dz] of WAYS) {
    for (let s = 0.15; s < least; s += 0.15) {
      const c = { ...b, x: b.x + dx * s, z: b.z + dz * s };
      if (Math.abs(room(w, b, dx ? 0 : 2, (dx + dz) * s)) < s - 1e-9) break;
      const up = edgeAt(w, c, -dx, -dz, l.y + OVER);
      if (up && up[0] > b.y + P.heightOf(b)) {
        least = s;
        out = [c.x, c.z, up];
      }
    }
  }
  return out;
}
const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** Out from under what hangs over them, to where the lip of it can be got up over. */
function swingOut(w: World, b: Jumper, l: Line, [tx, tz, up]: NonNullable<Line['out']>) {
  const x = tx - b.x;
  const z = tz - b.z;
  const d = Math.hypot(x, z);
  const v = Math.min(ROUND, d / TICK) / (d || 1);
  b.vx = x * v;
  b.vz = z * v;
  b.vy = 0;
  const shut = drift(w, b, 0, 0, 0);
  const { out: _, ...on } = l;
  if (shut) b.line = { ...on, slow: 2 };
  else b.line = d <= ROUND * TICK + 1e-9 ? { ...on, up, slow: 0 } : l;
}
/** Up onto an edge. */
function getUp(w: World, b: Jumper, l: Line, up: Edge) {
  const how = mount(w, b, up, UP);
  b.climb = how === 'up';
  b.line = l;
  if (how === 'up') return;
  const near = Math.hypot(l.x - b.x, l.y - b.y, l.z - b.z) < 2.8;
  b.ground = false;
  // Over something on the way, it goes on pulling. At the end of it, a little hop and they are there.
  if (how === 'on' && !near) {
    const { up: _, ...on } = l;
    b.line = { ...on, slow: 0 };
    return;
  }
  delete b.line;
  b.vy = how === 'on' ? HOP * 0.7 : HOP;
}
/** How far under where it caught their feet end up: on a floor, hanging from a ceiling, or on a wall. */
function under(b: Jumper, ny: number) {
  if (ny > 0.5) return -0.05;
  return ny < -0.5 ? P.heightOf(b) + 0.05 : HANDS;
}
/** Pulls them a tick nearer. Gives how far off they were and how far up of that, how fast they went and what shut them in. */
function reel(w: World, b: Jumper, l: Line) {
  const [nx, ny, nz] = l.on!;
  const x = l.x + nx * (G.HALF + 0.03) - b.x;
  const y = l.y - under(b, ny) - b.y;
  const z = l.z + nz * (G.HALF + 0.03) - b.z;
  const far = Math.hypot(x, y, z) || 1e-9;
  const ux = x / far;
  const uy = y / far;
  const uz = z / far;
  const along = b.vx * ux + b.vy * uy + b.vz * uz;
  const to = Math.min(PULL, Math.max(6, far * 5));
  const more = Math.max(-HAUL * TICK, Math.min(HAUL * TICK, to - along));
  const die = 1 / (1 + SWING * TICK);
  b.vx = ux * (along + more) + (b.vx - ux * along) * die;
  b.vy = uy * (along + more) + (b.vy - uy * along) * die - WEIGHT * TICK;
  b.vz = uz * (along + more) + (b.vz - uz * along) * die;
  const { vx, vz } = b;
  return { far, y, vx, vz, shut: drift(w, b, ux, uy, uz) };
}
type Reeled = ReturnType<typeof reel>;
/** What of the way there changes now that they are that near: an edge to get up onto, or a lip to swing out round. */
function wayUp(w: World, b: Jumper, l: Line, { far, y, shut }: Reeled, there: boolean): Partial<Line> | null {
  const [nx, ny, nz] = l.on!;
  const { near, slow } = b.line!;
  const wall = Math.abs(ny) < 0.5;
  // Against the wall under where it caught, they go on up it, unless an edge is in reach.
  if (wall && (there || (far < 2.4 && shut))) {
    const up = edgeAt(w, b, -nx, -nz, l.y + OVER);
    if (up) return { up, near, slow: 0 };
  }
  // Out from under eaves, a balcony or a branch, on the way or right where it caught.
  if ((wall && there) || (slow! % 8 === 1 && shut & UPWARD && y > 0)) {
    const out = lipOver(w, b, l);
    if (out) return { out, near, slow };
  }
  return null;
}
function haul(w: World, b: Jumper, l: Line) {
  b.ground = b.climb = b.wade = false;
  delete b.ride;
  if (l.out) {
    swingOut(w, b, l, l.out);
    return;
  }
  if (l.up) {
    getUp(w, b, l, l.up);
    return;
  }
  if (b.crouch && P.fits(w, b.x, b.y, b.z)) b.crouch = false;
  const hangs = l.on![1] < -0.5;
  const reeled = reel(w, b, l);
  const { far, vx, vz, shut } = reeled;
  const near = Math.min(l.near ?? Infinity, far);
  const slow = far < (l.near ?? Infinity) - 0.03 ? 0 : (l.slow ?? 0) + 1;
  b.line = { ...l, near, slow };
  const there = far < (hangs ? 0.3 : 0.9);
  const way = wayUp(w, b, l, reeled, there);
  if (way) {
    b.line = { ...l, ...way };
    return;
  }
  if (there || slow > STUCK) {
    delete b.line;
    b.vx *= 0.4;
    b.vz *= 0.4;
    b.vy = hangs ? 0 : HOP;
    return;
  }
  // Up over whatever low thing is between them and it.
  if (shut & (ACROSS | ALONG)) {
    const over =
      shut & ACROSS ? edgeAt(w, b, Math.sign(vx), 0, b.y + OVER) : edgeAt(w, b, 0, Math.sign(vz), b.y + OVER);
    if (over) b.line = { ...l, up: over, near, slow: 0 };
  }
}

/** Drawn along by a hook, which moves them itself. A jetpack only pushes, and the rest is as on foot. */
export const gadgets: Way = (w, b, m, k) => {
  const ball = hook(w, b, m, k);
  if (ball !== null) {
    delete b.jet;
    return ball;
  }
  const press = !!(k.b & K.JUMP) && !b.jumping;
  if (b.ground) refuel(b);
  // A press high up opens wings, if they have them, and then the jetpack drives those.
  if (press && b.wings && !b.glide) {
    delete b.jet;
    return null;
  }
  // It has the press to itself, or that would be half of a double tap too.
  if (burn(b, k, press)) {
    thrust(b, k);
    b.jumping = true;
  }
  return null;
};
