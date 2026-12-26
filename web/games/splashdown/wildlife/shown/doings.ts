// What the animals throw up as they go, and who is seen to be sent flying by one.
import type { Stage } from '../../parts.ts';
import { cellAt, type Land } from '../land.ts';
import * as S from '../sounds.ts';
import { CHARGE, WARN } from '../way.ts';
import type { Beast } from './beasts.ts';

type Spot = { x: number; y: number; z: number };
const dust = (s: Stage, { d }: Beast, n: number, wide: number, c = '#b99a6a') =>
  s.burst([d.x, d.y + 0.1, d.z], [0, 1, 0], c, n, wide, false);

/** What is heard and thrown up as one goes, `now` being how many seconds have gone by, `dt` of them since last time. */
export function stir(s: Stage, b: Beast, land: Land, now: number, dt: number) {
  const [what] = b.act;
  const { k, at } = b;
  const on = (each: number) => Math.floor(now / each) !== Math.floor((now - dt) / each);
  if (at.v > 4 && !at.off && k.temper && on(0.34)) {
    s.sound(S.hooves, at.x, at.y, at.z, what === CHARGE ? 1.5 : 0.8);
    if (at.v > 6) dust(s, b, 5, 1.1);
  }
  if (what === WARN && at.rest > 0.2 && on(0.6)) {
    dust(s, b, 7, 0.9);
    if (k.name !== 'goat') steam(s, b);
  }
  if (k.name === 'roadrunner' && at.v > 9 && on(0.12)) dust(s, b, 2, 0.8, '#e2c08a');
  wade(s, b, land);
}
/** Out of its nose as it paws the ground. */
function steam(s: Stage, { d, at, k }: Beast) {
  const [long, , tall] = k.size;
  const from = [d.x + at.dx * long * 0.55, d.y + tall * 0.4, d.z + at.dz * long * 0.55] as const;
  s.burst(from, [at.dx, 0.2, at.dz], '#ffffff', 4, 0.5, false);
}
/** Into the water, or out of it. */
function wade(s: Stage, b: Beast, land: Land) {
  const { at } = b;
  const wet = !at.off && land.water[Math.max(0, cellAt(land, at.x, at.z))] > at.y + 0.08;
  if (wet === b.wet) return;
  b.wet = wet;
  if (b.d.seen && (at.v > 2.5 || at.off)) s.splash(at.x, at.y + 0.2, at.z, Math.min(1, 0.25 + b.k.size[0] * 0.25));
}
/** Somebody one runs into is heard to be. `at` says where each of `players` is. */
export function strike(
  s: Stage,
  b: Beast,
  now: number,
  players: readonly { id: number }[],
  at: (id: number) => Spot | undefined,
) {
  if (!b.k.temper || b.at.v < 5 || now - b.struck < 1.5) return;
  const { x, y, z, dx, dz } = b.at;
  const long = b.k.size[0];
  for (const p of players) {
    const q = at(p.id);
    if (!q || Math.abs(q.y - y) >= 2) continue;
    if (Math.hypot(q.x - x - (dx * long) / 2, q.z - z - (dz * long) / 2) >= 1.5) continue;
    b.struck = now;
    s.sound(S.thump, q.x, q.y + 1, q.z, 1.4);
    s.burst([q.x, q.y + 0.6, q.z], [dx, 0.6, dz], '#fff1c9', 14, 1.6, false);
    return;
  }
}
