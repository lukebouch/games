// How boats, cars and the rest move, a tick at a time. The server runs it for whoever drives, and so does their own browser.
import type { Way } from '../jumper.ts';

/** Everything there is to drive, in the order the view numbers them. */
export const CRAFT = ['buggy', 'cart', 'jetski', 'speedboat', 'sub', 'balloon', 'pedalo'] as const;
export type Craft = (typeof CRAFT)[number];
/** The one they drive, `id` being its place in the fleet, and how it moves now. */
export type Drive = { id: number; kind: Craft; yaw: number };
/** The one they ride in, and which of its seats they are in, from 1. */
export type Seat = { id: number; n: number };

/** At the wheel, or in a seat beside it. */
export const drive: Way = () => null;
