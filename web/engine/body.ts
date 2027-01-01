// How people move. The server and browsers both run this, one 60 Hz tick per control, and it only looks at the world.
import { atGate, carry } from './coaster.ts';
import * as G from './numbers.ts';
import * as K from './control.ts';
import { TICK } from '../shared/protocol.ts';
import {
  groundAt,
  ladderAt,
  liftAt,
  overlaps,
  slide,
  stopNear,
  wadeDepth,
  type Ladder,
  type Lift,
  type World,
} from './world.ts';

/** x, y, z is the middle of the feet. Plain numbers, so JSON carries it exactly and `{ ...body }` copies it. */
export type Body = {
  waiting?: true;
  /** How much of the usual grip the floor under them gives, where that isn't all of it. */
  slick?: number;
  /** Flying with the elytra, from pressing jump twice quickly, the second time in the air, until they land. */
  glide?: true;
  /** Jump was down last tick, so holding it from the ground doesn't start a glide. */
  jumping?: true;
  /** Ticks left for another press of jump to count as the second of a double tap. */
  tap?: number;
  ride?: { car: number; tick: number };
  /** They have something on their feet to climb walls in, even where the map allows none (World.sheer). */
  climbers?: true;
  /** How fast they run, as a share of RUN, whatever they carry. Without it, that goes by what they carry. */
  pace?: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  crouch: boolean;
  ground: boolean;
  climb: boolean;
  wade: boolean;
  /** Whose bases they may go into, or -1 for any. */
  side: number;
};
export const newBody = (x: number, y: number, z: number, side = -1): Body => ({
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  crouch: false,
  ground: false,
  climb: false,
  wade: false,
  side,
});
export const heightOf = (b: { crouch: boolean }) => (b.crouch ? G.LOW : G.TALL);
export const eyeOf = (b: { y: number; crouch: boolean }) => b.y + (b.crouch ? G.EYE_LOW : G.EYE);
const R = G.HALF;
export const fits = (w: World, x: number, y: number, z: number, h = G.TALL) =>
  !overlaps(w, x - R, y, z - R, x + R, y + h, z + R);

const move = (w: World, b: Body, axis: 0 | 1 | 2, d: number, h: number) => {
  const got = slide(w, axis, d, b.x - R, b.y, b.z - R, b.x + R, b.y + h, b.z + R);
  return axis === 1 || b.side < 0 ? got : kept(w, b, axis, got, h);
};
/** How far of that they get before the other side's base, which is solid to them. */
function kept(w: World, b: Body, axis: 0 | 2, d: number, h: number) {
  for (const q of w.bases) {
    if (q.side === b.side || b.y >= q.y1 || b.y + h <= q.y0) continue;
    const [at, lo, hi, off, l, r] =
      axis === 0 ? [b.x, q.x0, q.x1, b.z, q.z0, q.z1] : [b.z, q.z0, q.z1, b.x, q.x0, q.x1];
    if (off + R <= l + 1e-6 || off - R >= r - 1e-6) continue;
    if (d > 0) {
      const gap = lo - at - R;
      if (gap >= -1e-6 && gap < d) d = Math.max(0, gap);
    } else if (d < 0) {
      const gap = hi - at + R;
      if (gap <= 1e-6 && gap > d) d = Math.min(0, gap);
    }
  }
  return d;
}
/** Climbers can step up onto a landing. Walkers can also step down. */
type Steps = false | 'up' | 'both';
/** Tries a stride of `d` again from a step up, having got only `got` along the floor. Whether that got them further. */
function stepUp(w: World, b: Body, axis: 0 | 2, from: number, d: number, got: number, h: number): boolean {
  const key = axis === 0 ? 'x' : 'z';
  const at = b[key];
  const y = b.y;
  const up = move(w, b, 1, G.STEP_UP, h);
  b[key] = from;
  b.y += up;
  const far = move(w, b, axis, d, h);
  if (up > 0.01 && Math.abs(far) > Math.abs(got) + 1e-9) {
    b[key] += far;
    const down = move(w, b, 1, -up, h);
    b.y += down;
    // Only onto something: never over nothing, which is for jumping.
    if (b.y > y + 1e-4 && down > -up - 1e-9) {
      b.vy = Math.min(0, b.vy);
      if (Math.abs(d - far) > 1e-9) b[axis === 0 ? 'vx' : 'vz'] = 0;
      return true;
    }
  }
  b[key] = at;
  b.y = y;
  return false;
}
/**
 * At a stairwell lip the heels can clear a tread just as the head reaches the ceiling. Steps onto the next tread and
 * finishes the stride under it, if that finishes it.
 */
function stepDown(w: World, b: Body, axis: 0 | 2, rest: number, h: number): boolean {
  const y = b.y;
  const down = move(w, b, 1, -G.STEP_UP - 0.01, h);
  if (down >= -1e-6 || down < -G.STEP_UP - 1e-6) return false;
  b.y += down;
  if (move(w, b, axis, rest, h) === rest) {
    b[axis === 0 ? 'x' : 'z'] += rest;
    return true;
  }
  b.y = y;
  return false;
}
/** Slides along x or z, over a step if that is all that is in the way. */
function walk(w: World, b: Body, axis: 0 | 2, d: number, h: number, steps: Steps) {
  const got = move(w, b, axis, d, h);
  const key = axis === 0 ? 'x' : 'z';
  const from = b[key];
  b[key] += got;
  // Landing exactly against the next riser can shorten a stride by roundoff.
  if (Math.abs(d - got) < 1e-9) return;
  if (steps && stepUp(w, b, axis, from, d, got, h)) return;
  if (steps === 'both' && got && stepDown(w, b, axis, d - got, h)) return;
  b[axis === 0 ? 'vx' : 'vz'] = 0;
}

/**
 * Moves a player one tick, running at `pace` times RUN unless their body has a pace of its own. Yaw decides where
 * forward is, and nothing depends on other players.
 */
export function step(w: World, b: Body, k: K.Control, pace = 1, wings = false, tick?: number): void {
  const twice = tappedTwice(b, k);
  if (b.ride && !leavesRide(w, b, b.ride, k, tick)) return;
  if (w.coaster) waitAtGate(w, b, k);
  stoop(w, b, k);
  const h = heightOf(b);
  if (!fits(w, b.x, b.y, b.z, h)) unstick(w, b);

  let { side, fwd } = k;
  const len = Math.sqrt(side * side + fwd * fwd);
  if (len > 1) {
    side /= len;
    fwd /= len;
  }
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const lift = liftAt(w, b.x, b.y, b.z);
  const dx = c * side - s * fwd;
  const dz = -s * side - c * fwd;
  b.wade = wadeDepth(w, b.x, b.y, b.z) > 0.1;
  const held = b.ground || b.climb || !!lift;
  spreadWings(b, wings && !held && !b.wade, twice);
  if (!b.glide && (held || len)) speedUp(b, dx, dz, held, b.pace ?? pace);

  const ladder = lift ? null : ladderAt(w, b.x, b.y, b.z, R);
  const walking = !rise(b, k, dx, dz, lift, ladder) && b.ground;
  if (ladder && b.climb && b.vy > 0) {
    // Guide diagonal approaches onto the rungs without slowing the step onto the landing.
    if (ladder.nx) b.vz = ((ladder.z0 + ladder.z1) / 2 - b.z) * 5;
    else b.vx = ((ladder.x0 + ladder.x1) / 2 - b.x) * 5;
  }
  if (b.glide && !b.climb) fly(b, k);
  else if (!b.climb && !lift) b.vy = Math.max(-G.FALL, b.vy - G.GRAVITY * TICK);

  const steps = stepsNow(b, lift, walking);
  walk(w, b, 0, b.vx * TICK, h, steps);
  walk(w, b, 2, b.vz * TICK, h, steps);
  hem(w, b);
  const free = (!w.sheer || b.climbers) && !lift && !ladder && !b.crouch;
  if (free && k.b & K.JUMP && fwd > 0.3 && facesWall(w, b, dx, dz, k.yaw, h)) {
    b.climb = true;
    b.vy = G.CLIMB;
  }
  settle(w, b, h, lift, walking);
  if (b.y < LOST) {
    b.y = groundAt(w, b.x, b.z);
    b.vy = 0;
  }
}
/** Anyone this far down has fallen out of the world, and is put back on the ground. */
const LOST = -30;

/** With the elytra, a double tap of jump ending in the air flies where they look rather than walks, until they land. */
function spreadWings(b: Body, may: boolean, twice: boolean) {
  if (!may) delete b.glide;
  else if (twice) b.glide = true;
}
function stepsNow(b: Body, lift: Lift | null, walking: boolean): Steps {
  if (b.climb || lift) return 'up';
  return walking ? 'both' : false;
}

/** Keeps track of presses of jump, and says whether this tick's is the second of a double tap. */
function tappedTwice(b: Body, k: K.Control): boolean {
  const press = !!(k.b & K.JUMP) && !b.jumping;
  if (k.b & K.JUMP) b.jumping = true;
  else delete b.jumping;
  const twice = press && !!b.tap;
  if (b.tap && !--b.tap) delete b.tap;
  if (press) {
    if (twice) delete b.tap;
    else b.tap = G.DOUBLE_TAP;
  }
  return twice;
}

/** Carries them along with the car they are in, unless they jump out of it. */
function leavesRide(w: World, b: Body, ride: NonNullable<Body['ride']>, k: K.Control, tick = ride.tick + 1): boolean {
  const seat = carry(w, b, ride.car, tick);
  if (!(k.b & K.JUMP)) return false;
  // Carry running speed into the jump so the rider clears the track supports.
  b.vx = -Math.sin(seat.yaw) * G.RUN;
  b.vz = -Math.cos(seat.yaw) * G.RUN;
  delete b.ride;
  return true;
}
/** Crouching at the coaster's gate waits for its train. */
function waitAtGate(w: World, b: Body, k: K.Control) {
  if (k.b & K.JUMP || !atGate(w, b)) delete b.waiting;
  else if (b.ground && k.b & K.CROUCH) b.waiting = true;
}
/** Down as soon as they ask, but up only where there is headroom. */
function stoop(w: World, b: Body, k: K.Control) {
  if (k.b & K.CROUCH) b.crouch = true;
  else if (b.crouch && fits(w, b.x, b.y, b.z)) b.crouch = false;
}

function speedUp(b: Body, dx: number, dz: number, held: boolean, pace: number) {
  let run = G.RUN;
  if (b.crouch) run = held ? G.CROUCH : G.TUCK;
  const speed = run * (b.wade ? G.WADE : 1) * pace;
  const wx = dx * speed;
  const wz = dz * speed;
  const most = (held ? G.GROUND_ACCEL * (b.slick ?? 1) : G.AIR_ACCEL) * TICK;
  const ex = wx - b.vx;
  const ez = wz - b.vz;
  const e = Math.sqrt(ex * ex + ez * ez);
  if (e <= most) {
    b.vx = wx;
    b.vz = wz;
  } else {
    b.vx += (ex / e) * most;
    b.vz += (ez / e) * most;
  }
}

/** Up and down by elevator or ladder, and off the ground by jumping, which is all it says. */
function rise(b: Body, k: K.Control, dx: number, dz: number, lift: Lift | null, ladder: Ladder | null): boolean {
  const jump = !!(k.b & K.JUMP);
  const crouch = !!(k.b & K.CROUCH);
  const into = ladder ? -(dx * ladder.nx + dz * ladder.nz) : 0;
  b.climb = false;
  if (lift) {
    // Carried up or down, or else to the nearest floor, and no faster than the elevator goes.
    let to = stopNear(lift, b.y);
    if (jump) to = lift.stops[lift.stops.length - 1];
    else if (crouch) to = lift.stops[0];
    b.vy = Math.max(-G.LIFT, Math.min(G.LIFT, (to - b.y) / TICK));
  } else if (ladder && into > 0.3) {
    b.climb = true;
    b.vy = G.CLIMB;
  } else if (ladder && !b.ground && (into > -0.3 || crouch)) {
    if (jump) {
      b.vx = ladder.nx * 4;
      b.vz = ladder.nz * 4;
      b.vy = G.JUMP * 0.6;
    } else {
      b.climb = true;
      b.vy = crouch ? -G.CLIMB : 0;
    }
  } else if (b.ground && jump) {
    b.vy = G.JUMP;
    return true;
  }
  return false;
}

/**
 * Whether what they push against is solid, so that neither the map's edge nor a base's invisible wall is a foothold.
 */
function facesWall(w: World, b: Body, dx: number, dz: number, yaw: number, h: number) {
  return (
    (-Math.sin(yaw) * dx > 0.15 && !fits(w, b.x + Math.sign(dx) * 0.001, b.y, b.z, h)) ||
    (-Math.cos(yaw) * dz > 0.15 && !fits(w, b.x, b.y, b.z + Math.sign(dz) * 0.001, h))
  );
}

/** Moves them up or down, and finds what is under them. `walking` if they were on the ground and didn't jump. */
function settle(w: World, b: Body, h: number, lift: Lift | null, walking: boolean) {
  fall(w, b, h);
  if (walking && !b.ground && !b.climb && !lift) {
    // Keep to the floor going down stairs.
    const reach = -G.STEP_UP - 0.01;
    const down = move(w, b, 1, reach, h);
    if (down !== reach) {
      b.y += down;
      b.vy = 0;
      b.ground = true;
    }
  }
  if (b.ground) b.climb = false;
  if (b.ground || b.climb) delete b.glide;
  // Standing still at a stop is standing on a floor.
  if (lift && liftAt(w, b.x, b.y, b.z) === lift && Math.abs(b.y - stopNear(lift, b.y)) < 1e-6) {
    b.y = stopNear(lift, b.y);
    b.vy = 0;
    b.ground = true;
  }
}
/** As far as their speed takes them, or until they meet something. */
function fall(w: World, b: Body, h: number) {
  const dy = b.vy * TICK;
  const got = move(w, b, 1, dy, h);
  b.y += got;
  b.ground = dy < 0 && got !== dy;
  if (got !== dy) b.vy = 0;
}

/**
 * Moves a body in the air one tick by its own speed alone, for whatever else works that out. It stops at what it meets,
 * and stands on what is under it.
 */
export function carried(w: World, b: Body): void {
  b.crouch = b.climb = false;
  if (!fits(w, b.x, b.y, b.z)) unstick(w, b);
  walk(w, b, 0, b.vx * TICK, G.TALL, false);
  walk(w, b, 2, b.vz * TICK, G.TALL, false);
  hem(w, b);
  fall(w, b, G.TALL);
  b.wade = wadeDepth(w, b.x, b.y, b.z) > 0.1;
}
/** Keeps them on the map. */
function hem(w: World, b: Body) {
  const ex = w.w / 2 - G.EDGE;
  const ez = w.d / 2 - G.EDGE;
  if (Math.abs(b.x) > ex) {
    b.x = Math.sign(b.x) * ex;
    b.vx = 0;
  }
  if (Math.abs(b.z) > ez) {
    b.z = Math.sign(b.z) * ez;
    b.vz = 0;
  }
}

/**
 * Elytra flight, a tick at a time, as a wing facing where they look. Gravity pulls as on foot. Moving forward through
 * the air, the wing turns their way toward where they look and keeps most of the speed, so a dive builds speed, a
 * climb spends it, and it carries through turns. Pushed backward, by recoil say, the wing stalls and only holds them
 * up flat, so firing ahead and down against a dive leaves them sinking rather than flying.
 */
function fly(b: Body, k: K.Control) {
  const cp = Math.cos(k.pitch);
  const sp = Math.sin(k.pitch);
  const lx = -Math.sin(k.yaw);
  const lz = -Math.cos(k.yaw);
  b.vy -= G.GRAVITY * TICK;
  // Ahead `f`, the wing's up `u` and across it `s`, which are square to each other.
  const fx = lx * cp;
  const fz = lz * cp;
  const ux = -sp * lx;
  const uz = -sp * lz;
  const sx = lz;
  const sz = -lx;
  let a = b.vx * fx + b.vy * sp + b.vz * fz;
  const n = b.vx * ux + b.vy * cp + b.vz * uz;
  const c = b.vx * sx + b.vz * sz;
  const v = Math.hypot(b.vx, b.vy, b.vz);
  const grip = 1 + G.GLIDE_GRIP * v * TICK;
  const n2 = n / grip;
  const c2 = c / grip;
  if (a > 0) a = Math.sqrt(a * a + G.GLIDE_KEEP * (n * n - n2 * n2 + c * c - c2 * c2));
  else a /= 1 + G.GLIDE_STALL * v * TICK;
  const drag = 1 / (1 + G.GLIDE_DRAG * v * TICK);
  b.vx = (a * fx + n2 * ux + c2 * sx) * drag;
  b.vy = (a * sp + n2 * cp) * drag;
  b.vz = (a * fz + n2 * uz + c2 * sz) * drag;
  const w = Math.hypot(b.vx, b.vy, b.vz);
  if (w > G.GLIDE_TOP) {
    const f = G.GLIDE_TOP / w;
    b.vx *= f;
    b.vy *= f;
    b.vz *= f;
  }
}

/** Puts a body that is inside something in the nearest clear place, preferring straight up a little. */
export function unstick(w: World, b: Body): void {
  const h = heightOf(b);
  const at = (x: number, y: number, z: number) => {
    if (Math.abs(x) > w.w / 2 - G.EDGE || Math.abs(z) > w.d / 2 - G.EDGE || !fits(w, x, y, z, h)) return false;
    if (
      b.side >= 0 &&
      w.bases.some(
        q =>
          q.side !== b.side && x + R > q.x0 && x - R < q.x1 && z + R > q.z0 && z - R < q.z1 && y < q.y1 && y + h > q.y0,
      )
    )
      return false;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vy = 0;
    return true;
  };
  for (let r = 0; r <= 4; r += r < 0.5 ? 0.1 : 0.5) {
    for (let up = 0; up <= 1; up += 0.25) {
      for (const [i, j] of r ? WAYS : [[0, 0]]) {
        if (at(b.x + i * r, b.y + up, b.z + j * r)) return;
      }
    }
  }
  for (let y = 0; y < 30; y += 0.5) {
    if (at(b.x, Math.max(b.y, groundAt(w, b.x, b.z)) + y, b.z)) return;
  }
}
const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
