// The stations beside the railway.
import type { Kit } from '../../../../engine/kit.ts';
import { both, BRASS, WHITE, word } from '../../../../engine/pieces/parts.ts';
import { choice, colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { LANTERN } from './line.ts';

/** What each of a line's stations is built of and painted. */
const HOUSES = {
  lodge: { wall: '#8c5f3c', trim: '#6b452b', roof: '#5a7a4f', post: '#7a5232', deck: '#a87b4f' },
  adobe: { wall: '#d99a63', trim: '#b86f43', roof: '#c97a4b', post: '#7a5232', deck: '#c69a68' },
  seaside: { wall: '#f7f1e3', trim: '#1f9e9a', roof: '#e2483d', post: '#f7f1e3', deck: '#cfae7c' },
  mill: { wall: '#b5402f', trim: '#f7f1e3', roof: '#6d7280', post: '#8a5f3f', deck: '#a97c4e' },
  fort: { wall: '#a8a39a', trim: '#8a8579', roof: '#4f6a8a', post: '#6d7280', deck: '#b9b0a0' },
} as const;
type Paint = (typeof HOUSES)[keyof typeof HOUSES];
/**
 * How high a platform is, as high as the floors of the coaches, how far its edge is from the middle of the line, and
 * how deep and long it is.
 */
const HIGH = 1;
const EDGE = 1.65;
const DEEP = 4;
const LONG = 18;
const BACK = -EDGE - DEEP;
const FRONT = -EDGE;
const MIDDLE = (BACK + FRONT) / 2;
const END = LONG / 2;
const HALF_HOUSE = 3.1;
const WALL = BACK + 0.2;
const EAVES = HIGH + 2.7;

/** Boards on a frame, with a white edge to mind. */
function platform(k: Kit, paint: Paint) {
  support(k, LONG, HIGH, DEEP, paint.trim, 0, MIDDLE, true);
  for (let i = 0; i < LONG / 0.6; i++)
    k.deco(0.56, 0.03, DEEP, i % 2 ? paint.deck : '#8d6b4a', -END + 0.3 + i * 0.6, HIGH, MIDDLE);
  k.deco(LONG, 0.05, 0.3, WHITE, 0, HIGH, FRONT - 0.15);
  for (let x = -END + 0.5; x <= END; x += 2.1) k.deco(0.3, HIGH - 0.05, 0.1, paint.post, x, 0, FRONT + 0.02);
}

/** A slope at one end, for whatever has wheels, and steps at the other and behind. */
function waysUp(k: Kit, paint: Paint) {
  for (let i = 0; i < 6; i++)
    support(
      k,
      0.7,
      HIGH - ((i + 1) * HIGH) / 7,
      DEEP - 0.8,
      i % 2 ? paint.deck : '#8d6b4a',
      END + 0.35 + i * 0.7,
      MIDDLE - 0.4,
      true,
    );
  for (let i = 0; i < 2; i++)
    support(k, 0.6, ((i + 1) * HIGH) / 2, 2.6, paint.deck, -END - 0.9 + i * 0.6, MIDDLE - 0.2, true);
}

/** The house stands at the back, open to the line. */
function shelter(k: Kit, paint: Paint, look: keyof typeof HOUSES) {
  const front = BACK + 2.1;
  k.wall('x', 0, WALL, HALF_HOUSE * 2, 2.7, [[0, 1.6, 1.1, 2]], paint.wall, HIGH, 0.3, paint.trim);
  for (const side of both) {
    k.wall(
      'z',
      side * (HALF_HOUSE - 0.15),
      (WALL + front) / 2 + 0.1,
      front - WALL + 0.1,
      2.7,
      [],
      paint.wall,
      HIGH,
      0.3,
      paint.trim,
    );
    k.off(0.24, 2.7, 0.24, paint.post, side * (HALF_HOUSE - 0.12), HIGH, front + 0.9);
    k.deco(0.14, 0.14, 1, paint.post, side * (HALF_HOUSE - 0.12), EAVES - 0.5, front + 0.45, { rx: -0.6 });
  }
  if (look === 'adobe' || look === 'fort') {
    k.off(HALF_HOUSE * 2 + 0.6, 0.35, 3.7, paint.roof, 0, EAVES, MIDDLE + 0.12);
    for (let i = -3; i <= 3; i++) {
      if (look === 'fort') {
        k.off(0.6, 0.45, 0.4, paint.wall, i * 0.98, EAVES + 0.35, WALL);
        k.off(0.6, 0.45, 0.4, paint.wall, i * 0.98, EAVES + 0.35, WALL + 3.4);
      } else {
        k.deco(0.2, 0.2, 3.9, paint.post, i * 0.9, EAVES - 0.12, MIDDLE + 0.08);
      }
    }
  } else {
    for (let i = 0; i < 4; i++) {
      k.off(
        HALF_HOUSE * 2 + 1.2,
        0.3,
        3.9 - i * 0.95,
        i % 2 ? paint.trim : paint.roof,
        0,
        EAVES + i * 0.3,
        MIDDLE + 0.05,
      );
    }
  }
  if (look !== 'adobe' && look !== 'fort') {
    for (let i = 0; i < 13; i++)
      k.deco(0.34, 0.24, 0.06, i % 2 ? paint.roof : WHITE, -HALF_HOUSE - 0.35 + i * 0.57, EAVES - 0.2, MIDDLE + 1.98);
  }
}

/** A bench in it, what there is to read, and a lantern. */
function inside(k: Kit, paint: Paint, c: string) {
  k.off(3.6, 0.12, 0.55, paint.post, 0, HIGH + 0.42, WALL + 0.5);
  for (const side of both) k.off(0.14, 0.42, 0.5, paint.post, side * 1.5, HIGH, WALL + 0.5);
  k.deco(3.6, 0.4, 0.08, paint.post, 0, HIGH + 0.7, WALL + 0.24);
  k.deco(0.9, 1.1, 0.06, WHITE, 2.2, HIGH + 1, WALL + 0.19);
  for (let i = 0; i < 6; i++)
    k.deco(0.7, 0.06, 0.03, i ? '#6d7280' : '#e2483d', 2.2, HIGH + 1.9 - i * 0.15, WALL + 0.23);
  k.deco(0.9, 1.1, 0.06, c, -2.2, HIGH + 1, WALL + 0.19);
  k.deco(0.6, 0.5, 0.03, '#8fcb57', -2.2, HIGH + 1.15, WALL + 0.23);
  k.deco(0.6, 0.28, 0.03, '#8fd0f0', -2.2, HIGH + 1.65, WALL + 0.23);
  k.deco(0.3, 0.3, 0.3, LANTERN, 0, EAVES - 0.3, MIDDLE, { glow: true });
  k.lamps.push({ x: 0, y: EAVES - 0.6, z: MIDDLE, i: 7 });
}

/** A clock on a post, five to the hour as always. */
function clock(k: Kit, paint: Paint) {
  k.off(0.2, 2.7, 0.2, paint.post, 5.2, HIGH, FRONT - 0.9);
  for (const side of both) {
    k.deco(0.8, 0.8, 0.12, WHITE, 5.2, HIGH + 2.5, FRONT - 0.9 + side * 0.14);
    k.deco(0.06, 0.32, 0.03, '#2c2f36', 5.2 - side * 0.08, HIGH + 2.92, FRONT - 0.9 + side * 0.22, { rz: side * 0.5 });
    k.deco(0.05, 0.22, 0.03, '#2c2f36', 5.2 - side * 0.03, HIGH + 2.9, FRONT - 0.9 + side * 0.22, { rz: side * 0.2 });
  }
  k.deco(1, 1, 0.16, BRASS, 5.2, HIGH + 2.4, FRONT - 0.9);
}

/** A lamp at each end. */
function endLamps(k: Kit, paint: Paint) {
  for (const side of both) {
    k.off(0.18, 2.6, 0.18, paint.post, side * (END - 0.5), HIGH, BACK + 0.4);
    k.deco(0.18, 0.1, 0.8, paint.post, side * (END - 0.5), HIGH + 2.5, BACK + 0.7);
    k.deco(0.34, 0.36, 0.34, LANTERN, side * (END - 0.5), HIGH + 2.05, BACK + 1, { glow: true });
    k.deco(0.5, 0.1, 0.5, paint.roof, side * (END - 0.5), HIGH + 2.4, BACK + 1);
    k.lamps.push({ x: side * (END - 0.5), y: HIGH + 1.9, z: BACK + 1, i: 6 });
  }
}

/** Its name, to be read from the line and from the way in. */
function nameBoard(
  k: Kit,
  name: 'MIRROR LAKE' | 'RED CANYON' | 'BOARDWALK PARK' | 'MAPLE MILL' | 'SEA FORT',
  paint: Paint,
  c: string,
) {
  const long = name.length * 0.44 + 0.5;
  for (const side of both) k.off(0.18, 2.1, 0.18, paint.post, -6 + side * (long / 2 - 0.2), HIGH, BACK + 0.35);
  k.off(long, 0.86, 0.14, c, -6, HIGH + 1.2, BACK + 0.35);
  k.deco(long + 0.14, 1, 0.1, WHITE, -6, HIGH + 1.13, BACK + 0.35);
  for (const side of both) word(k, name, -6, HIGH + 1.58, BACK + 0.35 + side * 0.08, 0.11, WHITE, side);
}

/** Bags that somebody has left, and what is waiting to be loaded. */
function luggage(k: Kit, paint: Paint, look: keyof typeof HOUSES) {
  k.off(0.9, 0.55, 0.5, '#8c5a3a', 3.9, HIGH, BACK + 0.8);
  k.off(0.6, 0.4, 0.42, '#3f6f86', 3.95, HIGH + 0.55, BACK + 0.8);
  k.deco(0.06, 0.57, 0.52, BRASS, 3.7, HIGH, BACK + 0.8);
  k.off(0.7, 1, 0.7, paint.deck, 7.2, HIGH, BACK + 0.9);
  k.deco(0.74, 0.1, 0.74, paint.post, 7.2, HIGH + 0.45, BACK + 0.9);
  if (look === 'mill') {
    for (let i = 0; i < 3; i++)
      k.off(3.2, 0.5, 0.5, '#a97048', 6.2, i > 1 ? HIGH + 0.5 : HIGH, BACK + 1.9 + (i > 1 ? 0.3 : i * 0.55));
  }
}

/**
 * A platform with the line along its south side, its middle over the middle of the line and its foot on the bed:
 * somewhere out of the rain, a clock, lamps, a name board to read from a passing train, and steps and a ramp at its
 * ends and behind.
 */
piece(
  'Buildings',
  'ground',
  'Railway station',
  {
    name: choice('MIRROR LAKE', 'MIRROR LAKE', 'RED CANYON', 'BOARDWALK PARK', 'MAPLE MILL', 'SEA FORT'),
    look: choice('lodge', 'lodge', 'adobe', 'seaside', 'mill', 'fort'),
    c: colour('#2f5d50'),
  },
  (k, { name, look, c }) => {
    const paint: Paint = HOUSES[look];
    platform(k, paint);
    waysUp(k, paint);
    shelter(k, paint, look);
    inside(k, paint, c);
    clock(k, paint);
    endLamps(k, paint);
    nameBoard(k, name, paint, c);
    luggage(k, paint, look);
  },
);
