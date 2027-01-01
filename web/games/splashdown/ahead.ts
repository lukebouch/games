// What is dealt of a match while the room still waits to start it, as making the island ready for its day is most of
// the wait in a browser: which sky it is, and what is different about the places.
import { deal as dealDress } from './dress/deal.ts';
import { ISLAND } from './maps.ts';
import type { Ahead } from './protocol.ts';
import type { Settings } from './rules.ts';
import { DAYS } from './skies/days.ts';
import { pick } from './skies/skies.ts';

export const ahead = {
  by: ['map', 'sky'] as const,
  deal({ map, sky: wanted }: Settings, room: object, rnd = Math.random): Ahead {
    const sky = pick(wanted, rnd, room);
    return { map, sky, dress: map === ISLAND ? dealDress(rnd, DAYS[sky]) : 0 };
  },
};
