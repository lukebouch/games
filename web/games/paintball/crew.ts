// Every robot in a match, and what they share. Who hears what and finding ways are the engine's (engine/robots/crew.ts);
// each side's raid is dealt in raid.ts.
import type { Guide } from '../../engine/nav.ts';
import { Crew as AnyCrew } from '../../engine/robots/crew.ts';
import { apart } from '../../engine/robots/spots.ts';
import { TICK } from '../../shared/protocol.ts';
import { Field } from './field.ts';
import { crowded } from './gear.ts';
import type { PaintballMatch, Player } from './match.ts';
import { Orders } from './orders.ts';
import { Raids, type Role } from './raid.ts';
import { radiusOf } from './ring.ts';
import { Robot } from './robot.ts';
import { SNIPER, type Gun } from './rules.ts';

/** Seconds ahead that robots keep out of the ring's way. */
const SOON = 20;

export class Crew extends AnyCrew<Player, Robot> {
  declare readonly m: PaintballMatch;
  declare ground: Field | null;
  /** The gun each robot takes, whatever its temper, for sim.ts to compare guns fairly. Real matches leave it unset. */
  arms: ((p: Player) => Gun) | null = null;
  /** What people have told their side's robots to do. */
  readonly orders = new Orders();
  private readonly raids: Raids;
  constructor(m: PaintballMatch, rnd: () => number) {
    super(m, rnd);
    this.raids = new Raids(m, o => !!this.orders.current(this, o));
  }
  protected hire(p: Player) {
    return new Robot(this, p.id, p.team);
  }
  protected groundOf(guide: Guide) {
    return new Field(guide, this.m, this.rnd);
  }
  /** The nearest closes in, where there is nothing else to be at. It goes only by where the caller noticed them. */
  protected override hunter(near: readonly Player[], { body }: Player) {
    if (this.m.onHill || this.m.flags) return undefined;
    const free = near.filter(o => o.weapon.gun !== SNIPER);
    return free.sort((a, b) => apart(a.body, body) - apart(b.body, body))[0];
  }
  crowded(p: Player, x: number, z: number) {
    return !!crowded(this.m.world, p.team, x, z, this.sentriesOf(p));
  }
  /** A robot's part in its side's raid, or null if it may do as it likes. */
  role(p: Player): Role | null {
    return this.raids.role(p);
  }
  /** In Elimination, how far out it is still safe `ahead` seconds after SOON. */
  safeOut(ahead = 0) {
    return radiusOf(this.m.ring!, this.m.phase.left * TICK - SOON - ahead);
  }
  /** In Elimination, ways keep inside where the ring will soon be where they can. */
  within() {
    const { ring } = this.m;
    return ring && { x: ring.x, z: ring.z, r: this.safeOut() };
  }
  protected override learn() {
    if (!super.learn()) return false;
    this.ground!.learnRing();
    return true;
  }
}
