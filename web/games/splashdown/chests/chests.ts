// The server's side of treasure: chests to open, and what lies where only a swimmer or a climber gets to.
import type { Host, Part } from '../parts.ts';

export type Told = {
  /** For each of the world's `chest` marks, in order: 1 once it is open. */
  chests: number[];
  /** For each of the world's `loot` marks, in order, as in View.loot. */
  sunk: number[];
};
export const chests = (_host: Host): Part => ({
  view: () => ({ chests: [], sunk: [] }),
});
