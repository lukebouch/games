// The drowned town's giant, fallen in the sand. It lies on the sea bed, at 0.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import {
  barnacles,
  beam,
  CORAL,
  coral,
  drift,
  hanging,
  log,
  PATINA,
  type Posed,
  posed,
  STONE,
  TAU,
  weed,
  WORN,
} from '../growth.ts';
import { piece } from '../piece.ts';
import { DARK, GILT } from './stone.ts';

const BRASSY = '#c99a35';

const PALE = STONE[0];
const COOL = STONE[1];
const SHADE = STONE[2];
const LIGHT = STONE[3];
const TILT = 0.82;
const FACE = 1.8;

/** The head, from the chin up. */
function giantFace(head: Posed) {
  head.put(3.8, 4.8, 3.4, PALE, 0, 0, 0);
  head.solid(3.7, 4.7, 3.2, 0, 0.05, 0, 1.2);
  head.put(3.2, 0.9, 3, PALE, 0, 4.6, -0.1);
  head.put(4.1, 1.5, 2.6, COOL, 0, 3.1, -0.7);
  head.put(3.3, 0.5, 0.7, LIGHT, 0, 3.12, FACE);
  for (const side of both) {
    head.put(1.2, 0.2, 0.3, DARK, side * 0.86, 2.92, FACE);
    head.put(1.1, 0.6, 0.3, LIGHT, side * 0.86, 2.36, FACE);
    head.put(0.42, 0.44, 0.36, PATINA[1], side * 0.8, 2.44, FACE);
    head.put(0.18, 0.2, 0.42, DARK, side * 0.8, 2.56, FACE);
    head.put(1.24, 0.2, 0.44, PALE, side * 0.86, 2.2, FACE);
    head.put(0.9, 0.75, 0.3, LIGHT, side * 1.2, 1.4, FACE);
  }
  head.put(0.7, 1.7, 0.9, LIGHT, 0, 1.55, FACE + 0.1);
  head.put(1.04, 0.5, 0.76, LIGHT, 0, 1.4, FACE + 0.1);
  for (const side of both) head.put(0.2, 0.14, 0.5, DARK, side * 0.24, 1.36, FACE + 0.24);
  head.put(1.4, 0.26, 0.3, DARK, 0, 0.74, FACE);
  head.put(1.1, 0.2, 0.44, '#d8a99a', 0, 0.56, FACE);
  for (const side of both) head.put(1.05, 0.32, 0.56, WORN, side * 0.56, 1.02, FACE + 0.06, { rz: -side * 0.22 });
}

/** Its beard, in curls, and its hair. A starfish has settled on its cheek. */
function giantHair(head: Posed) {
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5 - j; i++)
      head.put(
        0.74,
        0.84,
        0.8,
        [SHADE, WORN, COOL][(i + j) % 3],
        (i - (4 - j) / 2) * 0.8,
        -0.32 - j * 0.66,
        FACE - 0.3 - j * 0.12,
        {
          rz: 0.12 * (i % 2 ? 1 : -1),
        },
      );
  }
  for (const side of both) {
    for (let j = 0; j < 5; j++)
      head.put(0.62, 0.8, 1, [WORN, SHADE][j % 2], side * 1.9, 0.1 + j * 0.8, FACE - 0.7 - j * 0.1);
  }
  head.put(0.4, 1.1, 0.7, PALE, 2.1, 1.7, -0.1);
  head.put(0.2, 0.6, 0.4, SHADE, 2.3, 1.9, -0.1);
  for (let i = 0; i < 5; i++) {
    const turned = (i * TAU) / 5;
    head.put(0.2, 0.5, 0.14, CORAL[1], 1.32 - 0.26 * Math.sin(turned), 1.52 + 0.26 * Math.cos(turned), FACE + 0.18, {
      rz: turned,
    });
  }
}

/** The crown. */
function giantCrown(k: Kit, head: Posed) {
  head.put(4.2, 0.62, 3.8, GILT, 0, 4, 0);
  head.put(4.3, 0.16, 3.9, BRASSY, 0, 3.96, 0);
  for (let i = 0; i < 7; i++) {
    if (i === 1) continue;
    const x = (i - 3) * 0.62;
    const length = i === 5 ? 0.7 : 1.7;
    head.put(0.34, length, 0.4, GILT, x * 1.12, 4.55, 1.5, { rz: -x * 0.16 });
    if (length > 1) head.put(0.2, 0.5, 0.26, BRASSY, x * 1.12 + Math.sin(x * 0.16) * 1.1, 6.1, 1.5, { rz: -x * 0.16 });
  }
  for (const x of [-1.2, 0, 1.2]) head.put(0.44, 0.44, 0.2, x ? '#5fd6c8' : '#f2604f', x, 4.1, 1.86, { rz: 0.785 });
  beam(k, [-8.4, 0.12, 2.8], [-6.9, 0.2, 3.5], 0.34, 0.4, GILT);
}

/** Neck, shoulder and what shows of its chest, its cloak in folds. */
function giantChest(k: Kit) {
  const neck = posed(k, [-2.6, -0.4, -0.3], 0.5);
  neck.put(2.6, 2.6, 2.4, COOL, 0.7, -0.6, 0);
  const body = posed(k, [-0.4, -1.2, -1], -0.14);
  body.put(4.4, 3.5, 4.6, PALE, -0.3, 0, 0);
  body.solid(4.2, 3.4, 4.4, -0.3, 0, 0, 1.5);
  body.put(3.4, 0.9, 3.8, LIGHT, -0.4, 3.2, 0);
  for (let i = 0; i < 6; i++)
    body.put(0.42, 3.7, 0.4, [SHADE, COOL, LIGHT][i % 3], -2 + i * 0.72, -0.1, 2.36, { rz: 0.34 });
  body.put(4.6, 0.3, 0.5, PATINA[1], -0.3, 2.86, 2.4, { rz: -0.1 });
  body.put(1, 1, 0.4, GILT, -1.4, 2.5, 2.56, { rz: 0.785 });
  body.put(0.5, 0.5, 0.5, '#5fd6c8', -1.4, 2.74, 2.6, { rz: 0.785 });
  for (const [x, z, h] of [
    [2.1, -2.6, 1.6],
    [2.2, -1.4, 0.9],
    [1.9, -3.4, 0.7],
  ])
    k.off(0.9, h, 1, SHADE, x, 0, z);
}

/** The arm: up from the shoulder to the elbow, and down from there to the wrist, with water under it. */
function giantArm(k: Kit) {
  log(k, [0.5, 1.9, -0.4], [3.7, 3.75, -0.2], 1.75, PALE, false, COOL);
  log(k, [3.5, 3.85, -0.2], [6.9, 1.1, -0.2], 1.6, PALE, false, LIGHT);
  k.deco(1.7, 1.6, 1.6, LIGHT, 3.6, 3.1, -0.2, { rz: 0.4 });
  for (const [x, y, w, h] of [
    [1.2, 1.7, 1.2, 1.3],
    [2.1, 2.3, 1, 1.3],
    [3.55, 3.05, 1.9, 1.4],
    [4.8, 2.25, 1, 1.2],
    [5.6, 1.6, 0.9, 1.2],
    [6.3, 0.6, 0.9, 1.6],
  ])
    k.off(w, h, 1.3, SHADE, x, y, -0.2, { hide: true });
  const cuff = posed(k, [6.05, 1.75, -0.2], -0.68);
  cuff.put(0.5, 1.9, 1.9, GILT, -0.2, -0.95, 0);
  cuff.put(0.2, 2, 2, BRASSY, -0.2, -1, 0);
  hanging(k, 's', 0.45, 2.7, 2.4, 2.9, 1.1, 1);
  barnacles(k, 's', 0.62, 4.9, 2.6, 0.7, 7, 3);
}

/** The hand. Fingers curl over the find on its heel. */
function giantHand(k: Kit) {
  k.off(3, 1.7, 2, COOL, 7.4, -0.5, 0.1);
  k.deco(2.6, 0.06, 1.5, LIGHT, 7.5, 1.18, 0.2);
  k.deco(3.3, 0.8, 1.6, COOL, 7.4, -0.1, 0.05);
  k.off(2.9, 2.6, 0.8, PALE, 7.45, 1.2, -1.15);
  k.deco(2.4, 1.6, 0.3, LIGHT, 7.45, 1.6, -0.72);
  for (let i = 0; i < 4; i++) {
    const x = 6.38 + i * 0.72;
    const h = [1, 1.3, 1.24, 0.8][i];
    k.off(0.6, h, 0.66, [PALE, LIGHT][i % 2], x, 3.75, -1.1);
    k.deco(0.66, 0.16, 0.7, SHADE, x, 3.7, -1.1);
    k.deco(0.54, h * 0.8, 0.58, [PALE, LIGHT][i % 2], x, 3.7 + h, -0.86, { rx: 0.52 });
    k.deco(0.3, 0.3, 0.1, LIGHT, x, 3.95 + h * 1.4, -0.98, { rx: 0.52 });
    k.off(0.5, h * 0.6, 0.5, SHADE, x, 3.75 + h, -0.86, { hide: true });
  }
  k.deco(0.72, 0.3, 0.78, GILT, 7.82, 4.2, -1.1);
  k.deco(0.34, 0.34, 0.2, '#f2604f', 7.82, 4.18, -0.66, { rz: 0.785 });
  log(k, [6.15, 0.5, 1.05], [6.05, 2.1, 1.3], 0.74, PALE, true, COOL);
  log(k, [6.05, 2, 1.28], [6.55, 3, 1.02], 0.66, LIGHT, true, PALE);
  k.deco(1, 0.12, 0.1, SHADE, 7.2, 2.6, -0.54, { rz: 0.3 });
  k.deco(1.5, 0.12, 0.1, SHADE, 7.5, 2, -0.54, { rz: -0.16 });
}

/** Lost in the sand round it, and growing on it. */
function giantGrowth(k: Kit) {
  drift(k, -0.6, 2.4, 4.6, 2.2, 0.7, 1);
  drift(k, -7.2, -1.6, 3, 4, 1.2, 2);
  drift(k, 0, -3.6, 5, 1.8, 1, 3);
  for (const [x, z, h] of [
    [-8.3, 1.6, 2.2],
    [-6.4, -2.6, 2.6],
    [2.7, 2.6, 1.6],
    [4.9, -2.2, 2.4],
    [8.6, 1.6, 1.4],
    [0.9, 3.6, 1.2],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 40));
  for (const [x, z, s] of [
    [-7.8, 3.6, 0.9],
    [-1.9, 3.7, 0.8],
    [4.2, 3.2, 0.7],
    [8.4, -3, 1],
    [3.2, -3, 0.8],
    [-3.4, -3.6, 1.1],
  ])
    coral(k, x, 0, z, s, Math.round(x * 7 + 60));
  coral(k, 0.1, 2.6, -1.6, 0.8, 8);
  coral(k, 3.5, 4.5, -0.3, 0.7, 5);
  for (let i = 0; i < 9; i++) {
    const x = -8 + 16 * hash(i, 1, 267);
    const z = (i % 2 ? 3.3 : -3.8) + 0.9 * hash(i, 2, 267);
    const size = 0.4 + 0.7 * hash(i, 3, 267);
    k.deco(size, size * 0.6, size, STONE[i % 4], x, -0.06, z, { ry: i, rx: 0.2 });
  }
}

/**
 * A giant's statue lying on its side in the sand, 18 m by 9. The face comes first, to the west and looking south, under
 * a crown that has lost some of its rays. Then the shoulder, an arm crooked high enough to swim under, and the hand,
 * open and reaching up nearly 6 m, with room on the heel of it for whatever somebody laid there.
 */
piece('Landmarks', 'ground', 'Fallen colossus', {}, k => {
  const head = posed(k, [-3.35, 0.25, 0], TILT);
  giantFace(head);
  giantHair(head);
  giantCrown(k, head);
  giantChest(k);
  giantArm(k);
  giantHand(k);
  giantGrowth(k);
  k.mark('loot', 7.6, 1.2, 0.2);
  k.mark('loot', 2.9, 0, 1.9);
});
