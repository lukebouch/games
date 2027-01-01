// Fresh water on Parrot Keys, and what all its water is drawn as.
import { clamp, fbm, smooth } from '../sums.mjs';
import { cells, HD, HW, N } from './grid.mjs';
import { D, SEA, W } from './plan.mjs';
import { LIP, POOLS, step } from './pools.mjs';

function brim(g) {
  const { steep, Y, crag, set, trail, wet } = g;
  // Fresh water runs from each pool to the next.
  for (const [i, [px, pz, r, s]] of POOLS.entries()) {
    for (const [c, x, z] of cells([px - r - 3, pz - r - 3, px + r + 3, pz + r + 3])) {
      const q = Math.hypot(x - px, (z - pz) * (i ? 1.25 : 1.5)) + 1.3 * fbm(x, z, 7, 91 + i) - r * 0.86;
      if (i === 1 && z < LIP.z + 1) continue;
      if (!i && z > LIP.z) continue;
      if (q < 0 && !set[c] && !(trail[c] && q > -1.5)) {
        if (Number.isNaN(wet[c]) || wet[c] > step(s)) {
          wet[c] = step(s);
          Y[c] = Math.round(2 * (step(s) - clamp(0.5 - q * 0.16, 0.6, 1.1)));
        }
        crag[c] = steep[c] = trail[c] = 0;
      } else if (q < 2.6 && !set[c] && Number.isNaN(wet[c]) && z > LIP.z - 14)
        Y[c] = i || z < LIP.z - 1 ? Math.max(Y[c], Math.round(2 * step(s)) + 1) : Y[c];
    }
  }
  // The spring goes over the lip in a race four metres wide.
  for (const [c, x, z] of cells([LIP.x - 2, LIP.z - 10, LIP.x + 2, LIP.z])) {
    wet[c] = step(POOLS[0][3]);
    Y[c] = Math.round(2 * (wet[c] - 0.6));
    crag[c] = 0;
    void x;
    void z;
  }
  // Join the foot of the fall to the second pool. The pool's rounded bank alone stops short of the spray.
  for (const [c, x, z] of cells([LIP.x - 4, LIP.z, LIP.x + 4, LIP.z + 9])) {
    if (Math.abs(x - LIP.x) > 2 + (z - LIP.z) * 0.4) continue;
    wet[c] = step(POOLS[1][3]);
    Y[c] = Math.round(2 * (wet[c] - 0.9));
    crag[c] = steep[c] = trail[c] = 0;
  }
}

function stream(g) {
  const { inland, steep, Y, crag, set, trail, wet } = g;
  // And from each of the rest a stream three metres wide, down in steps no higher than a stair or two.
  for (let i = 1; i < POOLS.length; i++) {
    const [ax, az, , s] = POOLS[i];
    const [bx, bz, , t] = POOLS[i + 1] ?? [131, -58, 0, 0];
    const l = Math.hypot(bx - ax, bz - az);
    for (const [c, x, z] of cells([
      Math.min(ax, bx) - 4,
      Math.min(az, bz) - 4,
      Math.max(ax, bx) + 4,
      Math.max(az, bz) + 4,
    ])) {
      const u = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l), 0, 1);
      const off = Math.hypot(ax + (bx - ax) * u - x, az + (bz - az) * u - z);
      if (inland[c] <= 0 || set[c]) continue;
      const k = clamp(Math.round(s - (s - t) * smooth(0.36, 0.66, u)), t, s);
      if (off < 1.9 && (Number.isNaN(wet[c]) || (wet[c] > step(k) && wet[c] !== step(s)))) {
        wet[c] = Math.max(step(k), SEA);
        Y[c] = Math.round(2 * (wet[c] - 0.5));
        trail[c] = crag[c] = steep[c] = 0;
      } else if (off < 4 && Number.isNaN(wet[c])) Y[c] = clamp(Y[c], k, k + 3);
    }
  }
}

/** Fresh water runs from each pool to the next. */
export function pour(g) {
  brim(g);
  stream(g);
}

/** Still water in as few pieces as cover it. One may run on under a bank, where it does no harm. */
export function waterOf(Y, wet) {
  const water = [];
  const falls = [];
  const done = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    if (Number.isNaN(wet[c]) || done[c]) continue;
    const y = wet[c];
    const need = n => !done[n] && wet[n] === y;
    const may = n => wet[n] === y || (Number.isNaN(wet[n]) && Y[n] / 2 >= y);
    let x0 = c % W;
    let x1 = x0 + 1;
    let z0 = Math.floor(c / W);
    let z1 = z0 + 1;
    const ok = (a, b, p, q) => {
      let n = 0;
      for (let k = b; k < q; k++) {
        for (let i = a; i < p; i++) {
          const m = k * W + i;
          if (!may(m)) return false;
          if (need(m)) n++;
        }
      }
      return n > 0 && n >= (p - a) * (q - b) * 0.12;
    };
    for (let grown = true; grown;) {
      grown = false;
      if (x1 < W && ok(x1, z0, x1 + 1, z1)) [x1, grown] = [x1 + 1, true];
      if (z1 < D && ok(x0, z1, x1, z1 + 1)) [z1, grown] = [z1 + 1, true];
      if (x0 > 0 && ok(x0 - 1, z0, x0, z1)) [x0, grown] = [x0 - 1, true];
    }
    for (let k = z0; k < z1; k++) {
      for (let i = x0; i < x1; i++) {
        if (wet[k * W + i] === y) done[k * W + i] = 1;
      }
    }
    water.push([x0 - HW, z0 - HD, x1 - HW, z1 - HD, Math.round(y * 10) / 10]);
  }
  for (let c = W; c < N - W; c++) {
    if (Number.isNaN(wet[c])) continue;
    for (const [n, dx, dz] of [
      [c + 1, 1, 0],
      [c - 1, -1, 0],
      [c + W, 0, 1],
      [c - W, 0, -1],
    ]) {
      const e = wet[c] - wet[n];
      if (e > 0.1 && e < 0.9) {
        const x = (c % W) + 0.5 - HW;
        const z = Math.floor(c / W) + 0.5 - HD;
        falls.push(
          [x + dx * 0.55, z + dz * 0.55, dx ? 0.34 : 1, dz ? 0.34 : 1, wet[n] - 0.05, e + 0.1].map(
            v => Math.round(v * 100) / 100,
          ),
        );
      }
    }
  }
  return { water, falls };
}
