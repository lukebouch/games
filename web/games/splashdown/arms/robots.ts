// What robots make of what they have to throw or set down.
import { IDLE, type Control } from '../../../engine/control.ts';
import { ticks } from '../../../engine/numbers.ts';
import { eyeOf } from '../../../engine/body.ts';
import { sees } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import type { Thing } from '../gear.ts';
import { jumper, type Host } from '../parts.ts';
import type { Out } from './out.ts';
import { THINGS } from './rules.ts';

/** Ticks between a robot's uses, and how long paint that came close is on its mind. */
const AGAIN = ticks(12);
const SCARED = ticks(1.5);
/** How far off a foe is thought of at all, in metres. */
const MIND = 45;

export class Robots {
  private readonly host: Host;
  private readonly out: Out;
  /** Throws or sets down one of a kind they have. False if there is no room for it. */
  private readonly use: (p: Player, k: Control, kind: Thing) => boolean;
  /** When paint last came close, and when each may use something again. */
  private readonly scared = new Map<number, number>();
  private readonly ready = new Map<number, number>();
  constructor(host: Host, out: Out, use: (p: Player, k: Control, kind: Thing) => boolean) {
    this.host = host;
    this.out = out;
    this.use = use;
  }
  /** Whether that is on the other side from them. */
  private against(p: Player, by: number) {
    return against(this.host, p, by);
  }
  painted(by: number, [x, y, z]: readonly number[]) {
    for (const p of this.host.players) {
      if (!isRobot(p.id) || !jumper(p).things || !this.against(p, by)) continue;
      if (Math.hypot(p.body.x - x, p.body.y + 1 - y, p.body.z - z) < 4) this.scared.set(p.id, this.host.ticks);
    }
  }
  tick() {
    const { players, ticks: now } = this.host;
    for (const p of players) {
      if ((now + p.id) % 12 === 0 && p.alive && isRobot(p.id) && jumper(p).things) this.think(p);
    }
  }
  /**
   * A robot in a fight uses what it has by what that is good for: smoke or a tent once it is shot at from afar, a duck
   * off to one side, and a sprinkler up close.
   */
  private think(p: Player) {
    const { host } = this;
    const b = jumper(p);
    const m = p.weapon;
    const hot = host.ticks - (this.scared.get(p.id) ?? -Infinity) < SCARED;
    const fights = hot || m.cool || m.reload;
    if (p.busy || !b.ground || !fights || (this.ready.get(p.id) ?? 0) > host.ticks) return;
    const foe = this.nearest(p);
    if (!foe) return;
    const d = Math.hypot(foe.body.x - b.x, foe.body.z - b.z);
    const kind = THINGS.find(k => b.things?.[k] && suits(k, d, hot));
    if (!kind) return;
    // Thrown so that it comes down that far off.
    const reach = kind === 'duck' ? 9 : Math.min(8, d / 2);
    const aside = kind === 'duck' ? (host.rnd() < 0.5 ? -0.8 : 0.8) : 0;
    const yaw = Math.atan2(b.x - foe.body.x, b.z - foe.body.z) + aside;
    const pitch = Math.asin(Math.min(1, (reach * 16) / 289)) / 2 - 0.15;
    if (!this.use(p, { ...IDLE, yaw, pitch }, kind)) return;
    this.ready.set(p.id, host.ticks + AGAIN);
    m.cool = Math.max(m.cool, ticks(0.4));
  }
  /** The nearest foe it can see. */
  private nearest(p: Player): Player | null {
    const { world, players } = this.host;
    const b = p.body;
    const eye = eyeOf(b);
    let foe: Player | null = null;
    let least = MIND;
    for (const o of players) {
      const d = Math.hypot(o.body.x - b.x, o.body.z - b.z);
      if (!o.alive || d >= least || !this.against(p, o.id)) continue;
      const { x, y, z } = o.body;
      if (!sees(world, b.x, eye, b.z, x, y + 1.2, z) || this.out.veils(b.x, eye, b.z, x, y + 1.2, z)) continue;
      least = d;
      foe = o;
    }
    return foe;
  }
}
/** Whether a kind is any good against somebody `d` metres off. `hot` if it is being shot at. */
function suits(kind: Thing, d: number, hot: boolean) {
  if (kind === 'sprinkler') return d < 11;
  return kind === 'duck' ? d > 12 : hot && d > 9;
}
/** Whether somebody is on the other side from them. */
export const against = (host: Host, p: Player, by: number) =>
  by !== p.id && !(host.teams && host.find(by)?.team === p.team);
