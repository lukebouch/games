// Treasure, and the places people left it on Splashdown's island.
import { C, type Kit, hash } from '../../../engine/kit.ts';
import { both, chestAt, letters } from '../../../engine/pieces/parts.ts';
import { choice, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const TAU = Math.PI * 2;
piece('Gameplay markers', 'ground', 'Pirate chest', { look: choice('wood', 'wood', 'gilded') }, (k, { look }) =>
  chestAt(k, 0, 0, 0, look),
);

// ---- Gold
const COINS = ['#ffc93c', '#f4b32a', '#ffdd70', '#e59e1c'];
const GEMS = ['#38c6f4', '#ff4d6d', '#4fd06a', '#b07cff', '#ff8a3c'];
const PALE = '#fff0b0';
const DEEP = '#d08a14';
/** A cup on a stem, standing, or on its side with `lie`. */
function goblet(k: Kit, x: number, y: number, z: number, a: number, gem: string, lie = false) {
  if (lie) {
    k.deco(0.34, 0.24, 0.26, COINS[1], x, y, z, { ry: a });
    k.deco(0.05, 0.18, 0.2, DEEP, x + 0.17 * Math.cos(a), y + 0.03, z - 0.17 * Math.sin(a), { ry: a });
    k.deco(0.26, 0.07, 0.07, COINS[3], x - 0.26 * Math.cos(a), y + 0.08, z + 0.26 * Math.sin(a), { ry: a });
    return;
  }
  k.deco(0.22, 0.05, 0.22, COINS[3], x, y, z, { ry: a });
  k.deco(0.07, 0.16, 0.07, COINS[1], x, y + 0.04, z, { ry: a });
  k.deco(0.17, 0.06, 0.17, COINS[3], x, y + 0.18, z, { ry: a });
  k.deco(0.27, 0.2, 0.27, COINS[0], x, y + 0.23, z, { ry: a });
  k.deco(0.3, 0.04, 0.3, COINS[2], x, y + 0.41, z, { ry: a });
  k.deco(0.18, 0.02, 0.18, '#7a1f2e', x, y + 0.435, z, { ry: a });
  k.deco(0.29, 0.07, 0.07, gem, x, y + 0.3, z, { ry: a });
}
function crown(k: Kit, x: number, y: number, z: number, a: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const at = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c];
  k.deco(0.36, 0.12, 0.36, '#a3243a', x, y + 0.02, z, { ry: a });
  for (const [u, v, w, d] of [
    [0, 0.2, 0.46, 0.06],
    [0, -0.2, 0.46, 0.06],
    [0.2, 0, 0.06, 0.34],
    [-0.2, 0, 0.06, 0.34],
  ]) {
    const [X, Z] = at(u, v);
    k.deco(w, 0.16, d, COINS[0], X, y, Z, { ry: a });
  }
  for (const [i, [u, v]] of [
    [-0.2, 0.2],
    [0, 0.21],
    [0.2, 0.2],
    [0.21, 0],
    [0.2, -0.2],
    [0, -0.21],
    [-0.2, -0.2],
    [-0.21, 0],
  ].entries()) {
    const [X, Z] = at(u, v);
    k.deco(0.1, i % 2 ? 0.16 : 0.24, 0.07, COINS[i % 2 ? 0 : 2], X, y + 0.14, Z, { ry: a });
    k.deco(0.08, 0.08, 0.08, i % 2 ? GEMS[i % 5] : PALE, X, y + (i % 2 ? 0.05 : 0.37), Z, { ry: a + 0.78 });
  }
}
const gem = (k: Kit, x: number, y: number, z: number, s: number, c: string, a: number) => {
  k.deco(s, s * 0.8, s, c, x, y, z, { ry: a, rz: 0.5 });
  k.deco(s * 0.5, s * 0.9, s * 0.5, '#fff', x, y + s * 0.02, z, { ry: a + 0.78, rz: 0.5 });
};
/** Gold spilled over the ground, `r` metres across, to look at. The bigger it is, the better what is on top. */
piece(
  'Cover and props',
  'ground',
  'Treasure heap',
  { r: num(2, 1, 5, 0.5), seed: num(1, 0, 99, 1) },
  (k, { r, seed }) => {
    const n = (i: number) => hash(i, seed, 211);
    const R = r / 2;
    const high = 0.16 + 0.17 * r;
    const steps = Math.max(2, Math.round(high / 0.2));
    /** How high the heap is, `d` of the way out from its middle. */
    const at = (d: number) => (d > 0.94 ? 0 : (high * Math.ceil((1 - d) * steps)) / steps);
    for (let i = 0; i < steps; i++) {
      // Eight sides, from four boxes laid across each other, and none of it quite over the last.
      const w = r * (1 - i / steps) * 0.96;
      const y = (high * i) / steps;
      const h = high / steps;
      const c = COINS[(i + seed) % 2];
      const c2 = COINS[((i + seed) % 2) + 2];
      const x = i ? 0.05 * r * (n(i + 10) - 0.5) : 0;
      const z = i ? 0.05 * r * (n(i + 20) - 0.5) : 0;
      k.box(w, h, w * 0.42, c, x, y, z, { off: true, deco: r < 2 });
      k.box(w * 0.42, h - 0.008, w, c, x, y, z, { off: true, deco: r < 2 });
      for (const s of both) k.deco(w * 0.985, h - 0.015, w * 0.4, c2, x, y, z, { ry: s * 0.785 });
      // Its edge has slid.
      for (let j = 0; j < 5 + w * 2; j++) {
        const a = j * 2.4 + i * 1.3 + seed;
        const d = (w / 2) * (0.94 + 0.1 * n(i * 20 + j));
        const big = 0.16 + 0.22 * n(i * 20 + j + 7);
        k.deco(
          big * 1.5,
          h * (0.45 + 0.4 * n(i * 20 + j + 3)),
          big,
          COINS[(i + j) % 4],
          x + Math.cos(a) * d,
          y,
          z + Math.sin(a) * d,
          { ry: a + 0.4, rz: 0.2 * (n(j) - 0.5) },
        );
      }
    }
    // Coins by the hundred would be too many boxes, so they lie thick where they catch the eye: on the edges of each
    // step and out on the ground.
    for (let i = 0; i < 16 + r * 16; i++) {
      const a = i * 2.4 + n(i);
      const d = 0.12 + 0.98 * Math.sqrt((i + 0.5) / (16 + r * 16));
      const x = Math.cos(a) * d * R;
      const z = Math.sin(a) * d * R;
      const big = 0.13 + 0.05 * n(i + 200);
      k.deco(big, 0.035, big, COINS[i % 4], x, at(d) + 0.004 + 0.05 * n(i + 300), z, {
        ry: a,
        rx: 0.7 * (n(i + 400) - 0.5),
        rz: 0.7 * (n(i + 500) - 0.5),
      });
    }
    for (let i = 0; i < 3 + r * 2; i++) {
      const a = i * 2.1 + seed;
      const d = 0.3 + 0.62 * n(i + 40);
      gem(k, Math.cos(a) * d * R, at(d) + 0.01, Math.sin(a) * d * R, 0.1 + 0.07 * n(i + 60), GEMS[(i + seed) % 5], a);
    }
    for (let i = 0; i < Math.ceil(r); i++) {
      const a = i * 2.6 + seed * 0.7 + 0.6;
      const d = 0.55 + 0.25 * n(i + 80);
      goblet(k, Math.cos(a) * d * R, at(d), Math.sin(a) * d * R, a, GEMS[(i + seed) % 5], i % 2 === 1);
    }
    // Bars, stacked crosswise.
    if (r >= 2) {
      for (let i = 0; i < 6; i++) {
        const x = -R * 0.62 + (i % 3) * 0.17;
        const y = at(0.6) + (i > 2 ? 0.1 : 0);
        if (i < 5)
          k.deco(
            i > 2 ? 0.44 : 0.13,
            0.1,
            i > 2 ? 0.13 : 0.44,
            COINS[2 - (i % 2)],
            i > 2 ? -R * 0.62 + 0.17 : x,
            y,
            R * 0.42 + (i > 2 ? (i - 3.5) * 0.17 : 0),
          );
      }
    }
    if (r >= 1.5) crown(k, 0.06 * R, high, -0.04 * R, 0.5 + seed);
    // Somebody's sword, left where they stuck it, and a string of pearls.
    if (r >= 2.5) {
      const x = R * 0.4;
      const z = -R * 0.3;
      const y = at(0.5);
      k.deco(0.09, 0.95, 0.03, '#dfe6ee', x, y - 0.15, z, { rz: 0.22 });
      k.deco(0.42, 0.07, 0.09, COINS[1], x - 0.2, y + 0.77, z, { rz: 0.22 });
      k.deco(0.07, 0.26, 0.07, '#7a1f2e', x - 0.24, y + 0.82, z, { rz: 0.22 });
      k.deco(0.11, 0.11, 0.11, GEMS[0], x - 0.28, y + 1.06, z, { rz: 0.22 });
    }
    if (r >= 2) {
      for (let i = 0; i < 11; i++) {
        const a = 0.9 + i * 0.13;
        const d = 0.72 + 0.1 * Math.sin(i * 0.9);
        k.deco(
          0.07,
          0.07,
          0.07,
          i % 5 === 2 ? '#fff' : '#f1e8f4',
          Math.cos(a) * d * R,
          at(d) + 0.01,
          Math.sin(a) * d * R,
        );
      }
    }
    // Glints that come up out of the gold and go again, a few at a time.
    for (let m = 0; m < 3; m++)
      k.moving(
        {
          kind: 'rock',
          axis: 'lift',
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          swing: 0.075,
          rate: 1.7 + m * 0.45,
          phase: m * 2.1 + seed,
        },
        () => {
          for (let i = 0; i < 2 + r; i++) {
            const a = (i * 3 + m) * 1.7 + seed;
            const d = 0.2 + 0.68 * n(i * 3 + m + 90);
            k.deco(0.06, 0.06, 0.06, '#fffbe0', Math.cos(a) * d * R, at(d) - 0.035, Math.sin(a) * d * R, {
              glow: true,
              ry: a,
              rz: 0.78,
            });
          }
        },
      );
  },
);

// ---- The castaway
const DRIFT = ['#b7a88c', '#a59374', '#c6b99e', '#93805f'];
const SAIL = '#efe6d0';
const PATCH = ['#d86a4a', '#5f8fae', '#e2b04a'];
const ROPE = '#d9c79a';
const PEBBLES = ['#4c515c', '#5b606b', '#434853', '#666b76'];
/** A hut, a fire and a message in stones, left by somebody who waited for a ship. 12 m by 10. */
piece('Buildings', 'ground', 'Castaway camp', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const n = (i: number) => hash(i, seed, 223);
  const wood = (i: number) => DRIFT[Math.floor(n(i + 700) * 4)];
  // The hut: whatever washed up, stood on end. Open to the south, with a gap to look out to sea by.
  for (const [x, z, h] of [
    [-3.9, -3.4, 2.1],
    [-0.1, -3.4, 2.05],
    [-3.9, -0.6, 2.4],
    [-0.1, -0.6, 2.4],
  ]) {
    k.off(0.2, h, 0.2, '#7d6546', x, 0, z);
    k.deco(0.26, 0.12, 0.26, ROPE, x, h - 0.28, z);
  }
  for (let i = 0; i < 10; i++) {
    const h = 1.75 + 0.3 * n(i);
    const x = -3.62 + i * 0.36;
    k.off(0.32, h, 0.1, wood(i), x, 0, -3.42 + 0.03 * (i % 2));
  }
  for (const [s, x] of [
    [-1, -3.92],
    [1, -0.08],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      if (s > 0 && (i === 3 || i === 4)) {
        k.off(0.1, 0.9, 0.32, wood(i + 30), x, 0, -3.1 + i * 0.36);
        continue;
      }
      k.off(0.1, 1.7 + 0.35 * n(i + 20 + s), 0.32, wood(i + 20 + s * 9), x + 0.03 * (i % 2), 0, -3.1 + i * 0.36);
    }
  }
  // An old sail for a roof, patched, held down with rope and stones, its front edge hung out as an awning.
  k.off(4.3, 0.1, 3, SAIL, -2, 2.14, -2.1);
  k.deco(4.4, 0.06, 1.1, '#e2d7bd', -2, 2.3, -0.35, { rx: 0.12 });
  k.deco(4.36, 0.07, 0.5, '#dccfb2', -2, 1.92, -3.6, { rx: -0.7 });
  for (const [i, [x, z, a]] of [
    [-3, -2.6, 0.2],
    [-0.9, -1.7, -0.3],
    [-1.9, -3, 0.1],
  ].entries()) {
    k.deco(0.7, 0.03, 0.6, PATCH[(i + seed) % 3], x, 2.235, z, { ry: a });
  }
  for (const x of [-3.2, -0.8]) k.deco(0.06, 0.05, 3.3, ROPE, x, 2.25, -2.1);
  for (let i = 0; i < 4; i++)
    k.deco(0.28, 0.18, 0.24, '#8d9096', -3.7 + i * 1.13, 2.24, -3.35 + 0.1 * (i % 2), { ry: i });
  for (let i = 0; i < 5; i++)
    k.deco(0.5, 0.3 + 0.2 * n(i + 50), 0.03, i % 2 ? SAIL : '#e2d7bd', -3.8 + i * 0.9, 2.02 - 0.2 * n(i + 50), 0.16, {
      breeze: [0.5, 0],
    });
  // Inside: a bed of leaves, a crate for a table with a lantern and a book, and a shell for every month.
  k.deco(1, 0.16, 2, '#8a9a4a', -3.2, 0, -2.2);
  k.deco(0.9, 0.08, 1.8, '#a3b35c', -3.18, 0.15, -2.2, { ry: 0.05 });
  k.deco(0.62, 0.14, 0.4, SAIL, -3.2, 0.2, -2.98);
  k.deco(0.95, 0.07, 1.1, PATCH[1], -3.2, 0.2, -1.75);
  k.off(0.7, 0.6, 0.7, C.wood, -0.7, 0, -2.9);
  k.deco(0.74, 0.06, 0.74, C.dark, -0.7, 0.58, -2.9);
  k.deco(0.3, 0.06, 0.22, '#a3243a', -0.82, 0.64, -2.75, { ry: 0.3 });
  k.deco(0.26, 0.02, 0.19, '#fff6e0', -0.82, 0.7, -2.75, { ry: 0.3 });
  k.deco(0.05, 0.02, 0.2, '#38415a', -0.6, 0.65, -2.68, { ry: 0.9 });
  k.lantern(-0.55, 0.64, -3.1);
  for (let i = 0; i < 6; i++)
    k.deco(0.13, 0.09, 0.13, ['#ff9d86', '#fff2dc', '#f4b7c4'][i % 3], -2.5 + i * 0.24, 1.42, -3.3, { ry: i });
  k.off(1.7, 0.07, 0.28, '#7d6546', -1.9, 1.35, -3.24);
  // The days, five to a bundle, on a board by the way in. The last bundle was never finished.
  k.off(2, 1.15, 0.1, '#6e5a40', 1.35, 0.35, -3.6);
  for (const x of [0.5, 2.2]) k.off(0.12, 1.6, 0.12, '#7d6546', x, 0, -3.68);
  const days = 38 + (seed % 9);
  for (let i = 0; i < days; i++) {
    const five = Math.floor(i / 5);
    const x = 0.62 + (five % 4) * 0.42 + (i % 5) * 0.075;
    const y = 1.13 - Math.floor(five / 4) * 0.32;
    if (i % 5 < 4) k.deco(0.03, 0.2, 0.02, '#f6efdc', x, y, -3.54);
    else k.deco(0.38, 0.03, 0.02, '#f6efdc', x - 0.19, y + 0.085, -3.53, { rz: 0.42 });
  }
  chestAt(k, 2, 0, -2, 'wood');
  // The fire, still smoking, a fish on a stick over it, and a log to sit on beside the only company there was.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    k.deco(
      0.32,
      0.22,
      0.28,
      ['#8d9096', '#7b7e85', '#a1a4a9'][i % 3],
      -1.4 + 0.62 * Math.cos(a),
      0,
      1.5 + 0.62 * Math.sin(a),
      { ry: -a },
    );
  }
  k.deco(0.9, 0.05, 0.9, '#3a3432', -1.4, 0, 1.5);
  for (let i = 0; i < 4; i++)
    k.deco(0.13, 0.13, 0.85, i % 2 ? '#4a3a30' : '#6b4f3a', -1.4, 0.06 + i * 0.05, 1.5, { ry: i * 0.8, rx: 0.12 });
  k.deco(0.34, 0.12, 0.34, '#ff8a3c', -1.4, 0.05, 1.5, { glow: true, emit: 'embers' });
  k.deco(0.2, 0.05, 0.2, '#3a3432', -1.4, 0.34, 1.5, { emit: 'smoke' });
  k.lamps.push({ x: -1.4, y: 0.6, z: 1.5, i: 5, night: true });
  for (const s of both) {
    k.deco(0.07, 0.95, 0.07, '#7d6546', -1.4 + s * 0.8, 0, 1.5, { rz: s * 0.1 });
    k.deco(0.07, 0.2, 0.07, '#7d6546', -1.4 + s * 0.79, 0.88, 1.5, { rz: -s * 0.6 });
  }
  k.deco(1.9, 0.05, 0.05, '#93805f', -1.4, 0.95, 1.5);
  k.deco(0.62, 0.2, 0.09, '#7fa0b4', -1.45, 0.87, 1.5);
  k.deco(0.16, 0.26, 0.06, '#5f8296', -1.83, 0.84, 1.5);
  k.deco(0.05, 0.05, 0.1, '#20283a', -1.24, 0.99, 1.5);
  k.off(1.9, 0.42, 0.46, C.trunk, -3.6, 0, 1.7);
  for (const s of both) k.deco(0.03, 0.34, 0.38, '#d9b07a', -3.6 + s * 0.96, 0.04, 1.7);
  k.off(0.5, 0.5, 0.5, C.trunk, 0.5, 0, 2.2);
  k.deco(0.44, 0.03, 0.44, '#d9b07a', 0.5, 0.49, 2.2);
  // A coconut with a face, and hair.
  k.deco(0.36, 0.34, 0.36, '#7a4f32', 0.5, 0.52, 2.2, { ry: 0.5 });
  for (const [u, v, w, h, c] of [
    [-0.08, 0.2, 0.07, 0.08, '#fff'],
    [0.08, 0.2, 0.07, 0.08, '#fff'],
    [0, 0.07, 0.17, 0.04, '#f3d9b0'],
  ] as const)
    k.deco(
      0.03,
      h,
      w,
      c,
      0.5 - 0.18 * Math.cos(0.5) + u * Math.sin(-0.5),
      0.52 + v,
      2.2 + 0.18 * Math.sin(0.5) + u * Math.cos(0.5),
      { ry: 0.5 },
    );
  for (let i = 0; i < 5; i++)
    k.deco(
      0.06,
      0.3,
      0.12,
      i % 2 ? C.leaf2 : C.leaf,
      0.5 + 0.09 * Math.cos(i * 1.26),
      0.82,
      2.2 + 0.09 * Math.sin(i * 1.26),
      { ry: -i * 1.26, rz: -0.6, breeze: [0, 0.4] },
    );
  // The raft: five logs lashed, two not yet, a mast with what is left of a sail, and the mallet put down.
  for (let i = 0; i < 5; i++) {
    const l = 3 + 0.4 * n(i + 60);
    k.off(l, 0.36, 0.38, i % 2 ? '#a07c52' : '#93703f', 4 + 0.15 * (n(i + 70) - 0.5), 0.1, 0.4 + i * 0.4);
    k.deco(0.02, 0.26, 0.28, '#e0bd86', 4 + l / 2 + 0.05, 0.15, 0.4 + i * 0.4);
  }
  for (const x of [3, 5]) {
    k.off(0.22, 0.16, 2.3, '#7d6546', x, 0.46, 1.2);
    for (let i = 0; i < 5; i++) k.deco(0.3, 0.2, 0.12, ROPE, x, 0.45, 0.4 + i * 0.4);
  }
  k.off(0.16, 2.3, 0.16, '#7d6546', 4, 0.46, 1.2);
  k.deco(1.5, 0.08, 0.08, '#7d6546', 4.1, 2.35, 1.2);
  k.deco(1.3, 1.35, 0.03, SAIL, 4.2, 1, 1.25, { breeze: [0.6, 0] });
  k.deco(0.4, 0.4, 0.04, PATCH[(seed + 1) % 3], 4.45, 1.3, 1.26, { breeze: 0.4 });
  k.deco(0.34, 0.24, 0.02, '#a3243a', 4.17, 2.5, 1.2, { breeze: 0.9 });
  k.deco(2.7, 0.34, 0.36, '#a98a5c', 3.9, 0, 2.95, { ry: 0.12 });
  k.deco(0.7, 0.12, 0.5, ROPE, 2.2, 0, 0.6);
  k.deco(0.42, 0.14, 0.26, '#c9b585', 2.2, 0.1, 0.6, { ry: 0.6 });
  k.deco(0.5, 0.07, 0.07, C.wood, 5.4, 0.63, 1.55, { ry: 0.8 });
  k.deco(0.16, 0.16, 0.28, '#6d5138', 5.55, 0.6, 1.4, { ry: 0.8 });
  // For whoever flies over.
  for (const [i, ch] of [...'HELP'].entries()) {
    for (let j = 0; j < 5; j++) {
      for (let u = 0; u < 3; u++) {
        if ((+letters[ch][j] >> (2 - u)) & 1) {
          const at = i * 15 + j * 3 + u;
          k.deco(
            0.33 + 0.07 * n(at + 100),
            0.16 + 0.1 * n(at + 200),
            0.33 + 0.06 * n(at + 300),
            at % 17 === 4 ? '#ffb09a' : PEBBLES[at % 4],
            -5.2 + i * 1.6 + u * 0.38,
            0,
            2.95 + j * 0.38,
            { ry: 0.3 * (n(at + 400) - 0.5) },
          );
        }
      }
    }
  }
});

// ---- The shrines
/**
 * What the three share: a floor a step up, columns at the corners with a wall between the back two, and a chest before
 * it. `col` builds a column and gets its corner.
 */
function plan(k: Kit, floor: readonly [string, string], step: string, col: (x: number, z: number, i: number) => void) {
  k.off(8.4, 0.16, 8.4, step, 0, 0, 0);
  k.off(7.8, 0.16, 7.8, floor[0], 0, 0.15, 0);
  for (let i = 0; i < 36; i++) {
    const x = i % 6;
    const z = Math.floor(i / 6);
    if ((x + z) % 2) k.deco(1.22, 0.02, 1.22, floor[1], (x - 2.5) * 1.28, 0.305, (z - 2.5) * 1.28);
  }
  [
    [-3.4, 3.4],
    [3.4, 3.4],
    [-3.4, -3.4],
    [3.4, -3.4],
  ].forEach(([x, z], i) => col(x, z, i));
  chestAt(k, 0, FLOOR, -1.5, 'gilded');
}
const FLOOR = 0.31;
/**
 * An old stone shrine with a gilded chest under its roof. 9 m by 9, open to the south. Each has something odd about it
 * for whoever looks twice.
 */
piece('Landmarks', 'ground', 'Hidden shrine', { look: choice('jungle', 'jungle', 'ice', 'desert') }, (k, { look }) =>
  ({ jungle, ice, desert })[look](k),
);

/**
 * Overgrown, under a stepped roof with a face on it, and kept by four stone monkeys. One sees no evil, one hears none,
 * one speaks none, and one has a key.
 */
function jungle(k: Kit) {
  const S = ['#7d8873', '#8b957f', '#6f7a67', '#99a28b'];
  const MOSS = ['#5f8f3c', '#74a548', '#4f7d34'];
  const ROOT = '#6a4d36';
  const n = (i: number) => hash(i, 3, 229);
  plan(k, [S[1], S[3]], S[2], (x, z, i) => {
    k.off(1, 0.4, 1, S[2], x, FLOOR, z);
    for (let j = 0; j < 4; j++)
      k.off(0.76 + 0.06 * (j % 2), 0.56, 0.76 + 0.06 * (j % 2), S[(i + j) % 2], x, FLOOR + 0.4 + j * 0.54, z);
    k.off(1, 0.24, 1, S[3], x, 2.76, z);
    // Moss hangs off its top and has gathered round its foot.
    for (let j = 0; j < 8; j++) {
      const a = (Math.floor(j / 2) * TAU) / 4;
      const u = (j % 2 ? 0.22 : -0.2) + 0.1 * n(i * 8 + j);
      const l = 0.25 + 0.75 * n(i * 8 + j + 40);
      const X = 0.5 * Math.sin(a) + u * Math.cos(a);
      const Z = 0.5 * Math.cos(a) - u * Math.sin(a);
      k.deco(0.34, l, 0.07, MOSS[j % 3], x + X, 2.98 - l, z + Z, { ry: a });
      if (j % 2)
        k.deco(0.5, 0.16 + 0.12 * n(j + i), 0.24, MOSS[(j + 1) % 3], x + X * 1.15, FLOOR + 0.34, z + Z * 1.15, {
          ry: a,
        });
    }
  });
  // Three courses of roof, a comb of stone along the top, and grass where the leaves have rotted.
  k.off(8.2, 0.34, 8.2, S[0], 0, 3, 0);
  k.off(6.4, 0.32, 6.4, S[1], 0, 3.34, 0);
  k.off(4.2, 0.28, 4.2, S[3], 0, 3.66, 0);
  k.deco(8.3, 0.08, 8.3, S[2], 0, 3.02, 0);
  k.deco(6.5, 0.07, 6.5, S[2], 0, 3.36, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.2;
    const d = 2.4 + 1.3 * n(i + 20);
    k.deco(0.9 + n(i), 0.07, 0.8, MOSS[i % 3], d * Math.cos(a), d > 3.1 ? 3.34 : 3.66, d * Math.sin(a) * 0.95, {
      ry: a,
    });
  }
  // Grass and creepers over every edge, clear of the face.
  for (let i = 0; i < 40; i++) {
    const side = i % 4;
    const u = -4 + 0.82 * Math.floor(i / 4) + 0.5 * n(i + 60);
    const l = 0.22 + 0.6 * n(i + 70);
    const x = side < 2 ? u : side === 2 ? -4.12 : 4.12;
    const z = side === 0 ? 4.12 : side === 1 ? -4.12 : u;
    if (side === 0 && Math.abs(u) < 1.8) continue;
    k.deco(side < 2 ? 0.75 : 0.1, l, side < 2 ? 0.1 : 0.75, MOSS[i % 3], x, 3.4 - l, z, { breeze: [0.3, 0] });
    if (i % 2) {
      for (let j = 0; j < 3; j++)
        k.deco(0.06, 0.34, 0.12, MOSS[j], x + 0.14 * (j - 1), 3.34, z * 0.98, { rz: 0.4 * (1 - j), breeze: [0, 0.6] });
    }
  }
  // The face over the way in. It is asleep, but for one eye.
  k.off(2.3, 1, 0.5, S[1], 0, 2.98, 4);
  k.deco(2.5, 0.2, 0.6, S[3], 0, 3.8, 4);
  k.deco(0.5, 0.42, 0.3, S[3], 0, 3.18, 4.2);
  k.deco(1.3, 0.14, 0.1, '#3e463a', 0, 3.02, 4.24);
  for (let i = 0; i < 5; i++) k.deco(0.14, 0.1, 0.06, '#e9e2c8', -0.48 + i * 0.24, 3.06, 4.29);
  k.deco(0.56, 0.3, 0.08, '#3e463a', -0.66, 3.4, 4.23);
  k.deco(0.56, 0.12, 0.12, S[3], -0.66, 3.44, 4.25);
  k.deco(0.56, 0.3, 0.08, '#3e463a', 0.66, 3.4, 4.23);
  k.deco(0.26, 0.24, 0.1, '#ffd23f', 0.62, 3.43, 4.24, { glow: true });
  k.deco(0.09, 0.2, 0.12, '#3e463a', 0.6, 3.45, 4.25);
  for (const s of both) k.deco(0.4, 0.55, 0.3, S[0], s * 1.3, 3.25, 4);
  // The back wall, its middle carved with a sun, and a tree that has taken hold of it all.
  k.off(6, 2.7, 0.5, S[0], 0, FLOOR, -3.55);
  for (let i = 0; i < 14; i++)
    k.deco(
      0.95,
      0.5,
      0.04,
      S[i % 4],
      -2.5 + (i % 6) * 1 + 0.2 * (i % 2),
      FLOOR + 0.1 + Math.floor(i / 6) * 0.85,
      -3.29,
    );
  k.deco(1.1, 1.1, 0.08, '#d9a441', 0, 1.35, -3.27);
  k.deco(1.1, 1.1, 0.07, '#d9a441', 0, 1.35, -3.27, { rz: 0.78 });
  k.deco(0.66, 0.66, 0.1, '#ffd23f', 0, 1.57, -3.26);
  for (const s of both) k.deco(0.1, 0.1, 0.04, '#6b4a1c', s * 0.15, 1.95, -3.2);
  k.deco(0.34, 0.07, 0.04, '#6b4a1c', 0, 1.75, -3.2);
  k.off(1.1, 0.7, 1, ROOT, 2.2, 3.62, -2.4);
  for (const [x, y, z, w, h, d, rz, rx] of [
    [3.7, 0, -2.4, 0.3, 3.5, 0.34, 0.06, 0],
    [3.9, 0, -1.2, 0.22, 3.4, 0.24, -0.05, 0.12],
    [2.6, 0, -4.05, 0.32, 3.8, 0.28, 0.1, 0],
    [1.2, 0.2, -3.98, 0.22, 3.4, 0.2, -0.16, 0],
    [4.05, 0, -3.4, 0.36, 3.3, 0.36, 0.1, 0.1],
  ])
    k.deco(w, h, d, x > 3 ? ROOT : '#7a5a40', x, y, z, { rz, rx });
  for (const [x, z, l, a] of [
    [2.9, -2.2, 1.9, 0.2],
    [2.1, -3.2, 1.8, 1.4],
    [1.1, -1.7, 1.8, -0.5],
  ])
    k.deco(l, 0.24, 0.26, ROOT, x, 3.52, z, { ry: a });
  for (const [x, y, z, w, h, c] of [
    [2.2, 3.9, -2.4, 3.2, 0.1, 1],
    [2.6, 3.72, -2.9, 1.7, 0.28, 0],
  ] as const)
    k.deco(w, h, w * 0.9, MOSS[c], x, y, z, { breeze: 0.1 });
  for (let i = 0; i < 13; i++) {
    const south = i < 7;
    const x = south ? -3.9 + i * 1.3 : i % 2 ? -4.12 : 4.12;
    const z = south ? 4.12 : -3 + (i - 7) * 1.1;
    if (south && Math.abs(x) < 1.4) continue;
    const l = 0.7 + 1.1 * n(i + 40);
    k.deco(0.06, l, 0.06, MOSS[2], x, 3.1 - l, z, { breeze: [0.5, 0] });
    for (let j = 0; j < 4; j++)
      k.deco(0.2, 0.12, 0.14, MOSS[(i + j) % 3], x + 0.08 * (j % 2 ? 1 : -1), 3 - l + (j * l) / 4.5, z, {
        breeze: 0.4,
        ry: i + j,
      });
    if (i % 3 === 0) k.deco(0.16, 0.16, 0.16, '#ff5a8a', x, 2.9 - l * 0.6, z + 0.1, { breeze: 0.3 });
  }
  // The monkeys, facing each other across the floor: hands to the eyes, the ears, the mouth, and the last with a hand
  // held out.
  for (const [i, [x, z]] of [
    [-2.7, 1.5],
    [2.7, 1.5],
    [-2.7, -0.9],
    [2.7, -0.9],
  ].entries()) {
    const s = x < 0 ? 1 : -1;
    const c = '#939c88';
    const d = '#a9b19c';
    const y = FLOOR + 0.5;
    const face = (o: number) => x + s * o;
    k.off(0.8, 0.5, 0.8, S[2], x, FLOOR, z);
    k.deco(0.9, 0.1, 0.9, S[3], x, FLOOR + 0.42, z);
    k.off(0.46, 0.56, 0.5, c, x, y, z);
    k.deco(0.5, 0.2, 0.6, c, face(0.16), y, z);
    k.off(0.46, 0.44, 0.5, c, x, y + 0.55, z);
    k.deco(0.06, 0.3, 0.38, d, face(0.25), y + 0.6, z);
    k.deco(0.14, 0.16, 0.28, d, face(0.27), y + 0.58, z);
    for (const e of both) {
      k.deco(0.16, 0.2, 0.1, d, x, y + 0.68, z + e * 0.29);
      if (i !== 0) k.deco(0.03, 0.07, 0.07, '#2f352b', face(0.285), y + 0.8, z + e * 0.1);
    }
    const hands = [
      [0.3, 0.76, 0.11],
      [0.06, 0.68, 0.34],
      [0.36, 0.6, 0.07],
      [0.42, 0.24, 0.16],
    ][i];
    for (const e of both) {
      k.deco(0.18, 0.18, 0.18, c, face(hands[0]), y + hands[1], z + e * hands[2]);
      k.deco(0.14, 0.44, 0.14, c, face(hands[0] * 0.55), y + 0.26 + 0.16 * hands[1], z + e * 0.29, {
        rz: s * (i === 3 ? 0.9 : -0.35),
      });
    }
    if (i === 3) {
      const X = face(0.44);
      const Y = y + 0.42;
      k.deco(0.05, 0.06, 0.34, '#ffc21a', X, Y + 0.02, z + 0.04);
      k.deco(0.05, 0.2, 0.06, '#ffc21a', X, Y - 0.05, z - 0.2);
      k.deco(0.05, 0.2, 0.06, '#ffc21a', X, Y - 0.05, z - 0.06);
      k.deco(0.05, 0.05, 0.18, '#ffe88a', X, Y + 0.13, z - 0.13);
      k.deco(0.05, 0.05, 0.18, '#d9930f', X, Y - 0.06, z - 0.13);
      k.deco(0.05, 0.12, 0.05, '#ffc21a', X, Y - 0.05, z + 0.17);
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 0.52 + 0.4;
    const x = 4.15 * Math.cos(a);
    const z = 4.15 * Math.sin(a);
    if (z > 3 && Math.abs(x) < 2) continue;
    for (let j = 0; j < 3; j++)
      k.deco(0.14, 0.7, 0.05, MOSS[j], x, 0, z, { ry: a + j * 1.05, rz: 0.5, breeze: [0, 0.6] });
  }
  k.lamp(-1.7, FLOOR + 0.55, -2.9, 5);
  k.lamp(1.7, FLOOR + 0.55, -2.9, 5);
  for (const s of both) {
    k.off(0.5, 0.5, 0.5, S[2], s * 1.7, FLOOR, -2.9);
    k.deco(0.24, 0.2, 0.24, '#ff9a3c', s * 1.7, FLOOR + 0.72, -2.9, { glow: true, emit: 'embers' });
  }
}

/**
 * Ice right through, with crystals that give off their own light. Somebody got here first, and is still here, in the
 * wall, waving.
 */
function ice(k: Kit) {
  const I = ['#bfe6f5', '#a5d8ee', '#8cc6e4', '#d9f3fb'];
  const SNOW = '#f7fcff';
  const DEEP = '#5b9fcb';
  const GLOW = ['#7af0ff', '#b69cff', '#8affd6'];
  const n = (i: number) => hash(i, 5, 233);
  plan(k, [I[1], I[0]], I[2], (x, z, i) => {
    k.off(0.7, 2.72, 0.7, I[i % 2], x, FLOOR, z);
    for (let j = 0; j < 5; j++) {
      const h = 0.8 + 1.5 * n(i * 7 + j);
      const a = j * 1.26 + i;
      k.deco(0.34, h, 0.34, I[j % 4], x + 0.4 * Math.cos(a), FLOOR, z + 0.4 * Math.sin(a), { ry: a });
      k.deco(0.2, 0.24, 0.2, SNOW, x + 0.4 * Math.cos(a), FLOOR + h - 0.02, z + 0.4 * Math.sin(a), { ry: a + 0.5 });
    }
    k.deco(0.72, 2.7, 0.72, I[(i + 3) % 4], x, FLOOR, z, { ry: 0.78 });
  });
  // Slabs for a roof with snow on them, and icicles all round its edge.
  k.off(8.3, 0.3, 8.3, I[2], 0, 3.02, 0);
  k.off(7.9, 0.26, 7.9, SNOW, 0, 3.32, 0);
  k.off(5.6, 0.22, 5.2, SNOW, -0.4, 3.56, -0.3);
  k.off(2.8, 0.2, 2.6, '#fff', -0.8, 3.77, 0.2);
  for (let i = 0; i < 22; i++) {
    const side = i % 3;
    const u = -3.8 + 1.05 * Math.floor(i / 3) + 0.3 * n(i + 10);
    const w = 0.9 + 0.8 * n(i);
    const h = 0.22 + 0.3 * n(i + 20);
    const low = 3.26 - 0.2 * n(i + 25);
    if (side) k.deco(0.55, h, w, i % 2 ? '#fff' : SNOW, side === 1 ? -4 : 4, low, u);
    else k.deco(w, h, 0.55, i % 2 ? '#fff' : SNOW, u, low, 4 + 0.08 * n(i + 5));
  }
  for (let i = 0; i < 46; i++) {
    const side = Math.floor(i / 12);
    const u = -3.9 + (i % 12) * 0.71;
    const l = 0.25 + 0.95 * n(i + 30) ** 2;
    const [x, z] = side === 0 ? [u, 4.08] : side === 1 ? [u, 3.6] : side === 2 ? [-4.05, u] : [4.05, u];
    if (side === 1 && i % 2) continue;
    k.deco(0.17, l * 0.55, 0.17, I[i % 2], x, 3.02 - l * 0.55, z);
    k.deco(0.08, l * 0.5, 0.08, I[3], x, 3.02 - l, z, i % 9 === 0 ? { emit: 'snow' } : {});
  }
  // The back wall, and in it somebody in a ranger's hat, one arm up. A mitten has come out into the air.
  k.off(6.4, 2.72, 0.8, I[1], 0, FLOOR, -3.6);
  for (let i = 0; i < 9; i++)
    k.deco(
      0.5 + 0.5 * n(i + 80),
      0.8 + 1.7 * n(i + 90),
      0.12,
      I[i % 4],
      -2.9 + i * 0.72,
      FLOOR,
      -3.14 + 0.03 * (i % 3),
    );
  const wx = -1.9;
  const wz = -3.05;
  k.deco(1.7, 2.35, 0.1, DEEP, wx, FLOOR + 0.1, wz);
  k.deco(1.5, 2.15, 0.11, '#6fb0d6', wx, FLOOR + 0.2, wz);
  for (const [x, y, w, h, c] of [
    [0, 0.28, 0.17, 0.5, '#3f6b8a'],
    [0.24, 0.28, 0.17, 0.5, '#3f6b8a'],
    [0.12, 0.76, 0.5, 0.6, '#6d9470'],
    [0.12, 1.36, 0.34, 0.32, '#c9b8a4'],
    [0.12, 1.66, 0.66, 0.07, '#8a7550'],
    [0.12, 1.72, 0.36, 0.17, '#8a7550'],
    [-0.2, 0.8, 0.13, 0.46, '#6d9470'],
    [0.5, 1.2, 0.13, 0.62, '#6d9470'],
    [0.04, 1.5, 0.05, 0.06, '#2c4257'],
    [0.2, 1.5, 0.05, 0.06, '#2c4257'],
    [0.12, 1.41, 0.12, 0.04, '#2c4257'],
  ] as const)
    k.deco(w, h, 0.12, c, wx + x, FLOOR + y, wz + 0.005 + (h < 0.1 ? 0.01 : 0));
  k.deco(0.2, 0.22, 0.36, '#e2483d', wx + 0.5, FLOOR + 1.82, wz + 0.2);
  k.deco(0.08, 0.13, 0.12, '#e2483d', wx + 0.37, FLOOR + 1.84, wz + 0.24);
  k.deco(0.24, 0.07, 0.14, '#fff', wx + 0.5, FLOOR + 1.76, wz + 0.1);
  for (const [a, l] of [
    [0.5, 0.5],
    [2.1, 0.42],
    [3.7, 0.5],
    [5.1, 0.36],
  ])
    k.deco(l, 0.03, 0.03, SNOW, wx + 0.5 + 0.28 * Math.cos(a), FLOOR + 1.92 + 0.28 * Math.sin(a), wz + 0.07, { rz: a });
  // Crystals, in the corners and down either side of the way in.
  for (const [i, [x, z, b]] of [
    [2.6, -2.6, 1.5],
    [-2.9, 0.4, 1],
    [2.9, 0.9, 1.15],
    [1.6, -3, 0.8],
  ].entries()) {
    k.off(0.5 * b, 0.7 * b, 0.5 * b, I[2], x, FLOOR, z);
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05 + i;
      const h = b * (0.55 + 0.9 * n(i * 9 + j + 120));
      const c = GLOW[(i + (j % 3 === 2 ? 1 : 0)) % 3];
      k.deco(0.2 * b, h, 0.2 * b, c, x + 0.26 * b * Math.cos(a), FLOOR, z + 0.26 * b * Math.sin(a), {
        rx: 0.3 * Math.sin(a),
        rz: -0.3 * Math.cos(a),
        glow: j % 2 === 0,
      });
    }
    if (i !== 1) k.lamps.push({ x: x - Math.sign(x) * 0.5, y: FLOOR + 1, z: z + 0.4, i: 5, halo: GLOW[i % 3] });
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + 0.5;
    const x = 4.05 * Math.cos(a);
    const z = 4.05 * Math.sin(a);
    if (z > 2.6 && Math.abs(x) < 2.2) continue;
    k.deco(1.5 + n(i + 150), 0.25 + 0.3 * n(i + 160), 1.1, SNOW, x, 0, z, { ry: -a });
  }
}

/**
 * Half under the sand, its paint still bright, between two stone cats. The pictures on its wall are very old, and tell
 * of someone who falls from the sky, finds a key, opens a chest and is crowned.
 */
function desert(k: Kit) {
  const S = ['#dcb77e', '#e8c891', '#cda468', '#f0d6a4'];
  const RED = '#c8553d';
  const BLUE = '#2f7fa8';
  const GOLD = '#f2c14a';
  const INK = '#6b4326';
  const SAND = ['#ecd29a', '#e4c588', '#f3dcab'];
  const n = (i: number) => hash(i, 7, 239);
  plan(k, [S[1], S[3]], S[2], (x, z, i) => {
    // One has come down, and lies where it fell.
    const h = i === 1 ? 1.1 : 2.72;
    k.off(0.96, 0.24, 0.96, S[2], x, FLOOR, z);
    k.off(0.66, h - 0.24, 0.66, S[1], x, FLOOR + 0.24, z);
    k.deco(0.6, h - 0.26, 0.6, S[0], x, FLOOR + 0.24, z, { ry: 0.78 });
    for (let j = 0; j < (i === 1 ? 1 : 4); j++)
      k.deco(0.72, 0.12, 0.72, [RED, BLUE, GOLD, RED][j], x, FLOOR + 0.5 + j * 0.16 + (j > 1 ? 1.1 : 0), z);
    if (i === 1) {
      k.deco(0.5, 0.14, 0.5, S[3], x + 0.05, FLOOR + 1.08, z, { rz: 0.2, ry: 0.3 });
      return;
    }
    k.off(1, 0.36, 1, BLUE, x, 2.66, z);
    for (let j = 0; j < 4; j++) {
      const a = (j * TAU) / 4;
      k.deco(0.3, 0.34, 0.06, GOLD, x + 0.5 * Math.sin(a), 2.66, z + 0.5 * Math.cos(a), { ry: a });
    }
  });
  k.off(1.9, 0.6, 0.62, S[1], 3.2, 0, 4.9 - 0.75, {});
  k.deco(0.14, 0.64, 0.66, RED, 2.7, -0.01, 4.15);
  k.deco(0.14, 0.64, 0.66, BLUE, 3.6, -0.01, 4.15);
  k.off(0.8, 0.42, 0.7, BLUE, 1.85, 0, 4.15);
  // The roof, with its corner gone where the column was, under a cornice with a winged sun over the way in.
  k.off(5.8, 0.36, 8.2, S[1], -1.2, 3.02, 0);
  k.off(2.4, 0.36, 5.9, S[1], 2.9, 3.02, -1.15);
  k.deco(1.1, 0.34, 1, S[2], 2, 3.03, 2.2, { ry: 0.3 });
  k.off(5.9, 0.36, 0.5, S[3], -1.25, 3.38, 3.95);
  k.off(0.5, 0.36, 8.2, S[3], -4, 3.38, 0);
  k.off(8.2, 0.36, 0.5, S[3], 0, 3.38, -3.95);
  k.deco(5.92, 0.1, 0.56, BLUE, -1.25, 3.44, 3.95);
  k.deco(8.22, 0.1, 0.56, RED, 0, 3.44, -3.95);
  k.deco(0.56, 0.56, 0.14, RED, -0.6, 3.1, 4.14);
  k.deco(0.56, 0.56, 0.13, RED, -0.6, 3.1, 4.14, { rz: 0.78 });
  for (const s of both) {
    for (let j = 0; j < 4; j++)
      k.deco(
        0.42,
        0.34 - j * 0.06,
        0.1,
        [GOLD, BLUE, GOLD, RED][j],
        -0.6 + s * (0.52 + j * 0.4),
        3.24 - j * 0.02,
        4.14,
        { rz: s * 0.1 },
      );
  }
  // The story, in four pictures along the back, each a red frame round pale plaster.
  k.off(6.2, 2.72, 0.5, S[1], 0, FLOOR, -3.6);
  k.deco(6.2, 0.14, 0.06, BLUE, 0, 2.62, -3.33);
  k.deco(6.2, 0.14, 0.06, RED, 0, 0.62, -3.33);
  const Z = -3.28;
  for (let i = 0; i < 4; i++) {
    const x = -2.28 + i * 1.52;
    const at = (u: number, v: number, w: number, h: number, c: string, rz = 0) =>
      k.deco(w, h, 0.04, c, x + u, 0.95 + v, Z + 0.03, rz ? { rz } : {});
    k.deco(1.36, 1.56, 0.05, RED, x, 0.9, Z - 0.03);
    k.deco(1.22, 1.42, 0.06, '#f6e6c4', x, 0.97, Z - 0.03);
    const body = (u: number, v: number, up = 0) => {
      at(u, v, 0.09, 0.26, INK);
      at(u + 0.12, v, 0.09, 0.26, INK);
      at(u + 0.06, v + 0.24, 0.24, 0.28, BLUE);
      at(u + 0.06, v + 0.54, 0.18, 0.18, INK);
      for (const s of both) at(u + 0.06 + s * 0.17, v + (up ? 0.42 : 0.24), 0.07, 0.26, INK, s * (up ? -0.35 : 0.3));
    };
    if (i === 0) {
      at(0, 1.08, 0.86, 0.12, RED);
      at(0, 1.18, 0.62, 0.12, GOLD);
      at(-0.3, 0.76, 0.03, 0.36, INK, -0.6);
      at(0.3, 0.76, 0.03, 0.36, INK, 0.6);
      body(-0.06, 0.1, 1);
    } else if (i === 1) {
      body(-0.38, 0.06, 0);
      at(0.26, 0.62, 0.3, 0.3, GOLD);
      at(0.26, 0.7, 0.13, 0.13, '#f6e6c4');
      at(0.26, 0.2, 0.09, 0.44, GOLD);
      at(0.36, 0.2, 0.14, 0.07, GOLD);
      at(0.34, 0.34, 0.1, 0.07, GOLD);
      for (let j = 0; j < 3; j++) at(0.26 + (j - 1) * 0.3, 1.08 + (j === 1 ? 0.08 : 0), 0.05, 0.16, RED, (1 - j) * 0.6);
    } else if (i === 2) {
      body(-0.42, 0.06, 1);
      at(0.24, 0.06, 0.6, 0.3, INK);
      at(0.24, 0.1, 0.5, 0.05, GOLD);
      at(0.24, 0.24, 0.12, 0.14, GOLD);
      at(0.24, 0.56, 0.6, 0.18, INK, 0.45);
      for (let j = 0; j < 4; j++) at(0.05 + j * 0.14, 0.42 + 0.05 * (j % 2), 0.08, 0.1, GOLD);
    } else {
      body(-0.06, 0.14, 1);
      at(0, 0.06, 0.8, 0.08, RED);
      at(0, 0.88, 0.3, 0.1, GOLD);
      for (let j = 0; j < 3; j++) at((j - 1) * 0.11, 0.96, 0.06, 0.12, GOLD);
      for (const s of both) {
        for (let j = 0; j < 2; j++)
          at(s * (0.42 + 0.1 * j), 0.3 + 0.44 * j, 0.13, 0.13, [BLUE, RED, GOLD][(j + (s > 0 ? 1 : 0)) % 3], 0.78);
      }
    }
  }
  // The cats. One of them has seen you.
  for (const s of both) {
    const x = s * 2.75;
    const z = 1.5;
    const c = '#c99a5c';
    const d = '#b78748';
    const y = FLOOR + 0.45;
    k.off(0.9, 0.45, 1.5, S[2], x, FLOOR, z);
    k.deco(0.96, 0.1, 1.56, BLUE, x, FLOOR + 0.3, z);
    k.off(0.5, 0.62, 0.72, c, x, y, z - 0.22);
    k.off(0.42, 0.86, 0.4, c, x, y, z + 0.2);
    k.off(0.44, 0.38, 0.42, c, x, y + 0.84, z + 0.26);
    for (const e of both) {
      k.deco(0.12, 0.2, 0.12, d, x + e * 0.14, y + 1.2, z + 0.2);
      k.deco(0.14, 0.12, 0.34, c, x + e * 0.12, y, z + 0.52);
      k.deco(0.1, 0.4, 0.3, d, x + e * 0.26, y, z - 0.3);
    }
    k.deco(0.47, 0.13, 0.45, GOLD, x, y + 0.72, z + 0.24);
    k.deco(0.12, 0.12, 0.06, BLUE, x, y + 0.7, z + 0.48);
    k.deco(0.18, 0.12, 0.1, '#dbb077', x, y + 0.88, z + 0.49);
    k.deco(0.07, 0.05, 0.04, INK, x, y + 0.98, z + 0.55);
    k.deco(0.1, 0.1, 0.7, d, x, y + 0.04, z - 0.75, { rx: 0.5 });
    // This one looks the way you come from, and that one straight at the chest, but for its eyes.
    for (const e of both) {
      k.deco(0.12, 0.09, 0.03, s > 0 ? '#8affa8' : INK, x + e * 0.11, y + 1.05, z + 0.475, s > 0 ? { glow: true } : {});
      if (s > 0) k.deco(0.04, 0.09, 0.035, INK, x + e * 0.11 - 0.03, y + 1.05, z + 0.48);
    }
  }
  for (const s of both) {
    k.off(0.3, 0.8, 0.3, S[2], s * 3.3, FLOOR, -1.9);
    k.off(0.62, 0.2, 0.62, INK, s * 3.3, FLOOR + 0.8, -1.9);
    k.deco(0.4, 0.16, 0.4, '#ff8a3c', s * 3.3, FLOOR + 0.96, -1.9, { glow: true, emit: 'embers' });
    k.lamps.push({ x: s * 2.9, y: FLOOR + 1.5, z: -2, i: 6 });
  }
  // The desert is coming in from the west.
  for (const [i, [x, z, w, d, h]] of [
    [-3.9, 0.6, 1.7, 4.6, 0.95],
    [-3.5, 1.2, 1.7, 3.4, 0.62],
    [-2.9, 0.2, 1.6, 3.8, 0.42],
    [-3.7, -1.6, 1.8, 2.6, 0.7],
    [-4, 3.4, 1.4, 2, 0.5],
  ].entries())
    k.off(w, h, d, SAND[i % 3], x + 0.1, 0, z);
  for (let i = 0; i < 12; i++)
    k.deco(
      0.7 + 0.8 * n(i),
      0.02 + 0.012 * (i % 3),
      0.5 + 0.6 * n(i + 20),
      SAND[i % 3],
      -2.6 + 4.6 * n(i + 40),
      FLOOR,
      -2.4 + 5.8 * n(i + 60),
      { ry: n(i + 80) * 3 },
    );
}
