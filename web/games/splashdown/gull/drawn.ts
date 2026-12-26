// A gull as drawn: eased after wherever it has got to, with its wings going and its weight in its turns.
import { angle, clamp } from '../../../kit/math.ts';

/** Where one has got to and what it is doing, by the server's word or, for your own, by your own controls. */
export type Aim = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  down: boolean;
  flaps: boolean;
  dizzy: boolean;
  under: boolean;
  isOwn: boolean;
};
export type Bird = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** How far its wings are out, and how far through a stroke they are. */
  spread: number;
  beat: number;
  /** How far head over heels it is, in radians. */
  spin: number;
  /** Whether it swims under water, and seconds until it next lets some breath go there. */
  under: boolean;
  breath: number;
  /** What the server last said it was doing (told.ts), and when. */
  does: number;
  seen: number;
};
export const newBird = (
  { x, y, z, yaw, pitch, under }: Pick<Aim, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'under'>,
  does: number,
  seen: number,
): Bird => ({ x, y, z, yaw, pitch, roll: 0, spread: 1, beat: 0, spin: 0, under, breath: 1, does, seen });

/** Once round, in radians, near enough. */
const ROUND = 6.2832;

/** Eases one toward where it is, `dt` seconds on. True if its wings have just come down on the air or the water. */
export function eases(b: Bird, to: Aim, dt: number): boolean {
  const { down, flaps, under } = to;
  const k = 1 - Math.exp(-dt * (to.isOwn ? 40 : 11));
  const slow = 1 - Math.exp(-dt * 8);
  const turned = angle(to.yaw - b.yaw);
  b.x += (to.x - b.x) * k;
  b.y += (to.y - b.y) * k;
  b.z += (to.z - b.z) * k;
  b.yaw = angle(b.yaw + turned * k);
  const isLevel = down || (under && !flaps);
  b.pitch += ((isLevel ? 0 : to.pitch) - b.pitch) * slow;
  const lean = down || !dt ? 0 : clamp(((turned * k) / dt) * 0.35, -0.9, 0.9);
  b.roll += (lean - b.roll) * slow;
  b.spread += (spreadOf(to) - b.spread) * slow;
  b.spin = to.dizzy ? b.spin + dt * 11 : b.spin + (Math.round(b.spin / ROUND) * ROUND - b.spin) * slow;
  const before = Math.floor(b.beat);
  b.beat += dt * strokes(to);
  return flaps && !down && Math.floor(b.beat) !== before;
}
/** Under water its wings are half shut, and row. */
function spreadOf({ down, under }: Aim): number {
  if (down) return 0;
  return under ? 0.6 : 1;
}
/** How many strokes a second its wings make. */
function strokes({ flaps, under }: Aim): number {
  if (!flaps) return 0.35;
  return under ? 1.7 : 3.4;
}
/** How far up its wings are, 1 to -1. They come down hard and up easily. */
export function beatOf({ beat }: Bird): number {
  const part = beat % 1;
  return part < 0.4 ? Math.cos((part / 0.4) * Math.PI) : -Math.cos(((part - 0.4) / 0.6) * Math.PI);
}
