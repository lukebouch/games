// What stands about the parks: a lookout, signs, bridges, tents and the like.
import { door, type Opening, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { choice, colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { BEAM, board, bunk, gable, LOG, PALE, PLANK, RIDGE, RIVER, ROOF } from './logs.ts';

/**
 * A fire lookout on four log legs: ladders by way of a landing half way, and a glazed cab with a walk round it. `h` is
 * up to its floor.
 */
piece('Landmarks', 'ground', 'Park lookout', { h: num(10, 6, 16, 0.5) }, (k, { h }) => {
  const mid = Math.round(h) / 2;
  for (const x of both) {
    for (const z of both) {
      k.off(0.45, h + 0.1, 0.45, BEAM, x * 2.3, 0, z * 2.3);
      k.off(1, 0.8, 1, RIVER[1], x * 2.3, 0, z * 2.3);
    }
  }
  for (let y = 0.6; y + 3 < h; y += 3) {
    for (const side of both) {
      for (const t of both) {
        k.deco(5.4, 0.16, 0.14, LOG, 0, y + 1.3, side * 2.3, { rz: t * 0.56 });
        k.deco(0.14, 0.16, 5.4, LOG, side * 2.3, y + 1.3, 0, { rx: t * 0.56 });
      }
    }
  }
  k.box(4.4, 0.25, 4.4, PLANK, 0, mid - 0.25, 0);
  k.railing(
    [-2.2, -2.2, 2.2, 2.2],
    mid,
    [
      ['s', 0, 1.6],
      ['n', 0, 3.3],
    ],
    0.8,
    BEAM,
  );
  k.ladder(0, 2.2, 0, mid, 's');
  k.box(7.6, 0.3, 7.6, PLANK, 0, h - 0.3, 0);
  k.ladder(0, -3.8, mid, h, 'n');
  k.railing([-3.8, -3.8, 3.8, 3.8], h, [['n', 0, 1.6]], 0.9, BEAM);
  k.box(3.6, 0.25, 3.4, PLANK, 0, mid - 0.25, -3.9);
  k.railing([-1.8, -5.6, 1.8, -2.2], mid, [['s', 0, 3.6]], 0.8, BEAM);
  for (const side of both) k.off(0.3, mid - 0.25, 0.3, BEAM, side * 1.6, 0, -5.3);
  for (const side of both) {
    k.wall('x', 0, side * 2.2, 4.8, 2.7, side > 0 ? [door(0, 1.5)] : [win(-1.5, 1), win(1.5, 1)], LOG, h, 0.3, PALE);
    k.wall('z', side * 2.25, 0, 4.1, 2.7, [win(0, 2.6)], LOG, h, 0.3, PALE);
  }
  k.lamp(0, h + 2.5, 0, 6);
  k.off(0.9, 1, 0.9, BEAM, 0, h, 0);
  k.deco(1, 0.06, 1, PALE, 0, h + 1, 0);
  for (let i = 0; i < 4; i++)
    k.off(8 * (1 - i / 4), 0.45, 8 * (1 - i / 4), i % 2 ? '#2b624e' : ROOF, 0, h + 2.7 + i * 0.45, 0);
  k.flag(0, h + 4.5, 0, '#f2c14a');
});

/** A brown sign with cream letters between stone piers, two sided and thick enough to hide behind. */
piece(
  'Cover and props',
  'ground',
  'Park sign',
  {
    name: choice(
      'THUNDER PEAKS',
      'THUNDER PEAKS',
      'GRANITE VALLEY',
      'GIANT GROVE',
      'MIRROR LAKE',
      'GEYSER BASIN',
      'RED CANYON',
      'LIGHTHOUSE POINT',
      'CAMPGROUND',
      'RANGER STATION',
      'OLD MINE',
      'COVERED BRIDGE',
      'FIRE LOOKOUT',
      'SEA FORT',
      'OBSERVATORY',
      'FERN GORGE',
      'SAWMILL',
      'LOST TEMPLE',
      'HARVEST FARM',
      'DRY GULCH',
      'STILT TOWN',
      'THE MAZE',
    ),
  },
  (k, { name }) => {
    const [w] = board(k, name, 0, 0.75, 0, 0.13, 1, true);
    support(k, w, 0.75, 0.6, RIVER[1], 0, 0);
    for (const side of both) {
      support(k, 0.8, 2.9, 0.8, RIVER[0], side * (w / 2 + 0.3), 0);
      k.off(1, 0.25, 1, BEAM, side * (w / 2 + 0.3), 2.9, 0);
      for (let i = 0; i < 4; i++)
        k.deco(0.86, 0.4, 0.5, RIVER[(i + 2) % 5], side * (w / 2 + 0.3), 0.2 + i * 0.7, 0.18 * (i % 2 ? 1 : -1));
    }
  },
);

/** The parks' lamp: a log post on a stone foot with a green hood. */
piece('Lights', 'ground', 'Park lamp', {}, k => {
  k.off(0.62, 0.55, 0.62, RIVER[1], 0, 0, 0);
  k.off(0.24, 3, 0.24, BEAM, 0, 0, 0);
  k.deco(1.1, 0.14, 0.14, BEAM, 0.35, 2.75, 0);
  k.deco(0.7, 0.18, 0.7, ROOF, 0.75, 2.62, 0);
  k.deco(0.42, 0.14, 0.42, RIDGE, 0.75, 2.8, 0);
  k.lantern(0.75, 2.4, 0, 6);
});

/** Split rails along x between posts, low enough to jump. */
piece('Walls and forts', 'ground', 'Split rail fence', { l: num(9, 3, 30, 3) }, (k, { l }) => {
  for (let x = -l / 2, i = 0; x <= l / 2 + 0.01; x += 3, i++) {
    k.footing(0.22, 1.1, 0.22, BEAM, x, 0, 0);
    if (x < l / 2 - 0.1) {
      for (const y of [0.35, 0.8])
        k.off(3.1, 0.14, 0.14, i % 2 ? LOG : PLANK, x + 1.5, y, (i + (y > 0.5 ? 1 : 0)) % 2 ? 0.07 : -0.07);
    }
  }
});

/** A road or a path carried over water on logs and stone, its deck at 0 and level with either bank. */
piece('Getting about', 'ground', 'Log bridge', { l: num(16, 4, 34, 2), w: num(5, 2, 9, 0.5) }, (k, { l, w }) => {
  k.box(l, 0.35, w, PLANK, 0, -0.35, 0);
  for (let x = -l / 2 + 0.5; x < l / 2; x += 1) k.deco(0.07, 0.02, w - 0.6, BEAM, x, 0, 0);
  for (const side of both) {
    const z = side * (w / 2 - 0.15);
    k.deco(l, 0.5, 0.45, LOG, 0, -0.75, side * (w / 2 - 0.3));
    k.off(l, 0.22, 0.22, LOG, 0, 0.7, z);
    for (let x = -l / 2 + 0.3; x <= l / 2; x += (l - 0.6) / Math.round(l / 3)) k.off(0.26, 0.95, 0.26, BEAM, x, 0, z);
    for (const t of both) {
      support(k, 1, 1.1, 1, RIVER[1], t * (l / 2 - 0.4), side * (w / 2 + 0.2));
      k.off(1.2, 0.2, 1.2, RIVER[2], t * (l / 2 - 0.4), 1.1, side * (w / 2 + 0.2));
    }
  }
  for (const x of l > 12 ? [-l / 6, l / 6] : []) {
    const y = Math.min(-3.35, k.surface(x, 0, 'point'));
    k.footing(1, -0.35 - y, w - 0.6, RIVER[0], x, y, 0);
  }
});

/**
 * The covered bridge: a road through a long red-brown barn over the river, open windows down both sides. Its deck is at
 * 0.
 */
piece('Landmarks', 'ground', 'Park covered bridge', { l: num(22, 12, 30, 2), w: num(8, 6, 10, 0.5) }, (k, { l, w }) => {
  const RED = '#94402f';
  const n = Math.round(l / 4);
  k.box(l, 0.4, w, PLANK, 0, -0.4, 0);
  for (let x = -l / 2 + 0.6; x < l / 2; x += 1.2) k.deco(0.07, 0.02, w - 0.8, BEAM, x, 0, 0);
  for (const side of both) {
    k.wall(
      'x',
      0,
      side * (w / 2 - 0.2),
      l,
      3.8,
      Array.from({ length: n }, (_, i) => [((i + 0.5) * l) / n - l / 2, 2, 1.1, 2.6] as Opening),
      RED,
      0,
      0.35,
      PALE,
    );
    for (let i = 0; i <= n; i++) {
      const x = (i * (l - 0.4)) / n - l / 2 + 0.2;
      k.deco(0.3, 3.8, 0.16, BEAM, x, 0, side * (w / 2 - 0.45));
      if (i < n) k.deco(l / n, 0.2, 0.12, BEAM, x + l / n / 2, 0.45, side * (w / 2 - 0.44), { rz: i % 2 ? 0.2 : -0.2 });
    }
    for (const t of both) k.off(1.6, 4, 1.6, RIVER[t > 0 ? 0 : 1], t * (l / 2 - 1), -4.4, side * (w / 2 - 0.6));
    k.off(0.5, 1, w, RED, side * (l / 2 - 0.25), 3.8 - 0.9, 0);
  }
  for (let x = -l / 2 + 2; x < l / 2; x += 4) k.deco(0.26, 0.3, w - 0.6, BEAM, x, 3.5, 0);
  for (const x of [-l / 3, 0, l / 3]) k.hang(x, 3.8, 0, 0.8);
  gable(k, l, w, 3.8, 0, 0, 0.6, 6, 0.5);
});

/** A canvas tent on a plank floor, open at both ends. */
piece('Cover and props', 'ground', 'Canvas tent', { c: colour('#e9dcb8') }, (k, { c }) => {
  k.deco(3.6, 0.08, 5, PLANK, 0, 0, 0);
  for (const side of both) {
    k.off(0.12, 1.15, 5, c, side * 1.75, 0, 0);
    for (let i = 0; i < 4; i++)
      k.off(0.55, 0.42, 5.2, i % 2 ? '#d8c99e' : c, side * (1.62 - i * 0.45), 1.15 + i * 0.4, 0);
    k.deco(0.1, 2.6, 0.1, BEAM, 0, 0, side * 2.45);
    k.deco(0.5, 1.9, 0.06, c, side * 1.45, 0.05, 2.45, { breeze: 0.2 });
    k.deco(0.5, 1.9, 0.06, c, side * 1.45, 0.05, -2.45, { breeze: 0.2 });
  }
  k.off(0.7, 0.3, 5.4, '#cdbd90', 0, 2.65, 0);
  k.hang(0, 2.65, 0, 0.4);
});

/** A round-shouldered travel trailer in polished tin. */
piece('Cover and props', 'ground', 'Camper trailer', { c: colour('#3aa6a0') }, (k, { c }) => {
  k.off(5.2, 1.9, 2.2, '#d5dadf', 0, 0.45, 0);
  k.off(4.6, 0.35, 1.9, '#e6eaee', 0, 2.35, 0);
  k.deco(5.26, 0.5, 2.26, c, 0, 0.95, 0);
  k.deco(5.24, 0.08, 2.28, PALE, 0, 1.45, 0);
  for (const side of both) {
    k.off(0.85, 0.85, 0.3, '#2b2f36', -0.2, 0, side * 0.98);
    k.deco(0.36, 0.36, 0.34, '#c4cad0', -0.2, 0.25, side * 0.98);
    for (const x of [-1.7, 1.5]) k.deco(1, 0.6, 0.06, '#7fc4dc', x, 1.55, side * 1.11);
  }
  k.deco(0.8, 1.7, 0.06, PALE, 0.2, 0.5, 1.12);
  k.off(1.3, 0.14, 0.14, '#6d7280', 3.1, 0.5, 0);
  k.off(3, 0.08, 1.7, c, 0, 2.3, 1.9);
  for (const x of both) k.deco(0.08, 2.3, 0.08, PALE, x * 1.4, 0, 2.7);
});

/** A picnic table of split logs. */
piece('Furniture', 'ground', 'Picnic table', {}, k => {
  k.off(2.4, 0.14, 1.1, PLANK, 0, 0.86, 0);
  for (const side of both) {
    k.off(2.4, 0.5, 0.4, LOG, 0, 0, side * 1.05);
    k.off(0.2, 0.86, 0.9, BEAM, side * 0.8, 0, 0);
  }
});

/** Two bunks, one over the other, along a wall to the north. */
piece('Furniture', 'ground', 'Bunk bed', { c: colour('#b5402f') }, (k, { c }) => {
  bunk(k, 0, 0, 0, c);
});
