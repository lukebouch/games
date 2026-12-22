// The server's side of treasure: chests to open, and what lies where only a swimmer or a climber gets to.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../paintball/rules.ts';
import * as K from '../../paintball/protocol.ts';
import { GUN_OF, KINDS } from '../gear.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { hoard, isAt, isGilded, isUnder, marksOf, sink, spotsFor } from './hoard.ts';
import type { Player } from '../../paintball/match.ts';
import type { Kind } from '../gear.ts';
import type { Day } from '../twists/days.ts';
import type { Spot } from '../parts.ts';

export type Told = {
  /** For each of the world's `chest` marks, in order: 1 once it is open. */
  chests: number[];
  /** What is on its way out of chests just opened, hoard.ts HOP numbers each: the chest, one more than its place in KINDS, and where it will lie. */
  hops: number[];
  /** For each of the world's `loot` marks, in order, as in View.loot. */
  sunk: number[];
};
/** Seconds from a chest opening until what was in it has come to rest, when it can be picked up. The browser fits the lid and the leap into it. */
export const EMPTIED = 1.7;
/** How near its sides someone comes to open it by walking into it, how near for G, and how near for robots, who only pass by. In metres. */
const TOUCH = 0.35, GRASP = 1.3, PASSING = 1.6;
type Hop = { at: number; chest: number; things: { kind: Kind; to: Spot }[] };

export const chests = (host: Host, day: Day): Part => {
  const { world, rnd } = host, all = marksOf(world, 'chest'), places = marksOf(world, 'loot'), pos = places.map(m => [m.x, m.y, m.z] as const), open = all.map(() => 0);
  /** On a day that is particular about guns, so is all of this. */
  const today = (k: Kind) => day.swap && GUN_OF[k] !== undefined ? day.swap(k, rnd) : k, sunk = sink(world, rnd).map(n => 1 + KINDS.indexOf(today(KINDS[n - 1])));
  let hops: Hop[] = [], openView = [...open], sunkView = [...sunk];
  /** Opens it, if it isn't open and, for a gilded one, they have a key, which it keeps. */
  function lift(i: number, p: Player) {
    const c = all[i], b = jumper(p);
    if (open[i] || isGilded(c) && !b.key) return false;
    if (isGilded(c)) delete b.key;
    open[i] = 1; openView = [...open];
    host.did(p, 'chest', i);
    const kinds = hoard(isGilded(c), isUnder(world, c), rnd).map(today), to = spotsFor(world, c, kinds.length, { x: b.x, y: b.y, z: b.z });
    hops = [...hops, { at: host.ticks + ticks(EMPTIED), chest: i, things: kinds.map((kind, n) => ({ kind, to: to[n] })) }];
    return true;
  }
  const busy = (p: Player) => { const b = jumper(p); return !p.alive || !!(b.aboard || b.air || b.drive || b.seat || b.rail); };
  return {
    is: 'chest',
    press: p => !busy(p) && all.some((c, i) => !open[i] && isAt(world, c, p.body, GRASP) && lift(i, p)),
    reach: p => (!busy(p) && all.find((c, i) => !open[i] && (!isGilded(c) || jumper(p).key) && isAt(world, c, p.body, GRASP))) || null,
    tick() {
      for (const h of hops) if (host.ticks >= h.at) for (const { kind, to } of h.things) host.lay(kind, [to.x, to.y, to.z]);
      if (hops.some(h => host.ticks >= h.at)) hops = hops.filter(h => host.ticks < h.at);
      if (host.ticks % 3) return;
      for (const p of host.players) if (!busy(p)) for (let i = 0; i < all.length; i++) if (!open[i] && isAt(world, all[i], p.body, isRobot(p.id) ? PASSING : TOUCH)) lift(i, p);
    },
    *lies(x?: number, _y?: number, z?: number, r?: number) {
      for (let i = 0; i < sunk.length; i++) if (sunk[i]) {
        const p = pos[i];
        if (r !== undefined && (Math.abs(p[0] - x!) > r || Math.abs(p[2] - z!) > r)) continue;
        yield { kind: KINDS[sunk[i] - 1], p, far: true, take: () => { sunk[i] = 0; sunkView = [...sunk]; } };
      }
    },
    view: () => ({ chests: openView, hops: hops.length ? hops.flatMap(h => h.things.flatMap(({ kind, to }) => [h.chest, 1 + KINDS.indexOf(kind), K.mm(to.x), K.mm(to.y), K.mm(to.z)])) : [], sunk: sunkView }),
  };
};
