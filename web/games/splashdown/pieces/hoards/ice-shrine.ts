// The shrine in the ice.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { FLOOR, plan } from './shrine.ts';

const ICE = ['#bfe6f5', '#a5d8ee', '#8cc6e4', '#d9f3fb'];
const SNOW = '#f7fcff';
const ICE_DEEP = '#5b9fcb';
const GLOW = ['#7af0ff', '#b69cff', '#8affd6'];
const iceHash = (i: number) => hash(i, 5, 233);
const WAVER_X = -1.9;
const WAVER_Z = -3.05;

function iceColumns(k: Kit) {
  plan(k, [ICE[1], ICE[0]], ICE[2], (x, z, i) => {
    k.off(0.7, 2.72, 0.7, ICE[i % 2], x, FLOOR, z);
    for (let j = 0; j < 5; j++) {
      const h = 0.8 + 1.5 * iceHash(i * 7 + j);
      const angle = j * 1.26 + i;
      k.deco(0.34, h, 0.34, ICE[j % 4], x + 0.4 * Math.cos(angle), FLOOR, z + 0.4 * Math.sin(angle), { ry: angle });
      k.deco(0.2, 0.24, 0.2, SNOW, x + 0.4 * Math.cos(angle), FLOOR + h - 0.02, z + 0.4 * Math.sin(angle), {
        ry: angle + 0.5,
      });
    }
    k.deco(0.72, 2.7, 0.72, ICE[(i + 3) % 4], x, FLOOR, z, { ry: 0.78 });
  });
}

/** Slabs for a roof with snow on them, and icicles all round its edge. */
function iceRoof(k: Kit) {
  k.off(8.3, 0.3, 8.3, ICE[2], 0, 3.02, 0);
  k.off(7.9, 0.26, 7.9, SNOW, 0, 3.32, 0);
  k.off(5.6, 0.22, 5.2, SNOW, -0.4, 3.56, -0.3);
  k.off(2.8, 0.2, 2.6, '#fff', -0.8, 3.77, 0.2);
  for (let i = 0; i < 22; i++) {
    const side = i % 3;
    const along = -3.8 + 1.05 * Math.floor(i / 3) + 0.3 * iceHash(i + 10);
    const w = 0.9 + 0.8 * iceHash(i);
    const h = 0.22 + 0.3 * iceHash(i + 20);
    const low = 3.26 - 0.2 * iceHash(i + 25);
    if (side) k.deco(0.55, h, w, i % 2 ? '#fff' : SNOW, side === 1 ? -4 : 4, low, along);
    else k.deco(w, h, 0.55, i % 2 ? '#fff' : SNOW, along, low, 4 + 0.08 * iceHash(i + 5));
  }
  for (let i = 0; i < 46; i++) {
    const side = Math.floor(i / 12);
    const along = -3.9 + (i % 12) * 0.71;
    const long = 0.25 + 0.95 * iceHash(i + 30) ** 2;
    const [x, z] = [
      [along, 4.08],
      [along, 3.6],
      [-4.05, along],
      [4.05, along],
    ][side];
    if (side === 1 && i % 2) continue;
    k.deco(0.17, long * 0.55, 0.17, ICE[i % 2], x, 3.02 - long * 0.55, z);
    k.deco(0.08, long * 0.5, 0.08, ICE[3], x, 3.02 - long, z, i % 9 === 0 ? { emit: 'snow' } : {});
  }
}

/** Somebody in a ranger's hat, one arm up. A mitten has come out into the air. */
function waver(k: Kit) {
  k.deco(1.7, 2.35, 0.1, ICE_DEEP, WAVER_X, FLOOR + 0.1, WAVER_Z);
  k.deco(1.5, 2.15, 0.11, '#6fb0d6', WAVER_X, FLOOR + 0.2, WAVER_Z);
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
    k.deco(w, h, 0.12, c, WAVER_X + x, FLOOR + y, WAVER_Z + 0.005 + (h < 0.1 ? 0.01 : 0));
  k.deco(0.2, 0.22, 0.36, '#e2483d', WAVER_X + 0.5, FLOOR + 1.82, WAVER_Z + 0.2);
  k.deco(0.08, 0.13, 0.12, '#e2483d', WAVER_X + 0.37, FLOOR + 1.84, WAVER_Z + 0.24);
  k.deco(0.24, 0.07, 0.14, '#fff', WAVER_X + 0.5, FLOOR + 1.76, WAVER_Z + 0.1);
  for (const [angle, long] of [
    [0.5, 0.5],
    [2.1, 0.42],
    [3.7, 0.5],
    [5.1, 0.36],
  ])
    k.deco(
      long,
      0.03,
      0.03,
      SNOW,
      WAVER_X + 0.5 + 0.28 * Math.cos(angle),
      FLOOR + 1.92 + 0.28 * Math.sin(angle),
      WAVER_Z + 0.07,
      { rz: angle },
    );
}

/** Crystals, in the corners and down either side of the way in. */
function glowingCrystals(k: Kit) {
  for (const [i, [x, z, big]] of [
    [2.6, -2.6, 1.5],
    [-2.9, 0.4, 1],
    [2.9, 0.9, 1.15],
    [1.6, -3, 0.8],
  ].entries()) {
    k.off(0.5 * big, 0.7 * big, 0.5 * big, ICE[2], x, FLOOR, z);
    for (let j = 0; j < 6; j++) {
      const angle = j * 1.05 + i;
      const h = big * (0.55 + 0.9 * iceHash(i * 9 + j + 120));
      const colour = GLOW[(i + (j % 3 === 2 ? 1 : 0)) % 3];
      k.deco(
        0.2 * big,
        h,
        0.2 * big,
        colour,
        x + 0.26 * big * Math.cos(angle),
        FLOOR,
        z + 0.26 * big * Math.sin(angle),
        {
          rx: 0.3 * Math.sin(angle),
          rz: -0.3 * Math.cos(angle),
          glow: j % 2 === 0,
        },
      );
    }
    if (i !== 1) k.lamps.push({ x: x - Math.sign(x) * 0.5, y: FLOOR + 1, z: z + 0.4, i: 5, halo: GLOW[i % 3] });
  }
}

/**
 * Ice right through, with crystals that give off their own light. Somebody got here first, and is still here, in the
 * wall, waving.
 */
export function ice(k: Kit) {
  iceColumns(k);
  iceRoof(k);
  // The back wall, and in it somebody in a ranger's hat, one arm up. A mitten has come out into the air.
  k.off(6.4, 2.72, 0.8, ICE[1], 0, FLOOR, -3.6);
  for (let i = 0; i < 9; i++)
    k.deco(
      0.5 + 0.5 * iceHash(i + 80),
      0.8 + 1.7 * iceHash(i + 90),
      0.12,
      ICE[i % 4],
      -2.9 + i * 0.72,
      FLOOR,
      -3.14 + 0.03 * (i % 3),
    );
  waver(k);
  glowingCrystals(k);
  for (let i = 0; i < 10; i++) {
    const angle = i * 0.63 + 0.5;
    const x = 4.05 * Math.cos(angle);
    const z = 4.05 * Math.sin(angle);
    if (z > 2.6 && Math.abs(x) < 2.2) continue;
    k.deco(1.5 + iceHash(i + 150), 0.25 + 0.3 * iceHash(i + 160), 1.1, SNOW, x, 0, z, { ry: -angle });
  }
}
