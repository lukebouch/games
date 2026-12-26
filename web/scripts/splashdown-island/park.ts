// node scripts/splashdown-island/park.ts
// Works out where Park life's rods, viewfinders, camps, hot springs, lemonade stands and kites can stand, and writes it
// into games/splashdown/parklife/stands.ts. Run it after changing the island.
// Anything the island has grown over since is left out of a match (parklife/ground.ts), so forgetting to only costs a
// rod or two.
import { inTheWay } from '../../games/splashdown/railway/line.ts';
import { writeFileSync } from 'node:fs';
import { island } from '../../games/splashdown/island.ts';
import { CLEARINGS, LOOT, PLACES } from '../../games/splashdown/places.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { cast, groundAt, lieAt, sees } from '../../engine/world.ts';
import { castable, floats, level, lookout, type Water } from '../../games/splashdown/parklife/ground.ts';
import { HULL } from '../../games/splashdown/parklife/stand.ts';

const w = island();
const nav = buildNav(w);
const size = nav.x.length;
const place = (name: string) => PLACES.find(p => p.name === name)!;
function middle({ x, z }: { x: number; z: number }) {
  for (let r = 0; r < 40; r += 0.5) {
    for (let a = 0; a < 6.28; a += 0.4) {
      const X = x + r * Math.cos(a);
      const Z = z + r * Math.sin(a);
      const q = nodeAt(nav, X, lieAt(w, X, Z), Z, 0.75);
      if (q >= 0 && !nav.off[q] && !nav.wet[q]) return q;
    }
  }
  throw new Error('Nowhere to start from');
}
const from = [middle(place('Harvest Farm'))];
const there = flood(nav, from);
const back = flood(nav, from, { back: true });
type At = { x: number; y: number; z: number; yaw: number };
const round = (n: number, k = 100) => Math.round(n * k) / k;
const off = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/**
 * Leaves, flowers and the like, which nothing stops at but which would grow through whatever is put there, by the
 * metre.
 */
const leaves = new Map<number, typeof w.boxes>();
for (const q of w.boxes) {
  if (q.deco && q.y1 - q.y0 > 0.25) {
    for (let x = Math.floor(q.x0); x <= q.x1; x++) {
      for (let z = Math.floor(q.z0); z <= q.z1; z++) {
        const k = x * 4096 + z;
        const l = leaves.get(k);
        if (l) l.push(q);
        else leaves.set(k, [q]);
      }
    }
  }
}
const bare = (p: { x: number; y: number; z: number }, r: number) => {
  for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
    for (let z = Math.floor(p.z - r); z <= p.z + r; z++) {
      for (const q of leaves.get(x * 4096 + z) ?? []) {
        if (q.x1 > p.x - r && q.x0 < p.x + r && q.z1 > p.z - r && q.z0 < p.z + r && q.y1 > p.y + 0.15 && q.y0 < p.y + 2)
          return false;
      }
    }
  }
  return true;
};
const open = (p: { x: number; y: number; z: number }) => !cast(w, p.x, p.y + 1.8, p.z, 0, 1, 0, 30);
/** Clear of where loot lies and drops land, and of chests and rides. */
const free = (p: { x: number; z: number }, r: number) =>
  LOOT.every(([x, , z]) => Math.hypot(x - p.x, z - p.z) > r) &&
  CLEARINGS.every(([x, , z]) => Math.hypot(x - p.x, z - p.z) > r + 1.5) &&
  (w.marks ?? []).every(m => off(m, p) > r + (m.kind === 'craft' ? HULL + 0.5 : 1));
/** Dry floors under open sky and off the railway, one every couple of metres, which can be walked to and away from. */
const floors: { x: number; y: number; z: number }[] = [];
for (let i = 0; i < size; i++) {
  if (
    there[i] &&
    back[i] &&
    !nav.wet[i] &&
    !nav.off[i] &&
    Math.abs(nav.x[i] - Math.round(nav.x[i])) < 0.3 &&
    Math.abs(nav.z[i] - Math.round(nav.z[i])) < 0.3
  ) {
    const p = { x: nav.x[i], y: round(nav.y[i]), z: nav.z[i] };
    if (open(p) && !inTheWay(p.x, p.y, p.z, 1)) floors.push(p);
  }
}
/** The best of them, none within `apart` of another. */
function choose<T extends At>(
  all: { at: T; k: number }[],
  apart: number,
  most: number,
  had: { x: number; z: number }[] = [],
) {
  const kept: T[] = [];
  for (const { at } of [...all].sort((a, b) => b.k - a.k)) {
    if (kept.length >= most) break;
    if ([...kept, ...had].every(q => off(q, at) >= apart)) kept.push(at);
  }
  return kept;
}
const taken: At[] = [];
const keep = <T extends At>(l: T[]) => {
  taken.push(...l);
  return l;
};

// ---- Rods: at the edge, with somewhere for the float to lie. A pier or a jetty is better than a bank.
const NEAR = { sea: 34, deep: 34, marsh: 24, lake: 26, river: 30, pond: 20, hot: 20 } satisfies Record<Water, number>;
const MANY = { sea: 7, deep: 6, marsh: 4, lake: 6, river: 7, pond: 2, hot: 1 } satisfies Record<Water, number>;
type Rod = At & { water: Water; out: number };
const rods: Record<string, { at: Rod; k: number }[]> = {};
for (const p of floors) {
  for (let i = 0; i < 16; i++) {
    const yaw = round((i * Math.PI) / 8, 1000);
    for (const out of [7, 5.5, 4.2]) {
      const at = { ...p, yaw, out };
      const f = floats(w, at);
      if (!f || !castable(w, at) || !free(p, 2)) continue;
      const pier = p.y - groundAt(w, p.x, p.z) > 0.4;
      // Room behind them for the camera, to either side as well.
      const cramped = [0, 0.45, -0.45, 0.9, -0.9].filter(a =>
        cast(w, p.x, p.y + 1.7, p.z, Math.sin(yaw + a) * 0.99, 0.1, Math.cos(yaw + a) * 0.99, 5),
      ).length;
      (rods[f.water] ??= []).push({
        at: { ...at, water: f.water },
        k:
          (pier ? 6 : 0) +
          out * 0.3 +
          Math.min(3, f.deep) -
          Math.abs(p.y - f.y - 1) +
          (bare(p, 0.8) ? 1 : -4) -
          cramped * 2 +
          Math.sin(p.x * 12.9 + p.z * 78.2) * 0.5,
      });
      break;
    }
  }
}
const RODS = keep(Object.entries(rods).flatMap(([water, l]) => choose(l, NEAR[water as Water], MANY[water as Water])));

// ---- Viewfinders: right at an edge, high up, wherever the most land that people walk on is in sight to the front and
// either side. Open sea is no use to anyone.
const views: { at: At; k: number }[] = [];
const AROUND = 16;
const STEP = (Math.PI * 2) / AROUND;
for (const p of floors) {
  if (
    Math.round(p.x) % 2 ||
    Math.round(p.z) % 2 ||
    p.y < 5 ||
    !bare(p, 0.7) ||
    !free(p, 1.6) ||
    taken.some(q => off(p, q) < 5)
  )
    continue;
  const ways = Array.from({ length: AROUND }, (_, i) => i).filter(
    i =>
      p.y - groundAt(w, p.x - Math.sin(i * STEP) * 2.5, p.z - Math.cos(i * STEP) * 2.5) > 1.5 &&
      lookout(w, { ...p, yaw: i * STEP }),
  );
  if (!ways.length) continue;
  const land = Array.from({ length: AROUND }, (_, i) => {
    let n = 0;
    for (let d = 30; d <= 240; d += 14) {
      const x = p.x - Math.sin(i * STEP) * d;
      const z = p.z - Math.cos(i * STEP) * d;
      if (Math.abs(x) > w.w / 2 - 4 || Math.abs(z) > w.d / 2 - 4) break;
      const q = nodeAt(nav, x, lieAt(w, x, z), z, 1.5);
      if (q >= 0 && there[q] && !nav.wet[q] && sees(w, p.x, p.y + 1.6, p.z, x, nav.y[q] + 1.2, z)) n++;
    }
    return n;
  });
  for (const i of ways) {
    const a = i * STEP;
    // Nothing to find lies right in front of it.
    if (
      LOOT.some(([x, y, z]) => {
        const d = Math.hypot(x - p.x, z - p.z);
        return d < 9 && Math.abs(y - p.y) < 3 && (-(x - p.x) * Math.sin(a) - (z - p.z) * Math.cos(a)) / d > 0.6;
      })
    )
      continue;
    let k = 0;
    for (let j = -3; j <= 3; j++) k += land[(i + j + AROUND) % AROUND];
    views.push({ at: { ...p, x: round(p.x), z: round(p.z), yaw: round(a, 1000) }, k: k + Math.min(40, p.y) * 0.15 });
  }
}
const VIEWERS = keep(choose(views, 62, 14));

// ---- Camps, by the tents and trailers there are; hot springs, in the basin and up in the hills; lemonade stands,
// where people go; kites, on beaches and tops in the wind.
const LEVEL = (await import('../../games/splashdown/levels/island.json', { with: { type: 'json' } }))
  .default as unknown as { pieces: { piece: string; x: number; z: number }[] };
const TENTS = LEVEL.pieces.filter(p =>
  [
    'canvas-tent',
    'camper-trailer',
    'prospector-tent',
    'log-pile',
    'picnic-table',
    'turf-hut',
    'hunting-blind',
    'plane-wreck',
    'crashed-plane',
  ].includes(p.piece),
);
const LIT = LEVEL.pieces.filter(p => p.piece === 'campfire');
/**
 * Level ground `r` metres round, `most` from any find, and clear of everything already chosen by enough for the camera
 * to stand back.
 */
const flat = (r: number, most: number) =>
  floors.filter(
    p =>
      Math.round(p.x) % 1 === 0 &&
      level(w, p, r) &&
      level(w, p, r - 0.6) &&
      bare(p, r) &&
      free(p, most) &&
      taken.every(q => off(p, q) > r + 5),
  );
const jitter = (p: { x: number; z: number }) => Math.sin(p.x * 12.9 + p.z * 78.2);
const turned = (p: { x: number; z: number }) => round(Math.sin(p.x * 7.7 + p.z * 31.3) * 3);
const around = flat(2.2, 2.8).filter(p => p.y - groundAt(w, p.x, p.z) < 0.1);
const FIRES = keep(
  choose(
    around
      .map(p => {
        const d = Math.min(...TENTS.map(t => off(t, p)));
        return {
          at: { ...p, yaw: turned(p) },
          k: -Math.abs(d - 5) + jitter(p) - (LIT.some(c => off(c, p) < 14) ? 99 : 0),
        };
      })
      .filter(q => q.k > -9),
    34,
    12,
  ),
);
const pools = flat(2.6, 3.4).filter(p => p.y - groundAt(w, p.x, p.z) < 0.1);
const basin = place('Geyser Basin');
const inBasin = pools.filter(p => off(p, basin) < basin.r + 6);
const hills = pools.filter(p =>
  ['Thunder Peaks', 'Granite Valley', 'Giant Grove', 'Fern Gorge'].some(n => off(p, place(n)) < place(n).r + 14),
);
const score = (p: { x: number; y: number; z: number }) => ({ at: { ...p, yaw: turned(p) }, k: jitter(p) });
const SPRINGS = keep([...choose(inBasin.map(score), 14, 5), ...choose(hills.map(score), 45, 5)]);
const shop = flat(1.7, 2.2);
const STALLS = keep(
  [
    'Boardwalk Park',
    'Harvest Farm',
    'Mirror Lake',
    'Lighthouse Point',
    'Stilt Town',
    'Dry Gulch',
    'Maple Mill',
    'The Maze',
    'Fern Gorge',
  ].flatMap(n => {
    const c = place(n);
    return choose(
      shop
        .filter(p => off(p, c) < c.r + 8)
        .map(p => {
          const yaw = (Math.round(Math.atan2(-(c.x - p.x), -(c.z - p.z)) / (Math.PI / 4)) * Math.PI) / 4;
          return { at: { ...p, yaw: round(yaw, 1000) }, k: -off(p, c) * 0.2 + jitter(p) };
        }),
      40,
      n === 'Boardwalk Park' ? 2 : 1,
    );
  }),
);
const windy = flat(1.4, 2.4).filter(p => {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (cast(w, p.x, p.y + 1.6, p.z, Math.cos(a) * 0.86, 0.51, Math.sin(a) * 0.86, 40)) return false;
  }
  return true;
});
const KITES = keep(
  choose(
    windy.map(p => {
      let k = 0;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const h = cast(w, p.x, p.y + 1.6, p.z, Math.cos(a), 0, Math.sin(a), 80);
        k += h ? h.dist : 80;
      }
      return { at: { ...p, yaw: turned(p) }, k: k / 90 + jitter(p) * 3 };
    }),
    85,
    9,
  ),
);

const by = (p: { x: number; z: number }) => PLACES.reduce((a, q) => (off(p, q) - q.r < off(p, a) - a.r ? q : a));
const lines = (l: At[], more: (p: never) => (string | number)[] = () => []) =>
  l
    .map(
      p =>
        `  [${[round(p.x), round(p.y), round(p.z), p.yaw, ...more(p as never)].map(v => (typeof v === 'string' ? `'${v}'` : v)).join(', ')}], // ${by(p).name}`,
    )
    .join('\n');
writeFileSync(
  new URL('../../games/splashdown/parklife/stands.ts', import.meta.url),
  `// Where things to do in the park can stand, in metres: feet, and the way someone using it faces. Written by scripts/splashdown-island/park.ts, so run it again after moving anything.
import type { Water } from './ground.ts';

type Row = readonly [x: number, y: number, z: number, yaw: number];
/** The last two are what water it is and how far out the float lies. */
export const RODS: readonly (readonly [...Row, water: Water, out: number])[] = [
${lines(RODS, (p: Rod) => [p.water, p.out])}
];
export const VIEWERS: readonly Row[] = [
${lines(VIEWERS)}
];
export const FIRES: readonly Row[] = [
${lines(FIRES)}
];
export const SPRINGS: readonly Row[] = [
${lines(SPRINGS)}
];
export const STALLS: readonly Row[] = [
${lines(STALLS)}
];
export const KITES: readonly Row[] = [
${lines(KITES)}
];
`,
);
console.log(VIEWERS.map(v => [v.x, v.y, v.z, Math.round(views.find(q => q.at === v)!.k)].join()).join('  '));
console.log({
  floors: floors.length,
  rods: RODS.length,
  viewers: VIEWERS.length,
  fires: FIRES.length,
  springs: SPRINGS.length,
  stalls: STALLS.length,
  kites: KITES.length,
});
for (const [k, l] of Object.entries(rods)) console.log(k, l.length);
