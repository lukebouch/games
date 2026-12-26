// The festival round Lantern Express's station: its shops, and what travellers and foxes have left about.
import type { Kit } from '../../../engine/kit.ts';
import { type P3, Q, both, glow, link, stone, tassel, white } from '../../../engine/pieces/express.ts';
import { choice, colour, yes } from '../../../engine/pieces/piece.ts';
import {
  bag,
  cream,
  disc,
  gold,
  hung,
  ink,
  ink2,
  jade,
  jadeDark,
  lacquer,
  mint,
  plaster,
  roof,
  soot,
  star,
  timber,
  timberDark,
  verm,
} from './express-parts.ts';
import { piece } from './piece.ts';

const RICE_STRAW = '#d6b36a';
const STRAW_ROPE = '#a37b3a';
const KETTLE = '#38323a';
const CLAY = '#b8693a';
const PORTER_BLUE = '#2f4d8c';

/** The top of a stall's counter, and its two shelves. */
const COUNTER = 1.08;
const SHELVES = [1.52, 2.12];
function shelves(k: Kit) {
  for (const y of [1.45, 2.05]) k.deco(7.4, 0.07, 0.4, timber, 0, y, -0.12);
}

/** What a stall sells, over its curtains and on its counter and shelves. */
const STALLS = {
  tea: {
    sign(k: Kit) {
      k.deco(0.36, 0.24, 0.14, jade, 0, 3.18, 2.05, { rz: 0.5 });
      k.deco(0.04, 0.22, 0.16, jadeDark, 0, 3.15, 2.05, { rz: 0.5 });
    },
    wares(k: Kit) {
      shelves(k);
      for (const y of SHELVES) {
        for (let i = 0; i < 12; i++) {
          const x = -3.3 + i * 0.6;
          const tin = [jade, verm, gold, '#7d5a8f'][i % 4];
          k.deco(0.24, 0.3, 0.24, tin, x, y, -0.12);
          k.deco(0.26, 0.06, 0.26, i % 2 ? gold : lacquer, x, y + 0.3, -0.12);
        }
      }
      for (const x of [-2.6, -1.4, 1.6]) {
        k.deco(0.42, 0.32, 0.42, KETTLE, x, COUNTER, 0.8);
        k.deco(0.2, 0.07, 0.2, KETTLE, x, COUNTER + 0.32, 0.8);
        k.deco(0.07, 0.07, 0.07, gold, x, COUNTER + 0.39, 0.8);
        link(k, [x + 0.18, COUNTER + 0.18, 0.8], [x + 0.42, COUNTER + 0.34, 0.8], 0.06, 0.06, KETTLE);
        link(k, [x - 0.16, COUNTER + 0.34, 0.8], [x, COUNTER + 0.55, 0.8], 0.03, 0.03, lacquer);
        link(k, [x, COUNTER + 0.55, 0.8], [x + 0.16, COUNTER + 0.34, 0.8], 0.03, 0.03, lacquer);
      }
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j <= i; j++)
          k.deco(0.11, 0.09, 0.11, cream, -0.2 + j * 0.14 - i * 0.07, COUNTER + (3 - i) * 0.09, 1.25);
      }
      k.deco(0.6, 0.55, 0.5, CLAY, 2.9, COUNTER, 0.6);
      k.deco(0.64, 0.06, 0.54, gold, 2.9, COUNTER + 0.35, 0.6);
      k.deco(0.2, 0.12, 0.2, CLAY, 2.9, COUNTER + 0.55, 0.6);
      for (let i = 0; i < 5; i++)
        k.deco(0.3, 0.06, 0.18, '#557a3a', 0.6 + i * 0.32, COUNTER, 1.3, { ry: k.rnd(-0.3, 0.3) });
      for (const x of [-3, -1, 1, 3]) {
        k.deco(0.05, 0.5, 0.05, '#7d9a4a', x, 2.3, 0.35, { breeze: 0.2 });
        k.deco(0.26, 0.3, 0.12, '#6f8f3e', x, 2.05, 0.35, { breeze: 0.25 });
      }
    },
  },
  mask: {
    sign(k: Kit) {
      k.deco(0.3, 0.3, 0.14, white, 0, 3.13, 2.05);
      for (const s of both) {
        k.deco(0.08, 0.12, 0.14, white, s * 0.1, 3.4, 2.05);
        k.deco(0.09, 0.03, 0.15, verm, s * 0.07, 3.33, 2.05);
      }
    },
    wares(k: Kit) {
      k.deco(7.4, 1.3, 0.06, timberDark, 0, 1.35, -0.33);
      // Three white, one red and one black, over and over.
      const faces = [white, white, '#e2412e', white, '#2a2328'];
      for (let i = 0; i < 18; i++) {
        const x = -3.25 + (i % 9) * 0.81;
        const y = 1.6 + Math.floor(i / 9) * 0.62;
        mask(k, x, y, -0.27, faces[i % 5], i % 5 === 2 ? gold : verm);
      }
      for (let i = 0; i < 4; i++) mask(k, -2.6 + i * 0.7, COUNTER, 1.1, i % 2 ? white : gold, verm, true);
      for (const x of [1.1, 2.1, 3.1]) {
        k.deco(0.04, 0.85, 0.04, timber, x, COUNTER, 1.2);
        for (let j = 0; j < 4; j++)
          k.deco(0.26, 0.1, 0.02, [verm, gold, jade, cream][j], x, COUNTER + 0.85, 1.22 + j * 0.01, {
            rz: j * Q,
            breeze: 0.8,
          });
      }
    },
  },
  rice: {
    sign(k: Kit) {
      k.deco(0.5, 0.26, 0.14, RICE_STRAW, 0, 3.18, 2.05);
      for (const a of [-0.13, 0.13]) k.deco(0.04, 0.27, 0.15, STRAW_ROPE, a, 3.17, 2.05);
    },
    wares(k: Kit) {
      shelves(k);
      for (const y of SHELVES) {
        for (let i = 0; i < 6; i++) {
          const x = -3 + i * 1.2;
          k.deco(0.9, 0.4, 0.36, RICE_STRAW, x, y, -0.12);
          for (const a of [-0.3, 0, 0.3]) k.deco(0.06, 0.42, 0.38, STRAW_ROPE, x + a, y - 0.01, -0.12);
          k.deco(0.94, 0.32, 0.3, '#e7c98a', x, y + 0.04, -0.12);
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = -3 + i * 0.25;
        link(k, [x, COUNTER, 1.2], [x + 0.08, COUNTER + 0.55, 1], 0.025, 0.025, '#c9a06a');
        for (let j = 0; j < 3; j++)
          k.deco(
            0.11,
            0.11,
            0.11,
            ['#f6a7b8', cream, '#8cc06a'][j],
            x + 0.025 + j * 0.016,
            COUNTER + 0.22 + j * 0.12,
            1.14 - j * 0.04,
          );
      }
      for (let i = 0; i < 5; i++) {
        const x = -0.4 + i * 0.36;
        k.deco(0.26, 0.12, 0.2, white, x, COUNTER, 1.2);
        k.deco(0.16, 0.1, 0.2, white, x, COUNTER + 0.12, 1.2);
        k.deco(0.08, 0.06, 0.2, white, x, COUNTER + 0.22, 1.2);
        k.deco(0.12, 0.12, 0.21, '#1f2a24', x, COUNTER, 1.2);
      }
      k.deco(0.9, 0.3, 0.7, '#c99a5a', 2.6, COUNTER, 0.7);
      k.deco(0.94, 0.05, 0.74, '#3a2a22', 2.6, COUNTER + 0.3, 0.7);
      k.deco(0.82, 0.04, 0.62, cream, 2.6, COUNTER + 0.31, 0.7);
      k.deco(0.12, 0.5, 0.1, timber, 2.95, COUNTER + 0.3, 0.7, { rz: -0.5 });
    },
  },
};
/** A festival mask on the wall, or lying on the counter. */
function mask(k: Kit, x: number, y: number, z: number, face: string, mark: string, flat = false) {
  const put = (w: number, h: number, dx: number, dy: number, c: string, dz = 0) =>
    flat ? k.deco(w, 0.05, h, c, x + dx, y + dz, z - dy - h / 2) : k.deco(w, h, 0.06, c, x + dx, y + dy, z + dz);
  put(0.36, 0.38, 0, 0, face);
  put(0.18, 0.16, 0, -0.1, face, 0.05);
  for (const s of both) {
    put(0.09, 0.14, s * 0.13, 0.36, face);
    put(0.05, 0.08, s * 0.13, 0.38, mark, 0.03);
    put(0.1, 0.03, s * 0.08, 0.23, mark, 0.035);
  }
  put(0.04, 0.04, 0, 0.3, gold, 0.035);
  put(0.05, 0.04, 0, -0.06, soot, 0.1);
}

/** A solid stall: a back room and a deep counter, under a tiled roof hung with curtains. */
piece(
  'Buildings',
  'ground',
  'Festival shop',
  { kind: choice('tea', 'tea', 'mask', 'rice'), c: colour('#2f4d8c') },
  (k, { kind, c }) => {
    k.off(8, 2.7, 2.2, plaster, 0, 0, -1.4);
    k.deco(8.06, 0.5, 2.26, timber, 0, 0, -1.4);
    k.off(7.6, 1, 2.1, timber, 0, 0, 0.75);
    k.deco(7.8, 0.08, 2.2, timberDark, 0, 1, 0.75);
    k.deco(7.6, 0.5, 0.06, c, 0, 0.35, 1.82);
    for (let x = -3.6; x <= 3.6; x += 0.4) k.deco(0.06, 0.35, 0.08, timberDark, x, 0, 1.82);
    for (const s of both) {
      k.off(0.2, 2.75, 0.2, verm, s * 3.9, 0, 2.05);
      k.deco(0.24, 0.4, 0.24, lacquer, s * 3.9, 0, 2.05);
      k.off(0.2, 2.75, 2.2, verm, s * 3.9, 0, 0.75);
      k.deco(0.05, 2, 0.62, c, s * 4.05, 0.6, 1.7, { breeze: 0.25 });
      k.deco(0.1, 0.06, 0.7, lacquer, s * 4.03, 2.6, 1.7);
      star(k, 'x', s * 4.08, 2.25, 1.7, 0.3, 0.02, cream, { breeze: 0.25 });
      hung(k, s * 4.3, 2.75, 2.35, 0.1, 0.26, { mon: 2 });
    }
    k.deco(8, 0.15, 0.25, verm, 0, 2.6, 2.05);
    roof(k, 0, 2.75, -0.1, 8.6, 5.4, { bells: false });
    // Curtains split in five, and a sign.
    for (let n = -2; n <= 2; n++) {
      k.deco(1.44, 0.62, 0.03, c, n * 1.5, 2, 2.18, { breeze: 0.3 });
      if (n === 0) disc(k, 'z', 0, 2.35, 2.2, 0.17, 0.02, cream, { breeze: 0.3 }, 4);
    }
    k.deco(1.8, 0.62, 0.1, timberDark, 0, 2.97, 2.05);
    k.deco(1.6, 0.48, 0.12, cream, 0, 3.04, 2.05);
    STALLS[kind].sign(k);
    STALLS[kind].wares(k);
  },
);

piece('Lights', 'ground', 'Paper lamp', {}, k => {
  k.off(0.5, 0.3, 0.5, stone, 0, 0, 0);
  k.off(0.16, 3.4, 0.16, lacquer, 0, 0.3, 0);
  k.deco(0.22, 0.1, 0.22, gold, 0, 2.2, 0);
  link(k, [0, 3.35, 0], [0, 3.35, 0.95], 0.1, 0.1, verm);
  link(k, [0, 2.95, 0.02], [0, 3.32, 0.5], 0.06, 0.06, verm);
  k.deco(0.12, 0.12, 0.12, gold, 0, 3.29, 0.95);
  k.deco(0.62, 0.1, 0.62, ink, 0, 3.7, 0);
  k.deco(0.4, 0.1, 0.4, ink2, 0, 3.8, 0);
  k.deco(0.12, 0.14, 0.12, gold, 0, 3.9, 0);
  hung(k, 0, 3.33, 0.86, 0.08, 0.3, { mon: 2, i: 6 });
  k.deco(0.12, 0.5, 0.015, '#f6b3c6', 0.12, 1.5, 0.1, { breeze: 0.6 });
  k.deco(0.12, 0.45, 0.015, mint, -0.1, 1.55, 0.1, { breeze: 0.7 });
});

piece('Cover and props', 'ground', 'Travel bags', { high: yes(false) }, (k, { high }) => {
  const leather = '#7b4a2c';
  const brass = '#d9a441';
  // Stacked in pairs: a trunk under a suitcase, and a case under a hat box.
  bag(k, -0.7, 0, -0.1, 1.6, 0.75, 1.1, leather, brass);
  bag(k, 0.82, 0, 0.05, 1.26, 0.62, 1.2, '#efe0bf', '#9d6b3a');
  bag(k, -0.72, 0.75, -0.12, 1.3, 0.45, 0.85, jade, gold);
  k.off(0.8, 0.58, 0.8, verm, 0.86, 0.62, 0.02);
  k.deco(0.84, 0.08, 0.84, gold, 0.86, 0.9, 0.02);
  k.deco(0.6, 0.06, 0.6, cream, 0.86, 1.2, 0.02);
  k.deco(0.12, 0.06, 0.04, lacquer, 0.86, 1.26, 0.02);
  if (high) {
    bag(k, -0.75, 1.2, -0.12, 1.05, 0.55, 0.72, '#8a3a52', gold);
    k.off(0.72, 0.5, 0.62, PORTER_BLUE, -0.75, 1.75, -0.1);
    k.deco(0.74, 0.12, 0.64, '#3d5fa8', -0.75, 2, -0.1);
    for (const s of both)
      k.deco(0.16, 0.24, 0.1, PORTER_BLUE, -0.75 + s * 0.1, 2.12, -0.1, { rz: s * 0.4, breeze: 0.1 });
    for (let n = 0; n < 6; n++) k.deco(0.06, 0.06, 0.01, cream, -0.95 + n * 0.08, 1.85, 0.21);
  }
  // A satchel left leaning on the front, and luggage tags stamped with a '#e8742a'.
  k.deco(0.5, 0.42, 0.2, '#9a5a32', 0, 0, 0.6, { rx: -0.12 });
  k.deco(0.54, 0.14, 0.22, '#7b4a2c', 0, 0.3, 0.62, { rx: -0.12 });
  k.deco(0.07, 0.07, 0.02, brass, 0, 0.33, 0.73);
  for (const [x, y, z] of [
    [-0.2, 0.5, 0.47],
    [1.3, 0.4, 0.66],
    [-1.3, 1, 0.3],
  ] as P3[]) {
    k.deco(0.02, 0.14, 0.02, tassel, x, y, z);
    k.deco(0.12, 0.17, 0.015, cream, x, y - 0.17, z + 0.01, { rz: 0.15, breeze: 0.1 });
    k.deco(0.06, 0.06, 0.01, '#e8742a', x, y - 0.1, z + 0.02);
  }
});

const pine = '#c99a5c';
const pineDark = '#a77a44';
const straw = '#e3c477';
const wrapping = '#5e4420';
/** The bell crate: its west, east, north and south, and its height. */
const WEST = -0.95;
const EAST = 0.55;
const NORTH = -0.7;
const SOUTH = 0.45;
const HEIGHT = 0.85;
const MIDDLE_X = (WEST + EAST) / 2;
const MIDDLE_Z = (NORTH + SOUTH) / 2;

/** It stands open, packed with straw round the hollow where its bell was. */
function crate(k: Kit) {
  const w = EAST - WEST;
  const d = SOUTH - NORTH;
  for (const s of both) {
    k.off(w, HEIGHT, 0.08, pine, MIDDLE_X, 0, s > 0 ? SOUTH - 0.04 : NORTH + 0.04);
    k.off(0.08, HEIGHT, d - 0.16, pine, s > 0 ? EAST - 0.04 : WEST + 0.04, 0, MIDDLE_Z);
  }
  k.off(w - 0.16, 0.62, d - 0.16, straw, MIDDLE_X, 0, MIDDLE_Z);
  for (const y of [0.08, 0.72]) {
    for (const s of both) k.deco(w + 0.04, 0.1, 0.03, pineDark, MIDDLE_X, y, s > 0 ? SOUTH + 0.005 : NORTH - 0.005);
  }
  for (const a of both) {
    for (const s of both)
      k.deco(0.1, HEIGHT, 0.03, pineDark, MIDDLE_X + a * 0.6, 0, s > 0 ? SOUTH + 0.005 : NORTH - 0.005);
  }
  for (let i = 0; i < 14; i++)
    k.deco(
      k.rnd(0.12, 0.3),
      0.03,
      0.03,
      i % 3 ? straw : '#cfa957',
      k.rnd(WEST + 0.15, EAST - 0.15),
      k.rnd(0.605, 0.62),
      k.rnd(NORTH + 0.15, SOUTH - 0.15),
      { ry: k.rnd(0, 3), rz: k.rnd(-0.4, 0.4) },
    );

  k.deco(0.46, 0.03, 0.5, '#7a5a2a', MIDDLE_X, 0.62, MIDDLE_Z);
  k.deco(0.34, 0.035, 0.3, wrapping, MIDDLE_X, 0.62, MIDDLE_Z - 0.02);
  k.deco(0.1, 0.04, 0.1, wrapping, MIDDLE_X, 0.62, MIDDLE_Z - 0.25);
}

/** A gold bell on its side, and arrows, on the crate's front. */
function stamps(k: Kit) {
  disc(k, 'z', MIDDLE_X, 0.43, SOUTH + 0.02, 0.26, 0.02, gold, {}, 5);
  disc(k, 'z', MIDDLE_X, 0.42, SOUTH + 0.03, 0.15, 0.02, verm, {}, 4);
  k.deco(0.3, 0.05, 0.02, verm, MIDDLE_X, 0.24, SOUTH + 0.03);
  k.deco(0.05, 0.05, 0.02, gold, MIDDLE_X, 0.18, SOUTH + 0.04);
  k.deco(0.06, 0.06, 0.02, verm, MIDDLE_X, 0.6, SOUTH + 0.03);
  for (const a of both) {
    k.deco(0.04, 0.22, 0.02, '#8a2a20', MIDDLE_X + a * 0.55, 0.3, SOUTH + 0.025);
    k.deco(0.12, 0.04, 0.02, '#8a2a20', MIDDLE_X + a * 0.55, 0.5, SOUTH + 0.025, { rz: Q });
  }
}

/** The lid leans on the east side, its nails still in. */
function lid(k: Kit) {
  k.deco(0.06, 1.08, 1.12, pine, EAST + 0.24, 0, MIDDLE_Z, { rz: 0.3 });
  for (const v of [-0.4, 0, 0.4])
    k.deco(0.07, 0.1, 1.14, pineDark, EAST + 0.24 + 0.15 * (v + 0.5), 0.15 + (v + 0.5) * 0.7, MIDDLE_Z, { rz: 0.3 });
}

/** Festival paper, unwrapped and spilling over the front, with its cord let go. */
function unwrapped(k: Kit) {
  k.deco(0.9, 0.015, 0.55, verm, -0.5, 0.005, 0.72, { ry: 0.2 });
  k.deco(0.86, 0.03, 0.3, verm, -0.4, 0.72, SOUTH + 0.02, { rx: 1.2 });
  for (let i = 0; i < 9; i++)
    k.deco(0.06, 0.02, 0.06, gold, -0.85 + (i % 3) * 0.3 + (i > 5 ? 0.1 : 0), 0.015, 0.55 + Math.floor(i / 3) * 0.14, {
      ry: 0.2,
    });
  for (let i = 0; i < 3; i++) k.deco(0.6, 0.02, 0.03, cream, -0.5, 0.018, 0.6 + i * 0.12, { ry: 0.2 });
  link(k, [-0.1, 0.03, 0.62], [0.4, 0.03, 0.72], 0.04, 0.03, white);
  link(k, [0.4, 0.03, 0.72], [0.62, 0.03, 0.52], 0.04, 0.04, tassel);
  k.deco(0.1, 0.06, 0.1, tassel, 0.64, 0, 0.5);
}

piece('Cover and props', 'ground', 'Bell crate', {}, k => {
  crate(k);
  stamps(k);
  lid(k);
  unwrapped(k);
});

piece('Cover and props', 'ground', 'Fox prints', {}, k => {
  const mud = '#5d4232';
  const gilt = '#ffd36a';
  for (let i = 0; i < 9; i++) {
    const z = 1.35 - i * 0.34;
    const x = (i % 2 ? 0.07 : -0.07) + Math.sin(i * 0.7) * 0.05;
    const y = k.height(x, z) + 0.008;
    // A little gold from the bell clings to every third paw pad.
    const fleck = i % 3 === 1;
    k.deco(0.105, 0.012, 0.095, fleck ? gilt : mud, x, y, z, fleck ? glow : {});
    for (const [dx, dz] of [
      [-0.05, -0.06],
      [-0.018, -0.095],
      [0.018, -0.095],
      [0.05, -0.06],
    ])
      k.deco(0.032, 0.012, 0.035, mud, x + dx, y, z + dz);
  }
  for (const [x, z] of [
    [0.15, -1.25],
    [-0.12, -1.4],
    [0.05, -0.9],
  ])
    k.deco(0.04, 0.02, 0.04, gilt, x, k.height(x, z) + 0.01, z, glow);
});
