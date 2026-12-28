// The meltwater cut right through the pass, leaving a seam of luminous ore on the east bank.
import type { Kit } from '../../../engine/kit.ts';
import { both, glow } from '../../../engine/pieces/parts.ts';
import { piece } from './piece.ts';

const shale = '#47546b';
const rock = '#616d82';
const face = '#7a8492';
const frost = '#e5f6fa';
const moss = '#51835a';
const ore = '#61f8ea';

// Broken columns of basalt. The seams continue across neighbours, but the caps are all different heights.
function crag(k: Kit, x: number, z: number, w: number, d: number, h: number, foot = 0) {
  const c = k.rnd() < 0.5 ? shale : rock;
  k.off(w, h - foot, d, c, x, foot, z);
  for (const band of [6, 14, 23, 32]) {
    if (band < foot || band > h - 2) continue;
    k.deco(w + 0.09, k.rnd(0.35, 1.15), d + 0.09, band === 14 ? face : '#556076', x, band, z);
  }
  // Wind-pruned firs cling to the lower ledges below the snow line.
  if (h < 25 && (x !== -31 || z < -5) && (x !== 25 || z !== 9)) {
    const tx = x + Math.sin(z) * w * 0.21;
    const height = 4.2 + 1.7 * Math.sin(h);
    k.deco(0.45, height, 0.45, '#653d37', tx, h, z);
    for (let j = 0; j < 4; j++) {
      const width = height * (0.68 - 0.13 * j);
      k.deco(width, height * 0.23, width, j % 2 ? '#246955' : '#1e554b', tx, h + height * (0.22 + 0.19 * j), z, {
        breeze: 0.1 + j * 0.21,
      });
    }
  }
  k.deco(w + 0.23, 0.56, d + 0.23, h > 25 ? frost : moss, x, h - 0.36, z);
  for (let i = 0; i < 3; i++) {
    const l = k.rnd(0.5, 1.3);
    k.deco(l, k.rnd(0.6, 2.3), 0.2, h > 25 ? frost : moss, x + k.rnd(-0.34, 0.34) * w, h - 1.6, z + d / 2);
  }
}

// Three staggered sheets with broken white streaks, a lip and plumes where the water lands.
piece('Landmarks', 'ground', 'Glacier falls', {}, k => {
  const bottom = -9.3;
  const top = 22;
  k.deco(6, 0.45, 4.5, '#45bfd6', 0, top - 0.2, -1.6);
  for (let i = -3; i <= 3; i++) {
    const z = 0.36 + 0.19 * (3 - Math.abs(i));
    const c = ['#58d3e4', '#75e8ef', '#42b8da'][Math.abs(i) % 3];
    k.deco(0.92, top - bottom + 0.1, z + 0.2, c, i * 0.88, bottom, z / 2);
    k.deco(0.92, 0.36, 0.78, frost, i * 0.88, top - 0.19, z - 0.1);
    for (let j = 0; j < 5; j++)
      k.deco(
        k.rnd(0.09, 0.4),
        k.rnd(1, 5),
        0.13,
        j % 2 ? '#adfcff' : frost,
        i * 0.88 + k.rnd(-0.2, 0.2),
        bottom + j * 6 + k.rnd(0, 1),
        z + 0.1,
      );
    for (let j = 0; j < 3; j++)
      k.deco(1.2, k.rnd(0.4, 2.3) / (j + 1), 1.4, j === 1 ? '#b8ffff' : frost, i * 0.9, bottom - 0.12, j + 0.85);
  }
  k.deco(1, 0.2, 1, frost, 0, bottom, 1.2, { hide: true, emit: 'spray' });
  k.lamps.push({ x: 0, y: bottom + 1, z: 2.1, i: 9, night: true, halo: ore });
});

function vein(k: Kit, x: number, z: number) {
  for (const i of [-1, 0, 1]) {
    const h = i === 0 ? 1.15 : 0.65;
    k.deco(0.24, h, 0.26, i ? '#17b8d0' : ore, x + i * 0.21, 0, z, { rz: -i * 0.33, ...glow });
    k.deco(0.18, 0.18, 0.18, '#caffff', x + i * 0.3, h - 0.1, z, glow);
  }
  k.lamps.push({ x, y: 1.3, z, i: 6, halo: ore });
}

piece('Terrain and water', 'both', 'Dragon pass', {}, k => {
  k.tint(-22, -53, 22, 0, '#9c9594');
  k.tint(-4, -16, 4, 37, '#c7af90');
  k.tint(-32, 25, 31, 30, '#bc9b70');
  k.tint(-29, 39, 30, 46, '#c3a679');
  k.dig(-36, 0, 22, 18, -10, '#47788d');
  k.water(-36, 0, 22, 18, -9.3, [1, 0, 0.6]);
  // A fall costs time, never a life. The rescue ladders lead back to the attackers' bank.
  for (const x of [-28, -8, 12]) {
    k.ladder(x, 18, -10, 0, 'n');
    k.bracket(x + 1.2, -1.3, 18, 'n');
  }
  for (let i = 0; i < 6; i++) {
    crag(k, -39, 1.5 + 3 * i, 6, 3, [26, 29, 23, 19, 22, 13][i]);
  }
  for (let i = 0; i < 11; i++) {
    const z = -2.5 - 5 * i;
    for (const s of both) {
      crag(k, s * 38, z, 8, 5, k.rnd(23, 37));
      crag(k, s * 31, z, 6, 5, i === 0 && s < 0 ? 22 : k.rnd(15, 29), s > 0 ? 3.8 : 0);
      crag(k, s * 25, z, 6, 5, k.rnd(13, 24), s > 0 ? 3.8 : 0);
    }
  }
  for (let i = -5; i <= 5; i++) crag(k, i * 4, -54, 4, 2, k.rnd(17, 33));
  // A dogleg under the eastern spur, with the only exit behind the wall walk.
  // The mountain is solid up to the ceiling except for the gallery cut out here.
  k.off(12, 3.8, 40, rock, 28, 0, -35);
  k.off(5, 3.8, 23, shale, 31.5, 0, -3.5);
  k.off(3, 3.8, 19, shale, 23.5, 0, -1.5);
  k.off(5, 3.8, 10, rock, 24.5, 0, 13);
  k.off(3, 3.8, 10, shale, 32.5, 0, 13);
  k.off(8, 17, 18, rock, 38, 0, 9);
  for (let i = 0; i < 3; i++) {
    crag(k, 25, 3 + i * 6, 6, 6, [24, 22, 15][i], 3.8);
    crag(k, 31, 3 + i * 6, 6, 6, [29, 24, 11][i], 3.8);
  }
  k.tint(25, -15, 29, 8, '#6e6d79');
  k.tint(27, 8, 31, 18, '#696e80');
  for (const [x, z] of [
    [27.5, 17],
    [30.5, 10],
    [25.5, 3],
    [28.5, -5],
    [26, -14.5],
    [22.5, -11.5],
  ])
    vein(k, x, z);
  for (const [x, z] of [
    [29, 15],
    [27, 1],
    [27, -8],
  ]) {
    k.deco(4, 0.34, 0.48, '#3a3042', x, 3.4, z);
    for (const s of both) k.deco(0.22, 3.4, 0.44, '#664844', x + s * 1.9, 0, z);
  }
  // Buttresses and ledges on the ravine walls, below the walkable lip.
  for (const z of [0, 18]) {
    for (let x = -35; x < 22; x += 2) {
      if (z && [-28, -8, 12].some(a => Math.abs(x - a) < 2)) continue;
      const h = k.rnd(3, 9.6);
      k.off(2, h, k.rnd(0.4, 1.5), k.rnd() < 0.5 ? rock : shale, x, -10, z);
    }
  }
});
