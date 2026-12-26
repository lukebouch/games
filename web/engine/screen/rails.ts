// Riding the field's coaster: where its cars are drawn, how it turns your view, and what the gate says of the next train.
import { atGate, seat } from '../coaster.ts';
import { MAX_PITCH } from '../control.ts';
import type { Body } from '../body.ts';
import type { Car, World } from '../world.ts';
import { TICK } from '../../shared/protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../kit/math.ts';

/** Seconds that your car may be from where it is drawn, and be eased there rather than put there. */
const NEAR = 0.15;
const EASE = 12;

export class Rails {
  /** The time that all of the cars are drawn at. */
  time = 0;
  /** Your own seat, while you ride. */
  mine: ReturnType<typeof seat> | null = null;
  /**
   * Moves the train on. `tick` is where in its ride your own car has got to, if you are in one, and `past` the time that
   * everyone else is drawn at. Your view turns as the car does. True if you have only just got on.
   */
  move(
    cars: Car[] | undefined,
    ride: { car: number; tick: number } | undefined,
    part: number,
    past: number,
    dt: number,
    aim: { yaw: number; pitch: number },
  ) {
    if (!cars || !ride) {
      this.mine = null;
      this.time = past;
      return false;
    }
    const was = this.mine;
    // Ease timing corrections along the rails so the car and camera never drift apart.
    const due = (ride.tick - 1 + part) * TICK;
    const close = was && Math.abs(due - this.time) < NEAR;
    this.time = close ? lerp(this.time + dt, due, Math.min(1, dt * EASE)) : due;
    const now = seat(cars[ride.car], this.time);
    if (!was) {
      aim.yaw = now.yaw;
      aim.pitch = now.pitch;
    } else if (!still()) {
      aim.yaw += angle(now.yaw - was.yaw);
      aim.pitch = clamp(aim.pitch + now.pitch - was.pitch, -MAX_PITCH, MAX_PITCH);
    }
    this.mine = now;
    return !was;
  }
  seat(car: Car) {
    return seat(car, this.time);
  }
}

/** What to say to somebody riding the coaster called `name`, or standing at its gate, or null. */
export function coasterWords(name: string, w: World, m: Body, players: readonly { car?: number }[], tick: number) {
  if (m.ride) return `${name} · Jump to get off`;
  if (!atGate(w, m)) return null;
  return m.waiting
    ? `${trainWords(w.coaster!, players, tick)} · Walk away to cancel`
    : `Crouch here to ride the ${name}`;
}
function trainWords(cars: Car[], players: readonly { car?: number }[], tick: number) {
  if (cars.every((_, i) => players.some(p => p.car === i))) return 'All cars full';
  const lap = cars[0].track.times.at(-1)!;
  const since = (tick * TICK) % lap;
  return since < 1 || lap - since < 0.1 ? 'Boarding' : `Next train in ${Math.ceil(lap - since)}s`;
}
