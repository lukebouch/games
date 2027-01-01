// The Coconut Works: the biggest coconut anybody has seen, on legs with a straw in it, and the shed it is emptied into.
import { type Kit } from '../../../../engine/kit.ts';
import { both, link } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { pendant, support } from '../supports.ts';
import { thatch, THATCH, WOOD } from './huts.ts';
import { hash, sculpt, TAU } from './sculpt.ts';

const HUSK = ['#7b5233', '#6b462b', '#8a5e3c'];
const WHITE = '#fbf6e9';
const MILK = '#f2f7f2';
const STEEL = ['#8f98a3', '#7a828e'];
const RED = '#e4573d';
/** The middle of the coconut, how far it is across the way out, and the height of the milk to stand in. */
const NUT = { x: 17, y: 9, r: 7.4 };
const MILKY = 10;
const LOFT = 5;
const EAVES = 8.4;

function coconut(k: Kit) {
  const { x: X, y: Y, r: R } = NUT;
  sculpt(k, [X - 8, 1, -8, X + 8, 14, 8], [1, 0.5, 1], (x, y, z) => {
    const r = Math.hypot(x - X, (y - Y) * 1.05, z);
    // Sliced off a little aslant.
    if (r > R || y > 12.4 - (x - X) * 0.12) return '';
    if (r < R - 2.2 && y > MILKY - 1) return y < MILKY ? `${MILK}!` : '';
    if (r < R - 2.2) return MILK;
    // The way in off the bridge.
    if (x < X && Math.abs(z) < 1.2 && y > MILKY) return '';
    if (r < R - 1) return WHITE;
    const a = Math.atan2(z, x - X);
    return HUSK[Math.floor((a / TAU + 1) * 26 + 0.8 * Math.sin(y * 2)) % 3];
  });
  // Legs, a tap underneath and the pipe back to the shed.
  for (const i of both) {
    for (const j of both) {
      const [x, z] = [X + i * 5, j * 5];
      const g = k.surface(x, z) - 0.4;
      k.off(0.7, 5.6 - g, 0.7, STEEL[0], x, g, z);
      link(k, [x, 1, z], [X + i * 5, 4.8, -j * 5], 0.16, 0.16, STEEL[1]);
    }
  }
  k.off(1.6, 2.2, 1.6, STEEL[1], X, 0.6, 0);
  k.deco(2.4, 0.3, 0.5, RED, X, 1.6, 1);
  k.off(15.6, 0.7, 0.7, STEEL[0], X - 8.2, 0.7, 0);
  for (const x of [X - 15.5, X - 8.5]) support(k, 0.44, 0.7, 0.44, STEEL[1], x, 0);
  // A straw nobody could lift, striped, with a bend in it.
  for (let i = 0; i < 12; i++) k.off(0.9, 0.9, 0.9, i % 2 ? RED : WHITE, X + 2.6, MILKY + i * 0.9, -2.4);
  for (let i = 0; i < 4; i++)
    k.deco(
      1.1,
      i % 2 ? 0.99 : 0.95,
      i % 2 ? 1 : 0.95,
      i % 2 ? WHITE : RED,
      X + 3.1 + i * 0.9,
      MILKY + 10.62 + i * 0.35,
      -2.4,
      { rz: 0.37 },
    );
  // And a paper umbrella.
  k.off(0.3, 9, 0.3, WOOD[2], X - 2.4, MILKY, 3);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    k.deco(4.6, 0.14, 2.6, i % 2 ? '#e87fa8' : '#ffd977', X - 2.4 + Math.cos(a) * 2, MILKY + 7.9, 3 + Math.sin(a) * 2, {
      ry: -a,
      rz: -0.42,
    });
  }
  k.deco(0.6, 0.6, 0.6, RED, X - 2.4, MILKY + 9, 3, { ry: 0.6 });
}

function shed(k: Kit) {
  const [w, d, h] = [16, 13, EAVES];
  const X = -8;
  k.tint(X - w / 2, -6, X + w / 2, 6, '#c19a6a');
  // Posts, half walls, and three ways in wide enough for a cart.
  for (const i of [-1, 0, 1]) {
    for (const j of both) k.off(0.6, h, 0.6, WOOD[1], X + (i * w) / 2, 0, (j * d) / 2);
  }
  for (const j of both) {
    for (const [a, l] of [
      [-6, 4],
      [6, 4],
    ])
      k.off(l, 2.9, 0.3, WOOD[0], X + a, 0, (j * d) / 2);
    k.off(w, 1.6, 0.3, WOOD[2], X, h - 1.6, (j * d) / 2);
  }
  k.off(0.3, 1.1, 5, WOOD[0], X - w / 2, 0, -3.6);
  k.off(0.3, 1.1, 5, WOOD[0], X - w / 2, 0, 3.6);
  thatch(k, X, h, 0, w + 2, d + 2, 5);
  // The loft goes round three sides, with stairs up to it and a bridge over to the coconut.
  k.slab(
    [X - w / 2 + 0.4, -d / 2 + 0.4, X + w / 2 - 0.4, d / 2 - 0.4],
    LOFT,
    WOOD[2],
    [[X - 4, -2.4, X + 7.6, 6.1]],
    0.4,
  );
  k.railing(
    [X - 4, -2.4, X + 7.6, 6.1],
    LOFT,
    [
      ['e', 0, 9],
      ['s', 0, 12],
      ['n', 4.9, 2],
    ],
    0.8,
    WOOD[1],
  );
  k.stairs(X + 0.2, 0, -1.3, 2, 10, 'e', WOOD[0]);
  k.box(2.2, 0.4, 2.2, WOOD[2], X + 7, LOFT - 0.4, -1.3);
  k.box(0.9, 0.4, 2, WOOD[2], X + 8.05, LOFT - 0.4, -3.6);
  for (const x of [X - 4, X + 2]) k.off(0.4, LOFT - 0.4, 0.4, WOOD[1], x, 0, -2.6);
  // Up over the yard in steps to the rim.
  k.stairs(X + 8.2, LOFT, -3.6, 2, 5, 'e', WOOD[0]);
  const y = LOFT + 2.5;
  k.box(2.4, 0.4, 6, WOOD[2], X + 12.1, y - 0.4, -1.6);
  for (const s of both) k.off(0.4, y - 0.4, 0.4, WOOD[1], X + 12.2 + s * 0.8, 0, -4.2);
  for (const s of both) k.off(0.4, y - 0.4, 0.4, WOOD[1], X + 12.2 + s * 0.8, 0, 1);
  k.stairs(X + 13.3, y, 0, 2, 5, 'e', WOOD[0]);
  k.box(2.8, 0.4, 2, WOOD[2], X + 17.4, MILKY - 0.4, 0);
}

/** A press as big as a cart, vats, and coconuts everywhere. */
function works(k: Kit) {
  const X = -8;
  k.off(3, 1.6, 3, STEEL[1], X + 1, 0, 3.4);
  k.off(2.2, 1, 2.2, STEEL[0], X + 1, 2.6, 3.4);
  for (const s of both) k.off(0.4, 3.4, 0.4, STEEL[0], X + 1 + s * 1.3, 1.2, 3.4);
  k.deco(0.6, 1.6, 0.6, RED, X + 1, 3.6, 3.4);
  k.off(2.4, 1.7, 2.4, WOOD[2], X - 5.6, 0, 4);
  k.deco(2.1, 0.06, 2.1, MILK, X - 5.6, 1.68, 4);
  for (let i = 0; i < 20; i++) {
    const s = 0.5 + 0.25 * hash(i, 1, 81);
    const [cx, cz] = i < 10 ? [X + 5.6, -4.6] : [X - 5.8, -4.4];
    const layer = i % 10 < 6 ? 0 : i % 10 < 9 ? 1 : 2;
    k.deco(
      s,
      s,
      s,
      HUSK[i % 3],
      cx + (hash(i, 2, 81) - 0.5) * (2 - layer * 0.6),
      layer * 0.5,
      cz + (hash(i, 3, 81) - 0.5) * (1.8 - layer * 0.5),
      { ry: i, rx: 0.3 },
    );
  }
  k.off(2, 0.9, 1.8, HUSK[0], X + 5.6, 0, -4.6);
  k.off(2, 0.9, 1.8, HUSK[1], X - 5.8, 0, -4.4);
  k.crate(X - 6.5, -5, 1.3, LOFT);
  k.crate(X + 1, -4.6, 1.1, LOFT);
  pendant(k, X, 4.4, 1.5, 7, EAVES);
  pendant(k, X - 3, 7.8, -4, 6, EAVES);
  // What it is, on the front of it.
  k.deco(6.4, 1.8, 0.2, WOOD[1], X, 6.4, 6.78);
  for (let i = 0; i < 3; i++) {
    k.deco(1.3, 1.3, 0.2, HUSK[i % 3], X + (i - 1) * 1.9, 6.65, 6.9);
    k.deco(0.8, 0.8, 0.2, WHITE, X + (i - 1) * 1.9, 6.9, 6.96);
  }
  for (let i = 0; i < 5; i++) k.deco(0.5, 0.34, 0.5, THATCH[i % 4], X - 7 + i * 3.4, 0, 8 + (i % 2), { ry: i });
}

/** The works, 40 metres from west to east, open on the south and the north. */
piece('Landmarks', 'ground', 'Coconut works', {}, k => {
  shed(k);
  coconut(k);
  works(k);
});
