// The paintballs, grenades and sentries of a match. How they fly and what they hit is the engine's
// (engine/match/barrage.ts); this is what only holds here.
import { Barrage as AnyBarrage, type Flying as AnyFlying } from '../../engine/match/barrage.ts';
import type { Vec } from '../../engine/control.ts';
import type { Blow } from '../../engine/match/barrage.ts';
import { ago } from '../../engine/match/fighters.ts';
import { sent } from '../../engine/match/states.ts';
import type { Sentry } from '../../engine/thrown.ts';
import { streak, touches } from './brush.ts';
import { crowded, GRENADES, SENTRIES } from './gear.ts';
import type { PaintballMatch } from './match.ts';
import { shot } from './physics.ts';
import type { Control } from './protocol.ts';
import { REWIND, type Player } from './players.ts';
import {
  ASSIST_NEAR,
  RIFLE,
  SENTRY_BLAST,
  SENTRY_BRUSH,
  SENTRY_HP,
  SENTRY_MOST,
  SENTRY_SPREAD,
  SENTRY_WORN,
  USE_TICKS,
  type Shooter,
} from './rules.ts';

export type Flying = AnyFlying<Shooter>;
/** What hits someone, which may be a `brush`. */
export type Hit = Blow<Shooter> & { brush?: boolean };
/** Whom a swipe got to, and where. */
export type Slap = { blow: Hit; on: Player; at: Vec; n: Vec };
const RULES = {
  rewind: REWIND,
  near: ASSIST_NEAR,
  uses: USE_TICKS,
  nade: GRENADES,
  sentry: {
    ...SENTRIES,
    most: SENTRY_MOST,
    hp: SENTRY_HP,
    blast: SENTRY_BLAST,
    worn: SENTRY_WORN,
    spread: SENTRY_SPREAD,
  },
};

export class Barrage extends AnyBarrage<Player, Shooter> {
  declare protected readonly m: PaintballMatch;
  constructor(m: PaintballMatch) {
    super(m, RULES);
  }
  /** Only grenades go off. */
  protected blastOf() {
    return undefined;
  }
  protected calledAs() {
    return {};
  }
  protected sentryBall({ aim, pitch, id }: Sentry, { x, y, z }: { x: number; y: number; z: number }) {
    return { ball: shot(x, y, z, aim, pitch, id, this.m.ticks, RIFLE, SENTRY_SPREAD), gun: RIFLE } as const;
  }
  protected crowded(p: Player, x: number, z: number, mine: readonly Sentry[]) {
    return !!crowded(this.m.world, p.team, x, z, mine);
  }
  /**
   * A swipe of `p`'s lands: a streak on whatever is in front of them, and whoever is nearest, who is given back to be
   * struck, or failing that a sentry. Others are where `p` saw them.
   */
  swipe(p: Player, k: Control): Slap | null {
    const { m } = this;
    const { body } = p;
    const rewind = Math.round(p.rewind);
    const from = { x: body.x, y: body.y, z: body.z };
    const met = m.players
      .filter(o => o.alive && o !== p && !(m.teams && o.team === p.team))
      .flatMap(on => {
        const touch = touches(m.world, body, k, ago(on, rewind) ?? on.body);
        return touch ? [{ on, ...touch }] : [];
      })
      .sort((a, b) => a.d - b.d)[0];
    this.smear(p, k, !!met);
    if (!met) {
      this.batter(p, k);
      return null;
    }
    const blow = { b: ++this.ballId, by: p.id, team: p.team, rewind, from, brush: true };
    return { blow, on: met.on, at: sent(met.at), n: sent(met.n) };
  }
  /** The streak it leaves on the field, which makes a noise of its own unless it is `quiet`. */
  private smear(p: Player, k: Control, quiet: boolean) {
    const { x, y, z } = p.body;
    streak(this.m.world, p.body, k).forEach((hit, i) => {
      const at = sent(hit);
      const n = sent({ x: hit.nx, y: hit.ny, z: hit.nz });
      this.mark({ b: ++this.ballId, by: p.id, c: this.colourOf(p), at, n }, quiet || i > 0);
      if (!i) this.m.crew?.paint(at, p, { x, y, z });
    });
  }
  private batter(p: Player, k: Control) {
    for (const s of this.sentries.list) {
      const touch = this.against(p, s.by) && touches(this.m.world, p.body, k, { ...s, crouch: true });
      if (!touch) continue;
      this.m.say({ e: 'ding', b: ++this.ballId, by: p.id, at: sent(touch.at), n: sent(touch.n) });
      this.dent(s, p.id, SENTRY_BRUSH);
      return;
    }
  }
  /** In Explore everyone is on everyone's side. */
  protected override against(p: Player, owner: number) {
    return !this.m.exploring && super.against(p, owner);
  }
}
