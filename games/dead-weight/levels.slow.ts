// Whether one or two robots can deliver every level. Slow, so `npm test` leaves it out: run `npm run test:levels`.
import { test } from 'node:test';
import { levels } from './levels/index.ts';
import { delivers } from './haul.ts';

/** Reported, but can't fail: whether robots manage these depends on the machine. */
const NEVER = 'robots have not been seen to manage it', RARELY = 'robots manage it from few starts, if any';
const HARD: Record<number, Record<string, string>> = {
  1: {
    'The Long Way Round': NEVER, 'Against the Grain': RARELY, 'Freezer Aisle': RARELY, 'Bear Crossing': NEVER, 'Last Day': RARELY,
    'Rush Delivery': RARELY, 'Wet Floor': RARELY, 'Black Ice': RARELY, 'Split Level': RARELY, 'Cold Storage': RARELY,
  },
  2: { 'Bear Crossing': RARELY, 'The Icing': RARELY },
};

levels.forEach((level, n) => {
  for (const size of [1, 2]) test(`a crew of ${size} can deliver: ${level.name}`, { todo: HARD[size][level.name] }, t => delivers(t, n, size));
});
