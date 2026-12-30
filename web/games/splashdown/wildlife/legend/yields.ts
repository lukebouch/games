// A legend that has had enough: it gives up, lets go of something worth a fight, and goes home.
import { pick } from '../../../../kit/math.ts';
import { TICK } from '../../../../shared/protocol.ts';
import { isClear, layout } from '../../drops/supply.ts';
import type { Player } from '../../fight/players.ts';
import type { Kind as Find } from '../../gear.ts';
import { chartOf } from '../../chart.ts';
import { fieldOf } from '../../toys/toy.ts';
import type { Place } from '../haunts.ts';
import { GOES, LETS, PRIZE, YIELDS } from '../legends.ts';
import { can, cellAt, route, tenths } from '../land.ts';
import { BOLT, HIDE, YIELD } from '../way.ts';
import type { Body } from './body.ts';
import { flyOff, flyingOff } from './sky.ts';

export function yields(b: Body, by: Player) {
  const now = b.host.ticks;
  b.over = true;
  b.foe = b.rushing = null;
  b.cross = 0;
  b.marks = [];
  if (b.flies) b.until = now + YIELDS;
  else b.face(YIELD, by.body, 0);
  b.begun = b.flies ? now : b.act[1];
  const to = clearing(b);
  if (to) b.prize = [tenths(to[0]), tenths(to[2]), Math.round(to[1] * 10), b.begun + LETS + PRIZE];
}
/** The nearest place with room for a fight over what it leaves. */
function clearing({ at, host: { world } }: Body): ReturnType<typeof chartOf>['clearings'][number] | null {
  let best: ReturnType<typeof chartOf>['clearings'][number] | null = null;
  let near = Infinity;
  const taken = (x: number, z: number) =>
    fieldOf(world)
      ?.near(x, z)
      ?.some(t => Math.hypot(t.x - x, t.z - z) < 4);
  for (const c of chartOf(world).clearings) {
    const [x, y, z] = c;
    const d = Math.hypot(x - at.x, z - at.z);
    if (d <= 5 || d >= near || !isClear(world, [x, y, z]) || taken(x, z)) continue;
    near = d;
    best = c;
  }
  return best;
}
/** On its way home, once everybody has seen it give up. */
export function leave(b: Body, now: number) {
  if (now < b.begun + YIELDS) return;
  const waits = b.act[0] === YIELD || (b.flies && !flyingOff(b));
  if (waits) go(b);
  else if (now > b.until) {
    b.gone = true;
    b.act = [];
  }
}
function go(b: Body) {
  if (b.k.leaves === 'runs' && run(b)) return;
  if (b.flies) flyOff(b);
  else b.set(HIDE, [], GOES * TICK);
}
/** Off as far as it can get. */
function run(b: Body): boolean {
  const {
    land: l,
    k,
    at,
    host: { rnd },
  } = b;
  let best: Place | null = null;
  let far = 9;
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 20 + rnd() * 22;
    const x = at.x + Math.cos(a) * d;
    const z = at.z + Math.sin(a) * d;
    if (d > far && can(l, k.needs, cellAt(l, x, z)) && route(l, k.needs, at.x, at.z, x, z)) {
      far = d;
      best = { x, z };
    }
  }
  return !!best && b.send(BOLT, best, 0.3);
}
/** What it let go of comes down, and is there for whoever gets to it first. */
export function drop(b: Body, now: number) {
  const { prize, k, host } = b;
  if (!prize.length || now !== prize[3]) return;
  const x = prize[0] / 10;
  const z = prize[1] / 10;
  const others = [...k.rare];
  const spots = layout([x, prize[2] / 10, z]);
  const [rare] = others.splice(Math.floor(host.rnd() * others.length), 1);
  const kinds: Find[] = [k.gold, rare, pick(others, host.rnd), 'grenades'];
  kinds.forEach((kind, i) => b.laid.push(host.lay(kind, spots[i])));
  b.herds.noise(x, z, 40);
}
