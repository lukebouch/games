// What stands or hangs clear of the ground: a house on stilts, plank walks and rope bridges in the trees.
import { C, door, hash, type Kit, type Rect, type Side, win } from '../../../../engine/kit.ts';
import { barrel, both, link } from '../../../../engine/pieces/parts.ts';
import { choice, colour, num, points } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { bands } from '../supports.ts';
import { leg, TAU, WEATHER } from './wood.ts';

/** A floor of old boards. */
function boards(k: Kit, a: Rect) {
  k.slab(a, 0, WEATHER[0], [], 0.25);
  // Keep a rim between the seams of the porch and the boards overhanging the walk beside it.
  for (let x = a[0] + 0.6; x < a[2]; x += 1.2)
    k.deco(0.05, 0.03, a[3] - a[1] - 0.5, WEATHER[1], x, 0, (a[1] + a[3]) / 2);
}

function dryingFish(k: Kit) {
  for (let i = 0; i < 5; i++) {
    k.deco(0.3, 0.66, 0.06, i % 2 ? '#8fb0c4' : '#c9d6de', 2.4 + i * 0.4, 1.2, -4.3);
    k.deco(0.2, 0.18, 0.04, '#8fb0c4', 2.4 + i * 0.4, 1.06, -4.3, { rz: 0.78 });
  }
  k.deco(2.2, 0.07, 0.07, WEATHER[1], 3.2, 1.85, -4.3);
  for (const x of [2.1, 4.3]) k.off(0.12, 2, 0.12, WEATHER[1], x, 0, -4.3);
  k.off(1.6, 0.9, 0.8, WEATHER[2], 3.2, 0, -1.4);
  k.deco(0.7, 0.12, 0.25, '#e8806a', 3, 0.9, -1.4);
}

function stores(k: Kit) {
  barrel(k, 3.6, -3.6, 0);
  barrel(k, 2.7, -3.7, 0);
  k.crate(3.5, -1.4, 1.1, 0);
  k.deco(0.5, 0.5, 0.12, '#ff7a3c', -1.2, 1.5, 1.3);
}

function somebodysHome(k: Kit) {
  k.off(1.7, 0.5, 0.8, '#4f7f9c', 3.2, 0, -3.6);
  k.off(0.9, 0.5, 0.9, C.wood, 3.4, 0, -1.5);
  k.deco(0.3, 0.3, 0.3, '#7fb84a', 3.4, 0.5, -1.5);
}

function hutWalls(k: Kit, paint: string) {
  k.wall('x', -1.2, 1.1, 6, 2.7, [[-1.5, 1.5, 0, 2.2], win(1.2, 1.2)], paint, 0, 0.3);
  k.wall('x', -1.2, -4.1, 6, 2.7, [win(-1.2, 1.2), win(1.2, 1.2)], paint, 0, 0.3);
  for (const side of both) {
    const openings = side < 0 ? [win(0, 1.4)] : [door(0.6, 1.5, 2.2)];
    const x = side < 0 ? -4.05 : 1.65;
    k.wall('z', x, -1.5, 4.9, 2.7, openings, paint, 0, 0.3);
    const plank = bands(k, 'z', x + side * 0.16, 0, -1.5, 5.2, openings);
    for (let y = 0.4; y < 2.6; y += 0.45) plank(y, 0.05, 0.03, '#8f5642');
  }
}

function hutRoof(k: Kit, roof: string) {
  for (let i = 0; i < 4; i++) k.off(7, 0.42, 6.6 - i * 1.6, i % 2 ? '#54727e' : roof, -1.2, 2.7 + i * 0.4, -1.5);
  k.off(6.6, 0.16, 2.6, roof, -1.2, 2.45, 2.5);
  for (const x of [-4.2, -1.2, 1.8]) k.off(0.18, 2.45, 0.18, WEATHER[1], x, 0, 3.6);
}

function hutLadder(k: Kit, ladder: 's' | 'e' | 'none') {
  if (ladder === 'none') return;

  const east = ladder === 'e';
  const x = east ? 4.5 : 3;
  const z = east ? 2 : 4.5;
  const foot = k.surface(east ? x + 0.4 : x, east ? z : z + 0.4);
  if (foot < 0) k.ladder(x, z, foot, 0, ladder, WEATHER[2]);
}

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
  (k, { c: paint, roof, look, ladder }) => {
    boards(k, [-4.5, -4.5, 4.5, 4.5]);
    for (const x of [-4.2, 0, 4.2]) {
      for (const z of [-4.2, 0, 4.2]) leg(k, x, z, -0.2, 0.34);
    }
    hutWalls(k, paint);
    hutRoof(k, roof);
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
    hutLadder(k, ladder);
    if (look === 'fish') {
      dryingFish(k);
    } else if (look === 'store') {
      stores(k);
    } else {
      somebodysHome(k);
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
    // Drape the cloth over the rail, clear of the steps. Only its loose end catches the wind.
    k.deco(2.4, 0.06, 0.22, '#b7c9b0', -2, 0.8, 4.45);
    k.deco(2.4, 1, 0.05, '#b7c9b0', -2, -0.2, 4.535, { breeze: [0.3, 0] });
  },
);

/** A stretch of the walk, `way` along x or z from `from`, `across` where it is the other way. */
type Stretch = { along: boolean; way: number; from: number; long: number; mid: number; across: number };

function planks(k: Kit, { along, way, from, long, across }: Stretch, w: number, i: number) {
  // Leave space for the uneven ends of the crossing planks, including the skew of the board against them.
  const room = long - 2 * 0.28;
  if (room <= 0) return;
  const count = Math.max(1, Math.round((room + 0.12) / 0.62));
  const step = (room + 0.12) / count;
  const width = step - 0.12;
  for (let n = 0; n < count; n++) {
    const at = from + way * (0.28 + width / 2 + n * step);
    const over = w + 0.14 + 0.2 * hash(n, i, 171);
    if (along)
      k.deco(width, 0.05, over, WEATHER[n % 4], at, -0.02, across + 0.08 * (hash(n, i, 172) - 0.5), {
        ry: 0.05 * (hash(n, i, 173) - 0.5),
      });
    else k.deco(over, 0.05, width, WEATHER[n % 4], across, -0.02, at);
  }
}

function walkPosts(k: Kit, { along, long, mid, across }: Stretch, w: number, rail: 'both' | 'one' | 'none') {
  // Place a pair of piles near each end. Span the rail between the posts, even on a short jetty.
  const span = long < 1.8 ? 0 : long - 0.8;
  const gaps = Math.ceil(span / 3.2);
  for (const side of both) {
    const high = span > 0 && (rail === 'both' || (rail === 'one' && side < 0));
    const edge = across + side * (w / 2 - 0.1);
    for (let n = 0; n <= gaps; n++) {
      const at = gaps ? mid + span * (n / gaps - 0.5) : mid;
      leg(k, along ? at : edge, along ? edge : at, high ? 0.9 : 0.12, 0.2);
    }
    if (!high) continue;
    if (along) k.deco(span, 0.08, 0.08, WEATHER[2], mid, 0.82, edge);
    else k.deco(0.08, 0.08, span, WEATHER[2], edge, 0.82, mid);
  }
}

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
      const way = Math.sign(along ? bx - ax : bz - az);
      const start = along ? ax : az;
      // The incoming run owns the square at the turn. Begin the next one at its edge.
      const inset = i > 1 ? w / 2 : 0;
      const long = Math.abs(along ? bx - ax : bz - az) + (i < keys.length - 1 ? w / 2 : 0) - inset;
      if (long <= 0) continue;
      const from = start + way * inset;
      const across = along ? az : ax;
      const mid = from + (way * long) / 2;
      const stretch: Stretch = { along, way, from, long, mid, across };
      if (along) k.box(long, 0.25, w, WEATHER[0], mid, -0.25, across);
      else k.box(w, 0.25, long, WEATHER[0], across, -0.25, mid);
      planks(k, stretch, w, i);
      walkPosts(k, stretch, w, rail);
    }
  },
);

const DECK = 4.3;

function treeLadder(k: Kit, x: number, z: number, free: Side) {
  const OFF = 2.9;
  const [topX, topZ] = {
    s: [x + OFF, z + DECK],
    n: [x + OFF, z - DECK],
    e: [x + DECK, z + OFF],
    w: [x - DECK, z + OFF],
  }[free];
  const STEP = 0.45;
  const [footX, footZ] = {
    s: [topX, topZ + STEP],
    n: [topX, topZ - STEP],
    e: [topX + STEP, topZ],
    w: [topX - STEP, topZ],
  }[free];
  const foot = k.surface(footX, footZ);
  if (foot < 0) k.ladder(topX, topZ, foot, 0, free);
}

/** A rope bridge from one deck to the next. Its boards sag towards the middle, by less than a step. */
function ropeBridge(k: Kit, n: number, long: number, middle: number, along: boolean, across: number) {
  const sag = (u: number) => -0.9 * 4 * u * (1 - u) * Math.min(1, long / 14);
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) / n;
    const y = sag(u);
    const at = middle - long / 2 + u * long;
    const colour = WEATHER[j % 4];
    if (along) k.box(long / n - 0.03, 0.16, 1.5, colour, at, y - 0.16, across);
    else k.box(1.5, 0.16, long / n - 0.03, colour, across, y - 0.16, at);
  }
  // The ropes run continuously from deck to deck, above and under the planks.
  for (const side of both) {
    const point = (j: number, h: number) => {
      const u = j / n;
      const a = middle + (u - 0.5) * long;
      const b = across + side * 0.72;
      return [along ? a : b, sag(u) + h, along ? b : a] as const;
    };
    link(k, point(n, -0.15), point(n, 1), 0.07, 0.07, '#d9c08a');
    for (let j = 0; j < n; j += 2) {
      const end = Math.min(n, j + 2);
      link(k, point(j, -0.15), point(j, 1), 0.07, 0.07, '#d9c08a');
      link(k, point(j, 0.98), point(end, 0.98), 0.07, 0.07, '#d9c08a');
      link(k, point(j, -0.14), point(end, -0.14), 0.14, 0.14, WEATHER[1]);
    }
  }
}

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
      const way = Math.sign(along ? x - px : z - pz);
      const side: Side = along ? (way > 0 ? 'e' : 'w') : way > 0 ? 's' : 'n';
      const back: Side = { e: 'w', w: 'e', n: 's', s: 'n' }[side] as Side;
      if (p.to.has(side)) return;
      p.to.add(side);
      t.to.add(back);
      const long = Math.abs(along ? x - px : z - pz) - 2 * DECK;
      const middle = along ? (x + px) / 2 : (z + pz) / 2;
      const across = along ? z : x;
      const n = Math.round(long / 0.8);
      ropeBridge(k, n, long, middle, along, across);
    });
    for (const { x, z, to } of trees.values()) {
      k.box(DECK * 2, 0.3, DECK * 2, C.wood, x, -0.3, z);
      const down = ladders.find(l => l[0] === x && l[1] === z);
      const free = (['s', 'n', 'e', 'w'] as const).find(s => !to.has(s))!;
      k.railing(
        [x - DECK, z - DECK, x + DECK, z + DECK],
        0,
        [
          ...[...to].map((s): [Side, number, number] => [s, 0, 1.6]),
          ...(down ? [[free, 2.9, 1.4] as [Side, number, number]] : []),
        ],
        0.8,
        C.dark,
      );
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * TAU;
        const far = 3.5;
        k.deco(0.22, 2.6, 0.22, C.dark, x + far * Math.cos(angle), -2.6, z + far * Math.sin(angle), {
          ry: -angle,
          rz: -0.6,
        });
      }
      if (down) {
        treeLadder(k, x, z, free);
      }
      k.off(1, 1, 1, C.wood, x - 3.6, 0, z - 3.6);
      k.lamps.push({ x: x + 3.4, y: 1.5, z: z - 3.4, i: 3, night: true });
      k.deco(0.3, 0.36, 0.3, '#ffe2a0', x + 3.6, 1.2, z - 3.6, { glow: true });
      k.off(0.12, 1.2, 0.12, C.dark, x + 3.6, 0, z - 3.6);
    }
  },
);
