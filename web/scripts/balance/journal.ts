// What a match writes down as it is played, one line for each thing that happened.
import type { Sale } from '../../games/moon-market/rules.ts';
import type { Invoice } from '../../games/moving-day/rules.ts';

export type Point = [number, number];
/** One of the players, as they start or as they are now. `at` ends with the last of its axes, whatever is between. */
export type Seat = {
  id: number;
  at?: number[];
  team: number;
  level: number;
  money: number;
  score: number;
  gain: number;
  basket: number[];
  sale: Sale | null;
};
/** `k` is what kind of line it is, `t` the seconds into the match, and which of the rest are there depends on the kind. */
export type Line = {
  k: string;
  t: number;
  players: Seat[];
  inmates?: Seat[];
  raccoons?: Seat[];
  crew?: Seat[];
  movers?: Seat[];
  house: number;
  note: string | null;
  invoice?: Invoice;
  id: number;
  n: number;
  far?: number;
  won: string[];
  winner: number | string;
  map: string;
  museum: string;
  teams: boolean;
  what: string;
  way: string;
  place: string;
  on: number;
  weather: string;
  surprise: string;
  ok: boolean;
};
export class Journal {
  readonly lines: Line[];
  constructor(text: string) {
    this.lines = text
      .trim()
      .split('\n')
      .map(l => JSON.parse(l));
  }
  get first() {
    return this.lines[0];
  }
  /** Missing from a match that was cut short. */
  get end() {
    return this.of('end').at(0);
  }
  /** Whoever began the match, but for a guard. */
  get seats() {
    return this.first.players ?? this.first.crew ?? this.first.raccoons!;
  }
  of(kind: string) {
    return this.lines.filter(l => l.k === kind);
  }
}
