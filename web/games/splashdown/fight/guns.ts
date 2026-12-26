// What the water guns do. How bodies move and balls fly is the engine's (engine/body.ts, engine/ball.ts).
import {
  CALM_HANDS,
  GRENADE,
  LOOSE,
  ODD,
  RIFLE,
  ROCKET_PITCH,
  RPG,
  SNIPER,
  STEADY,
  STILL,
  THING,
  ZOOM_STEADY,
  isOdd,
  specOf,
  ticks,
  type Gun,
  type GunSpec,
  type Item,
} from './numbers.ts';
import { FIRE, RELOAD, ZOOM, itemOf, mm, type Control } from './messages.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import { eyeOf, step, type Body as Moving } from '../../../engine/body.ts';
import type { Ball as Flying } from '../../../engine/ball.ts';
import {
  hold,
  lobTo,
  pull,
  recoil,
  strayOf,
  strayed,
  unfired,
  type Stray,
  type Weapon as InHand,
} from '../../../engine/shooting.ts';

export * from '../../../engine/body.ts';
export * from '../../../engine/ball.ts';

/** A ball from a gun. */
export type Ball = Flying<GunSpec>;
/** Somebody on the field. */
export type Body = Moving & {
  /** Something has steadied their hands, so that paint strays CALM_HANDS times as far. */
  calm?: true;
};
/** The gun in hand. */
export type Weapon = InHand<Gun> & {
  /** Made of gold: it holds more and refills faster. */
  gold?: true;
  /**
   * Every gun they carry, this one among them as it was when it was last drawn. Never changed in place, as browsers
   * keep what they were sent.
   */
  bag?: readonly Held[];
};
/** A gun being carried, whether or not it is in hand. */
export type Held = {
  gun: Gun;
  ammo: number;
  spare: number;
  cool: number;
  hopper: number;
  refill: number;
  gold?: true;
};
export const newWeapon = (gun: Gun = RIFLE): Weapon => unfired(gun, specOf(gun), LOOSE.still);
/** Ticks before a gun just drawn can be fired. */
export const DRAW = ticks(0.3);
/** The one in hand, as it is now. */
export const inHand = (m: Weapon): Held => ({
  gun: m.gun,
  ammo: m.ammo,
  spare: m.spare ?? 0,
  cool: m.cool,
  hopper: m.hopper,
  refill: m.refill,
  ...(m.gold ? { gold: true as const } : {}),
});
/** All they carry as it is now, in the order of its slots. */
export const bagOf = (m: Weapon): readonly Held[] => m.bag?.map(h => (h.gun === m.gun ? inHand(m) : h)) ?? [];
/** Puts one of the guns in `bag` in hand. A reload under way is given up. */
export function draw(m: Weapon, bag: readonly Held[], gun: Gun) {
  const h = bag.find(h => h.gun === gun)!;
  m.bag = bag;
  m.gun = h.gun;
  m.ammo = h.ammo;
  m.spare = h.spare;
  m.hopper = h.hopper;
  m.refill = h.refill;
  m.reload = 0;
  m.cool = Math.max(DRAW, h.cool);
  m.loose = LOOSE.still;
  if (h.gold) m.gold = true;
  else delete m.gold;
}
/** Whether something is a gun, rather than thrown or placed. */
export const isGun = (i: Item): i is Gun => i < GRENADE || (i >= ODD && i < THING);
const STRAY: Stray = { ...LOOSE, slow: STILL, zoomed: ZOOM_STEADY };
/** How far a ball may stray once they have held this for a while. */
export const looseOf = (b: Body, gun: Gun, zoom: boolean) =>
  strayOf(b, specOf(gun).sway, gun === SNIPER, zoom, STRAY) * (b.calm ? CALM_HANDS : 1);
/** How far a ball fired now may stray. */
export const spreadOf = (m: Weapon) => m.loose * specOf(m.gun).tight;
/** Runs the gun for one tick. True if a ball leaves it now, and then `fire` makes the ball. Call after step(). */
export function trigger(m: Weapon, k: Control, b: Body): boolean {
  const holdsGun = isGun(itemOf(k));
  hold(m, looseOf(b, m.gun, !!(k.b & ZOOM) && !m.reload && holdsGun), STEADY);
  return pull(m, specOf(m.gun).fire, !!(k.b & FIRE) && holdsGun, !!(k.b & RELOAD));
}

/**
 * On foot, or flying on `wings`. Shared by the match, local prediction and replay of unacknowledged inputs. True if a
 * ball leaves their gun.
 */
export function stepAndTrigger(w: World, b: Body, m: Weapon, k: Control, wings: boolean, tick?: number): boolean {
  step(w, b, k, 1, wings, tick);
  if (!trigger(m, k, b)) return false;
  if (b.glide) recoil(w, b, k, specOf(m.gun).lift);
  return true;
}

/**
 * A ball of a gun's at a place, going that way. That of an odd gun is rounded as it is sent, so that it goes the same
 * for whoever fired it, for the server and for everyone watching, however long it flies.
 */
export function ballOf(gun: Gun, x: number, y: number, z: number, vx: number, vy: number, vz: number): Ball {
  const as = specOf(gun);
  const ball: Ball = { x, y, z, vx, vy, vz, t: as.life, g: as.gravity };
  if (!isOdd(gun)) return ball;
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) ball[k] = mm(ball[k]);
  ball.as = as;
  if (as.hops) ball.hops = as.hops.n;
  return ball;
}
/**
 * A ball from a player's eye. Where in its spread it goes depends only on who fired it and on which control, so the
 * browser guesses it exactly.
 */
export function fire(b: Body, m: Weapon, k: Control, id: number, seq: number): Ball {
  return shot(b.x, eyeOf(b), b.z, k.yaw, k.pitch, id, seq, m.gun, spreadOf(m));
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
  gun: Gun,
  spread = 0,
): Ball {
  const { speed } = specOf(gun);
  // A balloon is only ever lobbed.
  const way = strayed(yaw, gun === RPG ? Math.max(pitch, ROCKET_PITCH) : pitch, id, seq, spread);
  const flat = Math.cos(way.pitch) * speed;
  return ballOf(gun, x, y, z, -Math.sin(way.yaw) * flat, Math.sin(way.pitch) * speed, -Math.cos(way.yaw) * flat);
}
/**
 * How far up to look to hit something `d` metres off and `up` metres higher with an odd gun, by its low arc, and how
 * many seconds that takes. As near as it gets if that is out of reach, and null for the rest, which shoot straight.
 */
export function arc(gun: Gun, d: number, up: number): { pitch: number; t: number } | null {
  if (!isOdd(gun)) return null;
  const { speed: v, gravity: g, drift } = specOf(gun);
  // Slowed by the air, it gets there late or never.
  if (drift)
    return {
      pitch: Math.atan2(up, Math.max(0.5, d)),
      t: (Math.log(Math.max(0.05, 1 - (d * drift.by) / (v * TICK))) / Math.log(1 - drift.by)) * TICK,
    };
  const x = Math.max(0.5, d);
  const v2 = v * v;
  const disc = Math.max(0, v2 * v2 - g * (g * x * x + 2 * up * v2));
  const pitch = Math.atan2(v2 - Math.sqrt(disc), g * x);
  return { pitch, t: x / (v * Math.cos(pitch)) };
}
const LOBBED = { speed: specOf(RPG).speed, gravity: specOf(RPG).gravity, least: ROCKET_PITCH };
/**
 * Which way to look to lob a balloon from an eye `dx`, `dy`, `dz` short of where it should come down, on the high arc,
 * or null if it can't reach.
 */
export const lob = (dx: number, dy: number, dz: number) => lobTo(LOBBED, dx, dy, dz);
