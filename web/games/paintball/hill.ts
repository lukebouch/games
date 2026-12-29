// Holding the hill, and the rounds of Attack & Defend that are fought over it.
import { inZone } from '../../engine/world.ts';
import { TICK } from '../../shared/protocol.ts';
import type { PaintballMatch } from './match.ts';
import { mm, type Attempt, type Hill as HillView, type Round } from './protocol.ts';
import { BLUE, CAPTURE_SECONDS, POINTS, RED, ROUND_SECONDS, SETS, ticks } from './rules.ts';

/** An Attempt in ticks. */
type Made = { captured?: number; held: number };
const told = ({ captured, held }: Made): Attempt => ({
  ...(captured && { captured: mm(captured * TICK) }),
  held: mm(held * TICK),
});

export class Hill {
  private readonly m: PaintballMatch;
  state: HillView = { by: null, state: 'empty', holders: [] };
  /** Only in Attack & Defend. */
  readonly round?: Round;
  /** Ticks that whoever attacks has held it alone. */
  private taking = 0;
  /** The most that was this round. */
  private longest = 0;
  /** What the first round of this set came to, during the second. */
  private beat: Made | null = null;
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

  /** Whether this is the second round of a set. */
  private get isSecond() {
    return this.round!.number % 2 === 0;
  }
  /** Ticks this round lasts: long enough to beat a capture in the first of the set, and no longer. */
  get clock() {
    return this.beat?.captured ? this.beat.captured - 1 : ticks(ROUND_SECONDS);
  }
  /** A tick of a round, `up` if its time is. Whether it is over. */
  fight(round: Round, up: boolean): boolean {
    const { m, state } = this;
    this.look();
    const { attack } = round;
    const isTaking = state.state === 'held' && state.holders[0] === attack;
    this.taking = isTaking ? this.taking + 1 : 0;
    this.longest = Math.max(this.longest, this.taking);
    round.capture = this.taking * TICK;
    state.by = isTaking ? attack : 1 - attack;
    // A capture on the buzzer counts.
    const isTaken = this.taking >= ticks(CAPTURE_SECONDS);
    if (!isTaken && !up) return false;
    const made: Made = { held: this.longest, ...(isTaken && { captured: m.phase.t }) };
    round.result = { winner: isTaken ? attack : 1 - attack, reason: isTaken ? 'capture' : 'time', ...told(made) };
    if (!this.isSecond) {
      this.beat = made;
      return true;
    }
    const set = this.better(made, attack);
    round.result.set = set;
    if (set >= 0) m.tally[set]++;
    this.beat = null;
    return true;
  }
  /** Who wins the set, now that `attack` has `made` this of the second round, or -1. */
  private better(made: Made, attack: number) {
    const { captured, held } = this.beat!;
    // There was only time enough for a faster one.
    if (made.captured) return attack;
    if (captured) return 1 - attack;
    if (made.held === held) return -1;
    return made.held > held ? attack : 1 - attack;
  }
  /** Whether the sets left can't change who wins. */
  get isWon() {
    const left = SETS - this.round!.number / 2;
    const [red, blue] = this.m.tally;
    return this.isSecond && (!left || Math.abs(red - blue) > left);
  }
  /** The sides change over. */
  turn(round: Round) {
    delete round.result;
    delete round.beat;
    if (this.beat) round.beat = told(this.beat);
    round.number++;
    round.attack = 1 - round.attack;
    round.capture = this.taking = this.longest = 0;
    this.state = { by: 1 - round.attack, holders: [], state: 'empty' };
  }
}
