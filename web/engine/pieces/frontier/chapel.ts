// The church that closes one end of the street and the stage depot that closes the other.
import { C, door, type Kit, type Opening } from '../../kit.ts';
import { BOARD, both, BRASS, DARK, INK, IRON, TIMBER, WHITE, word } from '../parts.ts';
import { grille } from './furniture.ts';
import { boards, CANDY, clear, disc, FLAME, glow, LAMPLIGHT, put, RED, SACK, shade, TEAL } from './paint.ts';

type Chapel = { look: 'church' | 'depot'; walls: string; roof: string };

export function chapel(k: Kit, v: Chapel) {
  const church = v.look === 'church';
  const tall: Opening[] = [
    [-2.8, 1.1, 0.8, 2.5],
    [2.8, 1.1, 0.8, 2.5],
  ];
  k.house(0, 0, 10, 12, { c: v.walls, rc: v.roof, s: [door(0, 2)], n: [door(2.5)], e: tall, w: tall, inner: false });
  k.deco(9, 0.05, 11, WHITE, 0, 2.96, 0);
  k.lamp(0, 2.76, 0, 6);
  for (const i of both) {
    boards(k, 'z', i * 5, i, -5.5, 5.5, 0.3, 2.9, shade(v.walls), clear(tall));
    for (const j of both) k.deco(0.6, 3, 0.6, WHITE, i * 4.8, 0, j * 5.8);
  }
  tower(k, church, v.roof);
  // Four benches a side and something to stand behind.
  for (const i of both) {
    for (let n = 0; n < 4; n++) {
      const z = 3.4 - n * 1.8;
      k.off(3.2, 0.5, 0.6, church ? TIMBER : BOARD, i * 2.6, 0, z);
      k.deco(3.2, 0.5, 0.1, DARK, i * 2.6, 0.5, z + 0.25);
      for (const e of both) k.deco(0.1, 0.8, 0.66, DARK, i * 2.6 + e * 1.6, 0, z);
    }
  }
  k.off(1, 1.1, 0.8, church ? WHITE : TIMBER, -2.5, 0, -4.5);
  k.deco(1.1, 0.07, 0.9, DARK, -2.5, 1.08, -4.5);
  if (church) churchFittings(k, v.roof);
  else depotFittings(k, v.roof);
}
/** Open at the ground, so the way in is through it, with a lookout and a bell on top. */
function tower(k: Kit, church: boolean, roof: string) {
  const wood = church ? WHITE : TIMBER;
  for (const i of both) {
    for (const j of both) k.off(0.4, 10.2, 0.4, wood, i * 1.82, 0, 8 + j * 1.82);
    for (const j of both) k.deco(0.14, 4.8, 0.14, wood, i * 1.82, 2.7, 8, { rx: j * 0.727 });
    k.deco(0.2, 0.2, 3.3, wood, i * 1.82, 3.1, 8);
    k.deco(0.2, 0.3, 3.3, wood, i * 1.82, 9.9, 8);
    k.bracket(i * 1.82, 2.3, 10.02, 's');
  }
  k.deco(3.3, 0.2, 0.2, wood, 0, 3.1, 9.82);
  k.deco(3.3, 0.3, 0.2, wood, 0, 9.9, 9.82);
  k.box(4, 0.3, 4, BOARD, 0, 7, 8);
  k.railing([-2, 6, 2, 10], 7.3, [['s', 0, 1.4]], 0.7, church ? WHITE : BOARD);
  k.ladder(0, 10, 0, 7.3, 's');
  k.off(4.6, 0.3, 4.6, roof, 0, 10.2, 8);
  k.off(0.9, 0.8, 0.9, BRASS, 0, 9.25, 8, { voice: 'bell' });
  k.deco(1.08, 0.14, 1.08, BRASS, 0, 9.18, 8);
  k.deco(0.4, 0.15, 0.4, BRASS, 0, 10.05, 8);
  k.deco(3.3, 0.14, 0.2, TIMBER, 0, 10.06, 8);
  k.deco(0.14, 0.2, 0.14, C.ink, 0, 8.98, 8);
  k.deco(0.05, 6.9, 0.05, SACK, 0, 2.1, 8, { breeze: 0.2 });
  k.deco(0.12, 0.16, 0.12, SACK, 0, 2, 8, { breeze: 0.2 });
}
function churchFittings(k: Kit, roof: string) {
  for (let i = 0; i < 4; i++) k.deco(3.8 - i * 1.05, 0.55, 3.8 - i * 1.05, roof, 0, 10.5 + i * 0.5, 8);
  k.deco(0.14, 1.2, 0.14, WHITE, 0, 12.5, 8);
  k.deco(0.62, 0.14, 0.14, WHITE, 0, 13.2, 8);
  // A round window in each gable, lit from inside.
  for (const s of both) {
    disc(k, 0, 3.95, s * 6.52, 0.7, 0.1, WHITE);
    disc(k, 0, 3.95, s * 6.55, 0.52, 0.1, LAMPLIGHT, glow);
    for (const rz of [0, 1.57]) k.deco(1.1, 0.07, 0.14, WHITE, 0, 3.92, s * 6.55, { rz });
  }
  k.deco(0.5, 0.04, 0.36, WHITE, -2.5, 1.17, -4.45, { rx: 0.3 });
  k.deco(0.04, 0.05, 0.36, RED, -2.5, 1.18, -4.45, { rx: 0.3 });
  k.deco(0.12, 1, 0.08, TIMBER, -2.5, 1.5, -5.56);
  k.deco(0.6, 0.12, 0.08, TIMBER, -2.5, 2.1, -5.56);
  for (const x of [-3.6, -1.4]) {
    k.deco(0.1, 0.9, 0.1, BRASS, x, 0.04, -4.9);
    k.deco(0.07, 0.16, 0.07, FLAME, x, 0.94, -4.9, glow);
  }
  k.deco(0.26, 0.24, 0.26, TEAL, 0.6, 0.04, -5.2);
  for (let i = 0; i < 3; i++) k.deco(0.16, 0.16, 0.16, CANDY[(i * 2) % 5], 0.5 + i * 0.1, 0.28 + (i % 2) * 0.1, -5.2);
}
function depotFittings(k: Kit, roof: string) {
  // The water tank, lettered so the stage knows where it is.
  k.deco(3.6, 2.2, 3.6, BOARD, 0, 10.5, 8);
  for (const y of [10.6, 12.4]) k.deco(3.72, 0.12, 3.72, DARK, 0, y, 8);
  for (let i = 0; i < 3; i++) k.deco(4 - i * 1.5, 0.22, 4 - i * 1.5, roof, 0, 12.7 + i * 0.22, 8);
  for (const s of both) {
    word(k, 'DEPOT', 0, 11.5, 8 + s * 1.82, 0.16, WHITE, s);
    k.deco(2.6, 0.9, 0.1, WHITE, 0, 3.5, s * 6.52);
    k.deco(2.76, 1.06, 0.06, INK, 0, 3.42, s * 6.5);
    word(k, 'DEPOT', 0, 3.95, s * 6.58, 0.11, INK, s);
  }
  k.deco(1.9, 0.2, 0.2, IRON, 2.5, 9.9, 8, { rz: -0.5 });
  k.deco(0.04, 1.1, 0.04, C.ink, 3.2, 8.5, 8);
  put(k, -2.5, 0, -4.5, 0, () => grille(k, 1));
  // The timetable in chalk, the clock it is checked against, and luggage for the next stage.
  k.deco(2.16, 1.36, 0.06, TIMBER, -0.5, 1.02, -5.57);
  k.deco(2, 1.2, 0.06, '#3b4a4a', -0.5, 1.1, -5.55);
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 3; i++)
      k.deco(0.3 + ((r + i) % 2) * 0.16, 0.05, 0.03, WHITE, -1.2 + i * 0.7, 1.3 + r * 0.25, -5.52);
  }
  disc(k, -3.6, 2.2, -5.56, 0.32, 0.08, WHITE);
  k.deco(0.04, 0.24, 0.1, C.ink, -3.6, 2.2, -5.55);
  k.deco(0.18, 0.04, 0.1, C.ink, -3.52, 2.18, -5.55);
  k.deco(0.8, 0.45, 0.5, '#8a5f3c', 2.3, 0.5, 1.6);
  for (const x of [2.05, 2.55]) k.deco(0.08, 0.47, 0.52, DARK, x, 0.5, 1.6);
  k.deco(0.5, 0.36, 0.34, RED, -2.9, 0.5, -0.2, { ry: 0.3 });
  k.deco(0.6, 0.7, 0.5, SACK, 4, 0.04, -4.6);
}
