// A town in one tree: a hall in its trunk, a deck round it with huts out on its props, and a nest over the leaves.
import { type Kit } from '../../../../engine/kit.ts';
import { both, link } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import { pendant } from '../supports.ts';
import { hut, THATCH, WOOD } from './huts.ts';
import { hash, lerp, sculpt, smooth, table, TAU } from './sculpt.ts';

const BARK = ['#9a7b5c', '#8a6c50', '#a88968'];
const LEAF = ['#4f9a45', '#5fae4f', '#438a40', '#73bd55'];
const ROPE = '#e0c78c';
/** Its floors: the town, the lookout in the first boughs and the nest over the top. */
const TOWN = 8;
const BOUGH = 14.5;
const NEST = 22;
const widths = table([
  [0, 7.4],
  [4, 5.9],
  [8, 5.2],
  [14, 3],
  [18, 2.7],
  [22, 2.6],
]);

function trunk(k: Kit) {
  sculpt(k, [-14, 0, -14, 14, NEST - 0.5, 14], [1, 0.5, 1], (x, y, z) => {
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const root = Math.max(0, Math.cos(a * 5 + 0.6)) ** 2 * 6 * (1 - smooth(0, 6, y)) ** 1.6;
    const out = widths(y)[0] + root + 0.5 * Math.sin(a * 9 + y * 0.35);
    if (r > out) return '';
    // The hall at the bottom, with a way in from the west, the east and the south.
    if (y < 5.5 && r < 4.6) return '';
    if (y < 3 && ((Math.abs(z) < 1.5 && y < 3) || (Math.abs(x) < 1.5 && z > 0))) return '';
    // A room up on the town's floor, open to the north and the south.
    if (y > TOWN && y < TOWN + 3 && (r < 3.6 || Math.abs(x) < 1.1)) return '';
    // The ladder between them.
    if (y < TOWN + 0.5 && Math.abs(x + 2.5) < 1 && Math.abs(z) < 1) return '';
    return BARK[Math.floor((a / TAU + 1) * 18 + y * 0.12) % 3];
  });
}

/** Leaves in great flat heaps, clear of the nest and of everyone's heads below. */
function crown(k: Kit) {
  for (let i = 0; i < 26; i++) {
    const ring = i < 9 ? 0 : 1;
    const a = ring ? ((i - 9) / 17) * TAU : (i / 9) * TAU + 0.3;
    const r = ring ? 15 + 3 * hash(i, 1, 61) : 9;
    const y = ring ? 14.6 + 2.6 * hash(i, 2, 61) : 18.2 + 1.2 * hash(i, 2, 61);
    const s = ring ? 7.5 + 2.5 * hash(i, 3, 61) : 8;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    k.off(s, 2.1, s * 0.86, LEAF[i % 4], x, y, z);
    k.off(s * 0.7, 1.1, s * 0.62, LEAF[(i + 3) % 4], x + 0.4, y + 2.1, z - 0.3);
    if (i % 2) k.deco(s * 0.6, 0.9, s * 0.6, LEAF[(i + 1) % 4], x, y - 0.8, z);
    if (ring) {
      // Hang moss from the actual underside of this branch's leaves.
      const l = 1.5 + 3 * hash(i, 9, 61);
      k.deco(0.35, l, 0.35, LEAF[i % 4], x + s * 0.28, y - l, z - s * 0.18, { breeze: [0.4, 0] });
      link(
        k,
        [Math.cos(a) * 3, 12.5, Math.sin(a) * 3],
        [Math.cos(a) * (r - 2), y + 0.4, Math.sin(a) * (r - 2)],
        0.8,
        0.8,
        BARK[i % 3],
      );
    }
  }
}

/** Roots it has let down from its boughs to stand on. */
function props(k: Kit) {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.4 * hash(i, 4, 61);
    const r = 13 + 5 * hash(i, 5, 61);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (keep(x, z)) continue;
    const g = k.surface(x, z) - 0.5;
    const w = 0.5 + 0.5 * hash(i, 6, 61);
    k.off(w, 15 - g, w, BARK[i % 3], x, g, z);
    k.deco(w * 2, 0.8, w * 2, BARK[(i + 1) % 3], x, g + 0.4, z, { ry: i });
  }
}
/** Where people go by: the stair, the ropes and the huts. */
const keep = (x: number, z: number) =>
  (x < -9 && z > 6) ||
  (Math.abs(z) < 3 && Math.abs(x) > 9) ||
  (Math.abs(x) < 3 && Math.abs(z) > 9) ||
  (x > 15 && Math.abs(z) < 7) ||
  (z < -15 && x > -7) ||
  (x > 15 && z < 0);

/** From one deck to another of the same height, along one axis. */
function rope(k: Kit, x: boolean, from: number, to: number, across: number) {
  const n = Math.round((to - from) / 0.6);
  const height = (u: number) => TOWN - 2.4 * u * (1 - u);
  const at = (u: number, y: number, v: number) => (x ? ([u, y, v] as const) : ([v, y, u] as const));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const y = height(u);
    const [px, py, pz] = at(lerp(from, to, u), y - 0.18, across);
    const l = (to - from) / n - 0.03;
    k.box(x ? l : 1.9, 0.18, x ? 1.9 : l, WOOD[i % 3], px, py, pz);
  }
  // Both the handrail and the rope carrying the slats meet each upright at the same station.
  for (const s of both) {
    const point = (i: number, dy: number) => at(lerp(from, to, i / n), height(i / n) + dy, across + s * 0.9);
    for (let i = 0; i <= n; i++) {
      if (i < n && i % 4) continue;
      k.deco(0.085, 1.18, 0.085, ROPE, ...point(i, -0.18));
      if (i === n) break;
      const j = Math.min(i + 4, n);
      link(k, point(i, -0.14), point(j, -0.14), 0.12, 0.12, ROPE);
      link(k, point(i, 0.96), point(j, 0.96), 0.08, 0.08, ROPE);
    }
  }
}

/** A deck out on props with a hut on it. */
function perch(k: Kit, x: number, z: number, gaps: ['n' | 'e' | 's' | 'w', number, number][], c: string) {
  const R = 4.6;
  k.box(R * 2, 0.4, R * 2, WOOD[2], x, TOWN - 0.4, z);
  for (const i of both) {
    for (const j of both) {
      const [px, pz] = [x + i * 3.4, z + j * 3.4];
      const g = k.surface(px, pz) - 0.5;
      k.off(0.8, TOWN - 0.4 - g, 0.8, BARK[(i + j + 2) % 3], px, g, pz);
    }
  }
  k.railing([x - R, z - R, x + R, z + R], TOWN, gaps, 0.8, WOOD[1]);
  hut(k, x, TOWN, z, {
    w: 5.6,
    d: 5.6,
    c: WOOD[0],
    walls: Object.fromEntries(
      (['n', 'e', 's', 'w'] as const).map(s => [s, gaps.some(g => g[0] === s) ? 'none' : 'low']),
    ),
  });
  k.deco(3, 0.04, 3, c, x, TOWN, z);
  k.off(1, 0.8, 1, c, x - 2, TOWN, z + 2);
  k.lamp(x, TOWN + 2.5, z, 5);
}

/** The banyan and everything in it: 50 metres across, with its stair up from the west on its south side. */
piece('Landmarks', 'ground', 'Banyan town', {}, k => {
  trunk(k);
  crown(k);
  props(k);
  // The hall's floor, and somewhere to sit round the ladder.
  k.off(3.4, 0.7, 0.9, WOOD[2], 1.8, 0, -3);
  k.off(0.9, 0.7, 2.4, WOOD[2], 3.4, 0, 2.6);
  k.ladder(-2.5, -1, 0, TOWN, 's', ROPE);
  pendant(k, 1, 4.6, 0, 8, 5.5);
  // The town's deck.
  const R = 11;
  k.slab([-R, -R, R, R], TOWN, WOOD[2], [[-3.5, -1, -1.5, 0.2]], 0.5);
  for (let i = -5; i <= 5; i++) k.deco(R * 2, 0.02, 0.1, WOOD[1], 0, TOWN, i * 2);
  for (let i = 0; i < 12; i++) k.deco(0.1, 0.02, 1.9, WOOD[1], (hash(i, 11, 61) - 0.5) * 20, TOWN, (i - 5.5) * 1.99);
  k.railing(
    [-R, -R, R, R],
    TOWN,
    [
      ['w', 8.5, 3],
      ['e', 0, 2.2],
      ['n', 0, 2.2],
    ],
    0.9,
    WOOD[1],
  );
  k.stairs(-R - 9.6, 0, 8.5, 3, 16, 'e', WOOD[0]);
  for (const i of both) for (const j of both) k.off(0.9, TOWN - 0.5, 0.9, BARK[1], i * 9.6, 0, j * 9.6);
  // Stalls and crates on it, for cover.
  k.crate(8.5, -8, 1.2, TOWN);
  k.crate(8.4, -6.6, 0.9, TOWN);
  k.off(3.4, 1, 1, '#2f9fb8', -8, TOWN, -7.6);
  k.deco(3.8, 0.14, 1.8, THATCH[0], -8, TOWN + 2.3, -7.6);
  for (const s of both) k.off(0.14, 1.4, 0.14, WOOD[1], -8 + s * 1.7, TOWN + 1, -7.6);
  k.off(1, 1.1, 2.6, WOOD[0], 8.6, TOWN, 6);
  // Out along the props and round again.
  rope(k, true, R, 18.4, 0);
  rope(k, false, -18.4, -R, 0);
  rope(k, false, -18.4, -4.6, 23);
  rope(k, true, 4.6, 18.4, -23);
  perch(
    k,
    23,
    0,
    [
      ['w', 0, 2.2],
      ['n', 0, 2.2],
    ],
    '#e4573d',
  );
  perch(
    k,
    0,
    -23,
    [
      ['s', 0, 2.2],
      ['e', 0, 2.2],
    ],
    '#8b5fbf',
  );
  perch(
    k,
    23,
    -23,
    [
      ['s', 0, 2.2],
      ['w', 0, 2.2],
      ['e', 0, 1.8],
    ],
    '#f2c14a',
  );
  // Down again from the furthest of them.
  k.ladder(27.6, -23, Math.min(TOWN - 1, k.surface(28.1, -23)), TOWN, 'e', ROPE);
  // The lookout, and the nest.
  k.slab([-6, -6, 6, 6], BOUGH, WOOD[2], [], 0.4);
  k.off(3.6, 5, 3.6, BARK[0], 0, BOUGH, 0);
  k.off(1.8, 5, 6.2, BARK[0], 0, BOUGH, 0);
  k.railing([-6, -6, 6, 6], BOUGH, [['s', 4.4, 1.4]], 0.8, WOOD[1]);
  k.ladder(4.4, 6, TOWN, BOUGH, 's', ROPE);
  k.slab([-3.6, -3.6, 3.6, 3.6], NEST, WOOD[2], [], 0.5);
  k.railing([-3.6, -3.6, 3.6, 3.6], NEST, [['s', 0, 1.4]], 0.9, THATCH[1], 0.5);
  k.ladder(0, 3.6, BOUGH, NEST, 's', ROPE);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    if (Math.abs(a - Math.PI / 2) < 0.45) continue; // The ladder through the edge of the nest.
    k.deco(2.2, 0.4, 0.4, THATCH[i % 4], Math.cos(a) * 3.8, NEST - 0.4 + 0.3 * (i % 3), Math.sin(a) * 3.8, {
      ry: -a + 1.3,
    });
  }
  // Paper lanterns all through it.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2;
    const r = i % 2 ? 10.4 : 7.6;
    const y = i % 2 ? TOWN + 2.8 : BOUGH - 1.2;
    k.deco(0.5, 0.62, 0.5, ['#ff9d6b', '#ffd977', '#ff7fa8', '#8fe0d0'][i % 4], Math.cos(a) * r, y, Math.sin(a) * r, {
      glow: true,
      breeze: 0.1,
    });
    k.deco(0.04, 19.5 - (y + 0.6), 0.04, ROPE, Math.cos(a) * r, y + 0.6, Math.sin(a) * r);
    if (i % 3 === 0) k.lamps.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, i: 6, night: true });
  }
});
