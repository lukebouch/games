import { TICK } from '../../shared/protocol.ts';
import { clamp, turn } from '../../kit/math.ts';
import type { Shot } from './physics.ts';

/** The gesture may start anywhere. Its length, in page pixels, sets the strength. */
export function drag(dx: number, dy: number, size: number): Shot | null {
  const distance = Math.hypot(dx, dy);
  if (distance < 6) return null;
  return { angle: Math.atan2(dy, dx), power: Math.min(1, distance / clamp(size / 3, 84, 220)) };
}

export function nudge(shot: Shot, x: number, y: number): Shot {
  return { angle: turn(shot.angle + x * TICK * 1.95), power: clamp(shot.power - y * TICK * 0.54, 0.04, 1) };
}
