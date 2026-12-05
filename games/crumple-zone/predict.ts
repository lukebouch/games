// Runs every car ahead of the server on our own controls and what the others were last seen doing, to hide lag.
import * as P from './physics.ts';
import type { Arena } from './arenas.ts';
import type { Bale, Control, Driven } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle } from '../../kit/math.ts';
import { Ahead } from '../../kit/net/ahead.ts';

/** `world` is the arena, the rules as they are now, and the bales as last seen: copied every tick, so knocking them about here is harmless. */
export const predict = (me: number, world: () => { arena: Arena; rules: P.Rules; bales: Bale[] }) => new Ahead<Driven, Control, P.Hit, 'x' | 'y' | 'z' | 'h'>({
  step(cars, mine) {
    const { arena, rules, bales } = world(), by = new Map(cars.map(c => [c.id, c.k]));
    return P.step(arena, cars, bales.map(b => ({ ...b })), id => (id === me ? mine : by.get(id) ?? P.IDLE), rules, TICK);
  },
  smooth: { axes: ['x', 'y', 'z', 'h'], angles: ['h'], angle: (off, was, now) => off + angle(was - now), jump: 6, rate: 10 },
  shown: c => c.on,
});
