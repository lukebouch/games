// Adventure Island. Walkable architecture and scenery at street level.
import { type Kit, RISE, RUN, STAIR_L, STAIR_W, door, win } from '../kit.ts';
import { letters } from './parts.ts';
import { choice, colour, num, piece } from './piece.ts';

export const cream = '#fff2ce';
export const navy = '#263859';
export const cherry = '#e42b47';
export const gold = '#ffbd22';
export const teal = '#109eaa';
export const glow = { glow: true };
export const both = [-1, 1];
export const candy = [cherry, gold, '#38d4c3', '#ff72aa', '#7663e6'];

export function marquee(k: Kit, text: string, y: number, z: number, size: number, c: string, depth = 0.5) {
  const width = (4 * text.length + 2) * size;
  k.deco(width + 0.4, 8 * size, depth - 0.05, c, 0, y - 1.5 * size, z);
  k.deco(width, 7 * size, depth, navy, 0, y - size, z);
  for (const s of both) {
    for (let i = 0; i < text.length; i++) {
      const rows = letters[text[i]];
      for (let j = 0; j < 5; j++) {
        for (let a = 0; a < 3; a++) {
          if (+rows[j] & (4 >> a)) {
            k.deco(
              size,
              size,
              0.1,
              cream,
              s * ((i - (text.length - 1) / 2) * 4 + a - 1) * size,
              y + (4 - j) * size,
              z + s * (depth / 2 + 0.03),
              glow,
            );
          }
        }
      }
    }
    for (let i = 0; i <= text.length * 2; i++)
      k.deco(
        size * 0.52,
        size * 0.52,
        depth + 0.09,
        gold,
        (i - text.length) * 2 * size,
        y + (s > 0 ? 5.76 : -1.28) * size,
        z,
        glow,
      );
  }
}

piece(
  'Buildings',
  'ground',
  'Prize booth',
  { sign: choice('WIN', 'WIN', 'POP', 'ICE', 'GIFTS', 'CAFE', 'PLAY'), c: colour(cherry) },
  (k, { sign, c }) => {
    k.off(8, 3.6, 1.2, c, 0, 0, -1.55);
    k.off(8, 1.15, 3.5, c, 0, 0, 0.65);
    k.deco(8.4, 0.19, 3.7, cream, 0, 1.1, 0.65);
    for (const s of both) {
      k.off(0.38, 2.6, 3.6, navy, 3.8 * s, 1.15, 0.78);
      k.hang(s * 3.1, 3.55, 2.23);
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.97;
      const stripe = i % 2 ? cream : c;
      k.deco(0.97, 0.44, 5.8, stripe, x, 3.55, 0.27);
      k.deco(0.97, 0.43, 0.32, stripe, x, 3.13, 3);
      k.deco(0.75, 0.2, 0.32, stripe, x, 2.93, 3);
      k.deco(0.65, 0.78, 0.09, stripe, x, 0.14, 2.43);
    }
    marquee(k, sign, 4.28, 0.3, 0.28, c);
    k.deco(7.4, 0.15, 1.2, gold, 0, 2.28, -0.42);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.95;
      const coat = candy[(i + 3) % candy.length];
      if (sign === 'WIN' || sign === 'PLAY' || sign === 'GIFTS') {
        k.deco(0.7, 0.68, 0.6, coat, x, 2.43, -0.4);
        for (const s of both) {
          k.deco(0.21, 0.2, 0.25, coat, x + 0.24 * s, 3.11, -0.4);
          k.deco(0.1, 0.12, 0.06, navy, x + 0.17 * s, 2.79, -0.08);
        }
        k.deco(0.27, 0.19, 0.1, cream, x, 2.56, -0.07);
      } else {
        k.deco(0.44, 0.49, 0.44, cream, x, 1.29, 1.77);
        k.deco(0.6, 0.26, 0.6, coat, x, 1.78, 1.77);
        k.deco(0.33, 0.58, 0.34, coat, x, 2.43, -0.4);
      }
    }
  },
);

piece('Landmarks', 'ground', 'Plaza fountain', {}, k => {
  for (const [w, d] of [
    [12, 6],
    [10, 10],
    [6, 12],
  ]) {
    k.box(w, 0.68, d, cream, 0, 0, 0);
    k.deco(w + 0.1, 0.16, d + 0.1, teal, 0, 0.39, 0);
    k.deco(w - 0.62, 0.08, d - 0.62, '#47dfff', 0, 0.67, 0, glow);
  }
  k.off(2, 6.25, 2, cream, 0, 0, 0);
  for (let i = 0; i < 2; i++) {
    const y = 3.2 + i * 2.75;
    const r = 3.7 - 1.6 * i;
    for (let j = 0; j < 12; j++) {
      const ry = (j * Math.PI) / 6;
      const x = Math.sin(ry);
      const z = Math.cos(ry);
      // Six slabs span the whole bowl. Nest their faces so overlapping spans never fight for depth.
      if (j < 6) {
        const lip = 0.008 * j;
        const pool = r - 0.12;
        k.deco(r * 0.54, 0.37 + 2 * lip, r * 2, cream, 0, y - 0.34 - lip, 0, { ry });
        k.deco(pool * 0.54, 0.12 + 2 * lip, pool * 2, '#47dfff', 0, y + 0.01 - lip, 0, { ry, glow: true });
      }
      const joint = j % 2 ? 0.01 : 0;
      k.deco(r * 0.53, 0.27 + 2 * joint, 0.32, gold, x * r, y - joint, z * r, { ry, glow: true });
      k.deco(0.38, 2.75, 0.38, '#46dbee', x * (r - 0.34), y - 2.7, z * (r - 0.34), { ry, glow: j % 2 === 0 });
    }
  }
  k.deco(1.25, 1.25, 1.25, gold, 0, 6.1, 0, { rz: Math.PI / 4, glow: true, emit: 'spray' });
  for (const s of both) k.lamps.push({ x: s * 2.4, y: 1.6, z: 0, i: 9, night: true });
});

piece(
  'Cover and props',
  'ground',
  'Midway planter',
  { c: colour(cherry), w: num(5, 3, 10), h: num(1.25, 0.8, 2.5) },
  (k, { c, w, h }) => {
    k.off(w, 0.64, 1.86, '#c67052', 0, 0, 0);
    k.deco(w + 0.18, 0.19, 2, cream, 0, 0.5, 0);
    k.off(w - 0.32, h - 0.64, 1.52, '#36965a', 0, 0.64, 0);
    for (let i = 0; i < w - 0.5; i++) {
      const x = i + 0.5 - w / 2;
      k.deco(0.84, 0.25, 1.3, '#65bc45', x, h - 0.12, 0);
      k.deco(0.5, 0.32, 0.5, i % 3 ? c : gold, x, h + 0.1, i % 2 ? 0.35 : -0.35);
    }
  },
);

piece('Landmarks', 'ground', 'Haunted mansion', {}, k => {
  const slate = '#362954';
  const plum = '#674581';
  const lilac = '#af8dca';
  const light = '#9eff93';
  const facade = [win(-6), win(-3), door(0, 2.6), win(3), win(6)];
  const h = k.house(0, 0, 18, 12, {
    fl: 3,
    c: plum,
    rc: slate,
    floor: '#624462',
    n: facade,
    s: facade,
    e: [],
    w: [],
    inner: false,
  });
  // The towers close both side walls. Mark the alternating stairs in the dark.
  for (let i = 0; i < 2; i++) {
    const x = (i ? 1 : -1) * (9 - 0.4 - STAIR_W / 2);
    for (let j = 0; j < 5; j++)
      k.deco(STAIR_W - 0.2, 0.055, 0.05, light, x, 3 * i + RISE * (j + 1) - 0.08, STAIR_L / 2 - RUN * j, glow);
    k.lamp(x, 3 * i + 2.6, 2.5, 5);
  }
  for (let i = 0; i < 3; i++) {
    k.lamp(0, i * 3 + (i === 2 ? 2.8 : 2.6), 0, 8);
    for (const s of both) {
      k.deco(18.7, 0.29, 0.5, lilac, 0, i * 3 + 2.7, 6 * s);
      for (const x of [-6, -3, 3, 6]) {
        k.deco(1.88, 0.18, 0.5, slate, x, 1 + i * 3, 6 * s);
        k.deco(0.09, 1.14, 0.1, light, x, 1.1 + i * 3, 6 * s, glow);
      }
    }
  }
  for (let i = 0; i < 6; i++) k.off(18.5 - i * 2.8, 1, 10.5 - i * 1.6, slate, 0, h + 1 + i, 0);
  for (const s of both) {
    const x = s * 12;
    const top = s > 0 ? 17 : 13;
    k.off(6, top, 9, plum, x, 0, 0);
    for (let j = 0; j < top - 1; j += 4) {
      k.deco(6.4, 0.35, 9.4, lilac, x, j, 0);
      for (const t of both) {
        for (const v of both) {
          k.deco(1.42, 2.3, 0.15, slate, x + v * 1.4, j + 1, t * 4.5);
          k.deco(0.87, 1.7, 0.18, light, x + v * 1.4, j + 1.2, t * 4.55, glow);
          k.deco(1, 0.15, 0.2, slate, x + v * 1.4, j + 2.3, t * 4.63);
        }
        k.deco(0.2, 1.7, 1.5, light, x + s * 3, j + 1.2, t * 2, glow);
      }
    }
    for (let j = 0; j < 9; j++)
      k.off(8.5 - j * 0.92, 1.22, 10 - j * 1.08, j % 3 ? slate : '#503069', x, top + j * 1.22, 0);
    k.deco(0.16, 3, 0.16, navy, x, top + 9 * 1.22, 0);
    k.deco(0.8, 0.8, 0.8, gold, x, top + 13.6, 0, glow);
    // A luminous ghost in the gable.
    k.deco(6, 6.8, 1.3, slate, 0, 9, 6 * s);
    k.deco(3.8, 3.6, 0.2, light, 0, 10.5, 6.7 * s, glow);
    k.deco(2.7, 0.6, 0.2, light, 0, 14.1, 6.7 * s, glow);
    for (const a of [-1, 0, 1]) k.deco(0.8, 0.6, 0.2, light, a * 1.5, 9.9, 6.7 * s, glow);
    for (const a of both) k.deco(0.56, 1, 0.2, slate, a * 0.8, 12.35, 6.85 * s);
    for (let j = 0; j < 5; j++) k.deco(7.5 - j * 1.5, 0.8, 3.5, plum, 0, 15.8 + j * 0.8, 5.5 * s);
  }
});

/** Haunted, with a face that glows, or bleached by a desert sun and nearly bare. Either way lanterns hang in it. */
piece(
  'Nature and rock',
  'ground',
  'Twisted tree',
  { h: num(8, 6, 12), look: choice('haunted', 'haunted', 'bleached') },
  (k, { h, look }) => {
    const dry = look === 'bleached';
    const trunk = dry ? '#d9c2a0' : '#4c354b';
    k.off(1.35, 3.3, 1.35, trunk, 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const x = Math.sin(a);
      const z = Math.cos(a);
      const y = h * (0.5 + i * 0.08);
      k.deco(0.78, y - 1.6, 0.78, trunk, x, 2.5, z, { rz: -0.48, ry: a - Math.PI / 2 });
      k.deco(0.65, 0.63, 2.7, trunk, x * 2.8, y, z * 2.8, { ry: a });
      k.deco(0.51, 2.2, 0.51, trunk, x * 4, y, z * 4, { rz: 0.35, ry: a - Math.PI / 2 });
      if (i % 2)
        k.deco(
          dry ? 2 : 3.8,
          dry ? 0.8 : 1.7,
          dry ? 1.8 : 3.6,
          dry ? (i === 3 ? '#b4c49c' : '#9fb08a') : i === 3 ? '#905292' : '#604671',
          x * 3.8,
          y + (dry ? 2 : 1.6),
          z * 3.8,
          { breeze: 0.2 },
        );
      else if (y > 4.5) k.hang(x * 3, y, z * 3, 1.1);
    }
    if (!dry) {
      for (const s of both) k.deco(0.32, 0.18, 0.12, '#ff9233', s * 0.33, 2.2, 0.69, { rz: s * 0.4, glow: true });
    }
  },
);

piece('Cover and props', 'ground', 'Graves', {}, k => {
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.1;
    const z = i ? 0 : -0.8;
    const h = i ? 1.35 : 2;
    k.off(2.1, 0.29, 3.4, '#716b84', x, 0, z + 1.2);
    k.off(1.8, h, 0.65, '#8f8da5', x, 0, z);
    k.off(1.38, 0.22, 0.65, '#a8a2b8', x, h, z);
    for (const s of both) {
      k.deco(0.19, 0.68, 0.1, navy, x, h - 0.72, z + s * 0.34);
      k.deco(0.61, 0.17, 0.1, navy, x, h - 0.47, z + s * 0.34);
    }
    k.deco(0.65, 0.58, 0.65, '#ff7618', x + 0.5, 0.29, z + 1);
    k.deco(0.18, 0.21, 0.18, '#659136', x + 0.5, 0.87, z + 1);
  }
});

piece('Cover and props', 'ground', 'Beach umbrella', { c: colour(cherry) }, (k, { c }) => {
  k.off(0.26, 3.6, 0.26, cream, 0, 0, 0);
  k.off(1.2, 0.4, 1.2, teal, 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    for (let j = 1; j <= 3; j++) {
      const r = 0.8 * j - 0.42;
      // The coloured panels overlap their neighbours, so the cream ones are a little narrower and stand a little proud
      // above and below, or the two would flicker where they meet.
      const y = 3.75 - 0.24 * j;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (i % 2) k.deco(r * 0.52, 0.32, 0.86, cream, x, y - 0.025, z, { ry: a });
      else k.deco(r * 0.58 + 0.2, 0.27, 0.86, c, x, y, z, { ry: a });
    }
  }
  for (const s of both) {
    k.off(1.35, 0.48, 3.4, cream, s * 1.72, 0, 1.7);
    k.off(1.35, 0.5, 0.84, c, s * 1.72, 0.48, 0.42);
    for (let j = 1; j <= 3; j++) k.deco(1.37, 0.05, 0.38, c, s * 1.72, 0.48, j * 0.82 + 0.36);
  }
});
