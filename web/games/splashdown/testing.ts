// A match for the tests to play, with nothing but the dice they give it.
import { Splashdown } from './match.ts';
import * as R from './rules.ts';
import * as K from './fight/messages.ts';
import { type Jumper } from './drop.ts';
import { NONE } from './twists/days.ts';
import { headingOf } from './flight.ts';
import { ABOARD } from './protocol.ts';
import { TICK } from '../../shared/protocol.ts';
import { bare } from './bare.ts';

export const seeded = (n: number) => () => {
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
};
export function setup(
  settings: Partial<R.Settings> = {},
  people = 1,
  seed = 5,
  /** With everything the dice put there. */
  whole = false,
) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), twist: NONE, ...settings },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  let r = seed * 7919 + 1;
  const match = new Splashdown(ctx, () => {
    r = (r + 0x6d2b79f5) | 0;
    return seeded(r)();
  });
  const m = whole ? match : bare(match);
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, k: Partial<K.Control> = {}, id = 1) => {
    for (let i = 0; i < seconds / TICK; i++) {
      press(id, k);
      m.tick();
    }
  };
  return { m, go, press, me: m.find(1)!, body: m.find(1)!.body as Jumper };
}

/** How many places in the plane have someone in them. */
export const stands = (v: { aboard: number[] }) =>
  new Set(
    Array.from({ length: v.aboard.length / ABOARD }, (_, i) => v.aboard.slice(i * ABOARD + 1, (i + 1) * ABOARD).join()),
  ).size;
/** Until they are down, or a few minutes at the most. */
export const down = (it: ReturnType<typeof setup>, k: Partial<K.Control> = {}) => {
  for (let i = 0; i < 400 && (it.body.aboard || it.body.air); i++) it.go(0.5, k);
};
export const back = (it: ReturnType<typeof setup>) => ({
  fwd: 1,
  yaw: K.tidy({ ...K.IDLE, yaw: headingOf(it.m.flight) + Math.PI }).yaw,
});
