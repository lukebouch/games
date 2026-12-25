// The paintballs, rockets, grenades and sentries of a match. How they fly and what they hit is the engine's
// (engine/match/barrage.ts); this is what only holds here.
import { Barrage as AnyBarrage, type Flying as AnyFlying } from '../../engine/match/barrage.ts';
import type { Sentry } from '../../engine/thrown.ts';
import { crowded, GRENADES, SENTRIES } from './gear.ts';
import type { PaintballMatch } from './match.ts';
import { shot } from './physics.ts';
import { REWIND, type Player } from './players.ts';
import {
  ASSIST_NEAR,
  RIFLE,
  ROCKET_BLAST,
  ROCKET_MARKS,
  RPG,
  SENTRY_BLAST,
  SENTRY_HP,
  SENTRY_MOST,
  SENTRY_SPREAD,
  SENTRY_WORN,
  USE_TICKS,
  type Gun,
} from './rules.ts';

export type Flying = AnyFlying<Gun>;
const ROCKET = { reach: ROCKET_BLAST, marks: ROCKET_MARKS };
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

export class Barrage extends AnyBarrage<Player, Gun> {
  declare protected readonly m: PaintballMatch;
  constructor(m: PaintballMatch) {
    super(m, RULES);
  }
  protected blastOf(gun: Gun) {
    return gun === RPG ? ROCKET : undefined;
  }
  protected calledAs(gun: Gun) {
    return gun === RPG ? { rocket: 1 as const } : {};
  }
  protected sentryBall({ aim, pitch, id }: Sentry, { x, y, z }: { x: number; y: number; z: number }) {
    return { ball: shot(x, y, z, aim, pitch, id, this.m.ticks, RIFLE, SENTRY_SPREAD), gun: RIFLE } as const;
  }
  protected crowded(p: Player, x: number, z: number, mine: readonly Sentry[]) {
    return !!crowded(this.m.world, p.team, x, z, mine);
  }
  /** In Explore everyone is on everyone's side. */
  protected override against(p: Player, owner: number) {
    return !this.m.exploring && super.against(p, owner);
  }
}
