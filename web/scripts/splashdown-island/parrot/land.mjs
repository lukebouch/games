// The land of Parrot Keys, a metre at a time. Heights are in half metres once they are settled, as `drawn-land` takes
// them. Its coasts are in shape.mjs, its hills in hills.mjs, its water in sea.mjs and water.mjs and what it is covered
// with in cover.mjs.
import { clamp, curve, lerp, near, smooth } from '../sums.mjs';
import { paint } from './cover.mjs';
import { boxOf, cellOf, cells, islandOf, N, OTHER } from './grid.mjs';
import { raise } from './hills.mjs';
import { BARS, ofShell, TRAILS, W } from './plan.mjs';
import { drain } from './sea.mjs';
import { shape } from './shape.mjs';
import { pour } from './water.mjs';

function halve(g) {
  const { inland, rocky, which, H, steep, Y, crag } = g;
  // ---- Into half metres. Cliffs break off in blocks two metres square.
  for (const [c, x, z] of cells()) {
    if (inland[c] <= 0) continue;
    const sharp = rocky[c] > 0.45 && inland[c] < (which[c] === islandOf('hush') ? 12 : 6.5);
    if (sharp || steep[c]) {
      crag[c] = 1;
      const m = cellOf(Math.floor(x / 2) * 2 + 1, Math.floor(z / 2) * 2 + 1);
      const h = inland[m] > 0 ? H[m] : H[c];
      Y[c] = Math.max(1, Math.round(h * 2));
    } else Y[c] = Math.round(H[c] * 2);
    if (which[c] !== OTHER.tangle) Y[c] = Math.max(0, Y[c]);
  }
}

/** Takes the edge off open ground, until each square can be stepped up to from the next. */
function smoothen(g) {
  const { inland, Y, set, isCliff } = g;
  for (let t = 0; t < 60; t++) {
    let moved = false;
    const pull = (c, n) => {
      if (Y[c] > Y[n] + 1 && !isCliff(c) && !isCliff(n) && inland[n] > 0 && inland[c] > 0 && !set[c]) {
        Y[c] = Y[n] + 1;
        moved = true;
      }
    };
    for (let c = 0; c < N; c++) {
      if (c % W) pull(c, c - 1);
      if (c >= W) pull(c, c - W);
    }
    for (let c = N - 1; c >= 0; c--) {
      if (c % W < W - 1) pull(c, c + 1);
      if (c < N - W) pull(c, c + W);
    }
    if (!moved) break;
  }
}

function tread(g) {
  const { inland, steep, Y, crag, trail, trails, pads, isCliff } = g;
  // ---- Trails, each no steeper than can be run up
  for (const t of TRAILS) {
    const line = curve(t.pts ?? t.shell.map(([a, b]) => ofShell(a, b)));
    const n = line.length;
    const padAt = ([x, z]) => pads.find(([px, pz, a, b]) => Math.abs(x - px) <= a && Math.abs(z - pz) <= b);
    const fixed = line.map(p => padAt(p) !== undefined);
    let y = line.map(p => padAt(p)?.[4] ?? Math.max(0.5, Y[cellOf(...p)] / 2));
    for (let i = 0; i < 10; i++)
      y = y.map((v, j) => (j && j < n - 1 && !fixed[j] ? (y[j - 1] + v * 2 + y[j + 1]) / 4 : v));
    for (let i = 0; i < 6000; i++) {
      let bad = false;
      for (let j = 1; j < n; j++) {
        const l = Math.hypot(line[j][0] - line[j - 1][0], line[j][1] - line[j - 1][1]);
        const e = y[j] - y[j - 1];
        const x = Math.abs(e) - 0.42 * l;
        if (x > 0.01 && !(fixed[j] && fixed[j - 1])) {
          bad = true;
          const a = fixed[j - 1] ? 0 : fixed[j] ? 1 : 0.5;
          y[j - 1] += Math.sign(e) * x * a;
          y[j] -= Math.sign(e) * x * (1 - a);
        }
      }
      if (!bad) break;
    }
    const path = line.map((p, i) => [p[0], p[1], y[i]]);
    trails.push(path);
    for (const [c, x, z] of cells(boxOf(path, 8))) {
      if (inland[c] <= 0.3) continue;
      const m = near(path, x, z);
      const h = lerp(m.p[2], m.q[2], m.u);
      if (m.off < t.w / 2) {
        Y[c] = Math.round(2 * h);
        trail[c] = 1;
        crag[c] = steep[c] = 0;
      } else if (m.off < t.w / 2 + 4 && !isCliff(c) && !trail[c])
        Y[c] = Math.round(lerp(2 * h, Y[c], smooth(0, 4, m.off - t.w / 2)));
    }
  }
}

function found(g) {
  const { inland, steep, Y, crag, set, pads, isCliff } = g;
  // What is built on is level, whatever goes by, and the open ground round it comes within a step of it at a time.
  for (const [px, pz, a, b, y] of pads) {
    let ring = [];
    for (const [c] of cells([px - a, pz - b, px + a, pz + b])) {
      if (inland[c] <= 0) continue;
      Y[c] = Math.round(y * 2);
      set[c] = 1;
      crag[c] = steep[c] = 0;
      ring.push(c);
    }
    const seen = new Set(ring);
    for (let e = 1; e < 26 && ring.length; e++) {
      const next = [];
      for (const c0 of ring) {
        for (const n of [c0 - 1, c0 + 1, c0 - W, c0 + W]) {
          if (n < 0 || n >= N || seen.has(n) || set[n] || isCliff(n) || inland[n] < 1) continue;
          seen.add(n);
          const to = clamp(Y[n], Math.round(y * 2) - e, Math.round(y * 2) + e);
          if (to !== Y[n] || e < 3) next.push(n);
          Y[n] = to;
        }
      }
      ring = next;
    }
  }
}

function fill(g) {
  const { inland, Y, crag, set, wet } = g;
  // ---- Nowhere to be stuck: from any hollow there is a way out no higher than a jump, and up every ledge there are
  // rocks to climb.
  const lie = c => (inland[c] <= 0 ? -2 : Y[c]);
  const seen = new Uint8Array(N);
  const bins = [];
  let b = 0;
  let raised = 0;
  const push = c => {
    const at = Math.max(0, lie(c) + 10);
    (bins[at] ??= []).push(c);
    if (at < b) b = at;
  };
  for (let c = 0; c < N; c++) {
    if (inland[c] <= 0) {
      seen[c] = 1;
      push(c);
    }
  }
  while (b < bins.length) {
    const c = bins[b]?.pop();
    if (c === undefined) {
      b++;
      continue;
    }
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (n < 0 || n >= N || seen[n]) continue;
      seen[n] = 1;
      const least = lie(c) - (crag[n] ? 1 : 2);
      if (Y[n] < least && Number.isNaN(wet[n]) && !set[n]) {
        Y[n] = least;
        raised++;
      }
      push(n);
    }
  }
  return raised;
}

/** All of it, dry. The sea and the pools are let in after, once what lies on the bed is known. */
export function land({ pads }) {
  const flat = (of, v = 0) => new of(N).fill(v);
  const g = {
    pads,
    inland: flat(Float32Array, -99),
    rocky: flat(Float32Array),
    which: flat(Uint8Array),
    rockUp: flat(Float32Array),
    bars: BARS.map(b => ({ ...b, line: curve(b.line) })),
    cove: flat(Float32Array, -99),
    H: flat(Float32Array, -9),
    steep: flat(Uint8Array),
    shell: flat(Float32Array, 9),
    seam: flat(Uint8Array),
    plate: flat(Uint8Array),
    bankOff: flat(Float32Array, 99),
    Y: flat(Int16Array),
    crag: flat(Uint8Array),
    set: flat(Uint8Array),
    trail: flat(Uint8Array),
    trails: [],
    wet: flat(Float32Array, NaN),
  };
  g.isCliff = c => g.steep[c] || g.crag[c];
  shape(g);
  raise(g);
  halve(g);
  smoothen(g);
  tread(g);
  found(g);
  smoothen(g);
  const sea = drain(g);
  return { ...g, ...sea, N, islandOf, pour: () => pour(g), fillHollows: () => fill(g), paint: () => paint(g) };
}
