// Moltenmouth: a face the size of a hill, cut in the side of the volcano, that lava used to pour out of.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { piece } from '../piece.ts';
import { BASALT, both, BRASS, brazier, EDGE, EMBER, FLAME, INK, MAGMA, MOSS, pick } from './stone.ts';

const STONE = ['#5b5866', '#524f5d', '#64606f', '#4b4855'];

function brow(k: Kit) {
  // Three blocks to each side, higher as they go out, as if it had just been woken.
  for (const s of both) {
    for (let i = 0; i < 3; i++) {
      k.off(3.1, 1.7, 5.4 + (i === 1 ? 0.5 : 0), STONE[i], s * (2 + i * 2.8), 9.3 + i * 0.75, -0.4);
      k.deco(3.2, 0.24, 5.9, EDGE, s * (2 + i * 2.8), 10.9 + i * 0.75, -0.4);
    }
    // The eyes, deep set and alight.
    k.off(5, 2.8, 0.5, INK, s * 5, 7, 0.4);
    k.deco(3.4, 1.7, 0.2, MAGMA, s * 5, 7.45, 0.68, { glow: true });
    k.deco(2.2, 1.2, 0.2, EMBER, s * 4.8, 7.7, 0.76, { glow: true });
    k.deco(0.8, 1.3, 0.2, FLAME, s * 4.6, 7.6, 0.84, { glow: true });
    k.lamps.push({ x: s * 5, y: 8, z: 2.6, i: 9, night: true, halo: EMBER });
    // And what has run from them.
    for (const [x, w, h] of [
      [4.2, 0.5, 3.2],
      [5.4, 0.34, 1.9],
    ])
      k.deco(w, h, 0.14, x < 5 ? EMBER : MAGMA, s * x, 7.1 - h, 2.08, { glow: true });
  }
}

/**
 * A giant's face with its mouth open, 24 m across and 15 high, looking south. The way in is its mouth, 6 m wide with a
 * floor at 0, and goes on behind: meant for a hillside with a tunnel in it.
 */
piece('Landmarks', 'ground', 'Moltenmouth', {}, k => {
  // Cheeks either side of the mouth, stepped back up to the crown.
  for (const s of both) {
    k.footing(6.4, 7, 6, STONE[1], s * 6.4, 0, -1);
    k.footing(3, 9, 5, STONE[3], s * 11, 0, -1.6);
    k.off(4.6, 5.2, 0.9, STONE[2], s * 6.6, 1.6, 2.2);
    k.deco(4.8, 0.2, 1.1, EDGE, s * 6.6, 6.72, 2.2);
    k.off(2, 5.6, 5, STONE[0], s * 9, 6.9, -1.6);
    k.deco(1.5, 1.5, 0.3, BRASS, s * 11, 5.2, 1, { rz: 0.78 });
    k.deco(0.8, 0.8, 0.34, EMBER, s * 11, 5.55, 1.02, { rz: 0.78, glow: true });
    k.off(1.3, 2.4, 1.5, STONE[1], s * 12.4, 6, -1.6);
    k.footing(1.2, 3.4, 1.2, BRASS, s * 12.5, 2.6, -1.4);
  }
  k.off(16, 5.8, 4, STONE[1], 0, 7, -2.2);
  k.off(20, 1.5, 4.6, STONE[0], 0, 12.8, -2);
  k.off(15, 1.4, 4, STONE[2], 0, 14.3, -2.2);
  k.deco(20.3, 0.24, 5, EDGE, 0, 14.12, -2);
  // Upper lip, nose and teeth.
  k.off(7.2, 1.3, 2, STONE[2], 0, 5.8, 1.4);
  k.off(2.9, 3.2, 2.4, STONE[0], 0, 6.8, 1.6);
  k.off(4, 1.2, 2.6, STONE[2], 0, 6.7, 1.9);
  for (const s of both) k.deco(0.9, 0.5, 0.2, MAGMA, s * 1.1, 6.9, 3.22, { glow: true });
  for (let i = 0; i < 4; i++)
    k.off(0.95, i === 0 || i === 3 ? 1.3 : 0.9, 0.9, '#cfc8bd', -2.35 + i * 1.57, i === 0 || i === 3 ? 4.6 : 5, 1.6);
  for (const s of both) k.off(0.9, 1.5, 0.9, '#cfc8bd', s * 2.85, 0, 1.8);
  // The tongue: a ramp of old lava with its cracks alight, out over the lip.
  k.deco(3.9, 0.05, 9, BASALT[3], 0, 0, 1);
  for (let i = 0; i < 9; i++) {
    const u = hash(i, 2, 631) - 0.5;
    k.deco(0.18 + 0.2 * hash(i, 2, 632), 0.07, 1.4, i % 2 ? EMBER : MAGMA, u * 3.2, 0, -3 + i, {
      glow: true,
      ry: u * 1.4,
    });
  }
  brow(k);
  // Its crown is where things grow.
  for (let i = 0; i < 12; i++) {
    const x = -9 + 18 * hash(i, 5, 633);
    const y = Math.abs(x) < 7.2 ? 15.7 : 14.3;
    k.deco(
      1.3 + hash(i, 5, 634),
      0.4 + 0.5 * hash(i, 5, 635),
      1.4,
      pick(MOSS, hash(i, 5, 636)),
      x,
      y,
      -1.6 - 1.6 * hash(i, 5, 637),
      { breeze: 0.1 },
    );
  }
  for (const [x, h] of [
    [-8.2, 3.6],
    [8.6, 2.7],
    [-3, 2],
    [3.4, 1.6],
  ])
    k.deco(1.1, h, 0.12, pick(MOSS, hash(x, 5, 638)), x, 14 - h, x * x > 40 ? 0.94 : 0.33, { breeze: 0.12 });
  for (const s of both) brazier(k, s * 5, 0, 6.4, 1.2, 1.2);
  k.lamps.push({ x: 0, y: 4, z: -1, i: 12, halo: EMBER });
});
