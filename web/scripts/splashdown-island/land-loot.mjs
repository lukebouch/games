// node scripts/splashdown-island/land-loot.mjs
// Works out places.ts for the draft land.mjs wrote: the named places, and where loot can lie. Writes it beside the
// draft, as places.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildLevel } from '../../games/splashdown/level.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { unpack } from '../../games/splashdown/pieces/country.ts';
import { level as flat } from '../../games/splashdown/parklife/ground.ts';
import { allSeasons, bareGround } from './bare.ts';
import { onGreen } from './greens.ts';
import { groundAt, lieAt, overlaps, waterAt } from '../../engine/world.ts';

const dir = new URL('../../node_modules/.cache/splashdown/draft/', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const level = read('island.json');
const drawn = level.pieces[0].set;
const heights = unpack(drawn.heights, drawn.w);
const land = (x, z) =>
  Math.max(
    ...[-0.3, 0.3].flatMap(a =>
      [-0.3, 0.3].map(b => heights[Math.floor(z + b + level.d / 2) * drawn.w + Math.floor(x + a + drawn.w / 2)]),
    ),
  ) / 2;
const w = buildLevel(level);
// Keep the ice and the holes around the floats on the same shoreline as the generated water.
const lake = w.water.filter(q => !q.flow && Math.abs(q.y - 9.4) < 0.001);
const n = buildNav(w);
const { places, stops } = read('places.json');
/** How far each place reaches, none into another, and how many things lie there. */
const REACH = {
  'Thunder Peaks': [36, 15],
  'Granite Valley': [32, 11],
  'Giant Grove': [42, 13],
  'Mirror Lake': [48, 17],
  'Geyser Basin': [36, 10],
  'Red Canyon': [52, 15],
  'Boardwalk Park': [70, 22],
  'Lighthouse Point': [30, 10],
  'Sea Fort': [24, 13],
  'Fern Gorge': [30, 10],
  'Maple Mill': [30, 11],
  'Lost Temple': [32, 11],
  'Smugglers’ Cove': [25, 11],
  'Harvest Farm': [22, 11],
  'Dry Gulch': [23, 11],
  'Stilt Town': [46, 13],
  'The Maze': [34, 10],
};
/**
 * How far those at sea reach. What lies there is up to the marks land-hoard.mjs put down, for LOOT is all to be walked
 * to.
 */
const AT_SEA = { 'Sunken City': 58, 'Deepwater Rig': 26, 'The Blue Hole': 32, 'Kelp Forest': 30 };
const STOP = {
  Lodge: 0,
  'Fire lookout': [16, 4],
  'Ball field': [36, 4],
  'Covered bridge': [14, 3],
  'Main street': [38, 12],
  Campground: [26, 4],
  'Ranger station': [22, 5],
  'Old mine': [26, 6],
  Wreck: [18, 4],
  Observatory: [13, 4],
  Aeroplane: [18, 4],
  Roadside: [38, 8],
  'Stones and mast': [22, 4],
  Chapel: [14, 4],
  'Gun battery': [15, 4],
  'Mushroom Hollow': [18, 3],
  Swamp: [14, 3],
  // The saucer has one small cabin around its glowing core.
  Saucer: [16, 3, 2.5],
  'Ice cave': [22, 3],
  'Fall cave': 0,
  'Old workings': [20, 3],
  'West wood': [44, 5],
};
/** Tops worth the climb, with nothing over them. */
const TOPS = [
  [-116, -98],
  [-221, -163],
  [-96, -180],
  [6, 226],
];

const start = (() => {
  for (let r = 0; r < 40; r += 0.5) {
    for (let a = 0; a < 6.28; a += 0.4) {
      const x = 186 + r * Math.cos(a);
      const z = 172 + r * Math.sin(a);
      const q = nodeAt(n, x, groundAt(w, x, z), z);
      if (q >= 0 && !n.off[q] && !n.low[q]) return q;
    }
  }
  throw new Error('Nowhere to start');
})();
const to = flood(n, [start]);
const from = flood(n, [start], { back: true });
const { start: first, ids } = w.grid;
const roof = (x, y, z) => {
  const c = Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2);
  for (let i = first[c]; i < first[c + 1]; i++) {
    const b = w.boxes[ids[i]];
    if (
      !b.breeze &&
      !b.hide &&
      x >= b.x0 &&
      x <= b.x1 &&
      z >= b.z0 &&
      z <= b.z1 &&
      b.y0 > y + 1.9 &&
      b.y0 < y + 5 &&
      b.x1 - b.x0 > 1.5 &&
      b.z1 - b.z0 > 1.5
    )
      return true;
  }
  return false;
};
/** Not in the way of what is there already: a chest, a boat, the end of a ride. */
const apart = (x, y, z) =>
  w.marks.every(
    m =>
      m.kind === 'secret' ||
      (Math.hypot(m.x - x, (m.y - y) * 0.5, m.z - z) > (m.kind === 'chest' ? 3 : 2.5) &&
        (!m.to || Math.hypot(m.to[0] - x, m.to[2] - z) > 3)),
  );
/** Nor anywhere a train goes. */
const rails = level.pieces.find(p => p.piece === 'railway').set.keys;
const offLine = (x, y, z) =>
  rails.every(([ax, ay, az], i) => {
    const [bx, , bz] = rails[(i + 1) % rails.length];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(ax + dx * t - x, az + dz * t - z) > 3 || Math.abs(y - ay) > 3;
  });
const bare = bareGround(w, allSeasons(w));
const clear = (x, y, z) =>
  apart(x, y, z) &&
  offLine(x, y, z) &&
  !overlaps(w, x - 0.62, y + 0.05, z - 0.62, x + 0.62, y + 1.8, z + 0.62) &&
  // A navigation node can stand on just the corner of a ledge. The whole pickup base needs a floor.
  flat(w, { x, y, z }, 0.65) &&
  bare({ x, y, z }, 0.65) &&
  [
    [-0.5, 0],
    [0.5, 0],
    [0, -0.5],
    [0, 0.5],
  ].every(([a, b]) => {
    const q = nodeAt(n, x + a, y, z + b, 0.3);
    return q >= 0 && Math.abs(n.y[q] - y) < 0.06;
  }) &&
  waterAt(w, x, y - 0.5, z) === undefined;
const cand = [];
const open = [];
for (let i = 0; i < n.x.length; i++) {
  if (!to[i] || !from[i] || n.low[i] || n.off[i] || n.wet[i]) continue;
  const x = n.x[i];
  const y = n.y[i];
  const z = n.z[i];
  const up = y - land(x, z) > 2.3;
  const under = land(x, z) > y + 2 || roof(x, y, z);
  if (y < land(x, z) + 3 && onGreen(x, z, 3)) continue;
  if (up || under) {
    if (clear(x, y, z)) cand.push({ x, y, z, up, under });
  } else if (
    TOPS.some(([a, b]) => Math.hypot(a - x, b - z) < 4) ||
    places.some(p => Math.hypot(p.x - x, p.z - z) < 14)
  ) {
    if (clear(x, y, z)) open.push({ x, y, z, up, under });
  }
}
// The middle of a place is somewhere to stand, for people start there too.
const PLACES = places
  .filter(p => !p.sea)
  .map(p => {
    const at = open
      .filter(
        c =>
          Math.abs(c.y - lieAt(w, c.x, c.z)) < 0.05 &&
          Math.abs(c.y - land(c.x, c.z)) < 0.05 &&
          !TOPS.some(([a, b]) => Math.hypot(a - c.x, b - c.z) < 4),
      )
      .reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
    return { name: p.name, x: at.x, z: at.z, r: REACH[p.name][0], n: REACH[p.name][1] };
  });
/**
 * As far from one another as they will go, a floor apart counting for more than its height, and rather under a roof.
 */
const spread = (list, m, gap, got = [], had = got.length) => {
  while (got.length - had < m) {
    let best = null;
    let far = -1;
    for (const c of list) {
      let d = 60;
      for (const g of got) d = Math.min(d, Math.hypot(c.x - g.x, (c.y - g.y) * 1.6, c.z - g.z));
      if (c.under) d *= 1.25;
      if (d > far) {
        far = d;
        best = c;
      }
    }
    if (!best || (got.length > had && far < gap)) break;
    got.push(best);
  }
  return got.slice(had);
};
const tops = TOPS.map(
  ([a, b]) => open.filter(c => Math.hypot(a - c.x, b - c.z) < 4).sort((p, q) => q.y - p.y)[0],
).filter(Boolean);
const within = (p, r) => c => Math.hypot(c.x - p.x, c.z - p.z) <= r - 0.5;
const LOOT = [];
const say = [];
const own = c => PLACES.some(p => within(p, p.r + 1)(c));
for (const p of PLACES) {
  const here = tops.filter(within(p, p.r));
  const list = cand.filter(within(p, p.r));
  const got = [...here, ...spread(list, p.n - here.length, 4, [...here])];
  if (got.length < p.n) got.push(...spread(open.filter(within(p, p.r)), p.n - got.length, 5, [...got]));
  LOOT.push([p.name, got]);
  say.push(`${p.name} ${got.length} of ${list.length}`);
}
for (const s of stops) {
  const [r, m, gap = 3.5] = STOP[s.name] || [];
  if (!m) continue;
  const list = cand.filter(c => within(s, r)(c) && !own(c));
  const got = spread(list, m, gap);
  LOOT.push([s.name, got]);
  say.push(`${s.name} ${got.length} of ${list.length}`);
}
{
  const had = LOOT.flatMap(l => l[1]);
  const rest = tops.filter(c => !had.includes(c));
  const more = [...rest];
  for (let i = 0; i < 14 - rest.length; i++) {
    const [c] = spread(
      cand.filter(c => !own(c)),
      1,
      0,
      [...had, ...more],
    );
    if (!c || [...had, ...more].some(g => Math.hypot(c.x - g.x, c.z - g.z) < 14)) break;
    more.push(c);
  }
  LOOT.push(['Tops and cabins between them', more]);
  say.push(`between ${more.map(c => `${c.x},${c.z}`).join(' ')}`);
}
const all = LOOT.flatMap(l => l[1]);
const f = v => String(Math.round(v * 100) / 100);
console.log(say.join('\n'));
console.log({
  loot: all.length,
  atPlaces: +(all.filter(c => PLACES.some(p => within(p, p.r)(c))).length / all.length).toFixed(2),
  under: all.filter(c => c.under).length,
  up: all.filter(c => c.up).length,
});
const rows = LOOT.map(
  ([name, g]) =>
    `  // ${name}\n` +
    Array.from(
      { length: Math.ceil(g.length / 6) },
      (_, i) =>
        '  ' +
        g
          .slice(i * 6, i * 6 + 6)
          .map(c => `[${f(c.x)}, ${f(c.y)}, ${f(c.z)}]`)
          .join(', ') +
        ',',
    ).join('\n'),
).join('\n');
writeFileSync(
  new URL('places.ts', dir),
  `// Where things are on the island, in metres: the places named on the map, and the spots where something to pick up can lie.
export const PLACES: readonly { name: string; x: number; z: number; r: number; /** Out at sea, with nowhere to walk to. */ sea?: true }[] = [
${[...PLACES, ...places.filter(p => p.sea).map(p => ({ ...p, r: AT_SEA[p.name] }))].map(p => `  { name: '${p.name.replaceAll("'", "\\'")}', x: ${f(p.x)}, z: ${f(p.z)}, r: ${p.r}${p.sea ? ', sea: true' : ''} },`).join('\n')}
];
/** The still water that freezes on Mirror Lake. */
export const LAKE: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] = [
${lake.map(q => `  [${[q.x0, q.z0, q.x1, q.z1].join(', ')}],`).join('\n')}
];
/** Those to walk to and from. */
export const ASHORE = PLACES.filter(p => !p.sea);
/** Feet, \`y\` metres up, on a floor with room to stand that can be walked to from every place and away again. Worked out from levels/island.json, so do it again after moving anything. */
export const LOOT: readonly (readonly [x: number, y: number, z: number])[] = [
${rows}
];
/** Level ground under open sky, 5 m across, that can be walked to and away from: where a supply drop can land. Written by scripts/splashdown-island/clearings.ts, so run it again after moving anything. */
export const CLEARINGS: readonly (readonly [x: number, y: number, z: number])[] = [
];
`,
);
