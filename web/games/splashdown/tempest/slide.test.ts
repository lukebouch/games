import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundAt } from '../../../engine/world.ts';
import { island } from '../island.ts';
import { Ahead } from './ahead.ts';
import { CELL, Flow } from './flow.ts';
import { hillOf } from './hill.ts';
import { SIDE, STEPS, Slide, lay } from './slide.ts';

const w = island();
const { faces } = hillOf(w);
const sum = (l: Float64Array) => l.reduce((a, b) => a + b, 0);

test('a heap on a slope runs down it and stops where it levels, with not a flake lost', () => {
  const nx = 40;
  const nz = 41;
  const bed = new Float64Array(nx * nz);
  const deep = new Float64Array(nx * nz);
  const none = new Float64Array(nx * nz);
  for (let c = 0; c < bed.length; c++) {
    const i = c % nx;
    bed[c] = Math.max(0, 16 - i) * 1.4;
    if (i > 2 && i < 7 && c > nx * 18 && c < nx * 23) deep[c] = 1.5;
  }
  const f = new Flow(nx, nz, bed, deep, none);
  const before = sum(f.deep);
  let fastest = 0;
  for (let n = 0; n < 900; n++) {
    f.step();
    fastest = Math.max(fastest, f.top);
  }
  assert.ok(Math.abs(sum(f.deep) - before) < 1e-4);
  assert.ok(fastest > 6);
  assert.ok(f.top < 0.6);
  let below = 0;
  for (let c = 0; c < f.deep.length; c++) {
    if (c % nx > 12) below += f.deep[c];
  }
  assert.ok(below > before * 0.7);
});
test('snow on the level stays where it is', () => {
  const n = 12;
  const deep = new Float64Array(n * n).fill(1);
  const f = new Flow(n, n, new Float64Array(n * n), deep, new Float64Array(n * n));
  for (let i = 0; i < 100; i++) f.step();
  assert.ok(f.deep.every(d => Math.abs(d - 1) < 1e-9));
});
test(
  'there are faces above people on the island, and what comes off each goes a good way, and has set when it says',
  { timeout: 60_000 },
  () => {
    assert.ok(faces.length >= 3);
    faces.forEach((face, n) => {
      const s = new Slide(w, n);
      const a = new Ahead(w, n);
      a.look(STEPS);
      s.reach(STEPS);
      let far = 0;
      let low = Infinity;
      for (let c = 0; c < s.flow.deep.length; c++) {
        if (s.flow.deep[c] > 0.3) {
          far = Math.max(
            far,
            Math.hypot(s.x0 + (c % SIDE) * CELL - face.x, s.z0 + Math.floor(c / SIDE) * CELL - face.z),
          );
          low = Math.min(low, s.flow.bed[c]);
        }
      }
      assert.ok(far > 40 && low < face.y - 12, `face ${n} got ${far} m`);
      // The same twice over, to the last bit, and looked at ahead it gets where it does.
      assert.deepEqual(a.s.flow.deep, s.flow.deep);
      for (let c = 0; c < s.flow.deep.length; c++) {
        if (s.flow.deep[c] > 0.3)
          assert.ok(a.reaches(s.x0 + ((c % SIDE) + 0.5) * CELL, s.z0 + (Math.floor(c / SIDE) + 0.5) * CELL) < 30);
      }
      const last = s.after(STEPS)!;
      assert.ok(last.vx.every(v => v === 0) && last.vz.every(v => v === 0));
    });
  },
);
test('what it leaves can be walked on, stands no lower than the ground, and leaves the island itself alone', () => {
  const was = w.terrain.h.slice();
  const s = new Slide(w, 0);
  const high = new Float64Array(w.terrain.h);
  s.reach(STEPS);
  lay(w, s, s.after(STEPS)!, high);
  let more = 0;
  for (let c = 0; c < high.length; c++) {
    assert.ok(high[c] >= w.terrain.h[c]);
    if (high[c] > w.terrain.h[c]) more++;
  }
  assert.ok(more > 800);
  assert.deepEqual(w.terrain.h, was);
  const c = high.findIndex((h, i) => h > w.terrain.h[i] + 0.9);
  const x = (c % w.w) - w.w / 2 + 0.5;
  const z = Math.floor(c / w.w) - w.d / 2 + 0.5;
  assert.equal(groundAt({ ...w, high }, x, z), high[c]);
});
