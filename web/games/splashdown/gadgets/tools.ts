// The server's side of the jetpack and the hook: who is using one, for everyone else to see.
import type { Host, Part } from '../parts.ts';

export type Told = {
  /** Who is flying on a jetpack now. */
  jetting: number[];
  /** Hooks that are out, four numbers each: whose, and where the end is. */
  lines: number[];
};
export const tools = (_host: Host): Part => ({
  view: () => ({ jetting: [], lines: [] }),
});
