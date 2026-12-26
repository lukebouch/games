import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { island } from '../island.ts';
import { bedOf } from './bed.ts';
import { CELL, FASTEST, STEP, Water } from './water.ts';
import { STEPS, Surge } from './wave.ts';
import { forget, runOf, tideAt } from './tide.ts';

/** Numbers that look random and are the same every time. */
function* noise(n: number) {
  for (;;) {
    n = (Math.imul(n ^ (n >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    yield ((n ^ (n >>> 13)) >>> 0) / 2 ** 32;
  }
}
/** Hills and hollows from -8 to 6 m, in a walled tank. */
function tank(nx = 40, nz = 30, seed = 1) {
  const r = noise(seed);
  const high = Float64Array.from({ length: nx * nz }, () => r.next().value! * 14 - 8);
  return new Water(nx, nz, high, new Float64Array(nx * nz).fill(0.004), false);
}
const fill = (w: Water, level: (i: number, k: number) => number) => {
  for (let c = 0; c < w.deep.length; c++) w.deep[c] = Math.max(0, level(c % w.nx, Math.floor(c / w.nx)) - w.bed[c]);
};
const all = (w: Water) => w.deep.reduce((a, d) => a + d, 0);
const print = (w: Water) =>
  createHash('sha256')
    .update(new Uint8Array(w.deep.buffer))
    .update(new Uint8Array(w.east.slice().buffer))
    .update(new Uint8Array(w.south.slice().buffer))
    .digest('hex');

test('A lake at rest stays at rest, islands and all', () => {
  const w = tank();
  fill(w, () => 0);
  const was = w.deep.slice();
  for (let n = 0; n < 600; n++) w.step();
  assert(w.deep.every((d, c) => Math.abs(d - was[c]) < 1e-9));
  assert(w.east.every(v => Math.abs(v) < 1e-9) && w.south.every(v => Math.abs(v) < 1e-9));
});

test('Its first step can be done a little at a time, like any other, and comes out the same', () => {
  const at = () => {
    const w = tank();
    fill(w, i => (i < 20 ? 7 : -2));
    return w;
  };
  const whole = at();
  const bits = at();
  let goes = 1;
  while (!bits.ahead(0.25)) goes++;
  assert.ok(goes >= 3, `${goes} goes`);
  whole.step();
  bits.step();
  assert.equal(print(bits), print(whole));
});

test('No water is made or lost, and none of it runs away with itself', () => {
  for (const seed of [1, 2, 3]) {
    const w = tank(40, 30, seed);
    // Half the tank stands nine metres above the other.
    fill(w, i => (i < 20 ? 7 : -2));
    const was = all(w);
    for (let n = 0; n < 1500; n++) {
      w.step();
      assert(w.deep.every(d => d >= 0 && d < 16));
      assert(w.east.every(v => Math.abs(v) <= FASTEST));
    }
    assert(Math.abs(all(w) / was - 1) < 1e-10);
    // However jagged the ground, it calms down.
    let run = 0;
    for (let k = 0; k < w.nz; k++) {
      for (let i = 0; i < w.nx; i++) run += w.deep[k * w.nx + i] * w.east[k * (w.nx + 1) + i] ** 2;
    }
    assert(run / was < 0.5);
  }
});

test('Dry land stays dry until water reaches it, and behind a wall it never does', () => {
  const nx = 60;
  const high = new Float64Array(nx).fill(0);
  high[40] = 20;
  const w = new Water(nx, 1, high, new Float64Array(nx).fill(0.004), false);
  for (let i = 0; i < 10; i++) w.deep[i] = 3;
  const first = new Array<number>(nx).fill(Infinity);
  for (let n = 0; n < 900; n++) {
    w.step();
    for (let i = 0; i < nx; i++) {
      if (w.deep[i] > 0.01 && first[i] === Infinity) first[i] = n * STEP;
    }
  }
  // Farther is later.
  for (let i = 11; i < 40; i++) assert(first[i] >= first[i - 1]);
  assert(first[30] > 8 && first[30] < 60);
  assert(w.deep.slice(40).every(d => d === 0));
});

test('A low swell goes as fast as it should for the depth, and grows as it shoals', () => {
  const nx = 300;
  const high = Float64Array.from({ length: nx }, (_, i) => (i < 150 ? -20 : -20 + Math.min(1, (i - 150) / 60) * 16));
  const w = new Water(nx, 1, high, new Float64Array(nx), false);
  const crest = () => {
    let at = 0;
    for (let i = 1; i < nx; i++) {
      if (high[i] + w.deep[i] > high[at] + w.deep[at]) at = i;
    }
    return { at, up: high[at] + w.deep[at] };
  };
  for (let i = 0; i < nx; i++) w.deep[i] = -high[i] + 0.2 * Math.exp(-(((i - 50) / 12) ** 2));
  for (let i = 1; i < nx; i++) w.east[i] = 0.2 * Math.exp(-(((i - 50.5) / 12) ** 2)) * Math.sqrt(9.81 / 20);
  for (let n = 0; n < 200; n++) w.step();
  const deep = crest();
  assert(Math.abs(((deep.at - 50) * CELL) / 20 / Math.sqrt(9.81 * 20) - 1) < 0.05);
  for (let n = 0; n < 350; n++) w.step();
  // Four times shallower, or five: half as high again.
  const shoal = crest();
  assert(shoal.at > 200 && shoal.up > deep.up * 1.35);
});

test('Two runs match to the last bit', () => {
  const run = () => {
    const w = tank(40, 30, 7);
    fill(w, i => (i < 12 ? 6 : -3));
    for (let n = 0; n < 700; n++) w.step();
    return print(w);
  };
  assert.equal(run(), run());
});

test('The great wave draws the sea back, breaks on the shore, spares what is inland, and is gone when it says', () => {
  const bed = bedOf(island());
  const { nx, sea, still, high } = bed;
  for (const from of [0, 4, 9, 14]) {
    const s = new Surge(bed, from, 1);
    const shore: number[] = [];
    let bare = 0;
    let hit = Infinity;
    let up = 0;
    let most = 0;
    while (s.n < STEPS) {
      s.step();
      let b = 0;
      for (let c = 0; c < still.length; c++) {
        const d = s.water.deep[c];
        assert(d >= 0 && d < 40);
        if (still[c] > 0.5) {
          if (d < 0.05) b++;
        } else if (still[c] <= 0 && d > 0.4) {
          hit = Math.min(hit, s.n * STEP);
          shore[c] = Math.max(shore[c] ?? 0, high[c] + d - sea);
          up = Math.max(up, high[c] + d - sea);
        }
      }
      bare = Math.max(bare, b * CELL * CELL);
      most = Math.max(most, ...s.water.east.map(Math.abs));
    }
    const ran = shore.filter(v => v !== undefined).sort((a, b) => a - b);
    const half = ran[Math.floor(ran.length / 2)];
    assert(bare > 4000, `${from}: ${bare} m² of seabed bared`);
    assert(hit > 30 && hit < 60, `${from}: it lands after ${hit} s`);
    assert(half > 2 && half < 7, `${from}: ${half} m up the shore`);
    assert(up < 18, `${from}: ${up} m at the most`);
    // The sea lies still again, and no land is left wet.
    assert(s.water.deep.every((d, c) => (still[c] > 0 ? Math.abs(d - still[c]) < 0.08 : d < 0.02)));
    // The highest ground is never touched.
    for (let c = 0; c < high.length; c++) {
      if (high[c] > 20) assert(!shore[c], `${from}: wet at ${c % nx},${Math.floor(c / nx)}`);
    }
  }
});

test('Whoever asks about the same tick is told the same, however far ahead it has been worked out', () => {
  const w = island();
  const at = (id: number, t: number) => spots.map(([x, z]) => tideAt(w, x, z, { id, from: 8, size: 1, t }));
  const spots = [
    [170, 236],
    [150, 200],
    [-100, 220],
    [300, 0],
    [0, 0],
  ] as const;
  assert.deepEqual(
    at(1, 2823),
    spots.map(() => undefined),
  );
  runOf(w, { id: 1, from: 8, size: 1, t: 0 }).reach(470);
  const said = at(1, 2823);
  // Out on the seabed it is up and running, and the middle of the island is dry.
  assert(said[0] && said[0].y > bedOf(w).sea + 1 && said[0].vz < -1);
  assert.equal(said[4], null);
  runOf(w, { id: 2, from: 8, size: 1, t: 0 }).reach(480);
  assert.deepEqual(at(2, 2823), said);
  forget(w, 1);
  forget(w, 2);
});

test('A step done a share at a time comes to the very same water, and nothing sleeps that has reason to move', () => {
  const b = bedOf(island());
  const { nx, nz, high, still } = b;
  const s = new Surge(b, 3, 1);
  const bits = new Surge(b, 3, 1);
  for (let n = 1; n <= 450; n++) {
    s.step();
    while (!bits.water.ahead(0.3));
    bits.step();
    if (n % 150) continue;
    assert.equal(print(bits.water), print(s.water));
    const { deep, east, south, awake } = s.water;
    const up = new Uint8Array(nx * nz);
    for (let a = 0; a < awake.length; a += 4) {
      for (let k = awake[a]; k < awake[a + 1]; k++) {
        for (let i = awake[a + 2]; i < awake[a + 3]; i++) up[k * nx + i] = 1;
      }
    }
    let asleep = 0;
    for (let k = 1; k < nz - 1; k++) {
      for (let i = 1; i < nx - 1; i++) {
        const c = k * nx + i;
        const f = c + k;
        if (up[c]) continue;
        asleep++;
        assert(deep[c] === Math.max(0, still[c]) && !east[f] && !east[f + 1] && !south[c] && !south[c + nx]);
        for (const o of [c - 1, c + 1, c - nx, c + nx]) {
          if (deep[o] > 0) assert(high[o] + deep[o] < high[c] + deep[c] + 1e-5, `step ${n}, cell ${c}`);
        }
      }
    }
    assert(asleep > 5000, `${asleep}`);
  }
});
