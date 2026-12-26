// What the tests of a night share.
import assert from 'node:assert/strict';
import { NO_INPUT, defaults, type Input, type Settings } from './rules.ts';
import { NightMatch, nightShift } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

/** The first museum, everyone taking turns to guard. */
export const OPEN = { map: 0, guard: 0 };
let seed = 0; // a different night every time
/** A night that has begun, with hands on everyone in it. */
export function setup(n: number, change: Partial<Settings> = {}) {
  const t = testMatch(nightShift, n, { ...defaults(), ...OPEN, ...change }, { seed: ++seed });
  const { m: night, people } = t;
  assert.ok(t.until(() => night.phase.is('play')));
  const m = night.museum;
  const g = night.guard;
  let seq = 0;
  const go = (id: number, i: Partial<Input>, ticks = 1) => {
    for (let k = 0; k < ticks; k++) {
      t.input(id, { ...NO_INPUT, seq: ++seq, ...i });
      t.tick();
    }
  };
  const tap = (id: number, i: Partial<Input>) => {
    go(id, i);
    go(id, {});
  };
  /** Everyone far from anything that matters, with the guard facing a corner. */
  const park = () => {
    Object.assign(g, { x: m.W / 2, y: 1.5, aim: -Math.PI / 2 });
  };
  const beside = (p: { x: number; y: number }) =>
    [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([x, y]) => ({ x: p.x + x * 0.82, y: p.y + y * 0.82, side: { x, y } }))
      .find(
        q =>
          !m.solid(Math.floor(q.x), Math.floor(q.y)) &&
          !m.solid(Math.floor(p.x + q.side.x), Math.floor(p.y + q.side.y)),
      )!;
  /** Puts a thief up on an empty plinth, by way of the controls. */
  const pose = (t: NightMatch['thieves'][0]) => {
    const plinth = night.statues.findIndex((s, i) => s < 0 && night.poseOn(i) < 0);
    const at = beside(m.plinths[plinth]);
    Object.assign(t, { x: at.x, y: at.y, poseCool: 0 });
    tap(t.id, { b: true });
    assert.equal(t.plinth, plinth);
    return plinth;
  };
  const catchUp = (t: NightMatch['thieves'][0]) => {
    Object.assign(t, m.post, { safe: 0 });
    Object.assign(g, { x: m.post.x, y: m.post.y, cool: 0, stun: 0 });
    go(g.id, {});
    go(g.id, { a: true });
    go(g.id, {});
  };
  return { t, night, people, m, g, ts: night.thieves, go, tap, park, beside, pose, catchUp, run: t.run };
}
/** Puts the guard where a spot is `d` away and in plain sight, looking at it or straight away from it. */
export function stand(
  g: NightMatch['guard'],
  m: NightMatch['museum'],
  p: { x: number; y: number },
  d: number,
  look: boolean,
) {
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const at = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
    if (m.solid(Math.floor(at.x), Math.floor(at.y)) || !m.clear(at, p)) continue;
    Object.assign(g, at, { aim: a + (look ? Math.PI : 0) });
    return;
  }
  assert.fail('nowhere to stand');
}
