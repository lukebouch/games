// Lantern Express's outer districts: a freight shed, a torii and tea terraces.
import { type Kit, door, win } from '../../../engine/kit.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';
import { piece } from './piece.ts';
import {
  BEAM,
  CREAM,
  DARK,
  EAVE,
  GLOW,
  INK,
  PAPER,
  PLASTER,
  RED,
  STONE,
  STONE2,
  VERM,
  WHITE,
  WOOD,
  bell,
  both,
  chochin,
  roof,
  slats,
} from './village-parts.ts';

const JADE = '#2f6a5d';
const TEA = '#2c6236';
const TEA2 = '#3b7d40';
const TEA3 = '#86c45a';
const INDIGO = '#2b3f74';
const IRON = '#585c66';

/** A wooden case of festival lanterns, the tops of six showing. */
function lanterns(k: Kit, x: number, y: number, z: number) {
  k.off(1.4, 1, 1.2, WOOD, x, y, z);
  for (const s of both) k.deco(1.46, 0.12, 1.26, DARK, x, y + (s > 0 ? 0.78 : 0.1), z);
  for (let i = 0; i < 6; i++)
    k.deco(0.38, 0.22, 0.38, i % 2 ? CREAM : RED, x + ((i % 3) - 1) * 0.44, y + 1, z + (i < 3 ? -0.26 : 0.26));
}
/** A cloth-wrapped parcel with its knot on top. */
function parcel(k: Kit, x: number, y: number, z: number, c: string, w = 0.7) {
  k.off(w, w * 0.7, w * 0.85, c, x, y, z);
  k.deco(0.22, 0.16, 0.18, c, x, y + w * 0.7, z);
  k.deco(w + 0.02, 0.06, 0.1, WHITE, x, y + w * 0.3, z);
}

/** The depot's eaves. */
const EAVES = 4.5;

/** A long wall of the depot, plaster under its eaves and boards below. The south one has the door. */
function depotWall(k: Kit, s: number) {
  const south = s > 0;
  const middle = south ? door(0, 2.4, 2.8) : win(0, 2);
  const [west, east] = [win(-4.6, 1.8), win(4.6, 1.8)];
  k.wall('x', 0, s * 4.3, 15.2, EAVES, south ? [middle, west, east] : [west, middle, east], DARK, 0, 0.4, WOOD);
  k.wall('z', s * 7.4, 0, 8.2, EAVES, [[0, 5.6, 0, 3.8]], DARK, 0, 0.4, WOOD);
  for (const j of both) k.deco(0.5, EAVES, 0.5, BEAM, s * 7.4, 0, j * 4.3);
  k.deco(15.2, 1.3, 0.04, PLASTER, 0, 3.05, s * 4.52);
  for (const y of [0.9, 1.9]) k.deco(15.2, 0.06, 0.04, BEAM, 0, y, s * 4.53);
  k.deco(15.3, 0.25, 0.05, STONE, 0, 0, s * 4.53);
  for (const x of [-4.6, 4.6]) slats(k, x, 1.8, s * 4.3, 1.1, 2.2);
  if (!south) slats(k, 0, 2, s * 4.3, 1.1, 2.2);
}

/** Over each end: a signboard with the bell, and a bell hanging inside, with lanterns under the eaves. */
function depotEnd(k: Kit, s: number) {
  k.deco(0.06, 0.55, 3.2, DARK, s * 7.63, 3.88, 0);
  for (const z of [-1, -0.5, 0.5, 1]) k.deco(0.03, 0.26, 0.2, GOLD, s * 7.67, 4.02, z);
  k.deco(0.03, 0.34, 0.3, GOLD, s * 7.67, 3.98, 0);
  k.deco(0.05, 0.75, 0.05, INK, s * 6.9, EAVES - 0.75, 0);
  bell(k, s * 6.9, 3.3, 0, 0.55);
  for (const j of both)
    chochin(k, s * 5.6, EAVES - 0.85, j * 4.72, { s: 0.8, c: j > 0 ? RED : CREAM, lit: j > 0, top: EAVES - 0.12 });
}

/** A gold bell on a gable. */
function gableBell(k: Kit, x: number) {
  k.deco(0.04, 0.16, 0.16, GOLD, x, 5.7, 0);
  k.deco(0.04, 0.12, 0.4, GOLD, x, 5.58, 0);
  k.deco(0.04, 0.5, 0.62, GOLD, x, 5.08, 0);
  k.deco(0.04, 0.12, 0.84, GOLD, x, 4.96, 0);
  k.deco(0.05, 0.14, 0.14, BEAM, x, 4.84, 0);
}

/** Along the north wall: cases of lanterns, columns of folded ones, parcels. */
function northCargo(k: Kit) {
  lanterns(k, -5.6, 0, -3.3);
  lanterns(k, -5.6, 1, -3.3);
  lanterns(k, 5.6, 0, -3.3);
  for (const [i, x] of [-3.3, -2.7, -2.1].entries()) {
    const h = [1.3, 1.6, 1.1][i];
    k.off(0.5, h, 0.5, i % 2 ? CREAM : RED, x, 0, -3.6);
    for (let y = 0.2; y < h; y += 0.3) k.deco(0.54, 0.03, 0.54, '#8a3a22', x, y, -3.6);
  }
  k.off(2.2, 0.14, 1.2, WOOD, 1.8, 0, -3.3);
  for (const [x, y, z, c, w] of [
    [1.2, 0.14, -3.5, INDIGO, 0.7],
    [2.1, 0.14, -3.1, VERM, 0.6],
    [2.4, 0.14, -3.6, JADE, 0.55],
    [1.2, 0.63, -3.5, '#c98a3a', 0.45],
  ] as const)
    parcel(k, x, y, z, c, w);
}

/** Along the south wall: a freight scale, a hand cart, crates with the bell crest. */
function southCargo(k: Kit) {
  k.off(1, 0.18, 0.8, IRON, -3.4, 0, 3.4);
  k.off(0.12, 1.5, 0.12, IRON, -3.4, 0.18, 3.75);
  k.deco(1.1, 0.06, 0.06, BEAM, -3.4, 1.62, 3.7);
  k.deco(0.03, 0.12, 0.03, IRON, -2.95, 1.5, 3.7);
  k.deco(0.14, 0.2, 0.14, GOLD, -2.95, 1.3, 3.7);
  parcel(k, -3.4, 0.18, 3.35, VERM, 0.5);
  k.off(2, 0.12, 1.1, WOOD, -5.6, 0.55, 3.2);
  for (const s of both) {
    k.deco(1, 1, 0.08, BEAM, -5.6, 0.1, 3.2 + s * 0.62);
    k.deco(0.06, 0.06, 1.2, DARK, -4.2, 0.7, 3.2 + s * 0.45);
  }
  k.off(0.4, 0.55, 1.1, DARK, -6.45, 0, 3.2);
  lanterns(k, -5.6, 0.67, 3.2);
  for (const [x, y] of [
    [3.4, 0],
    [4.8, 0],
    [4.1, 1.2],
  ]) {
    k.off(1.3, 1.2, 1.2, '#b98a55', x, y, 3.4);
    k.deco(0.5, 0.5, 0.03, GOLD, x, y + 0.35, 2.79, { rz: Math.PI / 4 });
  }
  parcel(k, 6, 0, 3.2, INDIGO, 0.8);
}

/**
 * A timber freight shed, 16 long by 10 deep to its eaves, its tiled gable roof running east to west. The ends open 5.6
 * m wide and 3.8 m high, so the crossing between them stays clear; cargo lines the long walls. A door in the middle of
 * the south wall. A gold bell on each gable.
 */
piece('Buildings', 'ground', 'Rail depot', {}, k => {
  for (const s of both) {
    depotWall(k, s);
    depotEnd(k, s);
  }
  roof(k, { w: 15.8, d: 10, y: EAVES, n: 6, rise: 0.42, gable: true });
  for (const s of both) gableBell(k, s * 7.97);
  // Tie beams with lanterns down the middle.
  for (const [i, x] of [-4.5, 0, 4.5].entries()) {
    k.deco(0.3, 0.3, 8.2, BEAM, x, EAVES - 0.6, 0);
    k.deco(0.2, 0.3, 0.2, BEAM, x, EAVES - 0.3, 0);
    chochin(k, x, 3.4, 0, { c: i % 2 ? RED : CREAM, top: EAVES - 0.6 });
  }
  northCargo(k);
  southCargo(k);
});

/**
 * A vermilion torii across x, 8 m clear between its pillars and 6.9 m to the top, about 12 m across its upswept lintel.
 * Big ribbed lanterns hang under the tie beam and streamers from its ends.
 */
piece('Landmarks', 'ground', 'Festival gate', {}, k => {
  for (const s of both) {
    const x = s * 4.35;
    k.off(0.7, 6.2, 0.7, VERM, x, 0, 0);
    k.deco(0.86, 0.7, 0.86, EAVE, x, 0, 0);
    k.deco(0.8, 0.1, 0.8, GOLD, x, 0.7, 0);
    k.deco(0.8, 0.16, 0.8, BEAM, x, 5.75, 0);
    k.deco(0.4, 0.46, 0.56, DARK, s * 4.95, 4.98, 0);
    for (const [j, c] of [VERM, WHITE, INDIGO, GOLD].entries())
      k.deco(0.08, 1.6 + j * 0.2, 0.04, c, s * (4.8 + j * 0.09), 5 - 1.6 - j * 0.2, 0.24, { breeze: 0.7 });
  }
  k.off(10.2, 0.45, 0.4, VERM, 0, 5, 0);
  k.off(10.6, 0.38, 0.6, VERM, 0, 6.2, 0);
  k.off(10.6, 0.36, 0.76, EAVE, 0, 6.58, 0);
  for (const s of both) {
    k.deco(1, 0.36, 0.76, EAVE, s * 5.55, 6.65, 0, { rz: s * 0.28 });
    k.deco(0.14, 0.4, 0.8, GOLD, s * 5.95, 6.9, 0, { rz: s * 0.28 });
    chochin(k, s * 5.55, 5.5, 0, { s: 0.9, c: CREAM, lit: false, top: 6.75 });
  }
  // The plaque between the beams.
  k.deco(0.36, 0.75, 0.3, VERM, 0, 5.45, 0);
  k.deco(1, 0.74, 0.1, GOLD, 0, 5.45, 0);
  k.deco(0.86, 0.62, 0.16, EAVE, 0, 5.51, 0);
  for (const s of both) {
    for (const y of [5.6, 5.88]) k.deco(0.22, 0.2, 0.02, GOLD, 0, y, s * 0.09);
  }
  for (const [x, s] of [
    [-2.4, 1.4],
    [0, 1.7],
    [2.4, 1.4],
  ])
    chochin(k, x, 5 - 0.12 - 0.33 * s - 0.35, 0, { s, top: 5, c: x ? RED : CREAM });
});

/**
 * Two clipped rows of tea bushes 10 m long down x, chest high to someone crouching, with a 2 m path of stepping stones
 * between. 10 by 6 over all, a paper lamp at each end of each row.
 */
piece('Nature and rock', 'ground', 'Tea rows', {}, k => {
  for (const s of both) {
    const z = s * 2;
    k.off(8.8, 0.5, 1.5, TEA, 0, 0, z);
    k.off(9, 0.38, 1.9, TEA2, 0, 0.5, z, { breeze: 0.05 });
    k.off(8.6, 0.22, 1.5, TEA2, 0, 0.88, z, { breeze: 0.1 });
    for (let i = 0; i < 9; i++)
      k.deco(k.rnd(0.4, 0.7), 0.08, k.rnd(0.4, 0.7), TEA3, i - 4 + k.rnd(-0.3, 0.3), 1.1, z + k.rnd(-0.4, 0.4), {
        breeze: 0.3,
      });
    for (const e of both) {
      const x = e * 4.72;
      k.off(0.22, 1, 0.22, DARK, x, 0, z);
      k.deco(0.36, 0.4, 0.36, PAPER, x, 1, z, GLOW);
      k.deco(0.44, 0.08, 0.44, BEAM, x, 1.4, z);
      if (e === s) k.lamps.push({ x, y: 1.2, z, i: 3, night: true });
    }
  }
  for (let i = 0; i < 9; i++) k.deco(0.7, 0.04, 0.6, STONE2, i - 4, 0, k.rnd(-0.2, 0.2));
  for (const [x, z] of [
    [-2.6, 0.6],
    [1.4, -0.65],
  ]) {
    k.deco(0.5, 0.36, 0.5, '#b88a4e', x, 0, z);
    k.deco(0.44, 0.1, 0.44, TEA3, x, 0.3, z);
  }
});
