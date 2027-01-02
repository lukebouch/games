// The water in the air, the balloons and the sentries of a match. How they fly and what they hit is the engine's
// (engine/match/barrage.ts); this is what only holds here, most of it to do with the island's parts.
import { Barrage as AnyBarrage, type Flying as AnyFlying } from '../../engine/match/barrage.ts';
import type { Paint } from '../../engine/match/events.ts';
import { sent } from '../../engine/match/states.ts';
import type { Sentry } from '../../engine/thrown.ts';
import type { Odd } from './arms/guns.ts';
import { shot } from './fight/guns.ts';
import {
  isOdd,
  PRESSED_NEAR,
  RIFLE,
  RPG,
  SENTRY_BLAST,
  SENTRY_HP,
  SENTRY_MOST,
  SENTRY_SPREAD,
  SENTRY_WORN,
  specOf,
  USE_TICKS,
  type Gun,
  type GunSpec,
} from './fight/numbers.ts';
import { ago, paintOf, REWIND, type Player } from './fight/players.ts';
import { crowded, GRENADES, SENTRIES } from './fight/thrown.ts';
import type { Splashdown } from './match.ts';
import type { Part, Spot } from './parts.ts';
import { broughtOn } from './railway/step.ts';

type Flying = AnyFlying<Gun, GunSpec>;
const RULES = {
  rewind: REWIND,
  near: PRESSED_NEAR,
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

export class Barrage extends AnyBarrage<Player, Gun, Odd, GunSpec> {
  declare protected readonly m: Splashdown;
  constructor(m: Splashdown) {
    super(m, RULES);
  }
  protected override colourOf(p: Player) {
    return paintOf(this.m.teams, p);
  }
  protected blastOf(gun: Gun) {
    return specOf(gun).blast;
  }
  protected calledAs(gun: Gun) {
    if (gun === RPG) return { rocket: 1 as const };
    return isOdd(gun) ? { gun } : {};
  }
  protected override leaves({ as, view }: Flying) {
    return as?.leaves ? (view.gun as Odd) : undefined;
  }
  protected sentryBall({ aim, pitch, id }: Sentry, { x, y, z }: Spot) {
    return { ball: shot(x, y, z, aim, pitch, id, this.m.ticks, RIFLE, SENTRY_SPREAD), gun: RIFLE } as const;
  }
  protected crowded(_p: Player, x: number, z: number, mine: readonly Sentry[]) {
    return crowded(x, z, mine);
  }
  protected override hidden(eye: Spot, owner: Player, p: Player) {
    const { x, y, z } = p.body;
    return this.m.hides(p, owner) || this.m.veils(eye.x, eye.y, eye.z, x, y + 1, z);
  }
  /** What carries them is drawn nearer to now than people on foot. */
  protected override shown(by: number, p: Player, back: number) {
    const { land, ticks } = this.m;
    return broughtOn(land, this.m.find(by)?.body, p.body, ago(p, back)!, ticks, back);
  }
  /** Whether the first part in a ball's way this tick stops it before it gets to `isOnSomeone`. */
  protected override stopped(b: Flying, a: Spot, by: Player | undefined, isOnSomeone: boolean) {
    const way = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    for (const q of this.m.having('graze')) q.graze(a.x, a.y, a.z, way.x, way.y, way.z);
    const met = this.firstIn(a, way);
    if (!met || isOnSomeone) return false;
    const at = { x: a.x + way.x * met.at, y: a.y + way.y * met.at, z: a.z + way.z * met.at };
    if (this.blastOf(b.view.gun)) this.goOff(b, at);
    else {
      this.clang(b, at, { x: b.vx, y: b.vy, z: b.vz });
      if (by) met.part.hit?.(by, sent(at));
    }
    return true;
  }
  private firstIn(a: Spot, way: Spot) {
    let first: { part: Part; at: number } | null = null;
    for (const part of this.m.having('blocks')) {
      const at = part.blocks(a.x, a.y, a.z, way.x, way.y, way.z);
      if (at !== null && (!first || at < first.at)) first = { part, at };
    }
    return first;
  }
  protected override burst(p: Player, n: Spot, how: Parameters<AnyBarrage<Player, Gun, Odd, GunSpec>['burst']>[2]) {
    super.burst(p, n, how);
    for (const q of this.m.having('boom')) q.boom(p, sent(n), how.reach);
  }
  override mark(paint: Paint<Odd>, quiet = false) {
    for (const q of this.m.having('painted')) q.painted(paint.by, paint.at, paint.n);
    super.mark(paint, quiet);
  }
  /**
   * Water has got to the marks where `wet` says, which come off, and to the sentries where `rough` does, which break.
   */
  wash(wet: (x: number, y: number, z: number) => boolean, rough: (x: number, y: number, z: number) => boolean) {
    this.marks.wash(wet);
    for (const s of this.sentries.list) if (rough(s.x, s.y, s.z)) this.dent(s, s.by, s.hp);
  }
  /** Fires a ball of a gun's from somewhere they aren't, which soaks whoever it meets as theirs. */
  squirt(by: Player, { x, y, z }: Spot, { yaw, pitch }: { yaw: number; pitch: number }, gun: Gun) {
    const ball = shot(x, y, z, yaw, pitch, by.id, this.m.ticks, gun);
    this.balls.push(...this.fired(by, ball, 0, gun, true));
  }
}
