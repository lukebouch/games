// Paintball's messages, and what this game adds to them.
import type * as K from '../paintball/protocol.ts';
import type { Find } from './gear.ts';
import type { Flight } from './flight.ts';

export const AIR = 7;
/** Whose canopy, where their feet landed and the way they faced. */
export type Chute = { by: number; p: [x: number, y: number, z: number]; yaw: number };
export type View = K.View & {
  flight: Flight;
  /** Ticks since the plane set off. */
  aloft: number;
  /** Who is at each of STANDS, or 0. */
  aboard: number[];
  /** Everyone coming down, AIR numbers each: their id, then canopy.ts Air's `open`, `head`, `nose`, `bank`, `left` and `right`. */
  air: number[];
  /** Where each canopy came down. */
  chutes: Chute[];
  /** Who wears a smock. */
  smocks: number[];
  /** What lies at each place in LOOT: 0 for nothing, or one more than its place in KINDS. */
  loot: number[];
  /** What people have dropped. */
  dropped: Find[];
};
export type Own = K.Own;
