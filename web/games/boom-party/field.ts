import { Grid } from './grid.ts';
import type { PlayerView, View } from './rules.ts';

export type SeenPlayer = PlayerView & { name: string; connected: boolean };
/** A view, with what the room knows of the players, and your own tank exactly as the match has it. */
export type Seen = Omit<View, 'players'> & { players: SeenPlayer[] };

/** The map as it was last sent: views have it only when it changed. */
export class Field {
  grid = new Grid(0, 0);
  map: number[] = [];

  take(sent: View['map']) {
    if (!sent) return;
    this.map = sent.cells;
    if (this.grid.W !== sent.w || this.grid.H !== sent.h) this.grid = new Grid(sent.w, sent.h);
  }

  /** Where a sound from a square comes from: -1 is the left end and 1 the right. */
  across(cell: number) {
    return (this.grid.center(cell).x / this.grid.W) * 2 - 1;
  }
}
