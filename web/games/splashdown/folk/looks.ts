// How each of the island's people looks: whoever leads first, then those with them, in the order of FOLK (people.ts).
import type { Look } from './doll.ts';
import { gus, hetty } from './looks/land.ts';
import { arthur, enid, leader, norman, plum, scouts } from './looks/park.ts';
import { nell, wick } from './looks/shore.ts';
import { dolly, oompah, ottoline } from './looks/town.ts';

export const LOOKS: readonly (readonly Look[])[] = [
  [plum],
  [wick],
  [dolly],
  [enid, arthur],
  [ottoline],
  [nell],
  [gus],
  [norman],
  [leader, ...scouts],
  [hetty],
  [oompah],
];
