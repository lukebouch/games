// Every robot in a match, and what they share. Who hears what and finding ways are the engine's
// (engine/robots/crew.ts).
import type { Guide } from '../../../engine/nav.ts';
import { Crew as AnyCrew } from '../../../engine/robots/crew.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Gun } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { circleOf } from '../fight/ring.ts';
import { crowded } from '../fight/thrown.ts';
import type { Splashdown } from '../match.ts';
import { Island } from './island.ts';
import { Robot } from './robot.ts';

type Spot = { x: number; y: number; z: number };
/** Seconds ahead that robots keep out of the ring's way. */
const SOON = 20;

/** What there is to do besides fight, which the match says. */
type Wants = {
  /** The gun a robot would have in hand, of those it carries. */
  gunFor: (p: Player) => Gun;
  /** Somewhere a robot with nothing pressing would do well to go. */
  quest: (p: Player) => Spot | null;
  /**
   * How far off they notice anyone, as a share of how far they could: less while there is something better to do than
   * fight.
   */
  keen: () => number;
};

export class Crew extends AnyCrew<Player, Robot> {
  declare readonly m: Splashdown;
  declare ground: Island | null;
  readonly gunFor: Wants['gunFor'];
  readonly quest: Wants['quest'];
  readonly keen: Wants['keen'];
  constructor(m: Splashdown, rnd: () => number, { gunFor, quest, keen }: Wants) {
    super(m, rnd);
    this.gunFor = gunFor;
    this.quest = quest;
    this.keen = keen;
  }
  protected hire(p: Player) {
    return new Robot(this, p.id, p.team);
  }
  protected groundOf(guide: Guide) {
    return new Island(guide, this.m.world, this.rnd);
  }
  crowded(p: Player, x: number, z: number) {
    return crowded(x, z, this.sentriesOf(p));
  }
  /** Where the ring will be SOON, and `ahead` seconds after that. */
  ringSoon(ahead = 0) {
    return circleOf(this.m.ring, this.m.phase.left * TICK - SOON - ahead);
  }
  /** Ways keep inside where the ring will soon be where they can. */
  within() {
    return this.ringSoon();
  }
}
