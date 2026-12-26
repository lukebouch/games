// The rig's legs and the walkways under its deck.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { bars, beam, hoop } from '../thrills/timber.ts';
import {
  CREAM,
  DECK2,
  DX,
  DZ,
  grate,
  INK,
  OCHRE,
  OCHRE2,
  ORANGE,
  pipe,
  RED,
  RUST,
  STEEL,
  STEEL2,
  TEAL,
  valve,
  YEL,
} from './steel.ts';

const RUST2 = '#7f4127';
/**
 * How high each thing to stand on is: the walkways under the deck, the drill floor, the derrick's board and its crown.
 */
const LOW = -5.4;

export function legs(k: Kit) {
  for (const side of both) {
    for (const q of both) {
      const X = side * 12;
      const Z = q * 10;
      k.off(2.2, 24, 2.2, OCHRE, X, -24.5, Z);
      k.off(3.4, 1.2, 3.4, OCHRE2, X, -24.5, Z);
      k.deco(2.7, 0.5, 2.7, OCHRE2, X, -1, Z);
      k.deco(2.34, 0.3, 2.34, OCHRE2, X, -4.4, Z);
      // Weed, weather and shells where the sea comes and goes.
      k.deco(2.26, 2.2, 2.26, '#5b6b45', X, -11, Z);
      k.deco(2.3, 1.5, 2.3, '#3f5340', X, -9.9, Z);
      k.deco(2.25, 0.5, 2.25, RUST2, X, -8.4, Z);
      for (let i = 0; i < 16; i++) {
        const e = i % 4;
        const u = (hash(i, side * 2 + q, 51) - 0.5) * 1.9;
        const r = 0.18 + 0.22 * hash(i, side * 2 + q, 52);
        const Y = -11.4 + 2.6 * hash(i, side * 2 + q, 53);
        const o = 1.17;
        k.deco(
          e < 2 ? r : 0.12,
          r,
          e < 2 ? 0.12 : r,
          i % 3 ? '#d9d2bd' : '#b8c7a0',
          X + (e < 2 ? u : (e - 2.5) * 2 * o),
          Y,
          Z + (e < 2 ? (e - 0.5) * 2 * o : u),
        );
      }
      for (let i = 0; i < 9; i++) {
        const e = i % 4;
        const u = (hash(i, side * 3 + q, 54) - 0.5) * 1.6;
        const w = 0.3 + 0.6 * hash(i, side * 3 + q, 55);
        const t = 0.5 + 1.6 * hash(i, side * 3 + q, 56);
        const Y = -7.6 + 5.5 * hash(i, side * 3 + q, 57);
        const o = 1.105;
        k.deco(
          e < 2 ? w : 0.03,
          t,
          e < 2 ? 0.03 : w,
          i % 2 ? RUST : OCHRE2,
          X + (e < 2 ? u : (e - 2.5) * 2 * o),
          Y,
          Z + (e < 2 ? (e - 0.5) * 2 * o : u),
        );
      }
      // Tyres for boats to come up against, and how deep it is.
      for (const Y of [-8.6, -7.4]) {
        k.deco(0.3, 0.9, 0.9, '#20242d', X + side * 1.2, Y, Z);
        k.deco(0.34, 0.4, 0.4, '#4a505e', X + side * 1.2, Y + 0.25, Z);
      }
      for (let i = 0; i < 6; i++)
        k.deco(0.5, 0.1, 0.05, i % 2 ? CREAM : INK, X - side * 0.6, -8 + i * 0.4, Z + q * 1.12);
      // Knees up to the deck.
      for (const [i, j] of [
        [-side, 0],
        [0, -q],
      ])
        beam(k, [X + i * 1, -4.2, Z + j * 1], [X + i * 4, -0.6, Z + j * 4], 0.4, 0.4, OCHRE2);
      k.deco(0.3, 0.3, 0.3, side > 0 ? '#55e08a' : '#ff5a4a', X + side * 1.25, -2.6, Z, { glow: true });
    }
  }
  for (const side of both) {
    for (const Y of [-6.3, -15]) {
      k.off(21.8, 0.7, 0.7, OCHRE2, 0, Y, side * 10);
      k.off(0.7, 0.7, 17.8, OCHRE2, side * 12, Y, 0);
    }
    for (const [a, b] of [
      [-14.6, -6],
      [-24, -14.8],
    ]) {
      for (const q of both) {
        beam(k, [q * 10.9, a, side * 10], [0, b, side * 10], 0.4, 0.4, OCHRE);
        beam(k, [side * 12, a, q * 8.9], [side * 12, b, 0], 0.4, 0.4, OCHRE);
      }
    }
    beam(k, [-10.9, -5.8, side * 10], [0, -0.7, side * 10], 0.32, 0.32, OCHRE);
    beam(k, [10.9, -5.8, side * 10], [0, -0.7, side * 10], 0.32, 0.32, OCHRE);
  }
}

const WALK_X = 10.7;
const WALK_INNER_X = 9.1;
const WALK_Z = 8.7;
const WALK_INNER_Z = 7.1;

function walkways(k: Kit) {
  for (const side of both) {
    grate(k, -WALK_X, side > 0 ? WALK_INNER_Z : -WALK_Z, WALK_X, side > 0 ? WALK_Z : -WALK_INNER_Z, LOW);
    grate(k, side > 0 ? WALK_INNER_X : -WALK_X, -WALK_INNER_Z, side > 0 ? WALK_X : -WALK_INNER_X, WALK_INNER_Z, LOW);
  }
}

/** Rails, open where the ladders come up and where there is somewhere else to go. */
function walkwayRails(k: Kit) {
  bars(k, 'x', WALK_Z - 0.07, LOW, -WALK_X, WALK_X, YEL, STEEL2);
  bars(k, 'x', 0.07 - WALK_Z, LOW, -WALK_X, -3.75, YEL, STEEL2);
  bars(k, 'x', 0.07 - WALK_Z, LOW, -2.25, WALK_X, YEL, STEEL2);
  bars(k, 'z', 0.07 - WALK_X, LOW, -WALK_Z, 3.3, YEL, STEEL2);
  bars(k, 'z', 0.07 - WALK_X, LOW, 4.7, WALK_Z, YEL, STEEL2);
  bars(k, 'z', WALK_X - 0.07, LOW, -3.3, WALK_Z, YEL, STEEL2);
  bars(k, 'z', WALK_X - 0.07, LOW, -WALK_Z, -4.7, YEL, STEEL2);
  bars(k, 'x', WALK_INNER_Z, LOW, 3, WALK_INNER_X, YEL, STEEL2);
  bars(k, 'x', -WALK_INNER_Z, LOW, -WALK_INNER_X, WALK_INNER_X, YEL, STEEL2);
  bars(k, 'z', WALK_INNER_X, LOW, -WALK_INNER_Z, -3.8, YEL, STEEL2);
  bars(k, 'z', WALK_INNER_X, LOW, -2.2, WALK_INNER_Z, YEL, STEEL2);
  bars(k, 'z', -WALK_INNER_X, LOW, 2, WALK_INNER_Z, YEL, STEEL2);
  bars(k, 'z', -WALK_INNER_X, LOW, -WALK_INNER_Z, -5, YEL, STEEL2);
}

/** Stairs up to the main deck through a hole in it, and a ladder up through another. */
function stairsUp(k: Kit) {
  const STEPS = 11;
  const rise = -LOW / STEPS;
  for (let i = 0; i < STEPS; i++) {
    k.box(
      0.62,
      Math.min(0.3, rise * (i + 1)),
      1.4,
      i % 2 ? STEEL2 : DECK2,
      -4 + i * 0.6,
      LOW + rise * (i + 1) - Math.min(0.3, rise * (i + 1)),
      6.3,
    );
    k.deco(0.08, 0.03, 1.4, YEL, -4.26 + i * 0.6, LOW + rise * (i + 1), 6.3);
  }
  for (const side of both)
    beam(k, [-4.3, LOW + 0.05, 6.3 + side * 0.72], [2.3, -0.2, 6.3 + side * 0.72], 0.1, 0.36, YEL);
  grate(k, -5.2, 5.6, -4.3, 7.1, LOW);
  k.ladder(-3, -WALK_Z, LOW, 0, 's', YEL);
}

/** The pump room, hung under the quarters. */
function pumpRoom(k: Kit) {
  k.span(-9.1, LOW - 0.3, -5, -3, LOW, 2, DECK2);
  k.wall('x', -6.05, -4.8, 6.1, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('x', -6.05, 1.8, 6.1, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('z', -3.2, -1.5, 6.2, 4.6, [[0, 1.6, 1.1, 2.2]], TEAL, LOW, 0.4, INK);
  k.wall('z', -8.9, -1.5, 6.2, 4.6, [[1.6, 1.5, 0, 2.3]], TEAL, LOW, 0.4, INK);
  for (const [X, Z] of [
    [-5.3, -2.9],
    [-5.3, 0.3],
  ]) {
    k.off(1.8, 0.9, 1.3, RED, X, LOW, Z);
    k.deco(1.3, 0.5, 1, OCHRE, X, LOW + 0.9, Z);
    pipe(k, [X, LOW + 1.6, Z], [X, -0.6, Z], 0.16, STEEL);
    valve(k, X + 0.6, LOW + 0.9, Z, YEL);
  }
  pipe(k, [-8.3, LOW + 2.9, -4.4], [-3.6, LOW + 2.9, -4.4], 0.18, STEEL);
  k.deco(0.06, 1, 1.4, INK, -3.42, LOW + 1.1, 1);
  for (let i = 0; i < 4; i++)
    k.deco(0.05, 0.22, 0.22, [RED, '#55e08a', YEL, CREAM][i], -3.47, LOW + 1.3 + (i >> 1) * 0.4, 0.7 + (i % 2) * 0.5, {
      glow: true,
    });
  k.hang(-7, -0.5, -1.5);
  k.crate(-7.9, -3.9, 1, LOW);
  k.mark('loot', -7.2, LOW, 0.9);
}

/** Out to where the drill goes down into the sea. */
function drillWell(k: Kit) {
  grate(k, 3, -5, 7, -1, LOW);
  grate(k, 7, -3.7, 9.1, -2.3, LOW);
  bars(k, 'x', -4.93, LOW, 3, 7, YEL, STEEL2);
  bars(k, 'x', -1.07, LOW, 3, 7, YEL, STEEL2);
  bars(k, 'z', 3.07, LOW, -5, -1, YEL, STEEL2);
  for (const [a, b] of [
    [-5, -3.75],
    [-2.25, -1],
  ])
    bars(k, 'z', 6.93, LOW, a, b, YEL, STEEL2);
  for (const [X, Z] of [
    [3.1, -4.9],
    [3.1, -1.1],
    [6.9, -4.9],
    [6.9, -1.1],
  ])
    k.deco(0.14, 4.9, 0.14, STEEL2, X, LOW, Z);
  k.off(0.9, 19, 0.9, STEEL, DX, -24.5, DZ);
  for (let Y = -23; Y < -6; Y += 3) k.deco(1.15, 0.3, 1.15, STEEL2, DX, Y, DZ);
  k.off(0.7, 5, 0.7, STEEL, DX, LOW, DZ);
  k.deco(1.1, 0.8, 1.1, RED, DX, LOW + 0.9, DZ);
  k.deco(1.3, 0.2, 1.3, YEL, DX, LOW + 1.7, DZ);
  valve(k, DX + 0.7, LOW + 1, DZ + 0.4);
  k.mark('loot', 4, LOW, -4.2);
}

/** The walkways round under the deck, up out of the sea by a ladder at two corners. */
export function below(k: Kit) {
  walkways(k);
  walkwayRails(k);
  for (const [s, Z] of [
    [-1, 4],
    [1, -4],
  ]) {
    k.ladder(s * WALK_X, Z, -11.5, LOW, s < 0 ? 'w' : 'e', YEL);
    for (const q of both) {
      k.deco(0.14, 7.2, 0.14, YEL, s * (WALK_X + 0.08), -11.5, Z + q * 0.6);
      k.deco(0.14, 1.1, 0.14, YEL, s * (WALK_X - 0.05), LOW, Z + q * 0.62);
    }
    // A ring buoy by each, to find it by.
    hoop(k, 'x', 0.55, 0.16, ORANGE, s * (WALK_X - 0.02), LOW + 0.66, Z + 1.5);
    hoop(k, 'x', 0.3, 0.2, '#38404e', s * (WALK_X - 0.02), LOW + 0.66, Z + 1.5);
    for (const a of [0, Math.PI / 2])
      k.deco(0.19, 1.14, 0.16, CREAM, s * (WALK_X - 0.02), LOW + 0.09, Z + 1.5, { rx: a });
    k.deco(0.12, 1.5, 0.12, STEEL2, s * (WALK_X - 0.1), LOW + 0.9, Z - 1);
    k.lantern(s * (WALK_X - 0.1), LOW + 2.4, Z - 1);
  }
  for (const side of both) {
    for (const u of [-9.9, -5, 0, 5, 9.9]) k.deco(0.12, 4.9, 0.12, STEEL2, u, LOW, side * (WALK_Z - 0.02));
  }
  for (const side of both) {
    for (const u of [-3, 3]) k.deco(0.12, 4.9, 0.12, STEEL2, side * (WALK_X - 0.02), LOW, u);
  }
  stairsUp(k);
  pumpRoom(k);
  drillWell(k);
}
