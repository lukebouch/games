// What the guns do, and how whoever carries one runs. How bodies move and balls fly is the engine's (engine/body.ts,
// engine/ball.ts).
import {
  BARE_PACE,
  BUCKET,
  BRUSH_REST,
  BRUSH_WIND,
  BRUSH_WIND_BARE,
  GRENADE,
  GUN_REACH,
  LADEN_PACE,
  LOOSE,
  RIFLE,
  SLOSH as SLOSHES,
  SLOSH_BALL,
  SLOSH_FAN,
  SNIPER,
  STEADY,
  STILL,
  ZOOM_STEADY,
  specOf,
  type Gun,
  type Item,
  type Shooter,
} from './rules.ts';
import { DROP, FIRE, RELOAD, MELEE, ZOOM, itemOf, type Control } from './protocol.ts';
import { baseAt, cast, type World } from '../../engine/world.ts';
import { eyeOf, newBody as body, step as walk, type Body as Moving } from '../../engine/body.ts';
import type { Ball as Flying } from '../../engine/ball.ts';
import {
  hold,
  pull,
  recoil,
  strayOf,
  strayed,
  unfired,
  type Stray,
  type Weapon as Held,
} from '../../engine/shooting.ts';

export * from '../../engine/body.ts';
export * from '../../engine/ball.ts';

export type Ball = Flying;
/** Somebody on the field. */
export type Body = Moving;
export const newBody: (x: number, y: number, z: number, side?: number) => Body = body;
/** One tick on foot, on a ladder or in the air, at the pace of the gun they carry. */
export const step = (w: World, b: Body, k: Control, gun: Gun = RIFLE, wings = false, tick?: number) =>
  walk(w, b, k, specOf(gun).pace, wings, tick, true);

/**
 * The gun they came in with. `down` is where it lies while they have put it down, and `slosh` is ticks until their bucket
 * is full again. `laden` is that they carry the other side's flag (flags.ts), which only slows them without their gun.
 */
export type Weapon = Held<Gun> & {
  swing: number;
  slosh: number;
  down?: [x: number, y: number, z: number];
  laden?: true;
};
/** How fast they run with what they have in hand and on their back. */
export function paceOf(m: Weapon) {
  if (!m.down) return specOf(m.gun).pace;
  return m.laden ? LADEN_PACE : BARE_PACE;
}
export const newWeapon = (gun: Gun = RIFLE): Weapon => ({
  ...unfired(gun, specOf(gun), LOOSE.still),
  swing: 0,
  slosh: 0,
});
/** How far through a swing of their bucket they are, from 0 to 1, or -1 while it isn't in hand. */
export function swingOf({ slosh }: Weapon) {
  const u = (SLOSHES.refill - slosh) / SLOSHES.busy;
  return u < 1 ? u : -1;
}
/** What the ball that leaves this tick is from, once `trigger` says that one does. */
export const shooterOf = (m: Weapon): Shooter => (swingOf(m) < 0 ? m.gun : BUCKET);
/** Whether something is a gun, rather than thrown or placed. */
export const isGun = (item: Item): item is Gun => item < GRENADE;

const STRAY: Stray = { ...LOOSE, slow: STILL, zoomed: ZOOM_STEADY };
/** How far a ball may stray once they have held this for a while. */
export const looseOf = (b: Body, gun: Gun, zoom: boolean) => strayOf(b, specOf(gun).sway, gun === SNIPER, zoom, STRAY);
/** How far a ball fired now may stray. */
export const spreadOf = (m: Weapon) => m.loose * specOf(m.gun).tight;
/** Runs the paintbrush for one tick. True while a swipe keeps their hands from anything else. */
function swings(m: Weapon, k: Control) {
  if (m.swing > 0) m.swing--;
  else if (k.b & MELEE) {
    m.swing = BRUSH_REST + (m.down ? BRUSH_WIND_BARE : BRUSH_WIND);
    m.reload = 0;
  }
  return m.swing > 0;
}
/** Whether a swipe lands this tick, once `trigger` has run. */
export const lands = (m: Weapon) => m.swing === BRUSH_REST;
/**
 * Runs the gun and the bucket for one tick. True if a ball leaves either now, and then `fire` makes the ball. Call after
 * step(). A swing of the bucket stops a reload, and nothing else is fired or loaded until it is over.
 */
export function trigger(m: Weapon, k: Control, b: Body, brush = false): boolean {
  const holdsGun = isGun(itemOf(k));
  hold(m, looseOf(b, m.gun, !!(k.b & ZOOM) && !m.reload && holdsGun), STEADY);
  if (brush) {
    if (swings(m, k)) return false;
  } else {
    if (m.slosh) m.slosh--;
    else if (k.b & MELEE) {
      m.slosh = SLOSHES.refill;
      m.reload = 0;
    }
    if (swingOf(m) >= 0) return m.slosh === SLOSHES.refill - SLOSHES.wind;
  }
  return !m.down && pull(m, specOf(m.gun).fire, !!(k.b & FIRE) && holdsGun, !!(k.b & RELOAD));
}

/** Whether they are near enough their gun, lying where they put it, to pick it up. */
export const reaches = (b: Body, m: Weapon) =>
  !!m.down && Math.hypot(b.x - m.down[0], b.z - m.down[2]) < GUN_REACH && Math.abs(b.y - m.down[1]) < 1.5;
/**
 * DROP puts their gun down at their feet, or picks it up again if they are by it. Anywhere else it does nothing. Their
 * own base gives them another (see stepAndTrigger).
 */
function putDown(w: World, b: Body, m: Weapon) {
  if (!m.down) {
    const floor = cast(w, b.x, b.y + 0.5, b.z, 0, -1, 0, 40);
    m.down = [b.x, floor ? floor.y : b.y, b.z];
    m.reload = 0;
  } else if (reaches(b, m)) delete m.down;
}

/**
 * Shared by the match, local prediction and replay of unacknowledged inputs. `drops` is whether a gun may be put down,
 * as in Capture the Flag.
 */
export function stepAndTrigger(
  w: World,
  b: Body,
  m: Weapon,
  k: Control,
  wings: boolean,
  tick?: number,
  drops = false,
  brush = false,
): boolean {
  if (drops && k.b & DROP) putDown(w, b, m);
  walk(w, b, k, paceOf(m), wings, tick, true);
  // Their own base hands them a new gun, full, and the one they put down is gone.
  if (m.down && b.side >= 0 && baseAt(w, b.x, b.y, b.z)?.side === b.side) {
    delete m.down;
    m.ammo = m.hopper;
    m.reload = 0;
    m.cool = 0;
  }
  if (!trigger(m, k, b, brush)) return false;
  if (b.glide && shooterOf(m) !== BUCKET) recoil(w, b, k, specOf(m.gun).lift);
  return true;
}

const SPLASH = { fan: SLOSH_FAN, size: SLOSH_BALL.size };
/** A ball of a gun's or the bucket's at a place, going that way. The bucket's is the first of a fan (`fanned`). */
export function ballOf(gun: Shooter, x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  if (gun === BUCKET) return { x, y, z, vx, vy, vz, t: SLOSH_BALL.life, g: SLOSH_BALL.gravity, as: SPLASH };
  const { life, gravity } = specOf(gun);
  return { x, y, z, vx, vy, vz, t: life, g: gravity };
}
/**
 * A ball from a player's eye. Where in its spread it goes depends only on who fired it and on which control, so the
 * browser guesses it exactly.
 */
export function fire(b: Body, m: Weapon, k: Control, id: number, seq: number): Ball {
  const from = shooterOf(m);
  return shot(b.x, eyeOf(b), b.z, k.yaw, k.pitch, id, seq, from, from === BUCKET ? 0 : spreadOf(m));
}
/** A ball from anywhere, spread by `id` and `seq`. */
export function shot(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  id: number,
  seq: number,
  gun: Shooter,
  spread = 0,
): Ball {
  const { speed } = gun === BUCKET ? SLOSH_BALL : specOf(gun);
  const way = strayed(yaw, pitch, id, seq, spread);
  const flat = Math.cos(way.pitch) * speed;
  return ballOf(gun, x, y, z, -Math.sin(way.yaw) * flat, Math.sin(way.pitch) * speed, -Math.cos(way.yaw) * flat);
}
