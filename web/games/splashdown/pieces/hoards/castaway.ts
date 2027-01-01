// Where somebody was washed up, and waited for a ship.
import { C, hash, type Kit } from '../../../../engine/kit.ts';
import { both, chestAt, letters } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { TAU } from './shrine.ts';

const DRIFT = ['#b7a88c', '#a59374', '#c6b99e', '#93805f'];
const SAIL = '#efe6d0';
const PATCH = ['#d86a4a', '#5f8fae', '#e2b04a'];
const ROPE = '#d9c79a';
const PEBBLES = ['#4c515c', '#5b606b', '#434853', '#666b76'];

/** The hut: whatever washed up, stood on end. Open to the south, with a gap to look out to sea by. */
function hutWalls(k: Kit, chance: (n: number) => number, wood: (i: number) => string) {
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
    const h = 1.75 + 0.3 * chance(i);
    const x = -3.62 + i * 0.36;
    k.off(0.32, h, 0.1, wood(i), x, 0, -3.42 + 0.03 * (i % 2));
  }
  for (const [side, x] of [
    [-1, -3.92],
    [1, -0.08],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      if (side > 0 && (i === 3 || i === 4)) {
        k.off(0.1, 0.9, 0.32, wood(i + 30), x, 0, -3.1 + i * 0.36);
        continue;
      }
      k.off(
        0.1,
        1.7 + 0.35 * chance(i + 20 + side),
        0.32,
        wood(i + 20 + side * 9),
        x + 0.03 * (i % 2),
        0,
        -3.1 + i * 0.36,
      );
    }
  }
}

/** An old sail for a roof, patched, held down with rope and stones, its front edge hung out as an awning. */
function sailRoof(k: Kit, seed: number, chance: (n: number) => number) {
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
    k.deco(
      0.5,
      0.3 + 0.2 * chance(i + 50),
      0.03,
      i % 2 ? SAIL : '#e2d7bd',
      -3.8 + i * 0.9,
      2.02 - 0.2 * chance(i + 50),
      0.16,
      {
        breeze: [0.5, 0],
      },
    );
}

/** Inside: a bed of leaves, a crate for a table with a lantern and a book, and a shell for every month. */
function insideHut(k: Kit) {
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
}

/** The days, five to a bundle, on a board by the way in. The last bundle was never finished. */
function tallyBoard(k: Kit, seed: number) {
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
}

/** The fire, still smoking, a fish on a stick over it, and a log to sit on beside the only company there was. */
function campfire(k: Kit) {
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * TAU;
    k.deco(
      0.32,
      0.22,
      0.28,
      ['#8d9096', '#7b7e85', '#a1a4a9'][i % 3],
      -1.4 + 0.62 * Math.cos(angle),
      0,
      1.5 + 0.62 * Math.sin(angle),
      { ry: -angle },
    );
  }
  k.deco(0.9, 0.05, 0.9, '#3a3432', -1.4, 0, 1.5);
  for (let i = 0; i < 4; i++)
    k.deco(0.13, 0.13, 0.85, i % 2 ? '#4a3a30' : '#6b4f3a', -1.4, 0.06 + i * 0.05, 1.5, { ry: i * 0.8, rx: 0.12 });
  k.deco(0.34, 0.12, 0.34, '#ff8a3c', -1.4, 0.05, 1.5, { glow: true, emit: 'embers' });
  k.deco(0.2, 0.05, 0.2, '#3a3432', -1.4, 0.34, 1.5, { emit: 'smoke' });
  k.lamps.push({ x: -1.4, y: 0.6, z: 1.5, i: 5, night: true });
  for (const side of both) {
    k.deco(0.07, 0.95, 0.07, '#7d6546', -1.4 + side * 0.8, 0, 1.5, { rz: side * 0.1 });
    k.deco(0.07, 0.2, 0.07, '#7d6546', -1.4 + side * 0.79, 0.88, 1.5, { rz: -side * 0.6 });
  }
  k.deco(1.9, 0.05, 0.05, '#93805f', -1.4, 0.95, 1.5);
  k.deco(0.62, 0.2, 0.09, '#7fa0b4', -1.45, 0.87, 1.5);
  k.deco(0.16, 0.26, 0.06, '#5f8296', -1.83, 0.84, 1.5);
  k.deco(0.05, 0.05, 0.1, '#20283a', -1.24, 0.99, 1.5);
  k.off(1.9, 0.42, 0.46, C.trunk, -3.6, 0, 1.7);
  for (const side of both) k.deco(0.03, 0.34, 0.38, '#d9b07a', -3.6 + side * 0.96, 0.04, 1.7);
  k.off(0.5, 0.5, 0.5, C.trunk, 0.5, 0, 2.2);
  k.deco(0.44, 0.03, 0.44, '#d9b07a', 0.5, 0.49, 2.2);
}

/** A coconut with a face, and hair. */
function coconut(k: Kit) {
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
}

/** The raft: five logs lashed, two not yet, a mast with what is left of a sail, and the mallet put down. */
function raft(k: Kit, chance: (n: number) => number, seed: number) {
  for (let i = 0; i < 5; i++) {
    const length = 3 + 0.4 * chance(i + 60);
    const x = 4 + 0.15 * (chance(i + 70) - 0.5);
    k.footing(length, 0.46, 0.38, i % 2 ? '#a07c52' : '#93703f', x, 0, 0.4 + i * 0.4);
    k.deco(0.02, 0.26, 0.28, '#e0bd86', x + length / 2, 0.15, 0.4 + i * 0.4);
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
  k.deco(0.5, 0.07, 0.07, C.wood, 4.52, 0.46, 1.55, { ry: 0.8 });
  k.deco(0.16, 0.16, 0.28, '#6d5138', 4.67, 0.46, 1.4, { ry: 0.8 });
}

/** For whoever flies over. */
function message(k: Kit, chance: (n: number) => number) {
  for (const [i, ch] of [...'HELP'].entries()) {
    for (let j = 0; j < 5; j++) {
      for (let u = 0; u < 3; u++) {
        if ((+letters[ch][j] >> (2 - u)) & 1) {
          const at = i * 15 + j * 3 + u;
          k.deco(
            0.33 + 0.07 * chance(at + 100),
            0.16 + 0.1 * chance(at + 200),
            0.33 + 0.06 * chance(at + 300),
            at % 17 === 4 ? '#ffb09a' : PEBBLES[at % 4],
            -5.2 + i * 1.6 + u * 0.38,
            0,
            2.95 + j * 0.38,
            { ry: 0.3 * (chance(at + 400) - 0.5) },
          );
        }
      }
    }
  }
}

/** A hut, a fire and a message in stones, left by somebody who waited for a ship. 12 m by 10. */
piece('Buildings', 'ground', 'Castaway camp', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const chance = (i: number) => hash(i, seed, 223);
  const wood = (i: number) => DRIFT[Math.floor(chance(i + 700) * 4)];
  hutWalls(k, chance, wood);
  sailRoof(k, seed, chance);
  insideHut(k);
  tallyBoard(k, seed);
  chestAt(k, 2, 0, -2, 'wood');
  campfire(k);
  coconut(k);
  raft(k, chance, seed);
  message(k, chance);
});
