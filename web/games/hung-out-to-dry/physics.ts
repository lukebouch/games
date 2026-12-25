// How a plane flies. Browsers run their own ahead of the server, so it must come out the same on both: no luck, no
// clock, and nothing
// that isn't in a Body, a Control or the land.
import { blocked, ground } from './land.ts';
import { clamp, toward, turn } from '../../kit/math.ts';

/** `x` is right, and `y` up. */
export type Control = { x: number; y: number; boost: boolean; fire: boolean; roll: boolean };
export const IDLE: Control = { x: 0, y: 0, boost: false, fire: false, roll: false };
/**
 * `w` is how fast it turns, `fuel` how much boost is left, `roll` counts down a barrel roll and the rest after it,
 * `side` is which way it goes, and `n` is how much laundry it drags.
 */
export type Body = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  w: number;
  v: number;
  fuel: number;
  dry: boolean;
  roll: number;
  side: number;
  n: number;
};

// ---- flight feel ----
export const CRUISE = 46;
const BOOST = 1.62;
const PICKUP = 34;
const EASE = 22;
/** Radians a second of turn, and how quickly the stick gets there and lets go. */
export const TURN = 1.32;
export const TURN_IN = 7.5;
const TURN_OUT = 5.5;
export const PITCH = 0.92;
export const PITCH_IN = 3.1;
const LEVEL = 2.0;
/** What diving gains and climbing costs. */
const DIVE = 0.26;
/** What each piece of laundry costs in speed and in turning. */
const HEAVY = 0.011;
export const WIDE = 0.017;
/** Seconds of boost, and to fill it again. Run dry, it waits until DRY of it is back. */
export const FUEL = 2.8;
export const REFUEL = 6;
export const DRY = 0.25;
export const ROLL = 0.62;
export const ROLL_REST = 1.5;
export const SLIP = 17;
/** Pins pass a plane by for this much of a roll. */
const DODGE = 0.55;
/** How near the ground the plane's middle may come, and how steep a bump it slides along instead of crashing. */
export const CLEAR = 1.5;
const SCRAPE = 0.5;
export const SKIM = 2.4;
/** The world's edge starts turning planes round here, and has its way by EDGE + SOFT. */
export const EDGE = 640;
export const SOFT = 110;
export const CEILING = 330;
export const SPAN = 9;

export const newBody = (x: number, y: number, z: number, yaw: number): Body => ({
  x,
  y,
  z,
  yaw,
  pitch: 0,
  w: 0,
  v: CRUISE,
  fuel: 1,
  dry: false,
  roll: 0,
  side: 1,
  n: 0,
});
export const rolling = (body: Pick<Body, 'roll'>) => body.roll > ROLL_REST - ROLL;
export const dodging = (body: Pick<Body, 'roll'>) => body.roll > ROLL_REST - DODGE;
/** How far over it leans: the turn it is in, and the roll. */
export const lean = (body: Pick<Body, 'w' | 'roll' | 'side'>) => {
  const left = rolling(body) ? 1 - (body.roll - (ROLL_REST - ROLL)) / ROLL : 0;
  return (body.w / TURN) * 0.95 - body.side * left * left * (3 - 2 * left) * Math.PI * 2;
};
export const boosting = (body: Pick<Body, 'dry' | 'fuel'>, controls: Control) =>
  controls.boost && !body.dry && body.fuel > 0;

/** One tick, in place. True if it crashed. */
export function step(body: Body, controls: Control, dt: number): boolean {
  // Over the edge and over the top, the controls are eased out of the player's hands.
  const far = Math.hypot(body.x, body.z);
  const edge = clamp((far - EDGE) / SOFT, 0, 1);
  const high = clamp((body.y - CEILING) / 40, 0, 1);
  let stickX = controls.x;
  let stickY = controls.y;
  if (edge) stickX += (clamp(-turn(Math.atan2(body.x, body.z) - body.yaw) * 2, -1, 1) - stickX) * edge;
  if (high) stickY += (-0.5 - stickY) * high;
  if (body.roll > 0) body.roll = Math.max(0, body.roll - dt);
  else if (controls.roll) {
    body.roll = ROLL_REST;
    body.side = controls.x < -0.1 ? -1 : controls.x > 0.1 ? 1 : body.side;
  }
  const boosts = boosting(body, controls);
  if (boosts) {
    body.fuel = Math.max(0, body.fuel - dt / FUEL);
    if (!body.fuel) body.dry = true;
  } else {
    body.fuel = Math.min(1, body.fuel + dt / REFUEL);
    if (body.fuel >= DRY) body.dry = false;
  }
  const turning = (-stickX * TURN) / (1 + body.n * WIDE);
  body.w += (turning - body.w) * (1 - Math.exp(-dt * (Math.abs(stickX) > 0.05 ? TURN_IN : TURN_OUT)));
  body.yaw = turn(body.yaw + body.w * dt);
  // Eases into a climb or dive, and levels out when let go.
  body.pitch += (stickY * PITCH - body.pitch) * (1 - Math.exp(-dt * (Math.abs(stickY) > 0.05 ? PITCH_IN : LEVEL)));
  const speed = (CRUISE / (1 + body.n * HEAVY)) * (boosts ? BOOST : 1) * (1 - DIVE * Math.sin(body.pitch));
  body.v = toward(body.v, speed, (speed > body.v ? PICKUP : EASE) * dt);
  const level = Math.cos(body.pitch);
  const noseX = -Math.sin(body.yaw);
  const noseZ = -Math.cos(body.yaw);
  const slip = rolling(body) ? body.side * SLIP : 0;
  body.x += (noseX * level * body.v - noseZ * slip) * dt;
  body.z += (noseZ * level * body.v + noseX * slip) * dt;
  body.y += Math.sin(body.pitch) * body.v * dt;
  if (body.y > 45 + 60 && body.y > ground(body.x, body.z) + 20) return false;
  if (blocked(body.x, body.y, body.z, 1.6)) return true;
  // The sea is kind: it only pushes up.
  const floor = ground(body.x, body.z);
  if (floor < 0.2 && body.y < SKIM) {
    body.y = SKIM;
    body.pitch = Math.max(body.pitch, 0.06);
    return false;
  }
  if (body.y >= floor + CLEAR) return false;
  const rise = (ground(body.x + noseX * 5, body.z + noseZ * 5) - floor) / 5;
  if (Math.atan(rise) - body.pitch > SCRAPE || floor + CLEAR - body.y > 4) return true;
  body.y = Math.max(floor, 0) + CLEAR;
  body.pitch = Math.max(body.pitch, Math.atan(rise) + 0.04);
  body.v = Math.max(CRUISE * 0.6, body.v - 30 * dt);
  return false;
}
