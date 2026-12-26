import { IDLE, apart, home, type Control, type Spot } from './physics.ts';
import type { Acorn, Squirrel } from './rules.ts';

/** This many acorns are worth taking home. */
const ENOUGH = 2;
/** Someone this near with an acorn is worth dashing into. */
const NEAR = 2.2;

const nearest = <T extends Spot>(to: Spot, list: readonly T[]) =>
  list.reduce<T | undefined>((a, b) => (!a || apart(to, b) < apart(to, a) ? b : a), undefined);

/** What a robot does this tick. Also drives for anyone whose connection is down. */
export function think(me: Squirrel, all: readonly Squirrel[], acorns: readonly Acorn[]): Control {
  if (me.carry >= ENOUGH) return runTo(me, home(me.slot));
  const loaded = all.filter(s => s.id !== me.id && s.carry > 0 && apart(me, s) < NEAR);
  const victim = me.rest ? undefined : nearest(me, loaded);
  if (victim) return runTo(me, victim, true);
  return runTo(me, nearest(me, acorns) ?? home(me.slot));
}
function runTo(me: Spot, to: Spot, dash = false): Control {
  const d = apart(me, to);
  return d < 0.1 ? IDLE : { dx: (to.x - me.x) / d, dy: (to.y - me.y) / d, dash };
}
