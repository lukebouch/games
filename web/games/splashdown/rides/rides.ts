// The server's side of the rides: who gets on what, and when.
import type { Host, Part } from '../parts.ts';

export type Told = {
  /** Who is on something, three numbers each: their id, then as in step.ts Rail. */
  riders: number[];
};
export const rides = (_host: Host): Part => ({
  view: () => ({ riders: [] }),
});
