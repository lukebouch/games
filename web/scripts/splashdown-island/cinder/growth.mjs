// What grows on Cinder Peak and lies about on it, where people come down, and what there is to find.
import { groundAt, overlaps } from '../../../engine/world.ts';
import { buildLevel } from '../../../games/splashdown/level.ts';
import { bareGround, fitsPlinth } from '../bare.ts';
import { clamp, fbm, hash } from '../sums.mjs';
import { baseOf, bedIn } from '../props.mjs';
import { inLane } from '../lanes.ts';
import { CHESTS, SECRETS, SUNKEN } from './hoard.mjs';
import { TUBE } from './sites.mjs';
import { CRATER, D, SEA, W, cellOf, cells, farmed } from './land.mjs';

const r2 = n => Math.round(n * 100) / 100;
const HILL = [-8, 0];

/** What comes up where: how likely each is, what it is, how much room it wants, and what it is set to. */
const some = (list, r) => list[Math.floor(r * list.length) % list.length];
const TREES = {
  jungle: [
    [30, 'tree-fern', 1.6, r => ({ h: r2(3.5 + 4 * r(1)), seed: Math.floor(r(2) * 99) })],
    [22, 'tree', 2.2, r => ({ k: r2(1.1 + 0.9 * r(1)) })],
    [16, 'thicket', 1.8, r => ({ look: 'laurel', w: r2(2.4 + 2 * r(1)), seed: Math.floor(r(2) * 99) })],
    [20, 'bracken', 1.1, r => ({ k: r2(0.9 + 0.6 * r(1)), seed: Math.floor(r(2) * 99) })],
    [5, 'tall-stalks', 2.4, r => ({ look: 'bamboo', w: 4, d: 3, seed: Math.floor(r(2) * 99) })],
    [3, 'boulder', 1.5, r => ({ look: 'mossy', n: r2(0.8 + 0.7 * r(1)) })],
    [3, 'stump', 1, () => undefined],
    [
      4,
      'giant-mushrooms',
      3,
      r => ({ c: some(['red', 'gold', 'blue'], r(1)), h: r2(3 + 2 * r(2)), seed: Math.floor(r(3) * 99) }),
    ],
  ],
  meadow: [
    [26, 'tree', 2.2, r => ({ k: r2(1 + 0.7 * r(1)) })],
    [20, 'thicket', 1.8, r => ({ look: 'hazel', w: r2(2.2 + 2 * r(1)), seed: Math.floor(r(2) * 99) })],
    [
      14,
      'flower-meadow',
      4.5,
      r => ({ w: 8, d: 7, mix: some(['alp', 'arnica', 'alpenrose'], r(1)), seed: Math.floor(r(2) * 99) }),
    ],
    [14, 'bracken', 1.1, r => ({ k: r2(0.8 + 0.5 * r(1)), seed: Math.floor(r(2) * 99) })],
    [10, 'tree-fern', 1.6, r => ({ h: r2(3 + 2.5 * r(1)), seed: Math.floor(r(2) * 99) })],
    [7, 'boulder', 1.5, r => ({ look: 'mossy', n: r2(0.8 + 0.8 * r(1)) })],
  ],
  dry: [
    [
      24,
      'thicket',
      1.8,
      r => ({ look: some(['juniper', 'sage'], r(3)), w: r2(2 + 2 * r(1)), seed: Math.floor(r(2) * 99) }),
    ],
    [16, 'charred-tree', 1.5, r => ({ h: r2(4 + 4 * r(1)), seed: Math.floor(r(2) * 99) })],
    [13, 'obsidian-shards', 2, r => ({ h: r2(1.6 + 2.6 * r(1)), seed: Math.floor(r(2) * 99) })],
    [16, 'sagebrush', 1, r => ({ k: r2(0.8 + 0.6 * r(1)) })],
    [12, 'basalt-boulder', 1.8, r => ({ n: r2(0.8 + 0.8 * r(1)), seed: Math.floor(r(2) * 99) })],
    [6, 'dwarf-pine', 1.6, r => ({ k: r2(1 + 0.5 * r(1)) })],
  ],
  ash: [
    [30, 'obsidian-shards', 2.2, r => ({ h: r2(2 + 4 * r(1)), seed: Math.floor(r(2) * 99) })],
    [20, 'charred-tree', 1.5, r => ({ h: r2(3.5 + 3 * r(1)), seed: Math.floor(r(2) * 99) })],
    [22, 'basalt-boulder', 1.8, r => ({ n: r2(0.8 + 1 * r(1)), seed: Math.floor(r(2) * 99) })],
    [10, 'fumarole', 2.4, r => ({ seed: Math.floor(r(2) * 99) })],
    [8, 'glowing-crack', 3.4, r => ({ l: Math.round(5 + 4 * r(1)), seed: Math.floor(r(2) * 99) })],
  ],
  dune: [
    [44, 'coconut-palm', 1.6, r => ({ h: r2(5 + 4 * r(1)) })],
    [22, 'tall-stalks', 1.8, r => ({ look: 'reeds', w: 3, d: 2, seed: Math.floor(r(2) * 99) })],
    [16, 'thicket', 1.8, r => ({ look: 'sea', w: r2(2 + 2 * r(1)), seed: Math.floor(r(2) * 99) })],
    [8, 'basalt-boulder', 1.6, r => ({ n: r2(0.6 + 0.7 * r(1)), seed: Math.floor(r(2) * 99) })],
  ],
  sand: [
    [22, 'coconut-palm', 1.6, r => ({ h: r2(5 + 3 * r(1)) })],
    [10, 'basalt-boulder', 1.6, r => ({ n: r2(0.6 + 0.7 * r(1)), seed: Math.floor(r(2) * 99) })],
    [8, 'lobster-pots', 1.3, () => undefined],
  ],
  farm: [
    [18, 'tall-stalks', 2, r => ({ look: some(['bamboo', 'straw'], r(1)), w: 3, d: 2, seed: Math.floor(r(2) * 99) })],
    [14, 'vegetable-patch', 2.4, r => ({ look: some(['greens', 'pumpkins'], r(1)) })],
    [16, 'apple-tree', 1.6, () => ({ fruit: '#ff8a2a' })],
    [10, 'hand-cart', 1.4, r => ({ load: some(['apples', 'sacks', 'flowers'], r(1)) })],
    [6, 'haystack', 1.7, () => ({ look: 'stooks' })],
  ],
};
/** How likely anything is to come up at each try, and how far apart the tries are. */
const THICK = { jungle: 0.95, meadow: 0.62, dry: 0.6, ash: 0.36, dune: 0.5, sand: 0.12, farm: 0.4 };
const TALL = {
  tree: 9,
  'tree-fern': 9,
  'coconut-palm': 9,
  'charred-tree': 8,
  'apple-tree': 5,
  'giant-mushrooms': 6,
  'obsidian-shards': 6,
};

/** What stands where in the towns, for cover and for company: a piece, where, how it is turned and what it is set to. */
const PROPS = [
  ['crate-stack', 24, 105, 0],
  ['crate-stack', -18, 129, 1],
  ['lobster-pots', 14, 133, 0],
  ['lobster-pots', -14, 134, 1],
  ['hand-cart', 38, 106, 0, { load: 'barrels' }],
  ['hand-cart', -42, 110, 1, { load: 'sacks' }],
  ['cover-block', 5, 105, 0, { w: 3, c: '#1fae9f' }],
  ['cover-block', -10, 117, 0, { w: 3, c: '#ee5a3a' }],
  ['cover-block', 33, 119, 1, { w: 3, c: '#f6c667' }],
  ['barrel-store', 41, 122, 0],
  ['freight', -58, 126, 1, { c: '#ee5a3a' }],
  ['boat', 52, 145, 1, { l: 9, c: '#1fae9f' }],
  ['wagon', 90, 98, 1, { load: 'open' }],
  ['cover-block', 80, 80, 0, { w: 4, c: '#6a6675' }],
  ['cover-block', 91, 70, 1, { w: 4, c: '#6a6675' }],
  ['crate-stack', 138, 88, 0],
  ['crate-stack', 142, 118, 1],
  ['lobster-pots', 160, 92, 0],
  ['beach-umbrella', 161, 76, 0, { c: '#1fae9f' }],
  ['beach-umbrella', 162, 110, 0, { c: '#ee5a3a' }],
  ['cover-block', 143, 104, 1, { w: 4, c: '#e98fa0' }],
  ['crate-stack', 108, -14, 1],
  ['crate-stack', 127, -14, 0],
  ['mine-cart', 124, -4, 1],
  ['log-pile', 103, -32, 0],
  ['cover-block', 110, -4, 0, { w: 4, c: '#35c3b8' }],
  ['lockers', 121, -79, 0, { n: 3 }],
  ['crate-stack', 106, -76, 0],
  ['crate-stack', 130, -90, 1],
  ['cover-block', 126, -72, 1, { w: 4, c: '#f4efe4' }],
  ['barrel-store', 132, -141, 0],
  ['crate-stack', 146, -148, 1],
  ['cover-block', 134, -137, 1, { w: 4, c: '#6a6675' }],
  ['bench', 38, -128, 0],
  ['crate-stack', 34, -112, 1],
  ['cover-block', 14, -114, 0, { w: 4, c: '#23909c' }],
  ['crate-stack', -40, -140, 0],
  ['barrel-store', -18, -152, 1],
  ['cover-block', -8, -137, 0, { w: 4, c: '#6a6675' }],
  ['crate-stack', -118, -76, 1],
  ['cover-block', -118, -92, 1, { w: 4, c: '#6a6675' }],
  ['totem-pole', -122, -78, 0, { seed: 3 }],
  ['totem-pole', -122, -92, 0, { seed: 6 }],
  ['hand-cart', -141, 14, 0, { load: 'sacks' }],
  ['hand-cart', -140, -14, 1, { load: 'flowers' }],
  ['crate-stack', -126, 14, 0],
  ['cover-block', -143, 36, 0, { w: 4, c: '#8a5a38' }],
  ['fallen-log', -96, 80, 0, { l: 8 }],
  ['crate-stack', -88, 66, 1],
  ['canoe', -122, 104, 1, { c: '#ee5a3a' }],
  ['lobster-pots', -126, 100, 0],
  ['beach-umbrella', -180, 96, 1, { c: '#f6c667' }],
  ['fishing-spot', -160, 142, 2],
  ['crate-stack', -40, -26, 1],
  ['mine-cart', -36, -44, 0],
  ['crate-stack', 14, -8, 0],
  ['cover-block', 20, -40, 1, { w: 4, c: '#6a6675' }],
  ['cover-block', -28, -2, 0, { w: 4, c: '#6a6675' }],
  ['obsidian-shards', 24, -28, 0, { h: 5, seed: 41 }],
  ['obsidian-shards', -40, -14, 0, { h: 6, seed: 42 }],
  ['obsidian-shards', -24, -2, 0, { h: 4, seed: 43 }],
];

class Ground {
  constructor(g) {
    Object.assign(this, g);
    this.lines = this.sites.filter(s => s.to);
    this.ramps = this.sites.filter(s => s.piece === 'stunt-ramp');
    this.doors = this.sites.filter(s => s.piece === 'ember-house');
    for (const s of this.sites) {
      for (const [c] of cells(s.foot)) this.stood[c] = 1;
      // Outlying walls and pillars can extend beyond the levelled ground.
      for (const part of s.parts) for (const [c] of cells(part)) this.stood[c] = 1;
    }
    for (let i = 1; i < TUBE.length; i++) {
      const [a, b] = [TUBE[i - 1], TUBE[i]];
      for (let u = 0; u <= 1; u += 0.2) this.take(a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u, 5);
    }
    for (const p of this.pieces) {
      if (!p.piece.endsWith('-bridge')) continue;
      const l = (p.set.l ?? 16) / 2 + 2;
      for (let u = -l; u <= l; u += 2) this.take(p.x + (p.turn ? 0 : u), p.z + (p.turn ? u : 0), 3);
    }
  }
  /** Whether a circle there is open ground: nothing built, no water or lava, and if `off`, not on a way either. */
  open(x, z, r, off = true, slope = 3, base) {
    let low = 1e3;
    let high = -1e3;
    const area = base
      ? [x + base[0] - 0.35, z + base[1] - 0.35, x + base[2] + 0.35, z + base[3] + 0.35]
      : [x - r - 1, z - r - 1, x + r + 1, z + r + 1];
    for (const [c, X, Z] of cells(area)) {
      if (!base && Math.hypot(X - x, Z - z) > r + 0.5) continue;
      if (this.set[c] || this.stood[c] || this.lava[c] || !Number.isNaN(this.wet[c]) || this.inland[c] < 1)
        return false;
      if (this.crag[c] || (off && this.trail[c]) || (base && this.Y[c] < 0)) return false;
      low = Math.min(low, this.Y[c]);
      high = Math.max(high, this.Y[c]);
    }
    return high - low <= slope;
  }
  /** Whether something `tall` there would be in the way of a ride, a ramp or somebody's door. */
  inTheWay(x, z, r, tall) {
    const y = this.floorAt(x, z);
    for (const s of this.ramps) if (inLane(s, x, z, r + 1)) return true;
    for (const s of this.lines) {
      const [X, Z] = s.to;
      if (Math.hypot(X - x, Z - z) < 7 + r || Math.hypot(s.x - x, s.z - z) < 6 + r) return true;
      if (s.piece === 'circus-cannon') continue;
      const [dx, dz] = [X - s.x, Z - s.z];
      const u = clamp(((x - s.x) * dx + (z - s.z) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(s.x + dx * u - x, s.z + dz * u - z) > r + 4.5) continue;
      const from = this.floorAt(s.x, s.z) + (s.set?.h ?? 3);
      const line = from + (this.floorAt(X, Z) - from) * u;
      if (line - 0.12 * Math.hypot(dx, dz) * u * (1 - u) * 1.2 - 5 < y + tall) return true;
    }
    for (const s of this.doors) {
      const deep = s.set.d / 2;
      let [a, b] = [x - s.x, z - s.z];
      if (s.turn % 2) [a, b] = [b, a];
      if (Math.abs(b) < deep + 4.6 + r && Math.abs(a) < 2.4 + r) return true;
    }
    return Math.hypot(x - HILL[0], z - HILL[1]) < 5 + r;
  }
  /** The nearest open spot to there, on a half metre, if there is one within `most`. */
  near(x, z, r, slope, tall, most = 9, base) {
    for (let d = 0; d < most; d += 0.75) {
      for (let a = 0; a < 6.28; a += d ? 0.5 : 7) {
        const [X, Z] = [Math.round(2 * (x + d * Math.cos(a))) / 2, Math.round(2 * (z + d * Math.sin(a))) / 2];
        if (this.open(X, Z, r, true, slope, base) && !(tall && this.inTheWay(X, Z, r / 2, tall))) return [X, Z];
      }
    }
    return null;
  }
  take(x, z, r) {
    for (const [c, X, Z] of cells([x - r - 1, z - r - 1, x + r + 1, z + r + 1])) {
      if (Math.hypot(X - x, Z - z) <= r + 0.3) this.stood[c] = 1;
    }
  }
}

/** What kind of growth there is on the ground there, if any. */
function zone(g, c, x, z) {
  const name = g.names[g.cover[c]];
  if (
    ['pave', 'pave2', 'plaza', 'plaza2', 'dirt', 'dirt2', 'lava', 'wet'].includes(name) ||
    name?.startsWith('ring') ||
    name?.startsWith('sinter')
  )
    return null;
  if (name === 'sand' || name === 'sand2') return g.Y[c] < 14 ? 'sand' : 'ash';
  if (name === 'dune') return 'dune';
  if (x < -84 && farmed(x, z) < 1 && g.inland[c] > 12) return 'farm';
  if (['ash', 'ash2', 'clinker', 'rust'].includes(name)) return 'ash';
  if (['wood', 'lush', 'lush2'].includes(name)) return 'jungle';
  if (['meadow', 'moss'].includes(name)) return 'meadow';
  return 'dry';
}

function plant(g, put) {
  const bridges = g.pieces.filter(p => p.piece.endsWith('-bridge'));
  const step = 3.9;
  for (let j = 0; j * step < D; j++) {
    for (let i = 0; i * step < W; i++) {
      const r = s => hash(i, j, 1500 + s);
      const x = r2(-W / 2 + (i + 0.5 + 0.8 * (r(11) - 0.5)) * step);
      const z = r2(-D / 2 + (j + 0.5 + 0.8 * (r(12) - 0.5)) * step);
      const c = cellOf(x, z);
      if (g.inland[c] < 2.5) continue;
      const at = zone(g, c, x, z);
      if (!at) continue;
      // Thickets and glades, not an even spread.
      const lush = 0.55 + 1.5 * fbm(x, z, 26, 1521);
      if (r(13) > THICK[at] * clamp(lush, 0.12, 1.5)) continue;
      const list = TREES[at];
      let u = r(14) * list.reduce((n, l) => n + l[0], 0);
      const [, piece, room, of] = list.find(l => (u -= l[0]) < 0) ?? list[0];
      if (!g.open(x, z, room, true, piece === 'flower-meadow' ? 6 : 4) || g.inTheWay(x, z, room, TALL[piece] ?? 2.5))
        continue;
      // A palm on a lower bank can put its whole crown through the road.
      if (
        piece === 'coconut-palm' &&
        bridges.some(p => {
          const [a, b] = p.turn ? [z - p.z, x - p.x] : [x - p.x, z - p.z];
          return Math.abs(a) < p.set.l / 2 + 4.2 && Math.abs(b) < p.set.w / 2 + 4.2;
        })
      )
        continue;
      const prop = { piece, x, z, set: of(r), turn: Math.floor(r(15) * 4) };
      if (['vegetable-patch', 'hand-cart', 'lobster-pots'].includes(piece)) {
        if (!g.open(x, z, room, true, 2, baseOf(prop))) continue;
        bedIn(prop, g.Y, cellOf, cells);
      }
      g.take(x, z, piece === 'flower-meadow' ? 1 : room);
      put(piece, x, z, prop.set, prop.turn);
    }
  }
}

/** Where people come down when everybody is for themselves: spread out, in the open, and mostly low down. */
function spawns(g, put) {
  const got = [];
  for (let t = 0; t < 4000 && got.length < 72; t++) {
    const x = Math.round(-W / 2 + W * hash(t, 1, 1601)) + 0.5;
    const z = Math.round(-D / 2 + D * hash(t, 2, 1602)) + 0.5;
    const c = cellOf(x, z);
    if (g.inland[c] < 6 || (g.Y[c] > 108 && t < 3000)) continue;
    if (got.some(([a, b]) => Math.hypot(a - x, b - z) < 21) || !g.open(x, z, 1.6, false, 2) || g.inTheWay(x, z, 1, 2))
      continue;
    got.push([x, z]);
    g.take(x, z, 1.6);
    put('free-for-all-spawn', x, z);
  }
  return got.length;
}

function treasure(g, put) {
  const near = (x, z, r) => g.near(x, z, r, 1, 0) ?? g.near(x, z, r, 3, 0) ?? [x, z];
  const found = [];
  for (const q of CHESTS) {
    const inside = q.up !== undefined || q.y !== undefined || q.floor !== undefined || q.sea;
    let [x, z] = inside ? [q.x, q.z] : near(q.x, q.z, 1.2);
    if (!inside && ![-0.65, 0.65].every(a => [-0.4, 0.4].every(b => g.floorAt(x + a, z + b) === g.floorAt(x, z)))) {
      const flat = g.near(q.x, q.z, 1.2, 0, 0) ?? g.near(q.x, q.z, 0.85, 0, 0, 12);
      if (!flat) throw new Error('No level spot for the chest at ' + q.at);
      [x, z] = flat;
    }
    const base = g.floorAt(x, z);
    const y = q.up ?? (q.y !== undefined ? q.y - base : q.floor !== undefined ? q.floor - base : 0);
    if (!inside) g.take(x, z, 1.4);
    put('pirate-chest', x, z, { look: q.gilded ? 'gilded' : 'wood' }, q.turn ?? 0, y);
  }
  for (const s of SECRETS) {
    const inside = s.up !== undefined || s.sea;
    const [x, z] = inside ? [s.x, s.z] : near(s.x, s.z, 2.4);
    if (!inside) g.take(x, z - 1, 2.6);
    put('mark', x, z, { kind: 'secret', n: s.n }, 0, s.up);
    for (const [piece, dx, dz, set, turn] of s.with) {
      if (piece === 'beach-umbrella' || piece === 'picnic-table')
        bedIn({ piece, x: x + dx, z: z + dz, set, turn }, g.Y, cellOf, cells);
      put(piece, x + dx, z + dz, set, turn, s.up);
    }
    found.push({ n: s.n, name: s.name, x, z });
  }
  let n = 0;
  for (const [i, [x, z, r, many]] of SUNKEN.entries()) {
    for (let k = 0; k < many; k++) {
      const a = k * 2.4 + i;
      const d = many > 3 ? r * Math.sqrt((k + 0.6) / many) : r + 1.5;
      const [X, Z] = [Math.round(x + d * Math.cos(a)) + 0.5, Math.round(z + d * Math.sin(a)) + 0.5];
      if (g.inland[cellOf(X, Z)] > 0 || g.floorAt(X, Z) > SEA - 2.5) continue;
      put('mark', X, Z, { kind: 'loot' });
      n++;
    }
  }
  return { found, sunken: n };
}

/** A spiral over a wreck can land inside a vent, a mast or the kelp. Look on the finished sea bed nearby. */
export function settleFinds(level) {
  const w = buildLevel(level);
  const clear = bareGround(w);
  const taken = w.marks.filter(m => m.kind === 'loot' || m.kind === 'chest');
  for (const p of level.pieces) {
    if (p.piece !== 'mark' || p.set?.kind !== 'loot' || groundAt(w, p.x, p.z) > SEA - 2.5) continue;
    let best;
    for (let dx = -5; dx <= 5; dx++) {
      for (let dz = -5; dz <= 5; dz++) {
        const d = dx * dx + dz * dz;
        if (best && d >= best.d) continue;
        const x = p.x + dx;
        const z = p.z + dz;
        const y = groundAt(w, x, z);
        if (y > SEA - 2.5 || !clear({ x, y, z }, 0.5, 1.5) || !fitsPlinth(w, x, y, z)) continue;
        if (overlaps(w, x - 0.5, y + 0.04, z - 0.5, x + 0.5, y + 1.5, z + 0.5)) continue;
        if (taken.some(m => (m.x !== p.x || m.z !== p.z) && Math.hypot(x - m.x, z - m.z) < 2)) continue;
        best = { x, z, d };
      }
    }
    if (!best) throw new Error(`No clear sea bed near ${p.x}, ${p.z}`);
    p.x = best.x;
    p.z = best.z;
    if (best.d) taken.push(p);
  }
}

/** Things only somebody with a glider comes to: on the tops of the columns and the teeth of the rim. */
function aloft(g, put) {
  const tops = [];
  for (const [c, x, z] of cells([-200, -190, 200, 180])) {
    if (!g.crag[c] || g.stood[c] || c % 3) continue;
    const y = g.Y[c];
    const far = [c - 1, c + 1, c - W, c + W].map(q => g.Y[q]);
    if (far.some(q => Math.abs(q - y) > 0)) continue;
    const rise = y - Math.min(...[-5, 5, -5 * W, 5 * W].map(q => g.Y[c + q] ?? 0));
    const rim = Math.hypot(x - CRATER.x, z - CRATER.z);
    if (rise > 9 && (rim < 72 || y < 60)) tops.push([rise + 20 * hash(c, 3, 1611), x, z]);
  }
  tops.sort((a, b) => b[0] - a[0]);
  const got = [];
  for (const [, x, z] of tops) {
    if (got.length > 25) break;
    if (got.some(([a, b]) => Math.hypot(a - x, b - z) < 13)) continue;
    got.push([x, z]);
    put('mark', x, z, { kind: 'loot' });
  }
  return got.length;
}

export function grow(from) {
  const names = [];
  for (const [n, i] of Object.entries(from.id)) names[i] = n;
  const g = new Ground({ ...from, names });
  const pieces = [];
  const put = (piece, x, z, set, turn, y) =>
    pieces.push({
      piece,
      x: r2(x),
      z: r2(z),
      ...(y ? { y: r2(y) } : {}),
      ...(turn ? { turn } : {}),
      ...(set ? { set } : {}),
    });
  put('hill-zone', ...HILL, { w: 6, d: 4 });
  const { found, sunken } = treasure(g, put);
  const missed = [];
  for (const [piece, x, z, facing, set] of PROPS) {
    let turn = facing;
    let at;
    let radius;
    for (let i = 0; i < 4; i++) {
      turn = (facing + i) % 4;
      const base = baseOf({ piece, turn, set });
      radius = Math.max(1.5, ...base.map(Math.abs));
      at = g.near(x, z, radius, 2, 3, 18, base);
      if (at) break;
    }
    if (!at) {
      missed.push(`${piece} ${x},${z}`);
      continue;
    }
    bedIn({ piece, x: at[0], z: at[1], turn, set }, g.Y, cellOf, cells);
    g.take(...at, radius + 0.3);
    put(piece, ...at, set, turn);
  }
  const down = spawns(g, put);
  const high = aloft(g, put);
  plant(g, put);
  return { pieces, counts: { spawns: down, aloft: high, sunken, grown: pieces.length, missed, secrets: found } };
}
