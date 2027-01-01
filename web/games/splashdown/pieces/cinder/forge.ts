// The Skyforge: what is left of the smithy of the giants, up on the crater's rim, under a broken ring.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { chestAt } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import {
  BASALT,
  both,
  BRASS,
  BRASS2,
  brazier,
  courses,
  disc,
  EDGE,
  EMBER,
  FLAME,
  INK,
  MAGMA,
  PALE,
  pick,
  pillar,
  TAU,
} from './stone.ts';

/** The ring's middle, how far it reaches, and which of its 24 stones have fallen. */
const RING = { y: 11.5, r: 12.4, n: 24, z: -4 };
const FALLEN = new Set([2, 3, 4]);

function ring(k: Kit) {
  for (let i = 0; i < RING.n; i++) {
    if (FALLEN.has(i)) continue;
    const a = ((i + 0.5) / RING.n) * TAU;
    const [x, y] = [Math.sin(a) * RING.r, RING.y + Math.cos(a) * RING.r];
    if (y < -1.6) continue;
    const long = (TAU * RING.r) / RING.n;
    const c = pick(BASALT, hash(i, 7, 601));
    const f = { rz: -a };
    k.deco(long + 0.36, 2.5, i % 2 ? 2.34 : 2.4, c, x, y - 1.25, RING.z, f);
    // What can be bumped into and hit, inside the stone that is seen.
    k.off(2.1, 2.1, 2.2, c, x, y - 1.05, RING.z);
    const [ix, iy] = [Math.sin(a) * (RING.r - 1.32), RING.y + Math.cos(a) * (RING.r - 1.32)];
    k.deco(long * 0.86, 0.2, 1.5, i % 2 ? BRASS : BRASS2, ix, iy - 0.1, RING.z, f);
    const [ox, oy] = [Math.sin(a) * (RING.r + 1.3), RING.y + Math.cos(a) * (RING.r + 1.3)];
    k.deco(long * 0.6, 0.5, 2.7, EDGE, ox, oy - 0.25, RING.z, f);
    // A rune cut in every other stone, still hot, on both faces.
    if (i % 2) continue;
    for (const s of both) {
      const z = RING.z + s * 1.22;
      k.deco(0.32, 1.5, 0.08, EMBER, x, y - 0.75, z, { ...f, glow: true });
      // Its branches, both to one side and slanting up.
      for (const [u, l] of i % 4
        ? [
            [0.45, 0.7],
            [0, 0.9],
          ]
        : [
            [0.5, 0.8],
            [-0.35, 0.8],
          ]) {
        const [bx, by] = [x + Math.sin(a) * u + Math.cos(a) * 0.36, y + Math.cos(a) * u - Math.sin(a) * 0.36];
        k.deco(l, 0.24, 0.12, FLAME, bx, by - 0.12, z, { rz: 0.6 - a, glow: true });
      }
    }
  }
  // Hot where it broke.
  for (const [i, s] of [
    [2, -1],
    [5, 1],
  ]) {
    const a = (i / RING.n) * TAU - s * 0.01;
    const [x, y] = [Math.sin(a) * RING.r, RING.y + Math.cos(a) * RING.r];
    k.deco(0.3, 1.9, 1.8, EMBER, x, y - 0.95, RING.z, {
      rz: -a,
      glow: true,
      ...(s < 0 ? { emit: 'embers' as const } : {}),
    });
  }
  for (const s of both) {
    k.footing(4.6, 1.5, 4.2, BASALT[1], s * 7.4, 0, RING.z);
    k.deco(4.8, 0.2, 4.4, EDGE, s * 7.4, 1.42, RING.z);
    k.off(3.2, 1.6, 3.2, BASALT[2], s * 7.6, 1.5, RING.z);
    k.lamps.push({ x: s * 8, y: 5, z: RING.z + 2.2, i: 9, night: true, halo: EMBER });
  }
  k.lamps.push({ x: 0, y: 21.6, z: RING.z + 1.6, i: 9, night: true, halo: EMBER });
}

/** The fire under the ring: a tower of a furnace open to the south, with an iron pot over it. */
function furnace(k: Kit) {
  const z = RING.z - 1;
  k.footing(7.4, 0.5, 6, BASALT[3], 0, 0, z);
  for (const s of both) k.off(1.7, 3.6, 5, BASALT[0], s * 2.6, 0.5, z);
  k.off(6.9, 3.6, 1.4, BASALT[1], 0, 0.5, z - 2);
  k.off(7.2, 1, 5.4, BASALT[2], 0, 4.1, z);
  k.deco(7.4, 0.2, 5.6, BRASS, 0, 4.02, z);
  k.off(5, 1.5, 3.8, BASALT[0], 0, 5.1, z);
  k.off(3.4, 1.8, 2.8, BASALT[3], 0, 6.6, z);
  k.deco(3.7, 0.3, 3.1, BRASS2, 0, 8.2, z);
  k.deco(2.4, 0.3, 1.8, MAGMA, 0, 8.36, z, { glow: true, emit: 'embers' });
  k.deco(1.2, 0.2, 1, '#fff', 0, 9.2, z, { hide: true, emit: 'smoke' });
  // The bed of the fire, and light on the lip.
  k.off(3.5, 0.7, 3, INK, 0, 0.5, z + 0.2);
  k.deco(3.3, 0.16, 2.9, MAGMA, 0, 1.2, z + 0.2, { glow: true });
  for (let i = 0; i < 9; i++) {
    const r = (n: number) => hash(i, 3, 610 + n);
    k.deco(
      0.5 + 0.4 * r(1),
      0.4 + 0.9 * r(2),
      0.5,
      pick([EMBER, FLAME, MAGMA], r(3)),
      -1.3 + 2.6 * r(4),
      1.3,
      z - 0.6 + 1.6 * r(5),
      {
        glow: true,
        breeze: 0.3,
        ry: r(6) * 3,
      },
    );
  }
  k.lamps.push({ x: 0, y: 2.4, z: z + 2.4, i: 14, halo: EMBER });
}

/** The anvil, as long as a boat, with the hammer lying where it was let go. */
function anvil(k: Kit) {
  const z = 3.4;
  k.footing(3.4, 0.5, 2.4, '#5b5f6e', 0, 0, z);
  k.off(1.9, 0.7, 1.5, '#4c505e', 0, 0.5, z);
  k.box(4.6, 0.8, 2, '#6d7280', 0, 1.2, z);
  k.deco(4.7, 0.14, 2.1, '#8d93a2', 0, 1.88, z);
  k.off(1.4, 0.55, 1.2, '#6d7280', -2.9, 1.4, z);
  k.off(0.9, 0.34, 0.7, '#8d93a2', -3.9, 1.55, z);
  k.deco(1.9, 0.12, 0.5, EMBER, 0.6, 2.01, z, { glow: true, ry: 0.3 });
  k.stairs(3.8, 0, z + 0.1, 1.4, 3, 'w', BASALT[1], 0.5, 0.6);
  // The hammer.
  k.off(2, 1.7, 3, '#5b5f6e', 7.4, 0, 6);
  k.deco(2.16, 0.3, 0.3, BRASS, 7.4, 1.2, 5);
  k.deco(2.16, 0.3, 0.3, BRASS, 7.4, 1.2, 7);
  k.off(4.4, 0.5, 0.56, '#6b4429', 4.6, 0.5, 6);
  for (let i = 0; i < 4; i++) k.deco(0.24, 0.6, 0.66, BRASS2, 3 + i * 0.7, 0.45, 6);
}

/** Broken walls round the back and sides, with a walk along the top of the west one. */
function court(k: Kit) {
  // The west range: rooms under a flat roof to look out from, reached by steps at its south end.
  k.box(5, 0.35, 11, BASALT[2], -11.5, 3.4, -1.5);
  k.wall(
    'z',
    -13.8,
    -1.5,
    11,
    3.4,
    [
      [-3, 1.6, 1.1, 2.4],
      [1.5, 1.6, 1.1, 2.4],
    ],
    BASALT[0],
    0,
    0.5,
    EDGE,
  );
  k.wall('x', -11.5, -6.8, 4.1, 3.4, [[0.2, 1.6, 0, 2.5]], BASALT[1], 0, 0.5, EDGE);
  k.wall('x', -11.5, 3.8, 4.1, 3.4, [[0.6, 1.7, 0, 2.5]], BASALT[1], 0, 0.5, EDGE);
  for (const z of [-4.6, -1.4, 1.8]) {
    k.off(0.8, 3.4, 0.8, BASALT[3], -9.4, 0, z);
    k.deco(1, 0.3, 1, EDGE, -9.4, 3.1, z);
  }
  k.railing([-14, -7, -9, 4], 3.75, [['e', 2.6, 1.7]], 0.75, BASALT[1], 0.4);
  k.stairs(-8.3, 0, 6.65, 1.5, 7, 'n', BASALT[1], 3.75 / 7, 0.6);
  k.box(1.5, 0.35, 1.7, BASALT[2], -8.3, 3.4, 2.05);
  courses(
    k,
    'z',
    -14.08,
    -7,
    4,
    0,
    3.3,
    3,
    (z, y) => y > 0.4 && y < 2.6 && (Math.abs(z + 4.5) < 1.7 || Math.abs(z) < 1.7),
  );
  // The east wall, fallen in to stumps.
  for (let i = 0; i < 6; i++) {
    const z = -8 + i * 2.3;
    const h = [3.8, 4.6, 2.2, 1.1, 2.7, 1.3][i];
    if (i === 3) continue;
    pillar(k, 13, 0, z, h, 1.5, i);
  }
  k.off(0.7, 1.1, 9, BASALT[3], 13, 0, -3);
  // Along the back, columns with a lintel over three of them.
  for (const [x, h] of [
    [-5.6, 5.4],
    [-2, 5.4],
    [2, 5.4],
    [5.8, 3.4],
    [9.8, 4.4],
  ])
    pillar(k, x, 0, -9, h, 1.2, Math.round(x + 9));
  k.off(9.4, 0.9, 1.3, BASALT[2], -1.8, 5.4, -9);
  k.deco(9.6, 0.2, 1.5, BRASS2, -1.8, 5.34, -9);
  for (const x of [-4.6, -2.7, -0.8, 1.1]) k.deco(0.5, 0.5, 0.08, EMBER, x, 5.62, -8.3, { glow: true, rz: 0.78 });
  // The stones that fell out of the ring.
  k.off(2.4, 1.9, 2.3, BASALT[0], 10, 0, 3.4);
  k.deco(0.3, 1.2, 0.1, EMBER, 10, 0.3, 4.6, { glow: true, rz: 0.5 });
  k.off(1.7, 1.2, 1.6, BASALT[2], 10.4, 0, 6.2);
  k.deco(3, 1, 1.6, BASALT[1], 8.7, 0, 0.6, { ry: 0.7, rz: 0.2 });
}

/** The smithy of giants. 28 m by 20, open to the south, and level ground all round. */
piece('Landmarks', 'ground', 'Skyforge', {}, k => {
  k.tint(-14, -10, 14, 10, BASALT[0]);
  for (let i = 0; i < 26; i++) {
    const [x, z] = [-12 + 24 * hash(i, 1, 621), -8 + 16 * hash(i, 1, 622)];
    k.deco(1.6 + hash(i, 1, 623), 0.04, 1.4, pick(PALE, hash(i, 1, 624)), x, 0, z);
  }
  disc(k, 'deco', 3.6, 0.045, BRASS2, 0, 0, 3.4);
  disc(k, 'deco', 3.2, 0.055, BASALT[3], 0, 0, 3.4);
  ring(k);
  furnace(k);
  anvil(k);
  court(k);
  for (const [x, z] of [
    [-5.6, 8],
    [4.4, 8.4],
    [11.4, -7.4],
  ])
    brazier(k, x, 0, z, 1, 1);
  chestAt(k, -12.6, 0, -5.4, 'gilded', true);
  chestAt(k, -12.6, 3.75, -5.6, 'wood', true);
  k.lamps.push({ x: -11.4, y: 2.6, z: -1.5, i: 6, halo: EMBER });
});
