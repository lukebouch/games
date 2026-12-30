// The coasts of Parrot Keys: islands, the turtle, the star, rocks and the hidden cove.
import { clamp, curve, fbm, lerp, smooth } from '../sums.mjs';
import { boxOf, cells, limb, onShell, OTHER } from './grid.mjs';
import { COVE, CUT, ISLANDS, ROCKS, SHELL, STAR, TANGLE } from './plan.mjs';

const LIMBS = [
  // Neck and head.
  [
    [34, 0, 9],
    [48, 0, 7.5],
    [57, 0, 10],
    [65, 0, 7],
  ],
  // Flippers, the great ones swept out and back, and the little ones to steer with.
  ...[-1, 1].flatMap(s => [
    curve([
      [24, s * 22, 11],
      [33, s * 40, 10],
      [27, s * 55, 7.5],
      [12, s * 68, 4],
    ]),
    curve([
      [-28, s * 18, 8],
      [-42, s * 27, 7.5],
      [-55, s * 34, 4],
    ]),
  ]),
  [
    [-38, 0, 5],
    [-52, 0, 2],
  ],
];

/** Joins what is further inland than what is there already. */
function joiner(g) {
  const { inland, rocky, which } = g;
  return (c, d, r, n) => {
    if (d > inland[c]) {
      inland[c] = d;
      rocky[c] = r;
      which[c] = n;
    }
  };
}

/** The islands, from their coasts. */
function islands(g) {
  const { inland, rocky, which } = g;
  const measure = (segs, c, X, Z, n) => {
    const x = X + 6 * fbm(X, Z, 34, 3) + 1.8 * fbm(X, Z, 10, 7);
    const z = Z + 6 * fbm(X, Z, 34, 13) + 1.8 * fbm(X, Z, 10, 17);
    let best = Infinity;
    let r = 0;
    let inside = false;
    for (let i = 0; i < segs.length; i += 6) {
      const px = segs[i];
      const pz = segs[i + 1];
      const dx = segs[i + 3] - px;
      const dz = segs[i + 4] - pz;
      const ex = x - px;
      const ez = z - pz;
      if (pz > z !== segs[i + 4] > z && x < px + (dx * ez) / dz) inside = !inside;
      const l = dx * dx + dz * dz;
      const t = l ? clamp((ex * dx + ez * dz) / l, 0, 1) : 0;
      const e = (ex - dx * t) ** 2 + (ez - dz * t) ** 2;
      if (e < best) {
        best = e;
        r = lerp(segs[i + 2], segs[i + 5], t);
      }
    }
    const d = Math.sqrt(best) * (inside ? 1 : -1);
    if (d > inland[c]) {
      inland[c] = d;
      rocky[c] = r;
      which[c] = n;
    }
  };
  for (const [n, i] of ISLANDS.entries()) {
    const line = curve(i.coast, true);
    line.push(line[0]);
    const segs = Float64Array.from(line.slice(1).flatMap((q, j) => [...line[j], ...q]));
    for (const [c, x, z] of cells(boxOf(line, 70))) measure(segs, c, x, z, n + 1);
  }
}

/** The turtle and the star. */
function creatures(g) {
  const { put } = g;
  // The turtle.
  for (const [c, x, z] of cells([SHELL.x - 110, SHELL.z - 110, SHELL.x + 110, SHELL.z + 110])) {
    const [a, b] = onShell(x, z);
    const w = 0.9 * fbm(x, z, 9, 71);
    let d = (1 - Math.hypot(a / (SHELL.a + 4), b / (SHELL.b + 4))) * (SHELL.b + 4);
    for (const l of LIMBS) d = Math.max(d, limb(l, a, b));
    put(c, d + w, 0.05, OTHER.turtle);
  }
  // The star, its arms a little uneven, as they are.
  for (const [c, x, z] of cells([STAR.x - 90, STAR.z - 90, STAR.x + 90, STAR.z + 90])) {
    const [dx, dz] = [x - STAR.x, z - STAR.z];
    const l = Math.hypot(dx, dz);
    const a = Math.atan2(dz, dx) + STAR.turn;
    // How far round from the middle of the nearest arm, 0 to 1.
    const round = Math.abs((((((a * 5) / (2 * Math.PI)) % 1) + 1.5) % 1) - 0.5) * 2;
    const r = STAR.inner + (STAR.r - STAR.inner) * (1 - smooth(0, 1, Math.pow(round, 0.8))) + 2 * fbm(x, z, 22, 74);
    // Off to the side of an arm the coast is nearer than straight out.
    put(c, (r - l) * (l > STAR.inner ? 0.62 : 1) + 0.8 * fbm(x, z, 10, 73), 0, OTHER.star);
  }
  for (const [c, x, z] of cells([TANGLE.x - 90, TANGLE.z - 80, TANGLE.x + 90, TANGLE.z + 80])) {
    const q = Math.hypot((x - TANGLE.x) / TANGLE.a, (z - TANGLE.z) / TANGLE.b);
    put(c, (1 - q) * TANGLE.b + 5 * fbm(x, z, 15, 75), 0.1, OTHER.tangle);
  }
}

/** The mangroves, the rocks and the bars. */
function keys(g) {
  const { inland, rockUp, bars, put } = g;
  for (const [x, z, a, b, r, up] of ROCKS) {
    for (const [c, X, Z] of cells([x - a - 40, z - b - 40, x + a + 40, z + b + 40])) {
      const q = (1 - Math.hypot((X - x) / a, (Z - z) / b)) * Math.min(a, b) + 2 * fbm(X, Z, 9, 23);
      if (q > inland[c]) rockUp[c] = up;
      put(c, q, r, OTHER.rock);
    }
  }
  for (const b of bars) {
    if (b.y < 0) continue;
    for (const [c, x, z] of cells(boxOf(b.line, 30))) put(c, limb(b.line, x, z) + 0.8 * fbm(x, z, 8, 29), 0, OTHER.bar);
  }
}

/** The hidden cove. */
function inlet(g) {
  const { inland, rocky, cove } = g;
  // The cove and the way in to it are cut out again.
  const cut = CUT;
  for (const [c, x, z] of cells([-236, -30, -140, 66])) {
    const oval = (1 - Math.hypot((x - COVE.x) / COVE.a, (z - COVE.z) / COVE.b)) * COVE.b + 1.6 * fbm(x, z, 11, 79);
    const slit = limb(cut, x, z) + 0.8 * fbm(x, z, 7, 81);
    const q = Math.max(oval, slit);
    cove[c] = q;
    if (-q < inland[c]) {
      inland[c] = -q;
      // The hidden beach is on the side away from the cut.
      rocky[c] = x > COVE.x - 4 && z > COVE.z - 12 && z < COVE.z + 13 ? 0 : 1;
    }
  }
}

function ends(g) {
  const { inland, rocky, pads } = g;
  // Beach runs into cliff raggedly, not along a line.
  for (const [c, x, z] of cells()) {
    const r = rocky[c];
    if (r > 0 && r < 1)
      rocky[c] = clamp(r + 4 * r * (1 - r) * (0.5 * fbm(x, z, 20, 19) + 0.2 * fbm(x, z, 6, 21)), 0, 1);
  }
  // A bridge has land under each end of it, whatever the coast does.
  for (const [px, pz, a, b, , , land] of pads) {
    if (!land) continue;
    for (const [c, x, z] of cells([px - a - 14, pz - b - 14, px + a + 14, pz + b + 14])) {
      const out = Math.hypot(Math.max(0, Math.abs(x - px) - a), Math.max(0, Math.abs(z - pz) - b));
      const q = land - out + 1.2 * fbm(x, z, 7, 25);
      if (q > inland[c]) inland[c] = q;
    }
  }
}

/** How far in from the sea every square is, whose it is and how rocky it is there. */
export function shape(g) {
  g.put = joiner(g);
  islands(g);
  creatures(g);
  keys(g);
  inlet(g);
  ends(g);
}
