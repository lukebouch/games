// How players and paintballs move. The server and browsers both run this, one 60 Hz tick per control, and it only looks at the world.
import { atGate, carry } from './coaster.ts';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { TICK } from '../../shared/protocol.ts';
import { baseAt, cast, crosses, groundAt, ladderAt, liftAt, overlaps, segment, slide, stopNear, sunk, wadeDepth, type World } from './world.ts';

/** x, y, z is the middle of the feet. Plain numbers, so JSON carries it exactly and `{ ...body }` copies it. */
export type Body = { waiting?: true; /** How much of the usual grip the floor under them gives, where that isn't all of it. */ slick?: number; /** Something has steadied their hands, so that paint strays CALM times as far. */ calm?: true; /** Flying with the elytra, from pressing jump twice quickly, the second time in the air, until they land. */ glide?: true; /** Jump was down last tick, so holding it from the ground doesn't start a glide. */ jumping?: true; /** Ticks left for another press of jump to count as the second of a double tap. */ tap?: number; ride?: { car: number; tick: number }; /** How fast they run, as a share of RUN, whatever gun they hold. Without it, that goes by the gun. */ pace?: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; crouch: boolean; ground: boolean; climb: boolean; wade: boolean; /** Whose bases they may go into, or -1 for any. */ side: number; };
/** The gun they came in with: ticks until it can fire again, and until its hopper is full. `loose` is how far it may stray for how they stand. `hopper` and `refill` are how many balls it holds and how many ticks a reload takes. `down` is where it lies while they have put it down. */
export type Weapon = { gun: G.Gun; ammo: number; cool: number; reload: number; loose: number; hopper: number; refill: number; down?: [x: number, y: number, z: number];
  /** Balls left to refill it from. Without it they never run out, as in Paintball itself. */ spare?: number;
  /** Made of gold: it holds more and refills faster. */ gold?: true;
  /** Every gun they carry, where they may carry several, this one among them as it was when it was last drawn. Never changed in place, as browsers keep what they were sent. */ bag?: readonly Held[] };
/** A gun being carried, whether or not it is in hand. */
export type Held = { gun: G.Gun; ammo: number; spare: number; cool: number; hopper: number; refill: number; gold?: true };
export const newBody = (x: number, y: number, z: number, side = G.SOLO): Body => ({ x, y, z, vx: 0, vy: 0, vz: 0, crouch: false, ground: false, climb: false, wade: false, side });
export const newWeapon = (gun: G.Gun = G.RIFLE): Weapon => ({ gun, ammo: G.specOf(gun).hopper, cool: 0, reload: 0, loose: G.LOOSE.still, hopper: G.specOf(gun).hopper, refill: G.specOf(gun).reload });
/** Ticks before a gun just drawn can be fired. */
export const DRAW = G.ticks(0.3);
/** The one in hand, as it is now. */
export const inHand = (m: Weapon): Held => ({ gun: m.gun, ammo: m.ammo, spare: m.spare ?? 0, cool: m.cool, hopper: m.hopper, refill: m.refill, ...(m.gold ? { gold: true as const } : {}) });
/** All they carry as it is now, in the order of its slots. */
export const bagOf = (m: Weapon): readonly Held[] => m.bag?.map(h => h.gun === m.gun ? inHand(m) : h) ?? [];
/** Puts one of the guns in `bag` in hand. A reload under way is given up. */
export function draw(m: Weapon, bag: readonly Held[], gun: G.Gun) {
  const h = bag.find(h => h.gun === gun)!;
  m.bag = bag; m.gun = h.gun; m.ammo = h.ammo; m.spare = h.spare; m.hopper = h.hopper; m.refill = h.refill;
  m.reload = 0; m.cool = Math.max(DRAW, h.cool); m.loose = G.LOOSE.still;
  if (h.gold) m.gold = true; else delete m.gold;
}
/** Whether something is a gun, rather than thrown or placed. */
export const isGun = (i: G.Item): i is G.Gun => i < G.GRENADE || i >= G.BROUGHT && i < G.THING;
export const heightOf = (b: { crouch: boolean }) => (b.crouch ? G.LOW : G.TALL);
export const eyeOf = (b: { y: number; crouch: boolean }) => b.y + (b.crouch ? G.EYE_LOW : G.EYE);
const R = G.HALF;
export const fits = (w: World, x: number, y: number, z: number, h = G.TALL) => !overlaps(w, x - R, y, z - R, x + R, y + h, z + R);

const move = (w: World, b: Body, axis: 0 | 1 | 2, d: number, h: number) => {
  const got = slide(w, axis, d, b.x - R, b.y, b.z - R, b.x + R, b.y + h, b.z + R);
  return axis === 1 || b.side < 0 ? got : kept(w, b, axis, got, h);
};
/** How far of that they get before the other side's base, which is solid to them. */
function kept(w: World, b: Body, axis: 0 | 2, d: number, h: number) {
  for (const q of w.bases) {
    if (q.side === b.side || b.y >= q.y1 || b.y + h <= q.y0) continue;
    const [at, lo, hi, off, l, r] = axis === 0 ? [b.x, q.x0, q.x1, b.z, q.z0, q.z1] : [b.z, q.z0, q.z1, b.x, q.x0, q.x1];
    if (off + R <= l + 1e-6 || off - R >= r - 1e-6) continue;
    if (d > 0) { const gap = lo - at - R; if (gap >= -1e-6 && gap < d) d = Math.max(0, gap); }
    else if (d < 0) { const gap = hi - at + R; if (gap <= 1e-6 && gap > d) d = Math.min(0, gap); }
  }
  return d;
}
/** Slides along x or z. Climbers can step up onto a landing. Walkers can also step down. */
function walk(w: World, b: Body, axis: 0 | 2, d: number, h: number, step: false | 'up' | 'both') {
  const got = move(w, b, axis, d, h), key = axis === 0 ? 'x' : 'z', was = b[key];
  b[key] += got;
  // Landing exactly against the next riser can shorten a stride by roundoff.
  if (Math.abs(d - got) < 1e-9) return;
  if (step) {
    const x = b.x, y = b.y, z = b.z, up = move(w, b, 1, G.STEP_UP, h);
    b[key] = was; b.y += up;
    const far = move(w, b, axis, d, h);
    if (up > 0.01 && Math.abs(far) > Math.abs(got) + 1e-9) {
      b[key] += far;
      const down = move(w, b, 1, -up, h);
      b.y += down;
      // Only onto something: never over nothing, which is for jumping.
      if (b.y > y + 1e-4 && down > -up - 1e-9) { b.vy = Math.min(0, b.vy); if (Math.abs(d - far) > 1e-9) b[axis === 0 ? 'vx' : 'vz'] = 0; return; }
    }
    b.x = x; b.y = y; b.z = z;
    // At a stairwell lip the heels can clear a tread just as the head reaches
    // the ceiling. Step onto the next tread and finish the stride under it.
    if (step === 'both' && got) {
      const drop = move(w, b, 1, -G.STEP_UP - 0.01, h);
      if (drop < -1e-6 && drop >= -G.STEP_UP - 1e-6) {
        b.y += drop;
        const rest = d - got;
        if (move(w, b, axis, rest, h) === rest) { b[key] += rest; return; }
        b.y = y;
      }
    }
  }
  b[axis === 0 ? 'vx' : 'vz'] = 0;
}

/** Moves a player one tick, carrying `gun`, or nothing if it is null. Yaw decides where forward is, and nothing depends on other players. */
export function step(w: World, b: Body, k: K.Control, gun: G.Gun | null = G.RIFLE, wings = false, tick?: number): void {
  const press = !!(k.b & K.JUMP) && !b.jumping;
  if (k.b & K.JUMP) b.jumping = true; else delete b.jumping;
  const twice = press && !!b.tap;
  if (b.tap && !--b.tap) delete b.tap;
  if (press) { if (twice) delete b.tap; else b.tap = G.DOUBLE_TAP; }
  if (b.ride) {
    const p = carry(w, b, b.ride.car, tick ?? b.ride.tick + 1);
    if (!(k.b & K.JUMP)) return;
    // Carry running speed into the jump so the rider clears the track supports.
    b.vx = -Math.sin(p.yaw) * G.RUN; b.vz = -Math.cos(p.yaw) * G.RUN;
    delete b.ride;
  }
  if (w.coaster) {
    if (k.b & K.JUMP || !atGate(w, b)) delete b.waiting;
    else if (b.ground && k.b & K.CROUCH) b.waiting = true;
  }
  const crouch = !!(k.b & K.CROUCH);
  if (crouch) b.crouch = true;
  else if (b.crouch && fits(w, b.x, b.y, b.z)) b.crouch = false;
  const h = heightOf(b);
  if (!fits(w, b.x, b.y, b.z, h)) unstick(w, b);

  let { side, fwd } = k;
  const len = Math.sqrt(side * side + fwd * fwd);
  if (len > 1) { side /= len; fwd /= len; }
  const s = Math.sin(k.yaw), c = Math.cos(k.yaw), dx = c * side - s * fwd, dz = -s * side - c * fwd;
  b.wade = wadeDepth(w, b.x, b.y, b.z) > 0.1;
  const lift = liftAt(w, b.x, b.y, b.z), held = b.ground || b.climb || !!lift;
  // With the elytra, a double tap of jump ending in the air flies where they look rather than walks, until they land.
  if (!wings || held || b.wade) delete b.glide;
  else if (twice) b.glide = true;
  const flying = !!b.glide;
  const speed = (b.crouch ? held ? G.CROUCH : G.TUCK : G.RUN) * (b.wade ? G.WADE : 1) * (b.pace ?? (gun === null ? G.BARE_PACE : G.specOf(gun).pace)), wx = dx * speed, wz = dz * speed;
  if (!flying && (held || len)) {
    const a = (held ? G.GROUND_ACCEL * (b.slick ?? 1) : G.AIR_ACCEL) * TICK, ex = wx - b.vx, ez = wz - b.vz, e = Math.sqrt(ex * ex + ez * ez);
    if (e <= a) { b.vx = wx; b.vz = wz; } else { b.vx += ex / e * a; b.vz += ez / e * a; }
  }

  const l = lift ? null : ladderAt(w, b.x, b.y, b.z, R), into = l ? -(dx * l.nx + dz * l.nz) : 0, was = b.ground;
  let jumped = false;
  b.climb = false;
  if (lift) {
    // Carried up or down, or else to the nearest floor, and no faster than the elevator goes.
    const to = k.b & K.JUMP ? lift.stops[lift.stops.length - 1] : crouch ? lift.stops[0] : stopNear(lift, b.y);
    b.vy = Math.max(-G.LIFT, Math.min(G.LIFT, (to - b.y) / TICK));
  }
  else if (l && into > 0.3) { b.climb = true; b.vy = G.CLIMB; }
  else if (l && !was && (into > -0.3 || crouch)) {
    b.climb = true;
    if (k.b & K.JUMP) { b.climb = false; b.vx = l.nx * 4; b.vz = l.nz * 4; b.vy = G.JUMP * 0.6; }
    else b.vy = crouch ? -G.CLIMB : 0;
  } else if (was && k.b & K.JUMP) { b.vy = G.JUMP; jumped = true; }
  if (flying && !b.climb) fly(b, k);
  else if (!b.climb && !lift) b.vy = Math.max(-G.FALL, b.vy - G.GRAVITY * TICK);

  const steps = b.climb || lift ? 'up' : was && !jumped ? 'both' : false;
  walk(w, b, 0, b.vx * TICK, h, steps);
  walk(w, b, 2, b.vz * TICK, h, steps);
  hem(w, b);

  // Probe the solid face after sliding, so neither the map limit nor a base's invisible boundary gives a foothold.
  if (!w.sheer && !lift && !l && !b.crouch && (k.b & K.JUMP) && fwd > 0.3) {
    const againstX = -s * dx > 0.15 && !fits(w, b.x + Math.sign(dx) * 0.001, b.y, b.z, h);
    const againstZ = -c * dz > 0.15 && !fits(w, b.x, b.y, b.z + Math.sign(dz) * 0.001, h);
    if (againstX || againstZ) { b.climb = true; b.vy = G.CLIMB; }
  }

  const dy = b.vy * TICK, got = move(w, b, 1, dy, h);
  b.y += got;
  b.ground = dy < 0 && got !== dy;
  if (got !== dy) b.vy = 0;
  if (was && !jumped && !b.ground && !b.climb && !lift) {
    // Keep to the floor going down stairs.
    const reach = -G.STEP_UP - 0.01, d = move(w, b, 1, reach, h);
    if (d !== reach) { b.y += d; b.vy = 0; b.ground = true; }
  }
  if (b.ground) b.climb = false;
  if (b.ground || b.climb) delete b.glide;
  // Standing still at a stop is standing on a floor.
  if (lift && liftAt(w, b.x, b.y, b.z) === lift && Math.abs(b.y - stopNear(lift, b.y)) < 1e-6) { b.y = stopNear(lift, b.y); b.vy = 0; b.ground = true; }
  if (b.y < -30) { b.y = groundAt(w, b.x, b.z); b.vy = 0; }
}

/** Moves a body in the air one tick by its own speed alone, for whatever else works that out. It stops at what it meets, and stands on what is under it. */
export function carried(w: World, b: Body): void {
  b.crouch = b.climb = false;
  if (!fits(w, b.x, b.y, b.z)) unstick(w, b);
  walk(w, b, 0, b.vx * TICK, G.TALL, false);
  walk(w, b, 2, b.vz * TICK, G.TALL, false);
  hem(w, b);
  const dy = b.vy * TICK, got = move(w, b, 1, dy, G.TALL);
  b.y += got;
  b.ground = dy < 0 && got !== dy;
  if (got !== dy) b.vy = 0;
  b.wade = wadeDepth(w, b.x, b.y, b.z) > 0.1;
}
/** Keeps them on the map. */
function hem(w: World, b: Body) {
  const ex = w.w / 2 - G.EDGE, ez = w.d / 2 - G.EDGE;
  if (Math.abs(b.x) > ex) { b.x = Math.sign(b.x) * ex; b.vx = 0; }
  if (Math.abs(b.z) > ez) { b.z = Math.sign(b.z) * ez; b.vz = 0; }
}

/**
 * Elytra flight, a tick at a time, as a wing facing where they look. Gravity pulls as on foot. Moving forward through
 * the air, the wing turns their way toward where they look and keeps most of the speed, so a dive builds speed, a
 * climb spends it, and it carries through turns. Pushed backward, by recoil say, the wing stalls and only holds them
 * up flat, so firing ahead and down against a dive leaves them sinking rather than flying.
 */
function fly(b: Body, k: K.Control) {
  const cp = Math.cos(k.pitch), sp = Math.sin(k.pitch), lx = -Math.sin(k.yaw), lz = -Math.cos(k.yaw);
  b.vy -= G.GRAVITY * TICK;
  // Ahead `f`, the wing's up `u` and across it `s`, which are square to each other.
  const fx = lx * cp, fz = lz * cp, ux = -sp * lx, uz = -sp * lz, sx = lz, sz = -lx;
  let a = b.vx * fx + b.vy * sp + b.vz * fz;
  const n = b.vx * ux + b.vy * cp + b.vz * uz, c = b.vx * sx + b.vz * sz, v = Math.hypot(b.vx, b.vy, b.vz);
  const grip = 1 + G.GLIDE_GRIP * v * TICK, n2 = n / grip, c2 = c / grip;
  if (a > 0) a = Math.sqrt(a * a + G.GLIDE_KEEP * (n * n - n2 * n2 + c * c - c2 * c2));
  else a /= 1 + G.GLIDE_STALL * v * TICK;
  const drag = 1 / (1 + G.GLIDE_DRAG * v * TICK);
  b.vx = (a * fx + n2 * ux + c2 * sx) * drag; b.vy = (a * sp + n2 * cp) * drag; b.vz = (a * fz + n2 * uz + c2 * sz) * drag;
  const w = Math.hypot(b.vx, b.vy, b.vz);
  if (w > G.GLIDE_TOP) { const f = G.GLIDE_TOP / w; b.vx *= f; b.vy *= f; b.vz *= f; }
}

/** Puts a body that is inside something in the nearest clear place, preferring straight up a little. */
export function unstick(w: World, b: Body): void {
  const h = heightOf(b);
  const at = (x: number, y: number, z: number) => {
    if (Math.abs(x) > w.w / 2 - G.EDGE || Math.abs(z) > w.d / 2 - G.EDGE || !fits(w, x, y, z, h)) return false;
    if (b.side >= 0 && w.bases.some(q => q.side !== b.side && x + R > q.x0 && x - R < q.x1 && z + R > q.z0 && z - R < q.z1 && y < q.y1 && y + h > q.y0)) return false;
    b.x = x; b.y = y; b.z = z; b.vy = 0;
    return true;
  };
  for (let r = 0; r <= 4; r += r < 0.5 ? 0.1 : 0.5) for (let up = 0; up <= 1; up += 0.25) for (const [i, j] of r ? WAYS : [[0, 0]]) if (at(b.x + i * r, b.y + up, b.z + j * r)) return;
  for (let y = 0; y < 30; y += 0.5) if (at(b.x, Math.max(b.y, groundAt(w, b.x, b.z)) + y, b.z)) return;
}
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** How far a ball may stray once they have held this for a while. */
export function looseOf(b: Body, gun: G.Gun, zoom: boolean): number {
  const L = G.LOOSE, k = b.calm ? G.CALM : 1;
  // A light gun keeps less of what moving adds.
  const { sway } = G.specOf(gun), moved = (l: number) => L.still + (l - L.still) * sway;
  if (!b.ground || b.climb) return moved(L.air) * k;
  const still = Math.hypot(b.vx, b.vz) < G.STILL;
  if (gun === G.SNIPER && still) return zoom ? 0 : L.still * k;
  return (still ? L.still : moved(L.move)) * (zoom ? G.ZOOM_STEADY : 1) * k;
}
/** How far a ball fired now may stray. */
export const spreadOf = (m: Weapon) => m.loose * G.specOf(m.gun).tight;
/** Runs the gun for one tick. True if a ball leaves it now, and then `fire` makes the ball. Call after step(). */
export function trigger(m: Weapon, k: K.Control, b: Body): boolean {
  const to = looseOf(b, m.gun, !!(k.b & K.ZOOM) && !m.reload && isGun(K.itemOf(k)));
  m.loose = m.loose - to < 0.0005 ? to : m.loose + (to - m.loose) * G.STEADY;
  if (m.cool > 0) m.cool--;
  const item = K.itemOf(k);
  const g = G.specOf(m.gun);
  if (m.reload > 0 && --m.reload === 0) {
    const n = Math.min(m.hopper - m.ammo, m.spare ?? Infinity);
    m.ammo += n;
    if (m.spare !== undefined) m.spare -= n;
  }
  if (!m.reload && !m.down && m.spare !== 0 && m.ammo < m.hopper && (m.ammo === 0 || k.b & K.RELOAD)) m.reload = m.refill;
  if (!(k.b & K.FIRE) || !isGun(item) || m.down || m.cool || m.reload || !m.ammo) return false;
  m.cool = g.fire;
  if (--m.ammo === 0 && m.spare !== 0) m.reload = m.refill;
  return true;
}

/** Whether they are near enough their gun, lying where they put it, to pick it up. */
export const reaches = (b: Body, m: Weapon) => !!m.down && Math.hypot(b.x - m.down[0], b.z - m.down[2]) < G.GUN_REACH && Math.abs(b.y - m.down[1]) < 1.5;
/** DROP puts their gun down at their feet, or picks it up again if they are by it. Anywhere else it does nothing. Their own base gives them another (see stepAndTrigger). */
function putDown(w: World, b: Body, m: Weapon) {
  if (!m.down) {
    const floor = cast(w, b.x, b.y + 0.5, b.z, 0, -1, 0, 40);
    m.down = [b.x, floor ? floor.y : b.y, b.z];
    m.reload = 0;
  } else if (reaches(b, m)) delete m.down;
}

/** Shared by the match, local prediction and replay of unacknowledged inputs. `drops` is whether a gun may be put down, as in Capture the Flag. */
export function stepAndTrigger(w: World, b: Body, m: Weapon, k: K.Control, wings: boolean, tick?: number, drops = false): boolean {
  if (drops && k.b & K.DROP) putDown(w, b, m);
  step(w, b, k, m.down ? null : m.gun, wings, tick);
  // Their own base hands them a new gun, full, and the one they put down is gone.
  if (m.down && b.side >= 0 && baseAt(w, b.x, b.y, b.z)?.side === b.side) { delete m.down; m.ammo = m.hopper; m.reload = 0; m.cool = 0; }
  if (!trigger(m, k, b)) return false;
  if (b.glide) {
    // Recoil pushes them opposite to where they fire: down lifts, ahead slows, behind speeds up, up drops.
    const kick = G.SHOT_KICK * G.specOf(m.gun).lift, cp = Math.cos(k.pitch);
    b.vx += Math.sin(k.yaw) * cp * kick; b.vz += Math.cos(k.yaw) * cp * kick;
    const up = -Math.sin(k.pitch) * kick;
    if (up < 0) b.vy += up;
    else {
      // Leave a faster jump alone and allow room to coast to a stop below the sky.
      const limit = Math.min(G.MAX_RISE * G.specOf(m.gun).lift, Math.sqrt(2 * G.GRAVITY * Math.max(0, w.ceiling - eyeOf(b))));
      if (b.vy < limit) b.vy = Math.min(limit, b.vy + up);
    }
  }
  return true;
}

/** `t` is ticks left to fly, and `g` how hard it is pulled down. One from a gun that was brought also goes `as` that gun says, and has `hops` bounces left. */
export type Ball = { g: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; as?: G.GunSpec; hops?: number };
/** A ball of a gun's at a place, going that way. What is brought is rounded as it is sent, so that it goes the same for whoever fired it, for the server and for everyone watching, however long it flies. */
export function ballOf(gun: G.Gun, x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  const as = G.specOf(gun), ball: Ball = { x, y, z, vx, vy, vz, t: as.life, g: as.gravity };
  if (gun < G.BROUGHT) return ball;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) ball[k] = K.mm(ball[k]);
  ball.as = as;
  if (as.hops) ball.hops = as.hops.n;
  return ball;
}
/** Every ball that leaves the gun with one that has just been fired, that one first. The rest fan out round it, each a set way off in a ring of its own, turned a little by `seed`. */
export function fanned(b: Ball, seed: number): Ball[] {
  const fan = b.as?.fan, all = [b];
  if (!fan) return all;
  // Across the way it goes and up from it, square to each other, all with arithmetic that comes out the same everywhere.
  const { vx, vy, vz } = b, v = Math.sqrt(vx * vx + vy * vy + vz * vz), flat = Math.sqrt(vx * vx + vz * vz) || 1e-6, rx = -vz / flat, rz = vx / flat;
  const ux = -rz * vy / v, uy = flat / v, uz = rx * vy / v, off = (i: number) => ((Math.imul(seed + 31, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 16) / 65536 - 0.5;
  for (let i = 1; i < fan.n; i++) {
    const [s, c] = RING[(i - 1) % RING.length], r = (i <= RING.length / 2 ? 0.5 : 0.95) * fan.wide, a = (c * r + off(i) * fan.wide * 0.4) * v, e = (s * r + off(i + 40) * fan.wide * 0.4) * v;
    all.push({ ...b, vx: K.mm(vx + rx * a + ux * e), vy: K.mm(vy + uy * e), vz: K.mm(vz + rz * a + uz * e) });
  }
  return all;
}
/** Ways round a circle, up and across: five near its middle and then the rest between them, further out. */
const RING = [[1, 0], [0.31, 0.95], [-0.81, 0.59], [-0.81, -0.59], [0.31, -0.95], [-1, 0], [-0.31, 0.95], [0.81, 0.59], [0.81, -0.59], [-0.31, -0.95]] as const;
/** A ball from a player's eye. Where in its spread it goes depends only on who fired it and on which control, so the browser guesses it exactly. */
export function fire(b: Body, m: Weapon, k: K.Control, id: number, seq: number): Ball {
  return shot(b.x, eyeOf(b), b.z, k.yaw, k.pitch, id, seq, m.gun, spreadOf(m));
}
/** A ball from anywhere, spread by `id` and `seq`. */
export function shot(x: number, y: number, z: number, yaw0: number, pitch0: number, id: number, seq: number, gun: G.Gun, spread = 0): Ball {
  const { speed } = G.specOf(gun);
  // A rocket is only ever lobbed.
  if (gun === G.RPG) pitch0 = Math.max(pitch0, G.ROCKET_PITCH);
  const n = Math.imul(Math.imul(id + 77, 0x9e3779b1) ^ seq, 0x85ebca6b), m = Math.imul(n ^ n >>> 15, 0xc2b2ae35), r = (m ^ m >>> 13) >>> 0;
  const yaw = yaw0 + ((r & 0xffff) / 0xffff - 0.5) * 2 * spread, pitch = pitch0 + ((r >>> 16) / 0xffff - 0.5) * 2 * spread, c = Math.cos(pitch) * speed;
  return ballOf(gun, x, y, z, -Math.sin(yaw) * c, Math.sin(pitch) * speed, -Math.cos(yaw) * c);
}
/** How far up to look to hit something `d` metres off and `up` metres higher with a gun that was brought, by its low arc, and how many seconds that takes. As near as it gets if that is out of reach, and null for Paintball's own, which shoot straight. */
export function arc(gun: G.Gun, d: number, up: number): { pitch: number; t: number } | null {
  if (!G.isBrought(gun)) return null;
  const { speed: v, gravity: g, drift } = G.specOf(gun);
  // Slowed by the air, it gets there late or never.
  if (drift) return { pitch: Math.atan2(up, Math.max(0.5, d)), t: Math.log(Math.max(0.05, 1 - d * drift.by / (v * TICK))) / Math.log(1 - drift.by) * TICK };
  const x = Math.max(0.5, d), v2 = v * v, disc = Math.max(0, v2 * v2 - g * (g * x * x + 2 * up * v2)), pitch = Math.atan2(v2 - Math.sqrt(disc), g * x);
  return { pitch, t: x / (v * Math.cos(pitch)) };
}
/** Which way to look to lob a rocket from an eye `dx`, `dy`, `dz` short of where it should come down, on the high arc, or null if it can't reach. */
export function lob(dx: number, dy: number, dz: number): { yaw: number; pitch: number } | null {
  const { speed: v, gravity: g } = G.specOf(G.RPG), d = Math.hypot(dx, dz), v2 = v * v, disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  if (disc < 0) return null;
  const pitch = Math.min(K.MAX_PITCH, Math.atan2(v2 + Math.sqrt(disc), g * d));
  return pitch < G.ROCKET_PITCH ? null : { yaw: Math.atan2(-dx, -dz), pitch };
}
export type Target = { id: number; x: number; y: number; z: number; crouch: boolean };
/** Where someone can be hit. */
export const targetOf = (id: number, b: { x: number; y: number; z: number; crouch: boolean }): Target => ({ id, x: b.x, y: b.y, z: b.z, crouch: b.crouch });
/** `on` is who it hit, or null for the world. `box` as in world.ts Hit. For a player the normal faces back along the flight. */
export type Impact = { x: number; y: number; z: number; nx: number; ny: number; nz: number; on: number | null; box: number };
/** Flies a ball one tick. 'gone' once its time is up or it meets the edge of a base. Pass only targets it may hit, so never whoever fired it. */
export function stepBall(w: World, b: Ball, targets: Iterable<Target> = []): Impact | 'gone' | null {
  if (w.deeps) soak(w, b);
  const ox = b.x, oy = b.y, oz = b.z, drift = b.as?.drift, size = b.as?.size;
  b.vy -= b.g * TICK;
  w.gale?.(b);
  if (drift) { const { by, to } = drift; b.vx += (to[0] - b.vx) * by; b.vy += (to[1] - b.vy) * by; b.vz += (to[2] - b.vz) * by; }
  b.x += b.vx * TICK; b.y += b.vy * TICK; b.z += b.vz * TICK;
  const dx = b.x - ox, dy = b.y - oy, dz = b.z - oz, l = Math.sqrt(dx * dx + dy * dy + dz * dz), hit = segment(w, ox, oy, oz, b.x, b.y, b.z);
  const edge = crosses(w, ox, oy, oz, dx, dy, dz), wall = hit ? hit.dist / l : 1, popped = edge < wall || edge === 1 && !hit;
  let best = popped ? edge : wall, on: number | null = null;
  for (const t of targets) {
    const f = meets(ox, oy, oz, dx, dy, dz, t, size);
    if (f !== null && (f < best || on === null && !hit && !popped && f <= best)) { best = f; on = t.id; }
  }
  if (on !== null) { b.x = ox + dx * best; b.y = oy + dy * best; b.z = oz + dz * best; return { x: b.x, y: b.y, z: b.z, nx: -dx / l, ny: -dy / l, nz: -dz / l, on, box: -1 }; }
  if (popped) { b.x = ox + dx * edge; b.y = oy + dy * edge; b.z = oz + dz * edge; return 'gone'; }
  if (hit && b.hops && --b.t > 0) {
    // Off that face, and clear of it.
    const into = 2 * (b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz), { keep } = b.as!.hops!;
    b.hops--;
    b.vx = (b.vx - into * hit.nx) * keep; b.vy = (b.vy - into * hit.ny) * keep; b.vz = (b.vz - into * hit.nz) * keep;
    b.x = hit.x + hit.nx * 0.02; b.y = hit.y + hit.ny * 0.02; b.z = hit.z + hit.nz * 0.02;
    return null;
  }
  if (hit) { b.x = hit.x; b.y = hit.y; b.z = hit.z; return { x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, on: null, box: hit.box }; }
  return --b.t <= 0 ? 'gone' : null;
}
/** Deep water takes a ball's speed the faster it goes, so that any gun's reaches about 15 m, and it sinks a little and is spent. Only whatever falls, as a look along an aim doesn't. */
function soak(w: World, b: Ball) {
  if (!b.g || !sunk(w, b.x, b.y, b.z)) return;
  const v = Math.hypot(b.vx, b.vy, b.vz), k = 1 / (1 + WATER_DRAG * v * TICK);
  b.vx *= k; b.vy = b.vy * k - WATER_SINK * TICK; b.vz *= k;
  if (v < SPENT) b.t = Math.min(b.t, 1);
}
const WATER_DRAG = 0.2, WATER_SINK = 9, SPENT = 4;
/** How far along the way, 0 to 1, it meets a player's box. */
function meets(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t: Target, size = G.BALL_R): number | null {
  const r = R + size, h = heightOf(t);
  let a = 0, e = 1;
  for (const [o, d, lo, hi] of [[ox, dx, t.x - r, t.x + r], [oy, dy, t.y - size, t.y + h + size], [oz, dz, t.z - r, t.z + r]]) {
    if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) return null; continue; }
    const p = (lo - o) / d, q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q));
    if (a > e) return null;
  }
  return a;
}
