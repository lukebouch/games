// The Lucky Horseshoe, and across the gulch the hotel.
import { C, door, FLOOR, type Kit, type Side, win } from '../../kit.ts';
import { BOARD, both, BRASS, DARK, GOLD, IRON, K2, TIMBER, WHITE } from '../parts.ts';
import { front, veranda } from './front.ts';
import { bed, bottles, chandelier, counter, doors, horseshoe, poster, upright } from './furniture.ts';
import {
  boards,
  CANDY,
  clear,
  disc,
  FLAME,
  GLASS,
  glow,
  IVORY,
  LAMPLIGHT,
  lettering,
  paint,
  put,
  RED,
  SACK,
  shade,
  SKY,
  TEAL,
} from './paint.ts';

type Saloon = { look: 'saloon' | 'hotel'; walls: string; trim: string; gaps: [Side, number, number][] };
const TABLES = [
  [-1.5, 1.5],
  [2.5, 2],
];
/** A blanket or a rug at the hotel. */
const CRIMSON = '#b8433a';

export function saloon(k: Kit, v: Saloon) {
  const bar = v.look === 'saloon';
  const s = [door(0, 2.4), win(-4), win(4)];
  const e = [door(1)];
  const up = { s: [door(), win(-4), win(4)], e: [win(3.5)], n: [win(-4), win(4)], w: [] };
  k.house(0, 0, 13, 11, {
    fl: 2,
    r: 'flat',
    c: v.walls,
    s,
    e,
    n: [door(4)],
    w: [],
    up,
    stair: 'w',
    gaps: v.gaps,
    inner: false,
    deck: BOARD,
  });
  const trade = bar ? 'SALOON' : 'HOTEL';
  const floors = [{ s, e }, up];
  front(k, { w: 13, d: 11, top: 2.2, c: v.walls, trim: v.trim, text: trade, floors, gaps: v.gaps });
  veranda(k, 13, 5.5, 2, 2.8, [-6.3, -2.2, 2.2, 6.3], v.trim, true, trade);
  parlour(k, bar, v.walls);
  chandelier(k, 0, 2.8, 0.6);
  k.lamp(0, 5.5, 2.6, 6);
  put(k, 0, 0, -3.9, 0, () => counter(k, 6));
  put(k, 5.35, 0, 3.75, 1, () => upright(k, bar));
  for (const [x, z] of TABLES) {
    k.off(1.4, 0.8, 1.4, DARK, x, 0, z);
    k.deco(1.5, 0.06, 1.5, bar ? '#3f8f5f' : WHITE, x, 0.8, z);
  }
  upstairs(k, bar, v.trim);
  k.off(0.4, 1.9, 0.4, IRON, -4.5, 6, -3.6);
  k.deco(0.6, 0.14, 0.6, C.ink, -4.5, 7.8, -3.6, bar ? { emit: 'smoke' } : {});
  if (bar) barroom(k, v.trim);
  else lobby(k, v.trim);
}
/** Three small rooms off a landing. */
function upstairs(k: Kit, bar: boolean, trim: string) {
  for (const i of both) {
    k.wall('z', i * 2, -2.55, 5.1, 2.7, [[1.25, 1.2, 0, 2.1]], trim, FLOOR, 0.2, TIMBER);
    put(k, i * 3.45, FLOOR, -4.65, 0, () => bed(k, bar ? CANDY[i + 1] : CRIMSON));
    k.deco(1.6, 0.03, 1.1, bar ? '#8a5f3c' : TEAL, i * 3.6, FLOOR + 0.01, -3.2);
    k.deco(0.4, 0.5, 0.4, TIMBER, i * 2.4, FLOOR, -4.8);
    k.deco(0.07, 0.16, 0.07, FLAME, i * 2.4, FLOOR + 0.5, -4.8, glow);
    k.lamps.push({ x: i * 3.6, y: FLOOR + 1.4, z: -3.4, i: 3 });
  }
  k.deco(3.4, 0.03, 1.4, RED, 0, FLOOR + 0.01, 3.4);
  // A painting of the gulch at sundown.
  k.deco(1.3, 0.9, 0.05, DARK, 0, FLOOR + 1.1, -5.07);
  k.deco(1.14, 0.74, 0.05, SKY, 0, FLOOR + 1.18, -5.05);
  k.deco(1.14, 0.2, 0.06, '#e2a86a', 0, FLOOR + 1.18, -5.04);
  k.deco(0.4, 0.4, 0.06, K2, -0.2, FLOOR + 1.3, -5.04);
  k.deco(0.16, 0.16, 0.06, LAMPLIGHT, 0.34, FLOOR + 1.62, -5.04);
}
function barroom(k: Kit, trim: string) {
  put(k, 0, 0, 5.3, 0, () => doors(k, 2.4));
  // Behind the bar, a mirror and two shelves of bottles.
  k.deco(2.7, 1.3, 0.04, BRASS, 0.4, 1.15, -5.08);
  k.deco(2.4, 1, 0.04, GLASS, 0.4, 1.3, -5.06);
  for (const y of [1.15, 1.8]) {
    k.deco(4.8, 0.06, 0.24, DARK, 0.4, y, -4.98);
    bottles(k, -1.9, 2.7, y + 0.06, -4.98);
  }
  for (const x of [-1.2, 0.3, 2.6]) {
    k.deco(0.16, 0.2, 0.16, '#f2c14a', x, 1.15, -3.8);
    k.deco(0.16, 0.05, 0.16, WHITE, x, 1.35, -3.8);
  }
  // A hand of cards left face down, and the pot nobody took.
  for (let i = 0; i < 5; i++)
    k.deco(0.12, 0.012, 0.18, i % 2 ? WHITE : RED, -1.75 + i * 0.07, 0.86 + i * 0.012, 1.9, { ry: 0.5 - i * 0.25 });
  for (let i = 0; i < 4; i++)
    k.deco(0.1, 0.04 + (i % 3) * 0.04, 0.1, CANDY[i], -1.4 + (i % 2) * 0.18, 0.86, 1.3 + (i >> 1) * 0.18);
  k.deco(0.5, 0.04, 0.5, DARK, 2.6, 0.86, 2.2);
  k.deco(0.28, 0.16, 0.28, DARK, 2.6, 0.9, 2.2);
  k.deco(0.13, 0.26, 0.13, CANDY[3], 2.15, 0.86, 1.7);
  k.deco(0.05, 0.1, 0.05, CANDY[3], 2.15, 1.12, 1.7);
  // The horseshoe: one over the door on its chains, and its big brother on the false front.
  for (const i of both) k.deco(0.04, 0.3, 0.04, C.ink, i * 0.16, 2.5, 7.4);
  horseshoe(k, 0, 2.3, 7.4, 0.5, { breeze: 0.5 });
  k.deco(1.5, 0.22, 0.4, trim, 0, 8.38, 5.35);
  horseshoe(k, 0, 9.17, 5.35, 1.15);
  put(k, -1.9, 1.35, 5.5, 0, () => poster(k));
  put(k, 6.1, 1.4, -2.5, 1, () => poster(k));
}
function lobby(k: Kit, trim: string) {
  for (const i of both) k.deco(0.07, 2.2, 1.15, DARK, i * 1.24, 0, 4.5);
  k.deco(2.2, 0.03, 4.2, CRIMSON, 0, 0.04, 2.9);
  for (const i of both) k.deco(0.12, 0.035, 4.2, GOLD, i * 0.9, 0.04, 2.9);
  // The key rack: most of the keys are out.
  k.deco(2.7, 1.3, 0.06, DARK, 0.4, 1.15, -5.07);
  for (let i = 0; i < 15; i++) {
    const x = 0.4 + ((i % 5) - 2) * 0.5;
    const y = 1.26 + Math.floor(i / 5) * 0.38;
    k.deco(0.38, 0.28, 0.05, SACK, x, y, -5.03);
    if (i % 4 === 1) k.deco(0.06, 0.16, 0.04, BRASS, x, y + 0.06, -5);
  }
  k.deco(0.2, 0.1, 0.2, BRASS, -1.2, 1.15, -3.8);
  k.deco(0.06, 0.06, 0.06, BRASS, -1.2, 1.25, -3.8);
  k.deco(0.6, 0.04, 0.4, WHITE, 0.4, 1.15, -3.8, { ry: 0.15 });
  k.deco(0.03, 0.05, 0.4, DARK, 0.4, 1.19, -3.8, { ry: 0.15 });
  for (const [x, z] of TABLES) {
    k.deco(0.16, 0.2, 0.16, TEAL, x, 0.86, z);
    for (let i = 0; i < 3; i++)
      k.deco(0.12, 0.12, 0.12, CANDY[i], x + (i - 1) * 0.1, 1.06 + (i % 2) * 0.07, z + (i - 1) * 0.06);
  }
  // A flag on the false front, to find the hotel by.
  k.deco(1.5, 0.22, 0.4, trim, 0, 8.38, 5.35);
  k.deco(0.08, 1.9, 0.08, WHITE, 0, 8.6, 5.35);
  k.deco(1.1, 0.6, 0.05, RED, 0.6, 9.85, 5.35, { breeze: 0.6 });
  k.deco(1.1, 0.14, 0.06, WHITE, 0.6, 10.08, 5.35, { breeze: 0.6 });
}

/** A sign painter's medallion on the blank wall between the back windows.
 * The horseshoe and the room key are large enough to read from the train. */
function medallion(k: Kit, saloon: boolean) {
  const trade = saloon ? 'SALOON' : 'HOTEL';
  const c = paint(trade);
  disc(k, 0, 3.44, 0.037, 2.03, 0.09, IVORY);
  disc(k, 0, 3.44, 0.077, 1.92, 0.081, c);
  disc(k, 0, 3.44, 0.112, 1.74, 0.072, GOLD);
  disc(k, 0, 3.44, 0.147, 1.66, 0.073, c);
  if (saloon) {
    horseshoe(k, 0, 3.77, 0.201, 1.91);
    k.deco(0.43, 0.43, 0.068, IVORY, 0, 3.71, 0.191, { rz: Math.PI / 4 });
  } else {
    disc(k, 0, 4.19, 0.19, 0.56, 0.065, GOLD);
    disc(k, 0, 4.19, 0.22, 0.28, 0.069, c);
    k.deco(0.27, 1.03, 0.07, GOLD, 0, 2.75, 0.196);
    for (const y of [2.85, 3.19]) k.deco(0.33, 0.18, 0.068, GOLD, 0.275, y, 0.197);
  }
  for (const s of both) {
    for (let i = 0; i < 3; i++)
      k.deco(0.88 - i * 0.19, 0.135, 0.072, IVORY, s * (2.25 - i * 0.095), 3.39 - i * 0.23, 0.05);
    k.deco(0.23, 0.23, 0.08, IVORY, s * 1.32, 3.61, 0.189, { rz: Math.PI / 4 });
    k.deco(0.64, 0.73, 0.07, GOLD, s * 2.12, 1.64, 0.112);
  }
  k.deco(4.13, 1.12, 0.08, IVORY, 0, 1.55, 0.213);
  lettering(k, trade, 2.11, 0.263, 0.149, c);
}
/** The paired upstairs rooms have folding shutters and striped sun blinds.
 * Keep their bottom edge higher than a door, with no posts on the walk. */
function parlour(k: Kit, saloon: boolean, siding: string) {
  const c = paint(saloon ? 'SALOON' : 'HOTEL');
  put(k, 0, 0, -5.5, 2, () => medallion(k, saloon));
  boards(k, 'x', -5.5, -1, -6, 6, 0.3, 6.7, shade(siding, 0.91), [
    ...clear([door(4)]),
    ...clear([win(-4), win(4)], FLOOR),
  ]);
  k.deco(12, 0.21, 0.11, IVORY, 0, 5.76, -5.55);
  // The side entrance faces the bridge. The rooms are reached by the
  // stairs just inside it, with a matching sign on either bank.
  put(k, 6.5, 0, 1, 3, () => {
    k.deco(2.49, 0.18, 0.24, c, 0, 2.43, 0.11);
    k.deco(2.81, 0.92, 0.099, GOLD, 0, 2.58, 0.078);
    k.deco(2.68, 0.8, 0.069, c, 0, 2.64, 0.132);
    lettering(k, 'ROOMS', 3.04, 0.168, 0.115, IVORY);
  });
  for (const side of both) k.deco(0.17, 1.29, 0.42, c, 6.58, 4.005, 3.5 + side * 1.21);
  k.deco(0.2, 0.15, 2.91, c, 6.59, 3.85, 3.5);
  for (const side of both) {
    const x = side * 4;
    for (const s of both) {
      for (const at of [5.58, -5.58]) k.deco(0.44, 1.29, 0.17, c, x + s * 1.21, 4.005, at);
      k.deco(0.42, 1.27, 0.141, c, x + s * 1.21, 1.02, 5.57);
    }
    for (let i = -3; i <= 3; i++) {
      const tint = i % 2 ? c : IVORY;
      k.deco(0.45, 0.14, 0.98, tint, x + 0.45 * i, 5.68, 5.9, { rx: 0.34 });
      // Tuck the two ends of the valance inside the sloping blind. Their side faces otherwise coincide.
      const inset = Math.abs(i) === 3 ? 0.03 : 0;
      k.deco(0.45 - inset, 0.19, 0.09, tint, x + 0.45 * i - (Math.sign(i) * inset) / 2, 5.39, 6.33);
    }
    k.deco(3.03, 0.17, 0.25, c, x, 3.84, 5.61);
    k.deco(3.03, 0.15, 0.27, IVORY, x, 3.96, 5.61);
    // Return the cap round each end of the upper walk.
    k.deco(0.19, 0.08, 1.93, c, side * 6.43, 3.767, 6.46);
    k.deco(0.13, 0.19, 1.96, c, side * 6.53, 2.8, 6.49);
    for (let i = 0; i < 4; i++) k.deco(0.085, 0.7, 0.1, WHITE, side * 6.51, 3, 5.75 + i * 0.47);
  }
}
