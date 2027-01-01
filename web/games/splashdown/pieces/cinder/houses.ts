// Houses of Cinder Peak: black stone below, bright plaster above and a red roof turned up at the corners.
import { door, hash, type Kit, type Opening, win } from '../../../../engine/kit.ts';
import { chestAt, word } from '../../../../engine/pieces/parts.ts';
import { choice, colour, num, yes } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import {
  BASALT,
  both,
  BRASS,
  courses,
  CREAM,
  EMBER,
  FLAME,
  INK,
  lantern,
  link,
  pick,
  TIMBER,
  TIMBER2,
} from './stone.ts';

/** A roof of three tiers with its corners swept up, over walls that end at `y`. `d` is how far they are from its middle. */
function swept(k: Kit, w: number, d: number, y: number, c: string, dark: string) {
  const alongX = w >= d;
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const u = i / tiers;
    const [a, b] = alongX ? [w + 2 - i * 1, (d + 2) * (1 - u)] : [(w + 2) * (1 - u), d + 2 - i * 1];
    k.off(a, 0.46, b, i % 2 ? dark : c, 0, y + i * 0.45, 0);
    k.deco(a + 0.12, 0.1, b + 0.12, dark, 0, y + i * 0.45, 0);
  }
  const long = (alongX ? w : d) - 2;
  k.deco(alongX ? long + 1.4 : 0.5, 0.36, alongX ? 0.5 : long + 1.4, dark, 0, y + tiers * 0.45, 0);
  for (const s of both) {
    const [x, z] = alongX ? [(s * (long + 1.4)) / 2, 0] : [0, (s * (long + 1.4)) / 2];
    k.deco(0.44, 0.9, 0.44, BRASS, x, y + tiers * 0.45, z);
    k.deco(0.26, 0.4, 0.26, FLAME, x, y + tiers * 0.45 + 0.9, z, { glow: true, ry: 0.7 });
    for (const t of both) {
      // The corners.
      const [cx, cz] = [s * (w / 2 + 0.96), t * (d / 2 + 0.96)];
      link(k, [cx - s * 1.5, y + 0.26, cz - t * 1.5], [cx + s * 0.4, y + 0.86, cz + t * 0.4], 0.5, 0.22, dark);
      k.deco(0.26, 0.3, 0.26, BRASS, cx + s * 0.42, y + 0.8, cz + t * 0.42);
    }
  }
}

const SIGNS = ['none', 'NOODLES', 'BATHS', 'BOATS', 'TEA', 'GLASS', 'INN', 'MASKS'] as const;
/** A board with a word on it, hung over the door on the south. */
function board(k: Kit, sign: (typeof SIGNS)[number], x: number, y: number, z: number) {
  if (sign === 'none') return;
  const w = sign.length * 0.5 + 0.6;
  for (const s of both) k.deco(0.12, 0.14, 1.2, TIMBER2, x + s * (w / 2 - 0.24), y + 0.3, z - 0.6);
  k.deco(w, 0.8, 0.12, INK, x, y, z);
  k.deco(w + 0.14, 0.1, 0.18, BRASS, x, y + 0.76, z);
  k.deco(w + 0.14, 0.1, 0.18, BRASS, x, y - 0.06, z);
  word(k, sign, x, y + 0.32, z + 0.08, 0.115, FLAME);
}

/**
 * A house to go in: a storey of black stone, then plaster, under a red roof with turned up corners. `awning` is a cloth
 * over the south door. Doors south and north.
 */
piece(
  'Buildings',
  'ground',
  'Ember house',
  {
    w: num(8, 6, 14),
    d: num(7, 6, 12),
    storeys: num(1, 1, 3, 1),
    walls: colour('#f6c667'),
    roof: colour('#d8402f'),
    awning: colour('#1fae9f'),
    sign: choice('none', ...SIGNS),
    inside: choice('home', 'home', 'shop', 'store'),
    east: yes(false),
  },
  (k, v) => {
    const { w, d, storeys, walls, roof } = v;
    const n = Math.round(storeys);
    const east: Opening[] = v.east ? [door(0)] : [win(0)];
    const first = k.boxes.length;
    k.house(0, 0, w, d, {
      fl: n,
      c: n > 1 ? BASALT[2] : walls,
      r: 'none',
      n: [door(w > 8 ? -1 : 0)],
      s: [door(0), ...(w >= 10 ? [win(-w / 2 + 1.7), win(w / 2 - 1.7)] : [])],
      e: n > 1 ? [win(-d / 4)] : east,
      w: [win(0)],
      up: { n: [win(-w / 4), win(w / 4)], s: [win(-w / 4), win(w / 4)], e: [win(d > 8 ? d / 4 : 0)], w: [win(0)] },
      inner: false,
      floor: '#b98352',
    });
    const top = n * 3;
    if (n > 1) {
      for (const b of k.boxes.slice(first)) if (b.c === BASALT[2] && b.y0 > 2.9) b.c = walls;
    }
    for (const s of both) {
      // A footing of stone, and over it plaster in a frame.
      courses(k, 'z', s * (w / 2 + 0.04), -d / 2, d / 2, 0, 1, Math.round(w + s));
      k.deco(w + 0.3, 0.26, 0.24, TIMBER2, 0, top - 0.3, s * (d / 2 + 0.02));
      k.deco(0.24, 0.26, d + 0.3, TIMBER2, s * (w / 2 + 0.02), top - 0.3, 0);
      for (let f = 1; f < n; f++) {
        k.deco(w + 0.36, 0.26, 0.24, TIMBER2, 0, f * 3 - 0.24, s * (d / 2 + 0.04));
        k.deco(0.24, 0.26, d + 0.36, TIMBER2, s * (w / 2 + 0.04), f * 3 - 0.24, 0);
      }
    }
    swept(k, w, d, top, roof, shade(roof));
    // The cloth and its lanterns.
    const rx = 0.28;
    for (let i = 0; i < 3; i++) {
      // Step along the slope so the stripes meet without sharing a strip of the end face.
      const y = 2.62 - i * 0.5 * Math.sin(rx);
      const z = d / 2 + 0.23 + i * 0.5 * Math.cos(rx);
      k.deco(2.7, 0.08, 0.5, i % 2 ? CREAM : v.awning, 0, y, z, { rx });
    }
    for (const s of both) {
      k.deco(0.12, 0.12, 0.7, TIMBER2, s * 1.75, 2.52, d / 2 + 0.28);
      lantern(k, s * 1.75, 2.5, d / 2 + 0.55, s > 0 ? EMBER : '#ff5a3a', s > 0);
    }
    if (n > 1) board(k, v.sign, 0, 3.4, d / 2 + 0.2);
    else board(k, v.sign, 0, top + 0.5, d / 2 + 1.08);
    furnish(k, v.inside, w, d);
    k.lamps.push({ x: 0, y: 2.5, z: 0, i: 6 });
  },
);
function shade(c: string) {
  const n = parseInt(c.slice(1), 16);
  const f = (s: number) => Math.round(((n >> s) & 255) * 0.76);
  return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0');
}

function furnish(k: Kit, inside: 'home' | 'shop' | 'store', w: number, d: number) {
  const [x, z] = [w / 2 - 1.1, d / 2 - 1];
  if (inside === 'shop') {
    k.off(0.7, 1, d - 4.4, TIMBER, x - 0.7, 0, 0);
    k.deco(0.86, 0.1, d - 4.3, '#f0d6a8', x - 0.7, 1, 0);
    for (let i = 0; i < 3; i++)
      k.deco(0.3, 0.3, 0.3, [EMBER, '#1fae9f', '#f6c667'][i], x - 0.7, 1.1, -0.8 + i * 0.7, { ry: i });
  } else if (inside === 'store') {
    k.crate(x, -z, 1.1, 0);
    k.crate(x - 0.1, z - 0.1, 0.9, 0);
  } else {
    k.off(1.2, 0.46, 1.9, '#c9485b', x, 0, -z + 0.4);
    k.deco(1, 0.16, 0.5, CREAM, x, 0.46, -z - 0.2);
    k.off(0.9, 0.5, 0.9, TIMBER, x - 0.2, 0, z - 0.3);
    k.deco(0.26, 0.34, 0.26, '#1fae9f', x - 0.2, 0.5, z - 0.3, { ry: 0.6 });
  }
}

/** One of the houses the ash came down on, up to its sills or over them, with a way in through what is left. */
piece(
  'Buildings',
  'ground',
  'Ashen house',
  { look: choice('hall', 'hall', 'stair', 'corner'), seed: num(1, 0, 99, 1), chest: yes(false) },
  (k, { look, seed, chest }) => {
    const ash = ['#77717a', '#6d6770', '#827b83'];
    const [w, d] = look === 'hall' ? [11, 8] : look === 'stair' ? [8, 8] : [7, 6];
    const plaster = pick(['#b98f7c', '#a9927a', '#9c8f97'], hash(seed, 1, 641));
    const h = look === 'stair' ? 5.6 : 2.9;
    k.tint(-Math.floor(w / 2), -d / 2, Math.floor(w / 2), d / 2, ash[1]);
    k.wall(
      'x',
      0,
      -d / 2 + 0.2,
      w,
      h,
      look === 'stair' ? [win(-1.6), [1.6, 1.4, 4.1, 5.1]] : [win(-w / 4), win(w / 4)],
      plaster,
    );
    k.wall(
      'z',
      -w / 2 + 0.2,
      0,
      d - 0.8,
      look === 'corner' ? 1.1 : h - 0.7,
      look === 'corner' ? [] : [win(0)],
      plaster,
    );
    k.wall('z', w / 2 - 0.2, -d / 4, d / 2 - 0.4, 2.2, look === 'hall' ? [[0, 1.5, 0, 2.1]] : [], plaster);
    k.wall('x', -w / 4 - 0.4, d / 2 - 0.2, w / 2 - 0.8, 2.4, [], plaster);
    for (const [x, z, t] of [
      [-w / 2 + 0.2, -d / 2 + 0.2, h + 0.3],
      [w / 2 - 0.2, -d / 2 + 0.2, h - 0.4],
      [-w / 2 + 0.2, d / 2 - 0.2, 2.7],
    ])
      k.off(0.56, t, 0.56, BASALT[1], x, 0, z);
    // Ash in steps up against it, to walk up on to the wall.
    for (let i = 0; i < 4; i++)
      k.box(3.4 - i * 0.4, 0.5 * (i + 1), 0.9, ash[i % 3], w / 2 - 2.2, 0, d / 2 + 1.6 - i * 0.9);
    for (let i = 0; i < 9; i++) {
      const r = (n: number) => hash(i, seed, 640 + n);
      const [x, z] = [-w / 2 + w * r(2), i % 2 ? -d / 2 - 0.3 - r(3) * 0.6 : -d / 2 + 0.7 + r(3) * 0.7];
      k.deco(1.4 + 1.4 * r(4), 0.35 + 0.6 * r(5), 1.3, ash[i % 3], x, -0.06, z, { ry: r(6) * 2 });
    }
    if (look === 'stair') {
      k.stairs(-w / 2 + 1.3, 0, 2, 1.7, 6, 'n', BASALT[2], 0.5, 0.6);
      k.box(w - 0.8, 0.25, 2.6, TIMBER2, 0, 2.75, -d / 2 + 1.7);
      if (chest) chestAt(k, 2.4, 3, -d / 2 + 1.1, 'wood');
    } else {
      for (const x of [-w / 4, w / 4]) link(k, [x, 2.8, -d / 2 + 0.3], [x + 0.4, 0.1, d / 2 - 1.4], 0.3, 0.3, INK);
      if (chest) chestAt(k, -w / 2 + 1.3, 0, -d / 2 + 1.1, 'wood');
    }
    for (let i = 0; i < 3; i++) {
      const x = -w / 2 + 2 + (w - 4) * hash(i, seed, 651);
      k.deco(0.1, 0.12, 1.5, i ? EMBER : FLAME, x, 0, 0.4 - i * 0.7, { glow: true, ry: i * 0.9 + seed });
    }
    k.deco(0.9, 0.8, 0.9, '#c07a45', w / 2 - 1.1, 0, -d / 2 + 1, { ry: 0.4 });
    k.deco(0.56, 0.3, 0.56, '#a9653a', w / 2 - 1.1, 0.78, -d / 2 + 1, { ry: 0.4 });
    k.lamps.push({ x: 0, y: 1.6, z: -0.6, i: 4, night: true, halo: EMBER });
  },
);
