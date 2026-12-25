// The sentries on a field: putting them down, what breaks them, and which is in a ball's way.
import { mm } from '../control.ts';
import { strikes, type Sentry, type SentrySpec } from '../thrown.ts';
import type { SentryView } from './events.ts';
import { sent } from './states.ts';

type Spot = { x: number; y: number; z: number };
export type SentryRules = SentrySpec & {
  /** How many one player may have down at once, another taking the place of their oldest. */
  most: number;
  /** Hits one takes, what a grenade does to it, and at how much left it blinks. */
  hp: number;
  blast: number;
  worn: number;
  /** How far its balls stray, in radians. */
  spread: number;
};

export class Sentries {
  /** Oldest first. */
  list: Sentry[] = [];
  private readonly rules: SentryRules;
  constructor(rules: SentryRules) {
    this.rules = rules;
  }
  put(id: number, by: number, at: Spot, yaw: number) {
    const mine = this.list.filter(s => s.by === by);
    if (mine.length >= this.rules.most) this.remove(mine[0]);
    this.list.push({ id, by, ...at, yaw, aim: yaw, pitch: 0, cool: this.rules.fire, hp: this.rules.hp });
  }
  remove(sentry: Sentry) {
    this.list = this.list.filter(s => s !== sentry);
  }
  removeOf(by: number) {
    this.list = this.list.filter(s => s.by !== by);
  }
  /** One takes `n` hits. True if it had already had all it can take, and is gone. */
  dent(sentry: Sentry, n: number): boolean {
    sentry.hp -= n;
    if (sentry.hp > 0) return false;
    this.remove(sentry);
    return true;
  }
  /** The first of those that `counts` in the way of a ball going from `a` to `b` this tick, and how far along it is. */
  inWay(a: Spot, b: Spot, counts: (s: Sentry) => boolean) {
    let near = Infinity;
    let first: Sentry | null = null;
    for (const s of this.list) {
      const at = counts(s) ? strikes(s, a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z) : null;
      if (at !== null && at < near) {
        near = at;
        first = s;
      }
    }
    return first && { sentry: first, at: near };
  }
  view(): SentryView[] {
    return this.list.map(s => ({
      id: s.id,
      by: s.by,
      p: sent(s),
      yaw: mm(s.yaw),
      aim: mm(s.aim),
      pitch: mm(s.pitch),
      ...(s.hp <= this.rules.worn ? { end: 1 as const } : {}),
    }));
  }
}
