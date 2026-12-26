// Treasure: a chest of it, and gold in a heap.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both, chestAt } from '../../../../engine/pieces/parts.ts';
import { choice, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';

piece('Gameplay markers', 'ground', 'Pirate chest', { look: choice('wood', 'wood', 'gilded') }, (k, { look }) =>
  chestAt(k, 0, 0, 0, look),
);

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
/** A heap `r` across: how high it is, and `top` is how high `out` of the way from its middle to its edge. */
type Heap = {
  r: number;
  seed: number;
  half: number;
  high: number;
  top: (n: number) => number;
  chance: (n: number) => number;
};

function heapSteps(k: Kit, { r, seed, high, chance }: Heap, steps: number) {
  for (let i = 0; i < steps; i++) {
    // Eight sides, from four boxes laid across each other, and none of it quite over the last.
    const w = r * (1 - i / steps) * 0.96;
    const y = (high * i) / steps;
    const h = high / steps;
    const colour = COINS[(i + seed) % 2];
    const other = COINS[((i + seed) % 2) + 2];
    const x = i ? 0.05 * r * (chance(i + 10) - 0.5) : 0;
    const z = i ? 0.05 * r * (chance(i + 20) - 0.5) : 0;
    k.box(w, h, w * 0.42, colour, x, y, z, { off: true, deco: r < 2 });
    k.box(w * 0.42, h - 0.008, w, colour, x, y, z, { off: true, deco: r < 2 });
    for (const side of both) k.deco(w * 0.985, h - 0.015, w * 0.4, other, x, y, z, { ry: side * 0.785 });
    // Its edge has slid.
    for (let j = 0; j < 5 + w * 2; j++) {
      const angle = j * 2.4 + i * 1.3 + seed;
      const out = (w / 2) * (0.94 + 0.1 * chance(i * 20 + j));
      const big = 0.16 + 0.22 * chance(i * 20 + j + 7);
      k.deco(
        big * 1.5,
        h * (0.45 + 0.4 * chance(i * 20 + j + 3)),
        big,
        COINS[(i + j) % 4],
        x + Math.cos(angle) * out,
        y,
        z + Math.sin(angle) * out,
        { ry: angle + 0.4, rz: 0.2 * (chance(j) - 0.5) },
      );
    }
  }
}

/**
 * Coins by the hundred would be too many boxes, so they lie thick where they catch the eye: on the edges of each step
 * and out on the ground.
 */
function coins(k: Kit, { r, half, top, chance }: Heap) {
  for (let i = 0; i < 16 + r * 16; i++) {
    const angle = i * 2.4 + chance(i);
    const out = 0.12 + 0.98 * Math.sqrt((i + 0.5) / (16 + r * 16));
    const x = Math.cos(angle) * out * half;
    const z = Math.sin(angle) * out * half;
    const big = 0.13 + 0.05 * chance(i + 200);
    k.deco(big, 0.035, big, COINS[i % 4], x, top(out) + 0.004 + 0.05 * chance(i + 300), z, {
      ry: angle,
      rx: 0.7 * (chance(i + 400) - 0.5),
      rz: 0.7 * (chance(i + 500) - 0.5),
    });
  }
}

function gemsAndCups(k: Kit, { r, seed, half, top, chance }: Heap) {
  for (let i = 0; i < 3 + r * 2; i++) {
    const angle = i * 2.1 + seed;
    const out = 0.3 + 0.62 * chance(i + 40);
    gem(
      k,
      Math.cos(angle) * out * half,
      top(out) + 0.01,
      Math.sin(angle) * out * half,
      0.1 + 0.07 * chance(i + 60),
      GEMS[(i + seed) % 5],
      angle,
    );
  }
  for (let i = 0; i < Math.ceil(r); i++) {
    const angle = i * 2.6 + seed * 0.7 + 0.6;
    const out = 0.55 + 0.25 * chance(i + 80);
    goblet(
      k,
      Math.cos(angle) * out * half,
      top(out),
      Math.sin(angle) * out * half,
      angle,
      GEMS[(i + seed) % 5],
      i % 2 === 1,
    );
  }
}

/** Somebody's sword, left where they stuck it. */
function sword(k: Kit, { r, half, top }: Heap) {
  if (r >= 2.5) {
    const x = half * 0.4;
    const z = -half * 0.3;
    const y = top(0.5);
    k.deco(0.09, 0.95, 0.03, '#dfe6ee', x, y - 0.15, z, { rz: 0.22 });
    k.deco(0.42, 0.07, 0.09, COINS[1], x - 0.2, y + 0.77, z, { rz: 0.22 });
    k.deco(0.07, 0.26, 0.07, '#7a1f2e', x - 0.24, y + 0.82, z, { rz: 0.22 });
    k.deco(0.11, 0.11, 0.11, GEMS[0], x - 0.28, y + 1.06, z, { rz: 0.22 });
  }
}

function pearls(k: Kit, { r, half, top }: Heap) {
  if (r >= 2) {
    for (let i = 0; i < 11; i++) {
      const angle = 0.9 + i * 0.13;
      const out = 0.72 + 0.1 * Math.sin(i * 0.9);
      k.deco(
        0.07,
        0.07,
        0.07,
        i % 5 === 2 ? '#fff' : '#f1e8f4',
        Math.cos(angle) * out * half,
        top(out) + 0.01,
        Math.sin(angle) * out * half,
      );
    }
  }
}

/** Glints that come up out of the gold and go again, a few at a time. */
function glints(k: Kit, { r, seed, half, top, chance }: Heap) {
  for (let round = 0; round < 3; round++)
    k.moving(
      {
        kind: 'rock',
        axis: 'lift',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        swing: 0.075,
        rate: 1.7 + round * 0.45,
        phase: round * 2.1 + seed,
      },
      () => {
        for (let i = 0; i < 2 + r; i++) {
          const angle = (i * 3 + round) * 1.7 + seed;
          const out = 0.2 + 0.68 * chance(i * 3 + round + 90);
          k.deco(
            0.06,
            0.06,
            0.06,
            '#fffbe0',
            Math.cos(angle) * out * half,
            top(out) - 0.035,
            Math.sin(angle) * out * half,
            {
              glow: true,
              ry: angle,
              rz: 0.78,
            },
          );
        }
      },
    );
}

/** Gold spilled over the ground, `r` metres across, to look at. The bigger it is, the better what is on top. */
piece(
  'Cover and props',
  'ground',
  'Treasure heap',
  { r: num(2, 1, 5, 0.5), seed: num(1, 0, 99, 1) },
  (k, { r, seed }) => {
    const chance = (i: number) => hash(i, seed, 211);
    const half = r / 2;
    const high = 0.16 + 0.17 * r;
    const steps = Math.max(2, Math.round(high / 0.2));
    /** How high the heap is, `d` of the way out from its middle. */
    const top = (out: number) => (out > 0.94 ? 0 : (high * Math.ceil((1 - out) * steps)) / steps);
    const heap: Heap = { r, seed, half, high, top, chance };
    heapSteps(k, heap, steps);
    coins(k, heap);
    gemsAndCups(k, heap);
    // Bars, stacked crosswise.
    if (r >= 2) {
      for (let i = 0; i < 6; i++) {
        const x = -half * 0.62 + (i % 3) * 0.17;
        const y = top(0.6) + (i > 2 ? 0.1 : 0);
        if (i < 5)
          k.deco(
            i > 2 ? 0.44 : 0.13,
            0.1,
            i > 2 ? 0.13 : 0.44,
            COINS[2 - (i % 2)],
            i > 2 ? -half * 0.62 + 0.17 : x,
            y,
            half * 0.42 + (i > 2 ? (i - 3.5) * 0.17 : 0),
          );
      }
    }
    if (r >= 1.5) crown(k, 0.06 * half, high, -0.04 * half, 0.5 + seed);
    sword(k, heap);
    pearls(k, heap);
    glints(k, heap);
  },
);
