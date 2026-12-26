// Things to come across on Splashdown's island, small ones and by the water: stilt houses and plank walks, a canopy
// walk in the great trees, bones, wrecks, dens and one visitor from a long way off.
import { C, type Kit, type Opening, type Rect, type Side, hash, win } from '../../../engine/kit.ts';
import { barrel, both } from '../../../engine/pieces/parts.ts';
import { choice, colour, num, points } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const TAU = Math.PI * 2;
const IRON = '#3f4654';
const WEATHER = ['#a08a6c', '#8f7a5e', '#b39c7b', '#a59074'];
const BONE = ['#f1ead8', '#e3d9c0', '#fbf6ea'];
const ROCK = ['#8c909a', '#9ba0a8', '#7c818c', '#a9adb2'];
const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
/** Down to the ground, or the bed of the water, under somewhere. */
const leg = (k: Kit, x: number, z: number, top: number, t = 0.28, c = WEATHER[1]) => {
  const g = Math.min(top - 0.3, k.surface(x, z)) - 0.4;
  k.off(t, top - g, t, c, x, g, z);
};

/**
 * A fisherman's house on stilts with a porch to the south and a deck to its east, its floor at 0. Give it `y` or a deck
 * to stand over water. 9 m by 9.
 */
piece(
  'Buildings',
  'ground',
  'Stilt house',
  {
    c: colour('#c9785a'),
    roof: colour('#5f7f8c'),
    look: choice('fish', 'fish', 'store', 'home'),
    ladder: choice('s', 's', 'e', 'none'),
  },
  (k, { c, roof, look, ladder }) => {
    const boards = (a: Rect) => {
      k.slab(a, 0, WEATHER[0], [], 0.25);
      for (let x = a[0] + 0.6; x < a[2]; x += 1.2) k.deco(0.05, 0.03, a[3] - a[1], WEATHER[1], x, 0, (a[1] + a[3]) / 2);
    };
    boards([-4.5, -4.5, 4.5, 4.5]);
    for (const x of [-4.2, 0, 4.2]) {
      for (const z of [-4.2, 0, 4.2]) leg(k, x, z, -0.2, 0.34);
    }
    k.wall('x', -1.2, 1.1, 6, 2.7, [[-1.5, 1.5, 0, 2.2], win(1.2, 1.2)], c, 0, 0.3);
    k.wall('x', -1.2, -4.1, 6, 2.7, [win(-1.2, 1.2), win(1.2, 1.2)], c, 0, 0.3);
    k.wall('z', -4.05, -1.5, 4.9, 2.7, [win(0, 1.4)], c, 0, 0.3);
    k.wall('z', 1.65, -1.5, 4.9, 2.7, [[0.6, 1.5, 0, 2.2]], c, 0, 0.3);
    for (let y = 0.4; y < 2.6; y += 0.45) {
      for (const s of both) k.deco(0.03, 0.05, 5.2, '#8f5642', s < 0 ? -4.22 : 1.82, y, -1.5);
    }
    for (let i = 0; i < 4; i++) k.off(7, 0.42, 6.6 - i * 1.6, i % 2 ? '#54727e' : roof, -1.2, 2.7 + i * 0.4, -1.5);
    k.off(6.6, 0.16, 2.6, roof, -1.2, 2.45, 2.5);
    for (const x of [-4.2, -1.2, 1.8]) k.off(0.18, 2.45, 0.18, WEATHER[1], x, 0, 3.6);
    k.railing(
      [-4.5, -4.5, 4.5, 4.5],
      0,
      ladder === 'e'
        ? [
            ['e', 2, 1.6],
            ['s', 3, 1.8],
          ]
        : [
            ['s', 3, 1.8],
            ['e', 2, 1.6],
          ],
      0.8,
      WEATHER[2],
      0.12,
    );
    if (ladder !== 'none') {
      const e = ladder === 'e';
      const x = e ? 4.5 : 3;
      const z = e ? 2 : 4.5;
      const foot = k.surface(e ? x + 0.4 : x, e ? z : z + 0.4);
      if (foot < 0) k.ladder(x, z, foot, 0, ladder, WEATHER[2]);
    }
    if (look === 'fish') {
      for (let i = 0; i < 5; i++) {
        k.deco(0.3, 0.62, 0.06, i % 2 ? '#8fb0c4' : '#c9d6de', 2.4 + i * 0.4, 1.2, -4.3);
        k.deco(0.2, 0.18, 0.06, '#8fb0c4', 2.4 + i * 0.4, 1.06, -4.3, { rz: 0.78 });
      }
      k.deco(2.2, 0.07, 0.07, WEATHER[1], 3.2, 1.85, -4.3);
      for (const x of [2.1, 4.3]) k.off(0.12, 2, 0.12, WEATHER[1], x, 0, -4.3);
      k.off(1.6, 0.9, 0.8, WEATHER[2], 3.2, 0, -1.4);
      k.deco(0.7, 0.12, 0.25, '#e8806a', 3, 0.9, -1.4);
    } else if (look === 'store') {
      barrel(k, 3.6, -3.6, 0);
      barrel(k, 2.7, -3.7, 0);
      k.crate(3.5, -1.4, 1.1, 0);
      k.deco(0.5, 0.5, 0.12, '#ff7a3c', -1.2, 1.5, 1.3);
    } else {
      k.off(1.7, 0.5, 0.8, '#4f7f9c', 3.2, 0, -3.6);
      k.off(0.9, 0.5, 0.9, C.wood, 3.4, 0, -1.5);
      k.deco(0.3, 0.3, 0.3, '#7fb84a', 3.4, 0.5, -1.5);
    }
    k.off(0.9, 0.5, 2, ['#3f86c9', '#f0705a', '#ffcf3f'][k.boxes.length % 3], -3.3, 0, -2.9);
    k.off(1, 0.85, 0.8, C.wood, -0.6, 0, -3.5);
    k.deco(0.5, 0.5, 0.05, '#fff', 1.4, 1.5, 1.28);
    k.lamps.push({ x: -1.2, y: 2.2, z: -1.4, i: 3.6 }, { x: 3.6, y: 1.8, z: 3.6, i: 3, night: true });
    for (let i = 0; i < 4; i++)
      k.deco(
        0.26,
        0.34,
        0.26,
        ['#f0503c', '#ffcf3f', '#fff', '#3f86c9'][i],
        -4.62,
        0.5 + 0.12 * (i % 2),
        -3.4 + i * 0.5,
      );
    k.deco(2.4, 1, 0.05, '#b7c9b0', 2.4, -0.7, 4.56, { breeze: 0.3 });
  },
);
/** A walk of old planks on posts from point to point, each turn square, at height 0: over water, or over a marsh. */
piece(
  'Getting about',
  'ground',
  'Plank walk',
  { keys: points([0, 0], [12, 0]), w: num(2, 1.4, 4), rail: choice('one', 'none', 'one', 'both') },
  (k, { keys, w, rail }) => {
    for (let i = 1; i < keys.length; i++) {
      const [ax, az] = keys[i - 1];
      const [bx, bz] = keys[i];
      const along = Math.abs(bx - ax) > Math.abs(bz - az);
      const s = Math.sign(along ? bx - ax : bz - az);
      const a = along ? ax : az;
      const l = Math.abs(along ? bx - ax : bz - az) + (i < keys.length - 1 ? w / 2 : 0) - (i > 1 ? -w / 2 : 0);
      const from = a - (i > 1 ? (s * w) / 2 : 0);
      const v = along ? az : ax;
      const mid = from + (s * l) / 2;
      if (along) k.box(l, 0.25, w, WEATHER[0], mid, -0.25, v);
      else k.box(w, 0.25, l, WEATHER[0], v, -0.25, mid);
      for (let u = 0.3, n = 0; u < l; u += 0.62, n++) {
        const q = from + s * u;
        const over = w + 0.14 + 0.2 * hash(n, i, 171);
        if (along)
          k.deco(0.5, 0.05, over, WEATHER[n % 4], q, -0.02, v + 0.08 * (hash(n, i, 172) - 0.5), {
            ry: 0.05 * (hash(n, i, 173) - 0.5),
          });
        else k.deco(over, 0.05, 0.5, WEATHER[n % 4], v, -0.02, q);
      }
      for (let u = 0.4, n = 0; u < l; u += 3, n++) {
        for (const e of both) {
          const q = from + s * u;
          const x = along ? q : v + e * (w / 2 - 0.1);
          const z = along ? v + e * (w / 2 - 0.1) : q;
          leg(k, x, z, rail !== 'none' && (rail === 'both' || e < 0) && n % 2 === 0 ? 0.9 : 0.12, 0.2);
        }
      }
      if (rail !== 'none') {
        for (const e of rail === 'both' ? both : [-1]) {
          const o = v + e * (w / 2 - 0.1);
          const L = l - 1.8 * w;
          if (L < 1) continue;
          if (along) k.deco(L, 0.08, 0.08, WEATHER[2], mid, 0.82, o);
          else k.deco(0.08, 0.08, L, WEATHER[2], o, 0.82, mid);
        }
      }
    }
  },
);
/**
 * Decks high round the trunks of great trees, joined by rope bridges, each tree in line with the last. The first and
 * last have a ladder down. The decks are at 0, so give it a height.
 */
piece(
  'Getting about',
  'ground',
  'Canopy walk',
  { keys: points([0, 0], [20, 0]), ladders: points([0, 0]) },
  (k, { keys, ladders }) => {
    const R = 4.3;
    const trees = new Map<string, { x: number; z: number; to: Set<Side> }>();
    const tree = (x: number, z: number) => {
      const id = `${x},${z}`;
      let t = trees.get(id);
      if (!t) trees.set(id, (t = { x, z, to: new Set() }));
      return t;
    };
    keys.forEach(([x, z], i) => {
      const t = tree(x, z);
      if (!i) return;
      const [px, pz] = keys[i - 1];
      const p = tree(px, pz);
      const along = Math.abs(x - px) > Math.abs(z - pz);
      const s = Math.sign(along ? x - px : z - pz);
      const side: Side = along ? (s > 0 ? 'e' : 'w') : s > 0 ? 's' : 'n';
      const back: Side = { e: 'w', w: 'e', n: 's', s: 'n' }[side] as Side;
      if (p.to.has(side)) return;
      p.to.add(side);
      t.to.add(back);
      const l = Math.abs(along ? x - px : z - pz) - 2 * R;
      const m = along ? (x + px) / 2 : (z + pz) / 2;
      const v = along ? z : x;
      const n = Math.round(l / 0.8);
      // Boards sag towards the middle, by less than a step.
      for (let j = 0; j < n; j++) {
        const u = (j + 0.5) / n;
        const y = -0.9 * 4 * u * (1 - u) * Math.min(1, l / 14);
        const q = m - l / 2 + u * l;
        const c = WEATHER[j % 4];
        if (along) k.box(l / n - 0.03, 0.16, 1.5, c, q, y - 0.16, v);
        else k.box(1.5, 0.16, l / n - 0.03, c, v, y - 0.16, q);
        for (const e of both) {
          if (along) {
            k.deco(l / n + 0.05, 0.07, 0.07, '#d9c08a', q, y + 0.95, v + e * 0.78);
            if (j % 2) k.deco(0.05, 1, 0.05, '#d9c08a', q, y - 0.05, v + e * 0.78);
          } else {
            k.deco(0.07, 0.07, l / n + 0.05, '#d9c08a', v + e * 0.78, y + 0.95, q);
            if (j % 2) k.deco(0.05, 1, 0.05, '#d9c08a', v + e * 0.78, y - 0.05, q);
          }
        }
      }
    });
    for (const { x, z, to } of trees.values()) {
      k.box(R * 2, 0.3, R * 2, C.wood, x, -0.3, z);
      const down = ladders.find(l => l[0] === x && l[1] === z);
      const free = (['s', 'n', 'e', 'w'] as const).find(s => !to.has(s))!;
      k.railing(
        [x - R, z - R, x + R, z + R],
        0,
        [
          ...[...to].map((s): [Side, number, number] => [s, 0, 1.6]),
          ...(down ? [[free, 2.9, 1.4] as [Side, number, number]] : []),
        ],
        0.8,
        C.dark,
      );
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const q = 3.5;
        k.deco(0.22, 2.6, 0.22, C.dark, x + q * Math.cos(a), -2.6, z + q * Math.sin(a), { ry: -a, rz: -0.6 });
      }
      if (down) {
        const o = 2.9;
        const [lx, lz] =
          free === 's'
            ? [x + o, z + R]
            : free === 'n'
              ? [x + o, z - R]
              : free === 'e'
                ? [x + R, z + o]
                : [x - R, z + o];
        const e = 0.45;
        const [gx, gz] =
          free === 's' ? [lx, lz + e] : free === 'n' ? [lx, lz - e] : free === 'e' ? [lx + e, lz] : [lx - e, lz];
        const foot = k.surface(gx, gz);
        if (foot < 0) k.ladder(lx, lz, foot, 0, free);
      }
      k.off(1, 1, 1, C.wood, x - 3.6, 0, z - 3.6);
      k.lamps.push({ x: x + 3.4, y: 1.5, z: z - 3.4, i: 3, night: true });
      k.deco(0.3, 0.36, 0.3, '#ffe2a0', x + 3.6, 1.2, z - 3.6, { glow: true });
      k.off(0.12, 1.2, 0.12, C.dark, x + 3.6, 0, z - 3.6);
    }
  },
);

/**
 * A flying saucer that has ploughed in at a slant. There is a way in by the hatch to the south, and light coming out of
 * it. 12 m across.
 */
piece('Landmarks', 'ground', 'Flying saucer', { glow: colour('#7dffb2') }, (k, { glow }) => {
  const c = '#c3ccd6';
  const c2 = '#a9b4c2';
  const c3 = '#dbe2ea';
  const ring = (r: number, y: number, h: number, cc: string, hole = 0, gap = 0) => {
    const e = r * 0.55;
    for (const s of both) {
      if (s > 0 && gap) {
        for (const g of both)
          k.off(r - e / 2 - gap / 2, h, r - e, cc, g * (gap / 2 + (r - e / 2 - gap / 2) / 2), y, (r + e) / 2);
      } else {
        k.off(2 * r - e, h, r - Math.max(e, hole), cc, 0, y, (s * (r + Math.max(e, hole))) / 2);
      }
      k.off(r - Math.max(hole, e), h, 2 * Math.max(e, hole), cc, (s * (r + Math.max(e, hole))) / 2, y, 0);
    }
  };
  // The rim, a wall with a room in it.
  ring(5.4, -0.3, 1, c2, 3, 1.6);
  ring(6, 0.5, 0.7, c, 3, 1.6);
  ring(5.6, 1.2, 0.7, c3, 3, 1.6);
  ring(4.7, 1.9, 0.5, c, 3, 1.6);
  k.off(7.4, 0.35, 7.4, c2, 0, 2.4, 0);
  k.off(5, 0.8, 5, '#8fd8c8', 0, 2.75, 0);
  k.off(3.4, 0.7, 3.4, '#aee8da', 0, 3.55, 0);
  k.off(1.6, 0.4, 1.6, '#d3f5ec', 0, 4.25, 0);
  k.deco(6, 0.05, 6, '#4a5368', 0, 0, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    if (Math.abs(Math.cos(a)) < 0.25 && Math.sin(a) > 0) continue;
    k.deco(0.4, 0.3, 0.4, i % 2 ? glow : '#ffd23c', 5.7 * Math.cos(a), 0.7, 5.7 * Math.sin(a), { glow: true, ry: a });
  }
  for (const [x, z, w, d] of [
    [-2.2, -1.8, 1.2, 1.4],
    [2.2, -1.8, 1.2, 1.4],
  ]) {
    k.off(w, 0.95, d, c, x, 0, z);
    k.deco(w * 0.8, 0.05, d * 0.7, glow, x, 0.95, z, { glow: true });
  }
  k.off(0.9, 0.5, 0.9, '#6a4fa0', 0, 0, -1.6);
  k.off(0.9, 1.2, 0.25, '#6a4fa0', 0, 0.4, -2.1);
  k.deco(0.6, 0.6, 0.6, glow, 0, 1.6, 0.3, { glow: true, ry: 0.78, rz: 0.78 });
  k.box(1.6, 0.2, 2.4, c2, 0, 0, 6.6);
  k.lamps.push({ x: 0, y: 1.6, z: 0, i: 6 }, { x: 0, y: 1, z: 6.6, i: 3 });
  // The furrow behind it, and bits of it.
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const z = -7 - i * 0.9;
    const x = s * (4.6 - i * 0.18 + hash(i, 1, 175));
    k.off(1.7, 0.9 + 0.5 * hash(i, 2, 175), 1.4, ['#a77a4c', '#93683f', '#b88a5a'][i % 3], x, k.surface(x, z) - 0.3, z);
  }
  for (let i = 0; i < 6; i++)
    k.deco(
      0.9,
      0.12,
      0.6,
      i % 2 ? c : c2,
      3 * Math.sin(i * 2),
      k.surface(3 * Math.sin(i * 2), -7 - i * 1.6) + 0.05,
      -7 - i * 1.6,
      { ry: i, rx: 0.3 },
    );
});
/** The bones of a whale on the sand, its ribs a hall to run down. It lies along x, 15 m long. */
piece('Landmarks', 'ground', 'Whale bones', {}, k => {
  for (let i = 0; i < 9; i++) {
    const x = -3.4 + i * 1.15;
    const h = 3 * Math.sin(((i + 2) / 11.5) * Math.PI) + 0.6;
    const w = 1.7 * Math.sin(((i + 2) / 11.5) * Math.PI) + 0.4;
    const g = k.surface(x, 0);
    for (const s of both) {
      k.off(0.3, h * 0.72, 0.34, BONE[i % 3], x, g - 0.3, s * w);
      k.deco(0.28, h * 0.45, 0.3, BONE[(i + 1) % 3], x, g + h * 0.55, s * w * 0.82, { rx: -s * 0.65 });
    }
    k.deco(0.75, 0.42, 0.6, BONE[i % 3], x, g + h * 0.86, 0);
    k.deco(0.2, 0.5, 0.16, BONE[1], x, g + h * 0.86 + 0.36, 0);
  }
  for (let i = 0; i < 5; i++)
    k.deco(
      0.6,
      0.36 - i * 0.04,
      0.4,
      BONE[i % 3],
      7.2 + i * 0.7,
      k.surface(7.2 + i * 0.7, 0) + 0.5 - i * 0.1,
      0.1 * i,
      { ry: 0.1 * i },
    );
  k.deco(0.5, 0.2, 2.6, BONE[0], 10.8, k.surface(10.8, 0.5), 0.5, { ry: 0.2 });
  k.off(2.6, 1.5, 2.2, BONE[0], -5.6, -0.3, 0);
  k.off(2, 0.7, 1.4, BONE[1], -7.8, -0.2, 0);
  k.deco(1.4, 0.3, 1, BONE[2], -9.2, 0, 0);
  for (const s of both) {
    k.off(4, 0.4, 0.34, BONE[1], -7.4, -0.05, s * 1.45);
    k.deco(0.6, 0.5, 0.12, '#5c4c3a', -5.2, 0.5, s * 1.12);
  }
});
/**
 * A dig: the skeleton of a dinosaur half out of the ground, under an awning, with a grid of strings and the diggers'
 * things.
 */
piece('Landmarks', 'ground', 'Bone dig', { awning: colour('#e9dcb8') }, (k, { awning }) => {
  k.deco(11, 0.05, 7, '#c08a55', 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    k.deco(0.5, 0.3, 0.42, BONE[i % 3], -3.6 + i * 0.75, 0.05, 0.5 * Math.sin(i * 0.5));
    if (i > 1 && i < 7) {
      for (const s of both)
        k.deco(
          0.16,
          0.16,
          1.5 - Math.abs(i - 4) * 0.2,
          BONE[(i + 1) % 3],
          -3.6 + i * 0.75,
          0.08,
          0.5 * Math.sin(i * 0.5) + s * 0.9,
          { rx: -s * 0.2, ry: s * 0.25 },
        );
    }
  }
  k.off(1.6, 0.75, 1.1, BONE[0], -4.9, 0, -0.1);
  k.deco(1.1, 0.3, 0.9, BONE[1], -5.8, 0.02, -0.2);
  k.deco(0.3, 0.24, 0.08, '#5c4c3a', -4.8, 0.4, 0.47);
  for (let i = 0; i < 4; i++) k.deco(0.09, 0.2, 0.09, '#fff', -6.2 + i * 0.24, 0.24, 0.24);
  for (const [x, z, a] of [
    [-1.6, -1.7, 0.4],
    [1.4, -1.6, -0.5],
    [1.6, 1.9, 0.7],
  ])
    k.deco(1.5, 0.24, 0.26, BONE[2], x, 0.03, z, { ry: a });
  for (let x = -5; x <= 5; x += 2.5) k.deco(0.03, 0.03, 7, '#fff', x, 0.42, 0);
  for (let z = -3.2; z <= 3.3; z += 1.6) k.deco(11, 0.03, 0.03, '#fff', 0, 0.42, z);
  for (const x of [-5.3, 5.3]) {
    for (const z of [-3.4, 3.4]) k.off(0.18, 3, 0.18, C.wood, x, 0, z);
  }
  k.off(6, 0.12, 7.6, awning, 2.7, 2.9, 0);
  k.deco(6.1, 0.4, 0.06, '#c8662e', 2.7, 2.6, 3.8, { breeze: 0.3 });
  k.deco(6.1, 0.4, 0.06, '#c8662e', 2.7, 2.6, -3.8, { breeze: 0.3 });
  k.off(2.4, 0.85, 1, C.wood, 3.9, 0, -4.7);
  k.deco(0.9, 0.2, 0.4, BONE[0], 3.6, 0.85, -4.7);
  k.deco(0.6, 0.04, 0.45, '#fff', 4.5, 0.86, -4.6);
  k.crate(-3.4, -4.9, 1.2);
  k.off(1.6, 0.9, 1.3, '#a9743f', -1.2, 0, -5);
  k.off(2.6, 1.2, 1.8, '#b07a4a', -6.9, 0, 3.2);
  k.off(1.7, 0.7, 1.2, '#c08a55', -6.7, 1.2, 3.1);
});
/** A pole carved with an eagle, a bear and a frog. */
piece('Cover and props', 'ground', 'Totem pole', { seed: num(0, 0, 9, 1) }, (k, { seed }) => {
  const set = [
    ['#c8432e', '#2f7a6a'],
    ['#2f5f9c', '#e0a93c'],
    ['#3f7d4a', '#d8652e'],
  ];
  k.off(1.3, 5.4, 1.2, '#8a5a3a', 0, -0.4, 0);
  for (let i = 0; i < 3; i++) {
    const [a, b] = set[(i + seed) % 3];
    const y = 0.15 + i * 1.62;
    k.deco(1.44, 1.45, 1.34, i % 2 ? '#7a4e32' : '#96633f', 0, y, 0);
    for (const s of both) {
      k.deco(0.42, 0.36, 0.1, '#fff7e0', s * 0.34, y + 0.88, 0.7);
      k.deco(0.2, 0.2, 0.12, C.ink, s * 0.34, y + 0.94, 0.71);
      k.deco(0.4, 0.14, 0.14, a, s * 0.36, y + 1.24, 0.7, { rz: -s * 0.25 });
      k.deco(0.12, 0.8, 0.9, b, s * 0.76, y + 0.2, 0);
    }
    if (i === 1) {
      k.deco(0.9, 0.3, 0.12, a, 0, y + 0.3, 0.7);
      for (let t = -1.5; t < 2; t++) k.deco(0.14, 0.2, 0.14, '#fff', t * 0.22, y + 0.36, 0.71);
    } else {
      k.deco(0.34, 0.5, i ? 0.6 : 0.3, i ? '#f2c14a' : a, 0, y + 0.4, i ? 0.9 : 0.75);
    }
  }
  for (const s of both) {
    for (let i = 0; i < 3; i++)
      k.deco(0.85, 0.34, 0.16, set[(seed + 2) % 3][i % 2], s * (1.1 + i * 0.5), 4 + i * 0.22, -0.1, { rz: s * 0.3 });
  }
  k.off(0.9, 0.5, 0.9, '#96633f', 0, 5, 0);
});
/** A snow house, tall enough to stand in. Its way in is to the south. */
piece('Buildings', 'ground', 'Igloo', {}, k => {
  const S = ['#eef5fb', '#dce9f4', '#f8fcff'];
  const rows = [
    [3, 0],
    [2.95, 0.7],
    [2.75, 1.4],
    [2.35, 2.05],
  ];
  for (const [i, [r, y]] of rows.entries()) {
    const h = 0.72;
    const t = 0.6;
    const e = r * 0.6;
    const c = S[i % 3];
    for (const s of both) {
      if (s > 0 && i < 3) {
        const g = 0.75;
        const w = r - e / 2 - g;
        if (w > 0.1) {
          for (const q of both) k.off(w, h, t, c, q * (g + w / 2), y, r - t / 2);
        }
      } else {
        k.off(2 * r - e, h, t, c, 0, y, s * (r - t / 2));
      }
      k.off(t, h, 2 * r - e, c, s * (r - t / 2), y, 0);
      for (const q of both) k.off(e / 2 + 0.35, h, e / 2 + 0.35, S[(i + 1) % 3], s * (r - e / 2), y, q * (r - e / 2));
    }
  }
  k.off(4, 0.6, 4, S[2], 0, 2.75, 0);
  k.off(2.4, 0.4, 2.4, S[0], 0, 3.35, 0);
  for (const s of both) k.off(0.6, 2.1, 2, S[1], s * 1.05, 0, 3.7);
  k.off(2.7, 0.5, 2, S[2], 0, 2.1, 3.7);
  k.deco(4.6, 0.04, 4.6, '#cfe0ee', 0, 0, 0);
  k.off(1.5, 0.4, 1, '#b98d5a', -1.4, 0, -1.4);
  k.deco(1.5, 0.12, 0.9, '#f1ead8', -1.4, 0.4, -1.4);
  k.deco(0.5, 0.2, 0.5, '#ff9a3c', 1, 0.05, -0.8, { glow: true });
  k.lamps.push({ x: 0.6, y: 1.2, z: -0.4, i: 4 });
});
/**
 * A hot-air balloon that came down in the trees: its basket on its side, and the envelope draped over a frame of
 * branches to make a tent open at both ends.
 */
piece('Landmarks', 'ground', 'Balloon wreck', { c: colour('#ea4057'), c2: colour('#ffd23c') }, (k, { c, c2 }) => {
  for (let i = 0; i < 9; i++) {
    const x = -4 + i;
    const cc = i % 2 ? c2 : c;
    for (const s of both) {
      k.off(1.02, 1.7, 0.24, cc, x, 0, s * 2.9);
      k.off(1.02, 1.2, 0.3, cc, x, 1.6, s * 2.45);
      k.off(1.02, 0.3, 1.3, cc, x, 2.7, s * 1.9);
    }
    k.off(1.02, 0.3, 2.9, cc, x, 3 + 0.35 * Math.sin((i / 8) * Math.PI), 0);
  }
  for (let i = 0; i < 6; i++)
    k.deco(1.6, 0.16, 1.2, i % 2 ? c2 : c, 5.4 + i * 0.8, 0.05 + 0.1 * (i % 2), 1.6 * Math.sin(i * 1.4), {
      ry: i * 0.5,
    });
  k.off(1.5, 1.4, 1.5, '#b98d5a', -7, 0, 1.2);
  k.deco(1.56, 0.2, 1.56, '#8a5f3f', -7, 1.2, 1.2);
  k.deco(1.56, 0.16, 1.56, '#8a5f3f', -7, 0.5, 1.2);
  for (const s of both) k.deco(3, 0.05, 0.05, '#d9c08a', -5.6, 1.4 + s * 0.3, 1.2 + s * 0.6, { rz: 0.35, ry: s * 0.2 });
  k.off(0.5, 0.4, 0.5, IRON, -7, 1.4, 1.2);
  k.off(1.8, 0.4, 0.9, '#3f86c9', 1, 0, -1.6);
  k.crate(3, 1.5, 1.1);
});
/** A hunter's hide on legs among the trees, clad in branches, with slits on every side. */
piece('Buildings', 'ground', 'Hunting blind', { h: num(3.6, 2.5, 6) }, (k, { h }) => {
  for (const i of both) {
    for (const j of both) leg(k, i * 1.6, j * 1.6, h, 0.28, C.dark);
  }
  k.box(3.8, 0.25, 3.8, C.wood, 0, h - 0.25, 0);
  const slit: Opening[] = [[0, 2.2, 1.15, 1.65]];
  const c = '#6f7a45';
  k.wall('x', 0, -1.8, 3.8, 2.1, slit, c, h, 0.16, C.dark);
  k.wall(
    'x',
    0,
    1.8,
    3.8,
    2.1,
    [
      [-1, 1.2, 0, 2],
      [0.9, 1, 1.15, 1.65],
    ],
    c,
    h,
    0.16,
    C.dark,
  );
  for (const s of both) k.wall('z', s * 1.8, 0, 3.4, 2.1, slit, c, h, 0.16, C.dark);
  k.off(4.4, 0.2, 4.4, '#5f6a3a', 0, h + 2.1, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const x = 2 * Math.max(-1, Math.min(1, 1.3 * Math.cos(a)));
    const z = 2 * Math.max(-1, Math.min(1, 1.3 * Math.sin(a)));
    if (z > 1.6 && x < 0) continue;
    k.deco(0.7, 0.8, 0.5, ['#4f8f3f', '#5fa24a', '#3f7d3a'][i % 3], x, h + (i % 2 ? 0.1 : 1.85), z, {
      ry: a,
      breeze: 0.15,
    });
  }
  k.box(1.4, 0.2, 0.9, C.wood, -1, h - 0.2, 2.3);
  k.ladder(-1, 2.75, k.surface(-1, 3.1), h, 's');
  k.off(0.5, 0.5, 0.5, C.wood, 1.2, h, -1.2);
});
/**
 * A yellow submarine run aground, a hatch in its side to the south, another out of its tower. It lies along x, 13 m
 * long.
 */
piece('Landmarks', 'ground', 'Submarine', { c: colour('#ffc93c') }, (k, { c }) => {
  const c2 = '#e8a92c';
  const F = 0.4;
  k.box(9, 0.6, 2.6, c2, 0, F - 0.6, 0);
  k.wall(
    'x',
    0,
    1.6,
    9,
    2.2,
    [
      [-2.2, 1.4, 0, 2.05],
      [0.6, 0.8, 0.9, 1.6],
      [2.4, 0.8, 0.9, 1.6],
    ],
    c,
    F,
    0.3,
    '#e2483d',
  );
  k.wall(
    'x',
    0,
    -1.6,
    9,
    2.2,
    [
      [-2.4, 0.8, 0.9, 1.6],
      [0, 0.8, 0.9, 1.6],
      [2.4, 0.8, 0.9, 1.6],
    ],
    c,
    F,
    0.3,
    '#e2483d',
  );
  for (const s of both) {
    k.deco(8.8, 1.2, 0.3, c2, 0, F + 0.35, s * 1.82).y1 -= 0.7;
    k.off(1.4, 2, 2.6, c, s * 5.1, F - 0.1, 0);
    k.off(0.9, 1.3, 1.8, c2, s * 6.1, F + 0.2, 0);
  }
  k.slab([-4.5, -1.75, 4.5, 1.75], F + 2.45, c, [[0.3, -0.7, 1.7, 0.7]], 0.25);
  k.ladder(0.3, 0, F, F + 2.45, 'e', IRON);
  for (const [x, z, w, d] of [
    [1, -1.05, 2.7, 0.3],
    [1, 1.05, 2.7, 0.3],
    [2.2, 0, 0.3, 1.8],
  ])
    k.off(w, 1.2, d, c2, x, F + 2.45, z);
  k.off(0.2, 1.8, 0.2, IRON, 2.6, F + 2.45, 0);
  k.deco(0.6, 0.24, 0.24, IRON, 2.4, F + 4.2, 0);
  k.moving({ kind: 'wheel', x: 6.75, y: F + 0.85, z: 0, yaw: 0, r: 0.8 }, () => {
    for (let i = 0; i < 2; i++) k.deco(0.1, 1.8, 0.36, '#e2483d', 6.75, F - 0.05, 0, { rx: i * 1.57 + 0.4 });
  });
  for (const s of both) k.off(1.2, 0.16, 1.4, '#e2483d', 5.6, F + 0.9, s * 1.9);
  k.off(1.8, 0.85, 0.6, IRON, -3.4, F, -1.05);
  for (let i = 0; i < 4; i++)
    k.deco(0.18, 0.18, 0.05, ['#ff5a4a', '#7dffb2', '#ffd23c', '#7dd8ff'][i], -4 + i * 0.4, F + 0.62, -0.73, {
      glow: true,
    });
  k.off(0.5, 1.4, 0.5, '#c9785a', 3.6, F, -1);
  k.box(1.4, 0.3, 0.8, '#8a5f3f', -2.2, 0, 2.2);
  k.lamps.push({ x: -1, y: F + 1.9, z: 0, i: 4 });
});
/** A stump of a round stone tower with a stair wound up inside to what is left of its top. Its door is to the south. */
piece('Landmarks', 'ground', 'Broken tower', { h: num(7, 5, 10, 0.5) }, (k, { h }) => {
  const S = ['#9b988f', '#aaa69b', '#8b8983', '#b7b2a6'];
  const R = 3.6;
  const low = -1;
  k.wall('x', 0, R, 2 * R, 3, [[0, 1.7, 0, 2.3]], S[1], 0, 0.7, S[3]);
  for (const s of both) k.off(R - 0.85, 1, 0.7, S[1], (s * (R + 0.85)) / 2, low, R);
  k.off(2 * R, h - low, 0.7, S[0], 0, low, -R);
  k.off(0.7, h - low, 2 * R, S[1], -R, low, 0);
  k.off(0.7, h * 0.7 - low, 2 * R, S[1], R, low, 0);
  k.off(2 * R * 0.66, h - 3.2, 0.7, S[1], -R * 0.34, 3, R);
  k.off(1.4, h * 0.5 - 2, 0.7, S[2], R - 0.9, 3, R);
  for (const i of both) {
    for (const j of both) k.off(1.1, (i > 0 ? h * 0.62 : h + 0.5) - low, 1.1, S[2], i * R, low, j * R);
  }
  // Up three sides of it, then a floor along the west.
  const n = 5;
  const r = (h - 1) / 14;
  for (let i = 0; i < n; i++) {
    k.box(1.25, r * (i + 1), 1.05, S[i % 4], 2.55, 0, 1.6 - i * 0.95);
    k.box(
      1,
      r * (n + i + 1) - Math.max(0, r * (n + i + 1) - 1),
      1.25,
      S[(i + 1) % 4],
      1.5 - i * 0.92,
      Math.max(0, r * (n + i + 1) - 1),
      -2.6,
    );
    if (i < 4) k.box(1.25, 1, 1, S[(i + 2) % 4], -2.6, r * (2 * n + i + 1) - 1, -2.4 + i * 0.95 + 0.4);
  }
  k.box(1.6, 0.3, 3, C.wood, -2.45, h - 1.3, 2.1);
  k.box(5, 0.3, 1.6, C.wood, 0.4, h - 1.3, 2.4);
  k.railing(
    [-3.25, 1.6, 2.9, 3.25],
    h - 1,
    [
      ['n', -2.4, 1.6],
      ['s', 0, 6.2],
      ['w', 0, 2],
    ],
    0.6,
    C.dark,
  );
  for (let i = 0; i < 16; i++) {
    const a = Math.floor(i / 4);
    const u = 6 * (hash(i, 1, 177) - 0.5);
    const y = 0.3 + h * 0.6 * hash(i, 2, 177);
    const v = R + 0.37;
    if (a === 0 && y < 3) continue;
    const c = i % 3 ? S[i % 4] : MOSS[i % 2];
    if (a < 2) k.deco(0.8, 0.42, 0.06, c, u, y, a ? -v : v);
    else k.deco(0.06, 0.42, 0.8, c, a === 2 ? v : -v, y, u);
  }
  for (const [x, z, w, q] of [
    [4.8, 2.6, 1.4, 0.8],
    [4.9, -0.6, 1, 0.6],
    [3.2, 5, 1.1, 0.5],
    [5.9, 1, 0.8, 0.4],
  ]) {
    k.box(w, q + 1, w, S[1], x, k.surface(x, z) - 1, z);
    k.deco(w * 0.7, 0.1, w * 0.6, MOSS[0], x, k.surface(x, z) + q, z);
  }
});
/** A steel mast in lattice with ladders from one landing to the next, and a red light at its head. */
piece('Landmarks', 'ground', 'Radio mast', { n: num(3, 1, 4, 1) }, (k, { n }) => {
  const H = 7;
  const c = '#e2483d';
  const w2 = '#f4f1ea';
  for (let i = 0; i < n; i++) {
    const y = i * H;
    const r = 1.75;
    const cc = i % 2 ? w2 : c;
    for (const a of both) {
      for (const b of both) k.off(0.2, H, 0.2, cc, a * r, y, b * r);
    }
    for (let j = 0; j < 3; j++) {
      for (const s of both) {
        k.deco(3.5, 0.1, 0.1, cc, 0, y + ((j + 0.98) * H) / 3, s * r);
        k.deco(0.1, 0.1, 3.5, cc, s * r, y + ((j + 0.98) * H) / 3, 0);
        k.deco(4.1, 0.08, 0.08, cc, 0, y + ((j + 0.5) * H) / 3, s * r, { rz: j % 2 ? 0.58 : -0.58 });
        k.deco(0.08, 0.08, 4.1, cc, s * r, y + ((j + 0.5) * H) / 3, 0, { rx: j % 2 ? 0.58 : -0.58 });
      }
    }
    // Each landing leaves room for the ladder up from the one below, on alternate sides.
    const s = i % 2 ? -1 : 1;
    const top = y + H;
    k.slab([-1.9, -1.9, 1.9, 1.9], top, IRON, [[-0.6, s > 0 ? 0.6 : -1.9, 0.6, s > 0 ? 1.9 : -0.6]], 0.2);
    k.ladder(0, s * 0.6, y, top, s > 0 ? 's' : 'n', '#c3ccd6');
    k.railing([-1.9, -1.9, 1.9, 1.9], top, [], 0.8, cc, 0.1);
  }
  const y = n * H;
  k.off(0.24, 6, 0.24, c, 1.5, y, -1.5);
  for (let i = 0; i < 4; i++) k.deco(1.3 - i * 0.22, 0.08, 0.08, w2, 1.5, y + 2.6 + i * 0.8, -1.5);
  k.deco(0.42, 0.42, 0.42, '#ff4a3c', 1.5, y + 6, -1.5, { glow: true });
  k.deco(0.1, 1.3, 1.3, '#dbe2ea', -1.95, y + 0.9, 1, { rz: 0.2 });
  k.off(1.6, 1.8, 1.1, '#7d8a6a', 3.2, 0, -0.6);
  k.deco(0.5, 0.3, 0.06, '#ffcf3f', 3.2, 1.2, 0);
  k.lamps.push({ x: 1.5, y: y + 6, z: -1.5, i: 4, night: true });
});
/** A hut of stones with a roof of turf, where a hermit lived. Its door is to the south. */
piece('Buildings', 'ground', 'Turf hut', {}, k => {
  k.house(0, 0, 6, 5, { r: 'none', c: '#9b988f', n: [win(1, 1)], s: [[-0.9, 1.5, 0, 2.2]], e: [win(0, 1)], w: [] });
  for (let i = 0; i < 4; i++) {
    k.off(7 - i * 0.2, 0.55, 6.2 - i * 1.5, ['#7fae4e', '#6f9a45', '#8fbe58', '#7fae4e'][i], 0, 2.95 + i * 0.45, 0);
  }
  for (let i = 0; i < 14; i++)
    k.deco(
      0.14,
      0.4,
      0.14,
      i % 3 ? '#9ccf5f' : ['#ff8fb8', '#ffcf3f', '#fff'][((i % 9) / 3) | 0],
      6 * (hash(i, 1, 179) - 0.5),
      3.4 + 1.1 * (1 - Math.abs(hash(i, 2, 179) - 0.5) * 2),
      5 * (hash(i, 2, 179) - 0.5),
      { breeze: 0.4 },
    );
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    const u = hash(i, 3, 179) - 0.5;
    const y = 0.1 + 2.2 * hash(i, 4, 179);
    if (i % 4 < 2) k.deco(0.07, 0.4, 0.8, ROCK[i % 4], s * 3.02, y, u * 4);
    else if (s < 0 || Math.abs(u * 5 + 0.9) > 1.3)
      k.deco(0.8, 0.4, 0.07, i % 5 ? ROCK[i % 4] : MOSS[0], u * 5, y, s * 2.52);
  }
  k.off(1.1, 4.6, 1, '#8b8983', -3.1, 0, 0.8);
  k.deco(0.4, 0.1, 0.4, C.ink, -3.1, 4.6, 0.8, { emit: 'smoke' });
  k.off(1.8, 0.45, 0.9, '#8a5f3f', 1.6, 0, 1.4);
  k.deco(1.7, 0.12, 0.8, '#c8432e', 1.6, 0.45, 1.4);
  k.off(1.6, 1, 0.7, '#8a5f3f', 3.9, 0, 1.6);
  k.deco(1.5, 0.3, 0.6, '#d9b07a', 3.9, 1, 1.6);
  k.lamps.push({ x: 0, y: 2, z: 0, i: 3.4 });
});
/** A red telephone box, or a blue one, somewhere no telephone should be. */
piece('Cover and props', 'ground', 'Phone box', { c: colour('#d8432e') }, (k, { c }) => {
  k.off(1.3, 0.2, 1.3, '#9ba0a8', 0, 0, 0);
  for (const i of both) {
    for (const j of both) k.off(0.16, 2.3, 0.16, c, i * 0.52, 0.2, j * 0.52);
  }
  k.off(0.05, 2.2, 0.9, '#a9dcec', -0.55, 0.2, 0, { see: true });
  k.off(0.05, 2.2, 0.9, '#a9dcec', 0.55, 0.2, 0, { see: true });
  k.off(0.9, 2.2, 0.06, c, 0, 0.2, -0.55);
  for (const y of [0.8, 1.4, 2]) {
    for (const s of both) k.deco(0.08, 0.07, 0.92, c, s * 0.56, y, 0);
  }
  k.off(1.3, 0.35, 1.3, c, 0, 2.5, 0);
  k.deco(1, 0.2, 0.06, '#fff7e0', 0, 2.56, 0.66, { glow: true });
  k.off(0.9, 0.2, 0.9, c, 0, 2.85, 0);
  k.deco(0.4, 0.6, 0.2, C.ink, 0, 1.1, -0.42);
  k.lamps.push({ x: 0, y: 2.2, z: 0.4, i: 3, night: true });
});
