// Holding the hill, and the rounds of Attack & Defend that are fought over it.
import { inZone } from '../../engine/world.ts';
import { TICK } from '../../shared/protocol.ts';
import type { PaintballMatch } from './match.ts';
import type { Hill as HillView, View } from './protocol.ts';
import { BLUE, CAPTURE_SECONDS, POINTS, RED, ROUNDS_TO_WIN, ticks } from './rules.ts';

export type Round = NonNullable<View['round']>;

export class Hill {
  private readonly m: PaintballMatch;
  state: HillView = { by: null, state: 'empty', holders: [] };
  /** Only in Attack & Defend. */
  readonly round?: Round;
  /** Ticks that whoever attacks has held it alone. */
  private taking = 0;
  constructor(m: PaintballMatch, isInRounds: boolean) {
    this.m = m;
    if (!isInRounds) return;
    this.round = { number: 1, attack: RED, capture: 0 };
    this.state.by = BLUE;
  }

  /** Looks who is on it now, and gives them. */
  look() {
    const { m, state } = this;
    if (!m.onHill) return [];
    const on = m.players.filter(p => p.alive && !p.away && inZone(m.world.zone, p.body.x, p.body.y, p.body.z));
    state.holders = [...new Set(on.map(p => m.sideOf(p)))].sort((a, b) => a - b);
    if (!state.holders.length) state.state = 'empty';
    else state.state = state.holders.length > 1 ? 'contested' : 'held';
    return on;
  }
  /** A tick of holding it for points. */
  hold() {
    const { m, state } = this;
    const on = this.look();
    if (state.state !== 'held') return;
    const [by] = state.holders;
    if (state.by !== by) {
      state.by = by;
      m.say({ e: 'hill', by });
    }
    for (const p of on) {
      p.held++;
      m.score.earn(p, POINTS.held * TICK);
    }
    if (m.teams) m.tally[by]++;
  }
  /** Whoever holds it has left for good, without teams. */
  forsake(id: number) {
    if (this.state.by === id) this.state.by = null;
  }

  /** A tick of a round, `up` if its time is. The side that has won the round with it, or null. */
  fight(round: Round, up: boolean): number | null {
    const { m, state } = this;
    this.look();
    const { attack } = round;
    const isTaking = state.state === 'held' && state.holders[0] === attack;
    this.taking = isTaking ? this.taking + 1 : 0;
    round.capture = this.taking * TICK;
    state.by = isTaking ? attack : 1 - attack;
    // A capture on the buzzer counts.
    const isTaken = this.taking >= ticks(CAPTURE_SECONDS);
    if (!isTaken && !up) return null;
    const winner = isTaken ? attack : 1 - attack;
    round.result = { winner, reason: isTaken ? 'capture' : 'time' };
    m.tally[winner]++;
    return winner;
  }
  isWon(winner: number) {
    return this.m.tally[winner] === ROUNDS_TO_WIN;
  }
  /** The sides change over. */
  turn(round: Round) {
    delete round.result;
    round.number++;
    round.attack = 1 - round.attack;
    round.capture = this.taking = 0;
    this.state = { by: 1 - round.attack, holders: [], state: 'empty' };
  }
}
