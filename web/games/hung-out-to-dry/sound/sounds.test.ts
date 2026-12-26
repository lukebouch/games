import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as foley from './foley.ts';
import { FAR, Handful, Run, carried, doppler, gap, side } from './hearing.ts';
import { RATE } from './tape.ts';
import { scaleTone, type Cue } from '../../../shared/music.ts';
import '../music.ts';

const most = (d: Float32Array, from = 0, to = d.length) => {
  let m = 0;
  for (let i = from; i < to; i++) m = Math.max(m, Math.abs(d[i]));
  return m;
};
/** How much of a pitch is in it. */
const has = (d: Float32Array, hz: number) => {
  let a = 0;
  let b = 0;
  for (let i = 0; i < d.length; i++) {
    const p = (2 * Math.PI * hz * i) / RATE;
    a += d[i] * Math.cos(p);
    b += d[i] * Math.sin(p);
  }
  return Math.hypot(a, b);
};

for (const [name, make] of Object.entries(foley.ALL))
  test(`${name}: heard, not clipped, and over by its end`, () => {
    for (let seed = 1; seed < 6; seed++) {
      const d = make(seed);
      const m = most(d);
      assert.ok(d.every(Number.isFinite), `${seed}`);
      assert.ok(m > 0.15 && m < 0.99, `${seed}: ${m}`);
      assert.ok(most(d, d.length - 64) < 0.03, `${seed}: ends at ${most(d, d.length - 64)}`);
    }
  });
test('the tuned ones are the note they are taken for', () => {
  for (const make of [
    foley.bar,
    foley.harp,
    foley.chime,
    foley.reeds,
    foley.bell,
    foley.handbell,
    foley.tock,
    foley.band,
    foley.rim,
  ]) {
    const d = make(1);
    for (const off of [-1, -0.5, 0.5, 1])
      assert.ok(has(d, foley.TUNED) > has(d, foley.TUNED * 2 ** (off / 12)), `${off}`);
  }
});
test('what goes round and round has no click where it comes round', () => {
  for (const d of [...foley.engine(), ...foley.air(), foley.flaps()]) {
    let step = 0;
    for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]));
    assert.ok(Math.abs(d[0] - d[d.length - 1]) <= step * 0.6, `${Math.abs(d[0] - d[d.length - 1])} of ${step}`);
  }
});
test('a run off a line goes up the scale of the song, and one on its own starts again', () => {
  const cue: Cue = { mode: 'breeze', seed: 0, start: 0, from: 0 };
  const run = new Run();
  const at = (t: number) => {
    const hz = run.next(i => 440 * 2 ** ((scaleTone(cue, t, i) + 24 - 69) / 12), t, 0);
    return Math.round(69 + 12 * Math.log2(hz / 440));
  };
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => at(0.1 + i * 0.15)),
    [67, 69, 71, 72, 74],
  );
  assert.equal(at(40.1), 67);
  // Over a change of chord it still only goes up.
  const over = [0, 1, 2, 3, 4, 5].map(i => at(59.7 + i * 0.12));
  assert.ok(
    over.every((n, i) => !i || n > over[i - 1]),
    `${over}`,
  );
});
test('what is caught all at once is heard one after another, and not for long', () => {
  const h = new Handful();
  const at = (t: number) => {
    const o = h.next(t);
    return o && [o.i, +o.wait.toFixed(2)];
  };
  assert.deepEqual(
    Array.from({ length: 9 }, () => at(10)),
    [[0, 0], [1, 0.07], [2, 0.14], [3, 0.21], [4, 0.28], [5, 0.35], null, null, null],
  );
  // One more, a little later, still goes after those. Later than that it is on its own.
  assert.deepEqual(at(10.4), [6, 0.02]);
  assert.deepEqual(at(12), [0, 0]);
});
test('other engines fade with distance, and drop as they go by', () => {
  assert.ok(carried(5) > 0.9 && carried(24) < 0.55 && carried(100) < 0.08 && carried(FAR) === 0 && carried(400) === 0);
  assert.ok(doppler(40) > 1.1 && doppler(0) === 1 && doppler(-40) < 0.91);
  assert.ok(side({ x: 0, z: 0, yaw: 0 }, 50, 0, 50) === 1 && side({ x: 0, z: 0, yaw: 0 }, 0, -50, 50) === 0);
  assert.ok(doppler(9999) <= 1.5 && doppler(-9999) >= 0.68);
});
test('how near anything is, from outside it, over it and inside it', () => {
  const all = [
    { x: 0, y: 40, z: 160, w: 200, h: 2, d: 6 },
    { x: 300, y: 10, z: 0, w: 4, h: 20, d: 4 },
  ];
  assert.deepEqual(
    [
      gap({ x: 0, y: 30, z: 160 }, all),
      gap({ x: 0, y: 40, z: 157 }, all),
      gap({ x: 305, y: 24, z: 0 }, all),
      gap({ x: 0, y: 0, z: 0 }, []),
    ],
    [9, 0, 5, Infinity],
  );
});
