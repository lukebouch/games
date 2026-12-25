// Getting into the coaster's cars.
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import { atGate, carAt, carry } from '../coaster.ts';
import type { World } from '../world.ts';
import type { Fighter } from './fighters.ts';

/** Puts someone waiting at the coaster's gate into the car that is there, if it is free. */
export function board(w: World, p: Fighter, players: readonly Fighter[], now: number) {
  if (!p.body.waiting || p.away || isRobot(p.id) || !atGate(w, p.body)) return;
  const cars = w.coaster!;
  const gate = cars[0];
  const car = cars.findIndex((c, i) => {
    const at = carAt(c, now * TICK);
    const isThere = Math.abs(at.x - gate.x) < 1 && Math.abs(at.z - gate.z) < 1;
    return isThere && !players.some(q => q.alive && q.body.ride?.car === i);
  });
  if (car < 0) return;
  delete p.body.waiting;
  carry(w, p.body, car, now);
}
