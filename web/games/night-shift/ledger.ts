// What a room remembers from night to night, so guarding rotates and there are scores to settle.
import { ranked } from '../../kit/match/standings.ts';

export type Side = 'guard' | 'thieves';

export class Ledger {
  nights = 0;
  /** Nights won by each side, and how many in a row by the last that won. */
  readonly won: Record<Side, number> = { guard: 0, thieves: 0 };
  streak = 0;
  private last: Side | null = null;
  /** The last night each player guarded, or 0. */
  private readonly shifts = new Map<number, number>();

  /** Whoever has gone longest without guarding, so nobody guards twice before everyone has once. */
  nextGuard(ids: number[]): number {
    for (const id of ids) {
      if (!this.shifts.has(id)) this.shifts.set(id, 0);
    }
    const longest = ranked(
      ids,
      id => -this.shifts.get(id)!,
      id => -id,
    );
    return longest[0] ?? 0;
  }

  /** `id` guards tonight. */
  guards(id: number) {
    this.shifts.set(id, this.nights);
  }

  settle(winner: Side) {
    this.won[winner]++;
    this.streak = this.last === winner ? this.streak + 1 : 1;
    this.last = winner;
  }
}

const ledgers = new WeakMap<object, Ledger>();
/** The ledger of the room something belongs to. */
export function ledgerOf(room: object): Ledger {
  let ledger = ledgers.get(room);
  if (!ledger) ledgers.set(room, (ledger = new Ledger()));
  return ledger;
}
