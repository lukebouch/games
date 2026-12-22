// Paintball's messages, and what this game adds to them.
import type * as K from '../paintball/protocol.ts';
import type { Find } from './gear.ts';
import type { Flight } from './flight.ts';

export type View = K.View & {
  flight: Flight;
  /** Ticks since the balloon set off. */
  aloft: number;
  /** Who is at each of STANDS, or 0. */
  aboard: number[];
  /** Who is gliding down, and who wears a smock. */
  gliding: number[]; smocks: number[];
  /** What lies at each place in LOOT: 0 for nothing, or one more than its place in KINDS. */
  loot: number[];
  /** What people have dropped. */
  dropped: Find[];
};
export type Own = K.Own;
