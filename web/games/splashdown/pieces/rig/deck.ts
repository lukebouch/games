// The rig's deck, its crane and its stores.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { bars, beam, bunting, disc, hoop, type P3 } from '../thrills/timber.ts';
import {
  boom,
  CREAM,
  DECK2,
  grate,
  hazard,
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

const DECK = '#7e8894';
const GLASS = '#4c7791';

export function deck(k: Kit) {
  k.slab(
    [-14, -12, 14, 12],
    0,
    DECK,
    [
      [-1.6, 5.6, 2.3, 7],
      [-3.7, -8.7, -2.3, -7.5],
    ],
    0.5,
  );
  // Plates, worn and patched.
  for (let i = -6; i <= 6; i++) k.deco(0.05, 0.02, 24, DECK2, i * 2.15, 0, 0);
  for (let i = -5; i <= 5; i++) k.deco(28, 0.02, 0.05, DECK2, 0, 0, i * 2.2);
  for (let i = 0; i < 26; i++) {
    const X = -13 + 26 * hash(i, 1, 61);
    const Z = -11 + 22 * hash(i, 2, 61);
    if ((X < -4 && Z < 2) || (X > -2.4 && X < 3 && Z > 5 && Z < 7.5) || (X > -4.5 && X < -1.6 && Z < -6.8)) continue;
    k.deco(
      0.5 + 1.4 * hash(i, 3, 61),
      0.03,
      0.4 + 0.9 * hash(i, 4, 61),
      [RUST, '#8a939e', '#747d88', '#93705c'][i % 4],
      X,
      0,
      Z,
    );
  }
  for (const side of both) {
    k.deco(28.2, 0.62, 0.12, OCHRE, 0, -0.56, side * 12.04);
    k.deco(0.12, 0.62, 24.2, OCHRE, side * 14.04, -0.56, 0);
    hazard(k, -13.9, side > 0 ? 11.55 : -11.85, 13.9, side > 0 ? 11.85 : -11.55, 0.01);
    for (let i = -6; i <= 6; i++) {
      k.deco(0.35, 0.8, 23.4, DECK2, i * 2.1, -1.25, 0);
      if (side > 0) break;
    }
    // Her name, big enough to read from a boat.
    k.deco(10.6, 1.9, 0.14, CREAM, 0, -2.3, side * 12.06);
    k.deco(10.9, 2.2, 0.1, INK, 0, -2.45, side * 12.04);
    word(k, 'GUSHER 7', 0, -1.48, side * 12.16, 0.29, RED, side, {}, 0.08);
    bars(k, 'x', side * 11.9, 0, -14, 14, YEL, STEEL2);
  }
  for (const i of [-3, -2, -1, 1, 2, 3]) k.deco(0.4, 0.8, 23.4, DECK2, i * 3.6, -1.25, 0);
  bars(k, 'z', 13.9, 0, -12, 12, YEL, STEEL2);
  bars(k, 'z', -13.9, 0, -12, 4.2, YEL, STEEL2);
  bars(k, 'z', -13.9, 0, 9.8, 12, YEL, STEEL2);
  // Round the hole for the stairs, and beside the ladder's.
  bars(k, 'x', 5.53, 0, -1.6, 2.3, YEL, STEEL2);
  bars(k, 'x', 7.07, 0, -1.6, 2.3, YEL, STEEL2);
  bars(k, 'z', -1.67, 0, 5.5, 7.1, YEL, STEEL2);
  bars(k, 'z', -3.77, 0, -8.7, -7.5, YEL, STEEL2);
  bars(k, 'z', -2.23, 0, -8.7, -7.5, YEL, STEEL2);
  bars(k, 'x', -7.43, 0, -3.7, -2.3, YEL, STEEL2);
  // The lifeboat, hung over the side.
  const X = -14.7;
  k.off(1.7, 1.1, 5.2, ORANGE, X, 0.2, 7);
  k.deco(1.3, 0.35, 5.6, '#e4631a', X, -0.1, 7);
  k.off(1.4, 0.8, 3.8, ORANGE, X, 1.3, 7);
  k.deco(1.74, 0.16, 5.3, CREAM, X, 0.9, 7);
  k.deco(1.46, 0.36, 3, GLASS, X, 1.55, 7);
  k.deco(0.9, 0.5, 1, ORANGE, X, 2.1, 6.2);
  k.deco(0.94, 0.24, 0.8, GLASS, X, 2.22, 6.2);
  for (const q of both) {
    k.off(0.3, 3.4, 0.3, YEL, -13.5, 0, 7 + q * 2);
    beam(k, [-13.5, 3.3, 7 + q * 2], [X, 3.5, 7 + q * 2], 0.24, 0.24, YEL);
    k.deco(0.05, 1.5, 0.05, INK, X, 2, 7 + q * 2);
  }
  // A raft, blown up by somebody and never let down.
  k.mark('bounce', 6, 0.62, 9, { n: 11, is: 'raft' });
  for (const [r, y0, y1] of [
    [2, 0, 0.5],
    [1.5, 0.5, 0.62],
  ]) {
    for (const [w, d] of [
      [2 * r, 0.84 * r],
      [0.84 * r, 2 * r],
      [1.5 * r, 1.5 * r],
    ])
      k.box(w, y1 - y0, d, '#fff', 6, y0, 9, { hide: true, see: true });
  }
}

export function crane(k: Kit) {
  const X = 11.3;
  const Z = 8;
  k.off(1.9, 4.5, 1.9, YEL, X, 0, Z);
  for (let i = 0; i < 5; i++) k.deco(1.94, 0.3, 1.94, INK, X, 0.4 + i * 0.85, Z);
  k.deco(2.4, 0.2, 2.4, STEEL2, X, 0, Z);
  // Climb onto a landing behind the cab, clear of the moving pickup and the lattice of the jib.
  k.box(3.6, 0.35, 5.3, STEEL2, X, 4.5, Z - 0.95);
  k.deco(3.7, 0.12, 5.4, YEL, X, 4.62, Z - 0.95);
  for (const s of both) beam(k, [X + s * 0.8, 2.35, Z - 0.9], [X + s * 1.48, 4.53, Z - 3.25], 0.22, 0.24, STEEL2);
  k.ladder(X + 0.9, Z - 3.6, 0, 4.85, 'n', YEL);
  bars(k, 'z', X + 1.73, 4.85, Z - 3.6, Z + 1.7, YEL, STEEL2);
  bars(k, 'z', X - 1.73, 4.85, Z - 3.6, Z - 1.55, YEL, STEEL2);
  bars(k, 'x', Z - 3.53, 4.85, X - 1.8, X + 0.25, YEL, STEEL2);
  bars(k, 'x', Z + 1.63, 4.85, X - 1.8, X + 1.8, YEL, STEEL2);
  // The cab, the winch behind it, and the jib out over the deck.
  k.off(1.4, 1, 1.4, RED, X - 0.95, 4.85, Z - 0.85);
  k.off(1.4, 1, 1.4, GLASS, X - 0.95, 5.85, Z - 0.85);
  for (const side of both) {
    for (const q of both) k.deco(0.12, 1, 0.12, RED, X - 0.95 + side * 0.68, 5.85, Z - 0.85 + q * 0.68);
  }
  k.deco(1.6, 0.16, 1.6, CREAM, X - 0.95, 6.85, Z - 0.85);
  k.off(0.9, 0.9, 1, STEEL, X + 1, 4.85, Z - 0.9);
  hoop(k, 'z', 0.42, 1.1, INK, X + 1, 5.5, Z - 0.9);
  k.off(1.5, 0.6, 1.32, STEEL2, X - 0.85, 4.85, Z + 0.86);
  k.off(1.52, 0.24, 1.56, STEEL2, X + 1.03, 4.85, Z + 0.6);
  const foot: P3 = [X - 0.8, 5.4, Z + 0.9];
  const tip: P3 = [-3.5, 13.6, 9.3];
  const mast: P3 = [X + 1.1, 9.4, Z + 0.6];
  boom(k, foot, tip, 0.55, 0.25, 10, YEL, OCHRE2);
  for (const side of both) {
    beam(k, [X + 0.4, 4.9, Z + 0.6 + side * 0.7], [mast[0], mast[1], mast[2] + side * 0.2], 0.16, 0.16, YEL);
    beam(k, [X + 1.7, 4.9, Z + 0.6 + side * 0.7], [mast[0], mast[1], mast[2] + side * 0.2], 0.16, 0.16, YEL);
    beam(
      k,
      [mast[0], mast[1], mast[2] + side * 0.15],
      [tip[0] + 1.5, tip[1] - 0.6, tip[2] + side * 0.15],
      0.05,
      0.05,
      INK,
    );
  }
  k.deco(0.5, 0.5, 0.5, RED, mast[0], mast[1] - 0.1, mast[2]);
  hoop(k, 'z', 0.4, 0.2, INK, tip[0], tip[1], tip[2]);
  k.deco(0.26, 0.26, 0.26, '#ff4636', tip[0], tip[1] + 0.35, tip[2], { glow: true });
  // Something it has been holding up for years.
  k.moving({ kind: 'rock', x: tip[0], y: tip[1], z: tip[2], yaw: 0, axis: 'across', swing: 0.035, rate: 0.5 }, () => {
    k.deco(0.06, 6.8, 0.06, INK, tip[0], 6.8, tip[2]);
    k.deco(0.5, 0.7, 0.5, YEL, tip[0], 6.3, tip[2]);
    k.deco(0.2, 0.4, 0.2, INK, tip[0], 5.9, tip[2]);
    k.deco(1.5, 1.2, 1.5, '#b98148', tip[0], 3.7, tip[2]);
    for (const side of both) {
      k.deco(1.56, 0.16, 1.56, '#74482b', tip[0], 4.2 + side * 0.45, tip[2]);
      beam(k, [tip[0] + side * 0.7, 4.9, tip[2] + 0.7], [tip[0], 5.95, tip[2]], 0.04, 0.04, INK);
      beam(k, [tip[0] + side * 0.7, 4.9, tip[2] - 0.7], [tip[0], 5.95, tip[2]], 0.04, 0.04, INK);
    }
  });
  k.mark('loot', X - 0.72, 4.85, Z - 2.57);
}

function tanks(k: Kit) {
  const TANKS = 11.9;
  for (const [i, Z] of [-8.9, -6.2, -3.5].entries()) {
    for (const [w, d] of [
      [2.4, 1],
      [1, 2.4],
      [1.8, 1.8],
    ])
      k.off(w, 4.4, d, [CREAM, '#e6dcc5', CREAM][i], TANKS, 0.6, Z);
    disc(k, 'deco', 1.24, 0.24, TEAL, TANKS, 1.2, Z);
    disc(k, 'deco', 1.24, 0.24, TEAL, TANKS, 3.9, Z);
    disc(k, 'deco', 1.28, 0.12, STEEL2, TANKS, 0.55, Z);
    for (const side of both) {
      for (const q of both) k.off(0.2, 0.6, 0.2, STEEL2, TANKS + side * 0.8, 0, Z + q * 0.8);
    }
    k.deco(0.05, 1.6 + i * 0.3, 0.3, RUST, TANKS - 1.21, 1.9, Z + 0.2 - i * 0.15);
    word(k, String(i + 1), TANKS, 2.9, Z + 1.24, 0.16, INK);
  }
  grate(k, TANKS - 1.2, -10.1, TANKS + 1.2, -2.2, 5.15);
  for (const side of both) bars(k, 'z', TANKS + side * 1.13, 5.15, -10.1, -2.2, YEL, STEEL2);
  bars(k, 'x', -10.03, 5.15, TANKS - 1.2, TANKS + 1.2, YEL, STEEL2);
  bars(k, 'x', -2.27, 5.15, TANKS - 1.2, TANKS - 0.65, YEL, STEEL2);
  bars(k, 'x', -2.27, 5.15, TANKS + 0.65, TANKS + 1.2, YEL, STEEL2);
  k.ladder(TANKS, -2.2, 0, 5.15, 's', YEL);
  for (const Z of [-8.9, -6.2, -3.5]) valve(k, TANKS + 0.6, 5.15, Z);
  k.mark('loot', TANKS - 0.32, 5.15, -9);
  pipe(k, [TANKS - 1.6, 0.35, -10.4], [TANKS - 1.6, 0.35, -1], 0.16, RED);
  pipe(k, [TANKS - 1.6, 0.35, -1], [TANKS - 1.6, 1.8, -1], 0.16, RED);
  for (const z of [-8.9, -6.2, -3.5]) {
    k.deco(0.52, 0.21, 0.28, STEEL, TANKS - 1.6, 0, z);
    k.deco(0.64, 0.2, 0.2, RED, TANKS - 1.3, 0.25, z);
  }
  valve(k, TANKS - 1.6, 0.5, -2.2, YEL);
}

/** Drill pipe in racks, high enough to duck behind and low enough to walk over by the ends. */
function pipeRacks(k: Kit) {
  for (const [Z, m] of [
    [8.3, 3],
    [10.4, 2],
  ]) {
    for (const u of [-12, -8.8, -5.6]) {
      for (const side of both) k.off(0.2, m * 0.45 + 0.5, 0.2, OCHRE2, u, 0, Z + side * 0.72);
    }
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < 3 - (j % 2); i++) {
        const v = Z + (i - (2 - (j % 2)) / 2) * 0.46;
        k.off(8, 0.42, 0.42, (i + j) % 3 ? STEEL : RUST, -8.8, j * 0.43 + 0.05, v);
        for (const side of both) {
          k.deco(0.05, 0.3, 0.3, INK, -8.8 + side * 4.01, j * 0.43 + 0.11, v);
          k.deco(0.3, 0.5, 0.5, YEL, -8.8 + side * 3.6, j * 0.43 + 0.01, v);
        }
      }
    }
  }
}

/** The flare, leaning out over the sea. */
function flare(k: Kit) {
  const foot: P3 = [12.9, 0.4, -11];
  const tip: P3 = [14.8, 15.5, -13.6];
  k.off(1.4, 0.5, 1.4, STEEL2, foot[0], 0, foot[2]);
  boom(k, foot, tip, 0.5, 0.26, 9, RED, CREAM);
  beam(k, foot, [tip[0], tip[1] + 0.6, tip[2]], 0.22, 0.22, STEEL2);
  k.deco(0.6, 0.5, 0.6, STEEL2, tip[0], tip[1] + 0.4, tip[2]);
  for (const [i, [w, h, y, c]] of (
    [
      [0.9, 1.1, 0, '#ff8a24'],
      [0.62, 1.5, 0.3, '#ffb52e'],
      [0.34, 1.9, 0.5, '#fff0a0'],
    ] as const
  ).entries())
    k.moving(
      {
        kind: 'rock',
        x: tip[0],
        y: tip[1] + 0.8,
        z: tip[2],
        yaw: 0,
        axis: i % 2 ? 'across' : 'along',
        swing: 0.14,
        rate: 2.2 + i,
      },
      () => {
        k.deco(w, h, w, c, tip[0], tip[1] + 0.8 + y, tip[2], { glow: true, ry: i * 0.5 });
        k.deco(w * 0.55, h * 0.6, w * 0.55, c, tip[0] + 0.15, tip[1] + 0.8 + y + h * 0.85, tip[2], {
          glow: true,
          ry: i * 0.5 + 0.4,
        });
      },
    );
  k.deco(0.6, 0.3, 0.6, '#fff', tip[0], tip[1] + 2.4, tip[2], { hide: true, emit: 'embers' });
  k.lamps.push({ x: tip[0] - 0.6, y: tip[1] + 1.4, z: tip[2] + 0.8, i: 12 });
}

/** What it keeps on deck: mud in tall tanks, pipe in racks, and gas to burn off. */
export function stores(k: Kit) {
  tanks(k);
  pipeRacks(k);
  // Drums, crates and a coil of rope left about.
  for (const [i, [a, b]] of [
    [0.2, 10.9],
    [1.1, 11],
    [0.6, 10.1],
    [-3.4, 3.6],
    [-2.6, 3.9],
  ].entries()) {
    k.off(0.72, 1, 0.72, [TEAL, RED, OCHRE, TEAL, RED][i], a, 0, b);
    for (const h of [0.3, 0.64]) k.deco(0.78, 0.07, 0.78, INK, a, h, b);
  }
  // Keep a straight run between the ladders on the tanks and the crane.
  k.crate(10.6, 1.2, 1.4, 0);
  k.crate(10.4, 2.7, 1.1, 0);
  k.crate(-0.6, -10.6, 1.3, 0);
  k.crate(0.9, -10.8, 1, 0);
  disc(k, 'deco', 0.7, 0.3, '#d6b475', 3.2, 0, -10.6);
  disc(k, 'deco', 0.36, 0.34, '#a8844a', 3.2, 0, -10.6);
  bunting(k, [-4.5, 5.4, 1.4], [1.1, 4.1, 1], 0.5);
  bunting(k, [9, 4, 1], [10.4, 4.6, 4.45], 0.4);
  flare(k);
  k.bracket(1.4, 2.2, 0.87, 's');
  k.bracket(8.6, 2.2, 0.87, 's');
}
