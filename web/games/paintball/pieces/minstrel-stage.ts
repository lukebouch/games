// The stage at Duckingham Fair, set out for minstrels or for a puppet show.
import type { Kit } from '../../../engine/kit.ts';
import { BILL, BLUE, CANVAS, GILT, GREEN, RED, STEEL, facing, lit, rod } from '../../../engine/pieces/fair.ts';
import { BOARD, DARK, INK, TIMBER, both } from '../../../engine/pieces/parts.ts';
import { choice } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const CURTAIN = '#c8453c';
const CRIMSON = '#b23a35';
const LEATHER = '#8a5a36';
const LUTE = '#c98d4d';
const SUN = '#ffe27a';
/** The top of the stage. */
const TOP = 0.5;
/** The middle of the trunk at the back west, and its height. */
const TRUNK_X = -1;
const TRUNK_Z = -0.85;
const TRUNK = 1.1;

function boards(k: Kit) {
  k.box(4, TOP, 3, BOARD, 0, 0, 0);
  for (let x = -1.75; x < 2; x += 0.5) k.deco(0.03, 0.012, 3, DARK, x, TOP, 0);
  k.deco(4.1, 0.14, 3.1, TIMBER, 0, TOP - 0.16, 0);
  k.box(1.4, 0.25, 0.4, TIMBER, 0, 0, 1.7);
  for (let x = -1.6, i = 0; x < 1.7; x += 0.8, i++) {
    k.deco(0.7, 0.22, 0.04, i % 2 ? GILT : GREEN, x, 0.06, 1.52);
    k.deco(0.36, 0.1, 0.04, i % 2 ? GILT : GREEN, x, -0.01, 1.52);
  }
}

/** A green flat in a gold frame, with red curtains at its sides. */
function backdrop(k: Kit) {
  k.off(4, 2.7, 0.16, GREEN, 0, TOP, -1.42);
  for (const s of both) {
    k.deco(0.12, 2.8, 0.06, GILT, s * 1.94, TOP, -1.32);
    k.deco(0.4, 2.55, 0.06, CURTAIN, s * 1.68, TOP, -1.28, { breeze: 0.15 });
    k.deco(0.44, 0.06, 0.08, GILT, s * 1.68, TOP + 1.1, -1.26);
  }
  k.deco(3.8, 0.28, 0.06, CURTAIN, 0, TOP + 2.34, -1.26);
  for (let x = -1.65; x < 1.7; x += 0.55) {
    k.deco(0.4, 0.1, 0.06, CURTAIN, x, TOP + 2.24, -1.26);
    k.deco(0.2, 0.06, 0.06, CURTAIN, x, TOP + 2.18, -1.26);
  }
  k.deco(4, 0.14, 0.06, GILT, 0, TOP + 2.62, -1.32);
  k.deco(4, 0.08, 0.06, GILT, 0, TOP, -1.32);
}

/** What is painted on it: the castle on its hill and a gold sun. */
function scene(k: Kit) {
  k.deco(3, 0.5, 0.03, '#3f8a58', 0, TOP + 0.08, -1.33);
  k.deco(1.6, 0.35, 0.03, '#4a9a62', -0.6, TOP + 0.55, -1.33);
  k.deco(0.9, 0.7, 0.03, GILT, 0.4, TOP + 0.7, -1.32);
  for (const x of [-0.05, 0.85]) k.deco(0.18, 0.95, 0.03, GILT, 0.4 + x - 0.4, TOP + 0.7, -1.32);
  for (const x of [-0.08, 0.16, 0.4, 0.64, 0.88]) k.deco(0.12, 0.12, 0.03, GILT, x, TOP + 1.4, -1.32);
  k.deco(0.45, 0.45, 0.03, SUN, -1.1, TOP + 1.85, -1.32);
  for (const rz of [0, Math.PI / 4]) k.deco(0.65, 0.08, 0.025, SUN, -1.1, TOP + 2.03, -1.31, { rz });
}

/** Lanterns on poles at the front corners, and footlights. */
function stageLights(k: Kit) {
  for (const s of both) {
    k.deco(0.1, 2.45, 0.1, DARK, s * 1.9, TOP, 1.4);
    k.bracket(s * 1.9, TOP + 2.05, 1.4, s > 0 ? 'e' : 'w');
  }
  for (const x of [-1, 0, 1]) {
    k.deco(0.3, 0.07, 0.18, GILT, x, TOP, 1.36);
    k.deco(0.22, 0.05, 0.1, '#fff0b0', x, TOP + 0.07, 1.36, lit);
  }
  k.lamps.push({ x: 0, y: TOP + 0.4, z: 1.1, i: 4, night: true });
}

/** A trunk's bands and lock, and the clothes thrown over it. */
function trunk(k: Kit) {
  k.deco(1.66, 0.08, 0.86, DARK, TRUNK_X, TOP + 0.5, TRUNK_Z);
  k.deco(1.66, 0.06, 0.86, GILT, TRUNK_X, TOP + 1.04, TRUNK_Z);
  for (const s of both) k.deco(0.08, 1.1, 0.84, DARK, TRUNK_X + s * 0.6, TOP, TRUNK_Z);
  k.deco(0.16, 0.12, 0.04, GILT, TRUNK_X, TOP + 0.38, -0.43);
  k.deco(0.9, 0.08, 0.5, RED, -1.2, TOP + 1.1, -0.8, { ry: 0.15 });
  k.deco(0.2, 0.6, 0.06, BLUE, -0.45, TOP + 1.1, -0.75, { breeze: 0.3 });
}

/** What the minstrels have left: a stool, the lute leaning on it, a drum and a hat for coins. */
function minstrels(k: Kit) {
  trunk(k);
  for (const a of both) {
    for (const b of both) k.deco(0.05, 0.45, 0.05, TIMBER, 0.3 + a * 0.15, TOP, 0.1 + b * 0.15);
  }
  k.deco(0.42, 0.06, 0.42, BOARD, 0.3, TOP + 0.45, 0.1);
  k.deco(0.32, 0.38, 0.1, LUTE, 0.65, TOP + 0.02, 0.2, { rz: 0.35 });
  k.deco(0.24, 0.1, 0.1, LUTE, 0.66, TOP + 0.39, 0.2, { rz: 0.35 });
  k.deco(0.08, 0.08, 0.11, INK, 0.62, TOP + 0.18, 0.2);
  rod(k, [0.58, TOP + 0.45, 0.2], [0.42, TOP + 0.85, 0.2], 0.05, DARK);
  rod(k, [0.42, TOP + 0.85, 0.2], [0.33, TOP + 0.85, 0.2], 0.05, DARK);
  for (const ry of [0, Math.PI / 4]) k.deco(0.4, ry ? 0.29 : 0.3, 0.4, ry ? CRIMSON : CURTAIN, 1.25, TOP, 0.3, { ry });
  k.deco(0.42, 0.04, 0.42, '#f3e6c6', 1.25, TOP + 0.3, 0.3);
  for (const s of both) rod(k, [1.25 + s * 0.1, TOP + 0.33, 0.3], [1.25 + s * 0.3, TOP + 0.6, 0.3], 0.025, BOARD);
  k.deco(0.42, 0.03, 0.42, INK, 0.2, TOP, 1);
  k.deco(0.26, 0.1, 0.26, INK, 0.2, TOP + 0.03, 1);
  k.deco(0.28, 0.025, 0.28, CRIMSON, 0.2, TOP + 0.08, 1);
  for (const [x, z] of [
    [0.15, 0.95],
    [0.24, 1.03],
    [0.2, 0.92],
  ])
    k.deco(0.06, 0.02, 0.06, GILT, x, TOP + 0.13, z, lit);
}

/** The booth on the trunk: striped cloth up from it, a playboard and a little striped roof. */
function booth(k: Kit) {
  const top = TOP + TRUNK;
  for (let i = 0; i < 4; i++)
    k.deco(0.4, 1.1, 0.04, i % 2 ? CANVAS : GREEN, TRUNK_X - 0.6 + i * 0.4, TOP, TRUNK_Z + 0.42);
  for (const s of both) {
    k.deco(0.04, 1.1, 0.84, GREEN, TRUNK_X + s * 0.82, TOP, TRUNK_Z);
    k.deco(0.1, 1.2, 0.1, TIMBER, TRUNK_X + s * 0.78, top, TRUNK_Z + 0.38);
    k.deco(0.25, 0.9, 0.05, CURTAIN, TRUNK_X + s * 0.62, top + 0.15, TRUNK_Z + 0.38, { breeze: 0.1 });
  }
  k.deco(1.7, 0.1, 0.24, GILT, TRUNK_X, top, TRUNK_Z + 0.5);
  k.deco(1.66, 0.25, 0.06, GREEN, TRUNK_X, top + 0.95, TRUNK_Z + 0.38);
  for (let i = 0; i < 4; i++)
    k.deco(0.44, 0.08, 0.9, i % 2 ? CANVAS : GREEN, TRUNK_X - 0.66 + i * 0.44, top + 1.2, TRUNK_Z + 0.05, {
      rx: -0.15,
    });
  for (let i = 0; i < 4; i++)
    k.deco(0.3, 0.12, 0.04, i % 2 ? CANVAS : GREEN, TRUNK_X - 0.66 + i * 0.44, top + 1.08, TRUNK_Z + 0.5);
  k.deco(1.6, 1, 0.04, '#24573a', TRUNK_X, top + 0.1, TRUNK_Z - 0.36);
}

/** The duck bobs up and down in its crown; the knight tilts at it. */
function puppets(k: Kit) {
  const top = TOP + TRUNK;
  const [duckX, knightX, z] = [TRUNK_X - 0.3, TRUNK_X + 0.35, TRUNK_Z + 0.3];
  k.moving({ kind: 'rock', x: duckX, y: top, z, yaw: 0, axis: 'lift', swing: 0.12, rate: 2.6 }, () => {
    const p = facing(k, 'x', duckX, top - 0.05, z, 1.5);
    p(0.2, 0.3, 0.22, GILT, 0, 0);
    p(0.18, 0.16, 0.18, GILT, 0.02, 0.3);
    p(0.12, 0.05, 0.12, BILL, 0.14, 0.34);
    for (const v of both) p(0.02, 0.04, 0.03, INK, 0.11, 0.39, v * 0.05);
    p(0.12, 0.04, 0.12, GILT, 0.02, 0.47);
    for (const v of both) p(0.03, 0.04, 0.03, GILT, 0.02, 0.5, v * 0.04);
  });
  k.moving({ kind: 'rock', x: knightX, y: top, z, yaw: 0, axis: 'across', swing: 0.35, rate: 1.7, phase: 1 }, () => {
    k.deco(0.26, 0.42, 0.22, BLUE, knightX, top - 0.05, z);
    k.deco(0.22, 0.24, 0.2, STEEL, knightX, top + 0.37, z);
    k.deco(0.16, 0.025, 0.02, INK, knightX, top + 0.5, TRUNK_Z + 0.41);
    k.deco(0.05, 0.16, 0.05, RED, knightX, top + 0.61, z);
    k.deco(0.5, 0.04, 0.04, BOARD, TRUNK_X + 0.1, top + 0.25, TRUNK_Z + 0.35);
  });
}

/**
 * A low stage 4 by 3, its top 0.5 up, with a painted backdrop at the back that stops paint, a big trunk at the back
 * west, and lamps along the front. Minstrels have left a stool, a lute, a drum and a hat for coins; or there is a
 * puppet booth on the trunk, with a duck and a knight in it. A lute plays either way.
 */
piece('Landmarks', 'ground', 'Minstrel stage', { look: choice('minstrels', 'minstrels', 'puppets') }, (k, { look }) => {
  boards(k);
  backdrop(k);
  scene(k);
  k.deco(0.4, 0.4, 0.4, '#fff', 0, TOP, 0, { hide: true, voice: 'lute' });
  stageLights(k);
  k.off(1.6, TRUNK, 0.8, LEATHER, TRUNK_X, TOP, TRUNK_Z);
  if (look === 'minstrels') return minstrels(k);
  booth(k);
  puppets(k);
});
