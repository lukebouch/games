// A temple in the forest.
import { cut, hash, type Kit, type Rect } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { ivy, MOSS, weathered } from './stone.ts';

const STONES = ['#8f9484', '#9ca18f', '#7f8576', '#aaae9a'];
const TIER = 2.5;
const HALVES = [10.5, 7.5, 4.5];
const PASSAGE: Rect = [-12, -1.3, 12, 1.3];
const HALL: Rect = [-3.6, -3.6, 3.6, 3.6];
const SHRINE = 3 * TIER;

/** The stairs are cut out of each tier rather than laid over it. */
function tiers(k: Kit) {
  for (const [i, half] of HALVES.entries()) {
    const holes: Rect[] = i === 0 ? [PASSAGE, HALL] : i === 1 ? [HALL] : [];
    for (const [a, b, c, d] of cut([-half, -half, half, half], holes))
      k.span(a, i * TIER - (i ? 0 : 1), b, c, (i + 1) * TIER, d, STONES[i]);
    for (const side of both) {
      k.deco(half * 2 + 0.3, 0.45, 0.3, STONES[3], 0, (i + 1) * TIER - 0.5, side * half);
      k.deco(0.3, 0.45, half * 2 + 0.3, STONES[3], side * half, (i + 1) * TIER - 0.5, 0);
    }
  }
  for (const side of both) {
    k.box(HALVES[0] - 3.6, 0.25, 2.6, STONES[0], (side * (HALVES[0] + 3.6)) / 2, TIER - 0.25, 0);
  }
  k.box(7.2, 0.3, 7.2, STONES[1], 0, 2 * TIER - 0.3, 0);
}

function templeSteps(k: Kit, glow: string) {
  k.stairs(0, 0, HALVES[0] + 2.7, 4, 5, 'n', STONES[3]);
  for (const i of [1, 2]) k.stairs(0, i * TIER, HALVES[i] + 2.7, 4, 5, 'n', STONES[3]);
  for (const side of both) {
    for (const [i, half] of HALVES.entries()) {
      k.off(0.9, 0.9 + (i ? 0 : 0.2), 0.9, STONES[2], side * 2.6, i * TIER, half + 2.6);
      k.deco(0.5, 0.5, 0.5, glow, side * 2.6, i * TIER + (i ? 0.9 : 1.1), half + 2.6, { glow: true });
    }
  }
}

function shrine(k: Kit, glow: string) {
  for (const i of both) {
    for (const j of both) {
      k.off(0.8, 2.6, 0.8, STONES[1], i * 2.6, SHRINE, j * 2.6);
      k.deco(1.1, 0.3, 1.1, STONES[3], i * 2.6, SHRINE + 2.3, j * 2.6);
    }
  }
  k.off(6.6, 0.6, 6.6, STONES[0], 0, SHRINE + 2.6, 0);
  k.off(4.4, 0.6, 4.4, STONES[1], 0.2, SHRINE + 3.2, 0);
  k.off(2.2, 0.7, 2.2, STONES[3], 0, SHRINE + 3.8, 0);
  k.box(1.6, 0.5, 1.6, STONES[3], 0, SHRINE, 0);
  k.deco(0.7, 0.7, 0.7, glow, 0, SHRINE + 0.9, 0, { glow: true, ry: 0.78, rx: 0.6 });
  k.deco(20.6, 0.04, 2.6, STONES[2], 0, 0, 0);
  k.deco(7.2, 0.05, 7.2, STONES[0], 0, 0, 0);
}

/** The idol in the hall, its eyes alight, and carvings down the passage. */
function idolHall(k: Kit, glow: string) {
  k.off(1.8, 0.6, 1.8, STONES[3], 0, 0, -2.6);
  k.off(1.4, 2, 1.2, STONES[1], 0, 0.6, -2.7);
  k.deco(1.7, 0.4, 1.4, STONES[2], 0, 2.5, -2.7);
  for (const side of both) {
    k.deco(0.3, 0.24, 0.08, glow, side * 0.32, 1.9, -2.07, { glow: true });
    k.deco(0.35, 0.8, 0.3, STONES[2], side * 0.75, 0.9, -2.4);
  }
  k.deco(0.7, 0.18, 0.08, '#3a3f38', 0, 1.35, -2.07);
  k.lamps.push({ x: 0, y: 2.6, z: -1.4, i: 7 }, { x: -8, y: 1.9, z: 0, i: 3 }, { x: 8, y: 1.9, z: 0, i: 3 });
  for (const x of [-8, 8]) {
    for (const side of both) {
      k.deco(0.5, 0.5, 0.1, glow, x, 1.3, side * 1.27, { glow: true, rz: 0.78 });
      k.deco(1.4, 0.16, 0.12, STONES[3], x, 0.8, side * 1.27);
    }
  }
  for (const side of both) {
    k.off(0.7, 0.8, 0.7, STONES[3], side * 2.9, 0, 2.9);
    k.off(0.7, 0.8, 0.7, STONES[3], side * 2.9, 0, -2.9);
  }
}

/** Two great heads either side of the steps, one gone over on its face. */
function greatHeads(k: Kit) {
  k.off(2, 2.4, 1.8, STONES[1], -5.6, 0, 13);
  k.deco(2.3, 0.6, 2.1, STONES[3], -5.6, 2.2, 13);
  for (const side of both) k.deco(0.45, 0.3, 0.1, '#3a3f38', -5.6 + side * 0.5, 1.5, 13.92);
  k.deco(0.4, 0.7, 0.3, STONES[2], -5.6, 0.85, 14);
  k.deco(1, 0.16, 0.1, '#3a3f38', -5.6, 0.45, 13.92);
  k.box(2.6, 1.1, 2, STONES[1], 5.9, 0, 13.2);
  k.deco(0.6, 0.9, 2.2, STONES[3], 7, 0.1, 13.2);
}

function templeWalls(k: Kit) {
  for (const [i, half] of HALVES.entries()) {
    for (const [which, side] of (['s', 'n', 'e', 'w'] as const).entries()) {
      weathered(
        k,
        side,
        half + 0.02,
        -half,
        half,
        i * TIER + 0.1,
        (i + 1) * TIER - 0.3,
        i * 4 + which,
        STONES,
        0.34,
        u => (side === 's' && Math.abs(u) < 2.3) || ((side === 'e' || side === 'w') && i === 0 && Math.abs(u) < 1.6),
      );
      const width = 2.6 + 2 * hash(i, which, 150);
      const offset = (hash(i, which, 149) - 0.5) * half;
      const centre = offset + (side === 's' ? Math.sign(offset) * 3.4 : i ? 0 : 5);
      ivy(
        k,
        side,
        half,
        Math.sign(centre) * Math.min(Math.abs(centre), half - width / 2),
        width,
        (i + 1) * TIER,
        2.2,
        i * 4 + which + 9,
      );
    }
  }
}

/** Trees have seeded on it. */
function seededTrees(k: Kit) {
  for (const [x, z, up, size] of [
    [-8.9, 5, TIER, 0.9],
    [8.8, -6, TIER, 1.1],
    [-5.8, -6, 2 * TIER, 0.8],
  ]) {
    k.off(0.5 * size, 2.6 * size, 0.5 * size, '#7a5a3c', x, up, z);
    k.off(2.8 * size, 1.3 * size, 2.6 * size, '#3f8a45', x, up + 2.3 * size, z, { breeze: 0.2 });
    k.off(1.8 * size, 1.1 * size, 1.8 * size, '#5aa850', x, up + 3.6 * size, z, { breeze: 0.5, emit: 'leaves' });
    for (let i = 0; i < 4; i++)
      k.deco(0.2, 1.6, 0.2, '#7a5a3c', x + Math.cos(i * 1.6) * 0.7 * size, up - 1, z + Math.sin(i * 1.6) * 0.7 * size, {
        rz: 0.4 * Math.cos(i * 1.6),
      });
  }
}

function fallenBlocks(k: Kit) {
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.95 + 0.4;
    const far = 13 + 2 * hash(i, 5, 151);
    const x = far * Math.cos(angle);
    const z = far * Math.sin(angle);
    if ((Math.abs(x) < 3.4 && z > 0) || Math.abs(z) < 2.4) continue;
    const ground = k.surface(x, z);
    k.off(1.3, 0.7 + 0.5 * hash(i, 6, 151), 1.1, STONES[i % 4], x, ground - 0.2, z);
    k.deco(0.9, 0.1, 0.8, MOSS[i % 3], x, ground + 0.5 + 0.5 * hash(i, 6, 151), z);
  }
}

/**
 * A stepped temple the forest has taken back, 21 m across. Steps climb its south side to a shrine, and a passage runs
 * through under it from west to east, past an idol.
 */
piece('Landmarks', 'ground', 'Lost temple', { glow: colour('#5ff0c0') }, (k, { glow }) => {
  tiers(k);
  templeSteps(k, glow);
  shrine(k, glow);
  idolHall(k, glow);
  greatHeads(k);
  templeWalls(k);
  seededTrees(k);
  fallenBlocks(k);
});
