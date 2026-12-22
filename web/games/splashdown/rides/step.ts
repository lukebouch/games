// Being carried along by the island's rides, a tick at a time. The server and browsers both run it.
import type { Way } from '../jumper.ts';

/** Which one carries them, by its place among the world's marks, and for how many ticks it has. */
export type Rail = { n: number; t: number };

/** On a zip line or a cable car, or shot out of a cannon. */
export const ridden: Way = () => null;
