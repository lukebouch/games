// Which way to point a gun so that what it fires gets to where someone will be.
import { eyeOf, type Body } from '../body.ts';
import { lobTo } from '../shooting.ts';
import type { Arms, Bearing } from './aim.ts';
import { toward, type Spot } from './spots.ts';

type Going = { x: number; z: number };

/** The height on someone to aim at. */
export const middleOf = (o: Body) => o.y + (o.crouch ? 0.7 : 1.05);
/** Ahead of someone going that way, by how far they get in `t` seconds. */
export const yawAhead = (b: Spot, o: Spot, going: Going, t: number) =>
  Math.atan2(-(o.x - b.x + going.x * t), -(o.z - b.z + going.z * t));
/** Up enough to make up for how far a ball falls in `t` seconds on the way there. */
export const pitchFor = (b: Body, y: number, d: number, gravity: number, t: number) =>
  Math.atan2(y - eyeOf(b) + (gravity * t * t) / 2, Math.max(0.5, d));

/** Straight at someone, with the drop allowed for and `lead` of the way they go meanwhile. */
export function straightAt(b: Body, o: Body, d: number, going: Going, lead: number, arms: Arms): Bearing {
  const t = Math.hypot(d, o.y - b.y) / arms.speed;
  return { yaw: yawAhead(b, o, going, t * lead), pitch: pitchFor(b, middleOf(o), d, arms.gravity, t) };
}
/** Onto someone's feet as they will be when it comes down, `lead` of the way there, or null if it can't reach. */
export function lobbedAt(b: Body, o: Body, going: Going, lead: number, arms: Arms): Bearing | null {
  const eye = eyeOf(b);
  let at = lobTo(arms, o.x - b.x, o.y - eye, o.z - b.z);
  if (!at) return null;
  // Twice is near enough: how long it flies hardly changes for where they are by then.
  for (let i = 0; i < 2; i++) {
    const { speed, gravity } = arms;
    const vy: number = Math.sin(at.pitch) * speed;
    const t: number = ((vy + Math.sqrt(Math.max(0, vy * vy + 2 * gravity * (eye - o.y)))) / gravity) * lead;
    at = lobTo(arms, o.x + going.x * t - b.x, o.y - eye, o.z + going.z * t - b.z) ?? at;
  }
  return at;
}
/** How high up something small that stands still to aim, such as a sentry. */
export const THING_UP = 0.6;
/** At something that stands still, and whether by lobbing it there. */
export function stillAt(b: Body, s: Spot, d: number, arms: Arms): Bearing & { lobbed: boolean } {
  const at = arms.least ? lobTo(arms, s.x - b.x, s.y - eyeOf(b), s.z - b.z) : null;
  if (at) return { ...at, lobbed: true };
  return { yaw: toward(b, s), pitch: pitchFor(b, s.y + THING_UP, d, arms.gravity, d / arms.speed), lobbed: false };
}
