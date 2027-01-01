// The sides of an infestation that everyone began alone: each person begins one of their own, and whoever they soak
// through joins it.
import { isRobot } from '../../kit/robots.ts';
import type { Camp } from './fight/messages.ts';
import * as G from './fight/numbers.ts';
import type { Splashdown } from './match.ts';

export class Camps {
  private readonly match: Splashdown;
  /** Who began each. */
  private readonly founders = new Map<number, string>();

  constructor(match: Splashdown) {
    this.match = match;
  }
  private get isOn() {
    return this.match.infests && !this.match.split;
  }
  /** Each that anyone is still in on, with how many, the biggest first, or null in any other match. */
  get all(): Camp[] | null {
    if (!this.isOn) return null;
    const left = new Map<number, number>();
    for (const p of this.match.players) if (!p.fate) left.set(p.team, (left.get(p.team) ?? 0) + 1);
    return [...left]
      .map(([team, n]) => ({ team, name: this.nameOf(team), left: n }))
      .sort((a, b) => b.left - a.left || a.team - b.team);
  }
  /** What any side is called, Red and Blue too. */
  nameOf(team: number) {
    return G.TEAM_NAMES[team] ?? `${this.founders.get(team) ?? 'Nobody'}’s side`;
  }
  /** Before it starts: each on a side of their own. */
  pitch() {
    if (!this.isOn) return;
    const { players, crew } = this.match;
    this.founders.clear();
    for (const p of players) {
      p.team = p.body.side = G.campOf(p.color);
      this.founders.set(p.team, this.match.nameOf(p));
      if (isRobot(p.id) && crew) crew.robot(p).team = p.team;
    }
  }
  /** Whether one side has more still in than any other, in an infestation of any kind. */
  leads() {
    const [first, second = 0] = this.all?.map(c => c.left) ?? [...this.match.left].sort((a, b) => b - a);
    return first !== second;
  }
}
