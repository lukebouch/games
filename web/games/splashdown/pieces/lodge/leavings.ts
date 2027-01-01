// What people left in the parks before there were any: a mine, and a steamer on the river.
import { C, hash } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { BEAM, board, LOG, PALE, PLANK, RIVER } from './logs.ts';

/**
 * The old mine's way in, to the south, and `l` of timbered tunnel through a spur of red rock, with a place cut into its
 * east side and a way out at the back.
 */
piece('Landmarks', 'ground', 'Mine mouth', { l: num(16, 10, 28, 2) }, (k, { l }) => {
  const REDS = ['#b85732', '#c8663c', '#d9854f', '#cf7443', '#e6ab78'];
  const pick = (i: number, s: number) => REDS[Math.floor(5 * hash(i, s, 91))];
  const n = l / 2;
  const nook = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const z = -1 - i * 2;
    const h = 4.2 + 1.8 * hash(i, 3, 93);
    const mid = Math.sin(((i + 0.5) / n) * Math.PI);
    for (const side of both) {
      const deep = side > 0 && (i === nook || i === nook - 1);
      const t = 1.8 + 1.6 * mid * hash(i, side, 95) + (deep ? 2 : 0);
      const x = side * (1.9 + (deep ? 3 : 0) + t / 2);
      k.off(t, h - 0.6 * hash(i, side, 97), 2, pick(i, side), x, 0, z);
      if (mid > 0.4)
        k.off(
          1.6,
          1.4 + 1.4 * hash(i, side, 99),
          1.8,
          pick(i, side + 4),
          side * (1.9 + (deep ? 3 : 0) + t + 0.7),
          0,
          z,
        );
      if (deep) k.off(3, h - 2.7, 2, pick(i, 8), 3.4, 2.7, z);
    }
    k.off(3.9, h - 2.9, 2, pick(i, 12), 0, 2.9, z);
    k.off(3 + 2.5 * mid, 0.8 + 1.2 * mid * hash(i, 5, 101), 1.9, pick(i, 14), hash(i, 7, 103) - 0.5, h, z);
    if (i % 2 === 0) {
      for (const side of both) {
        if (!(side > 0 && (i === nook || i === nook - 1))) k.off(0.3, 2.6, 0.3, BEAM, side * 1.72, 0, z);
      }
      k.deco(3.8, 0.3, 0.34, BEAM, 0, 2.6, z);
      k.lamp(0, 2.4, z, 5);
    }
    k.deco(0.35, 0.06, 1.9, C.dark, 0, 0, z, { ry: Math.PI / 2 });
  }
  for (const side of both) k.deco(0.12, 0.12, l + 1, '#6d7280', side * 0.6, 0.05, -l / 2);
  k.off(1.1, 0.9, 1.2, '#e0b45c', 4, 0, -2 * nook);
  k.deco(0.5, 0.5, 0.5, '#ffe28a', 3.9, 0.9, -2 * nook + 0.2, { ry: 0.6 });
  for (const e of [0.3, -l - 0.3]) {
    for (const side of both) k.off(0.5, 3, 0.6, BEAM, side * 2, 0, e);
    k.off(5.2, 0.55, 0.7, BEAM, 0, 3, e);
  }
  for (const side of both) k.deco(0.22, 1.4, 0.24, BEAM, side * 2, 3.45, 0.57);
  board(k, 'OLD MINE', 0, 3.7, 0.72, 0.16);
  k.hang(0, 3, 0.4, 0.4);
});

/** The mill's headframe: legs, a wheel in the top and a deck to climb to. */
piece('Landmarks', 'ground', 'Mine headframe', {}, k => {
  for (const x of both) {
    for (const z of both) {
      k.off(0.4, 9, 0.4, BEAM, x * 2, 0, z * 2);
      k.off(0.9, 0.6, 0.9, RIVER[0], x * 2, 0, z * 2);
    }
  }
  for (let y = 0.4; y < 7; y += 3) {
    for (const side of both) {
      for (const t of both) k.deco(4.8, 0.18, 0.16, LOG, 0, y + 1.3, side * 2, { rz: t * 0.6 });
    }
  }
  k.box(5.4, 0.3, 5.4, PLANK, 0, 5.7, 0);
  k.railing([-2.7, -2.7, 2.7, 2.7], 6, [['s', 0, 1.6]], 0.85, BEAM);
  k.ladder(0, 2.7, 0, 6, 's');
  k.off(5, 0.4, 5, '#8a4a35', 0, 9, 0);
  k.off(3.2, 0.4, 5, '#9c5a40', 0, 9.4, 0);
  k.hang(0, 9, 0, 0.6);
  k.moving({ kind: 'clock', x: 0, y: 8, z: 2.35, yaw: 0, period: 24 }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(1.05, 0.16, 0.16, '#4a4f58', 1.2 * Math.cos(a + 0.39), 8 + 1.2 * Math.sin(a + 0.39) - 0.08, 2.35, {
        rz: a + 0.39 + Math.PI / 2,
      });
      k.deco(1.3, 0.1, 0.1, '#6d7280', 0.6 * Math.cos(a), 8 + 0.6 * Math.sin(a) - 0.05, 2.35, { rz: a });
    }
  });
});

/**
 * A wooden steamer that ran aground, her back broken: a hold to shelter in through the breach amidships and decks to
 * climb to at either end. Along x.
 */
piece(
  'Landmarks',
  'ground',
  'Steamer wreck',
  {},
  k => {
    const HULL = '#3b4a57';
    const RUST = '#a4532f';
    const DECK = '#a98a62';
    const DEEP = '#2f3b46';
    for (const side of both) {
      const x = side * 7.2;
      const l = 9.6;
      for (const t of both) {
        if (t === side) {
          k.off(l - 3.6, 2.7, 0.4, HULL, x - side * 1.8, 0, t * 2.8);
          k.off(1.9, 2.7, 0.4, HULL, x + side * 3.85, 0, t * 2.8);
          k.off(1.7, 0.5, 0.4, HULL, x + side * 2.05, 2.2, t * 2.8);
        } else {
          k.off(l, 2.7, 0.4, HULL, x, 0, t * 2.8);
        }
        if (t !== side) k.deco(l + 0.04, 0.7, 0.46, RUST, x, 0, t * 2.8);
        k.deco(l + 0.02, 0.16, 0.48, PALE, x, 2.45, t * 2.8);
        for (let i = -1; i <= 1; i++) {
          if (t !== side || i !== side) k.deco(0.7, 0.7, 0.5, i ? DEEP : RUST, x + i * 2.8, 1.35, t * 2.8);
        }
      }
      // Bow and stern close in by steps.
      for (let i = 0; i < 4; i++)
        support(k, 0.9, 2.7 + i * 0.35, 5.6 - i * 1.4, i % 2 ? DEEP : HULL, side * (12.4 + i * 0.85), 0);
      k.box(l, 0.3, 6, DECK, x, 2.7, 0);
      for (const t of both) k.off(l - 2.4, 0.8, 0.16, PALE, x + side * 1.1, 3, t * 2.9);
      k.lamp(x, 2.5, 0, 4);
    }
    // Both ends of the breach have a way up from the sand to the deck.
    k.stairs(-0.4, 0, 1.6, 1.8, 6, 'w', DECK, 0.5, 0.35);
    k.stairs(0.4, 0, -1.6, 1.8, 6, 'e', DECK, 0.5, 0.35);
    k.off(4.4, 2.6, 4, PALE, 9.2, 3, 0);
    k.deco(4.5, 0.7, 4.1, '#7fc4dc', 9.2, 4.2, 0);
    k.off(5, 0.3, 4.6, RUST, 9.2, 5.6, 0);
    k.off(1.6, 4.4, 1.6, '#c2432f', -8, 3, 0);
    k.deco(1.7, 0.74, 1.7, C.ink, -8, 6.7, 0);
    k.deco(1.72, 0.4, 1.72, PALE, -8, 5.9, 0);
    k.deco(0.24, 7, 0.24, BEAM, -4.4, 2.9, 0, { rz: 0.2 });
    k.off(1.2, 1, 1.2, C.wood, 4.2, 3, 1.5);
    k.off(1.3, 1.3, 1.3, C.wood, -9.5, 0, 1.2);
    k.off(1.2, 1.1, 1.2, C.wood, 9.6, 0, -1.2);
  },
  0,
);
