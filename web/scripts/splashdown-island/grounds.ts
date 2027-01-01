// node scripts/splashdown-island/grounds.ts
// Picks the show grounds, where visitors set up, and writes them into games/splashdown/visitors/grounds.ts as GROUNDS.
// Run it after changing the island, then clearings.ts.
// Each is on a slope gentle enough to level, with nothing on it but what grows and lies about, and well away from every
// road, path, building, water and find. Whoever wants to can walk to it and away again.
import { readFileSync, writeFileSync } from 'node:fs';
import { Kit } from '../../engine/kit.ts';
import { buildLevel } from '../../games/splashdown/level.ts';
import { kitOptions, standing, type Level } from '../../engine/level.ts';
import { pieceOf } from '../../games/splashdown/pieces/index.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { lieAt } from '../../engine/world.ts';
import { LOOT, PLACES } from '../../games/splashdown/places.ts';
import { GREENS } from './greens.ts';
import { hanging } from './reach.ts';
import { LOOSE, WIDE, beyond, cleared, eased, type Ground } from '../../games/splashdown/visitors/grounds.ts';

/**
 * How many, how far apart at least, how far one may be from level before, in metres, how much overhead must be clear,
 * how wide a rim may be, and how far from the edge anything built must stand, so there is room to get at its doors and
 * ladders past whatever a visitor sets out.
 */
const MOST = 14;
const APART = 44;
const SLOPE = 8;
const HEAD = 20;
const RIM = 7;
const ELBOW = 1;
const NAMES = [
  'Bison Meadow',
  'Larkspur Meadow',
  'Huckleberry Flat',
  'Elk Glade',
  'Cricket Green',
  'Foxglove Bank',
  'Juniper Flat',
  'Marmot Green',
  'Bluebell Clearing',
  'Quail Hollow',
  'Thistle Field',
  'Badger Green',
];
const SHORES = ['Sandpiper Strand', 'Pelican Sands', 'Driftwood Strand', 'Tern Beach'];
const level = JSON.parse(
  readFileSync(new URL('../../games/splashdown/levels/island.json', import.meta.url), 'utf8'),
) as Level;
const k = new Kit(kitOptions(level));
const whose: number[] = [];
const all = level.pieces.map(p => ({ p, q: pieceOf(p.piece) })).sort((a, b) => a.q.phase - b.q.phase);
all.forEach(({ p, q }, n) => {
  const from = k.boxes.length;
  k.placed(p.x, standing(k, p, q), p.z, p.turn ?? 0, () => q.build(k, p.set));
  for (let i = from; i < k.boxes.length; i++) whose[i] = n;
});
const w = k.done();
const W = w.w;
const D = w.d;
const { h, cap, lie } = w.terrain;
const at = (x: number, z: number) => (z + D / 2) * W + x + W / 2;
/** Colours of open ground: not a road, a path, bare rock or a floor. */
const natural = new Set([
  ...(level.ground ?? []),
  ...Object.entries(level.undergrowth ?? {})
    .filter(([c, v]) => c && !['path', 'pads', 'stones'].includes(v))
    .map(([c]) => c),
]);
const sandy = new Set(
  Object.entries(level.undergrowth ?? {})
    .filter(([, v]) => v === 'sand' || v === 'dune')
    .map(([c]) => c),
);
/** Columns that must be left as they are, and what loose pieces reach into each. */
const kept = new Uint8Array(W * D);
const built = new Uint8Array(W * D);
const loose = new Map<number, Set<number>>();
for (let c = 0; c < W * D; c++) {
  if (!natural.has(cap[c]) || (lie && Math.abs(lie[c] - h[c]) > 0.01)) kept[c] = 1;
}
for (const q of w.water) {
  for (let z = q.z0; z < q.z1; z++) {
    for (let x = q.x0; x < q.x1; x++) {
      if (h[at(Math.floor(x), Math.floor(z))] < q.y + 0.3) kept[at(Math.floor(x), Math.floor(z))] = 1;
    }
  }
}
w.boxes.forEach((b, i) => {
  const n = whose[i];
  const piece = n === undefined ? '' : all[n].p.piece;
  if (piece === 'drawn-land') return;
  for (let z = Math.max(-D / 2, Math.floor(b.z0)); z <= Math.min(D / 2 - 1, Math.ceil(b.z1) - 1); z++) {
    for (let x = Math.max(-W / 2, Math.floor(b.x0)); x <= Math.min(W / 2 - 1, Math.ceil(b.x1) - 1); x++) {
      const c = at(x, z);
      if (b.y0 > h[c] + HEAD) continue;
      if (!LOOSE.has(piece)) {
        kept[c] = built[c] = 1;
      } else {
        const s = loose.get(c);
        if (s) s.add(n);
        else loose.set(c, new Set([n]));
      }
    }
  }
});
// Whoever climbs a ladder needs room behind them as well.
for (const b of w.ladders) {
  for (let z = Math.floor(b.z0) - 1; z <= Math.ceil(b.z1); z++) {
    for (let x = Math.floor(b.x0) - 1; x <= Math.ceil(b.x1); x++) {
      if (Math.abs(x) < W / 2 && Math.abs(z) < D / 2) built[at(x, z)] = 1;
    }
  }
}
for (const [x, y, z] of LOOT) {
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const c = at(Math.floor(x) + i, Math.floor(z) + j);
      if (y > h[c] - 3) kept[c] = 1;
    }
  }
}
// Nor under a zip line, where a ride sets people down, on anything to find, or in the way of what drives out of a shed.
const keep = (x: number, z: number, r: number) => {
  for (let j = Math.floor(z - r); j <= z + r; j++) {
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (Math.abs(i) < W / 2 && Math.abs(j) < D / 2) kept[at(i, j)] = 1;
    }
  }
};
// A spawn has no boxes. Keep both sides of the starting square clear of a bank raised by the show.
for (const p of w.scattered) keep(p.x, p.z, 1);
for (const m of w.marks ?? []) {
  const to = m.to && { x: m.to[0], y: m.to[1], z: m.to[2] };
  keep(m.x, m.z, 3);
  if (to) keep(to.x, to.z, 4);
  if (to && m.kind === 'zip') {
    for (let u = 0; u <= 1; u += 0.01) {
      const p = hanging(m, to, u);
      if (p.y - lieAt(w, p.x, p.z) < HEAD) keep(p.x, p.z, 3);
    }
  }
  if (m.is === 'cart' || m.is === 'buggy') {
    for (let d = 2; d < 20; d += 2) keep(m.x - Math.sin(m.yaw) * d, m.z - Math.cos(m.yaw) * d, 3);
  }
}

/**
 * Levels a square to the height that moves the least earth, and eases the land round it as far as it can without
 * touching what must be kept.
 */
function level_(x: number, z: number): (Ground & { cost: number }) | null {
  const ys: number[] = [];
  const r = WIDE / 2;
  let sand = 0;
  for (let j = z - r; j < z + r; j++) {
    for (let i = x - r; i < x + r; i++) {
      const c = at(i, j);
      if (kept[c]) return null;
      ys.push(h[c]);
      if (sandy.has(cap[c])) sand++;
    }
  }
  for (let j = z - r - ELBOW; j < z + r + ELBOW; j++) {
    for (let i = x - r - ELBOW; i < x + r + ELBOW; i++) {
      if (built[at(i, j)]) return null;
    }
  }
  ys.sort((a, b) => a - b);
  if (ys.at(-1)! - ys[0] > SLOPE) return null;
  const y = ys[Math.floor(ys.length / 2)];
  // As wide a rim on each side as moves nothing that must be kept, then its corners.
  const rim: [number, number, number, number] = [0, 0, 0, 0];
  const moves = (c: number, d: number) => d > 0 && d < Infinity && eased(h[c] * 2, y * 2, d) !== h[c] * 2;
  const around = (f: (c: number, d: number) => void, m = Math.max(...rim)) => {
    for (let j = z - r - m; j < z + r + m; j++) {
      for (let i = x - r - m; i < x + r + m; i++) {
        const d = beyond({ x, z, rim }, i, j);
        if (d < Infinity) f(at(i, j), d);
      }
    }
  };
  const spoils = () => {
    let bad = false;
    around((c, d) => {
      if (kept[c] && moves(c, d)) bad = true;
    });
    return bad;
  };
  for (let s = 0; s < 4; s++) {
    while (rim[s] < RIM) {
      rim[s]++;
      if (spoils()) {
        rim[s]--;
        break;
      }
    }
  }
  const off = new Set<number>();
  let steep = 0;
  // Trees in the rim whose ground moves are cleared too, or they would stand in the air or be buried.
  around((c, d) => {
    if (!d || d === 1 || moves(c, d)) {
      for (const n of loose.get(c) ?? []) off.add(n);
    }
  });
  // How high a bank is left past the rim, along each side.
  for (let i = -r; i < r; i++) {
    for (const [a, b, n] of [
      [x + i, z - r - rim[0] - 1, 0],
      [x + r + rim[1], z + i, 1],
      [x + i, z + r + rim[2], 2],
      [x - r - rim[3] - 1, z + i, 3],
    ])
      steep += Math.max(0, Math.abs(h[at(a, b)] - y) - (rim[n] + 1) / 2) / (4 * 2 * r);
  }
  return {
    name: '',
    x,
    z,
    y,
    rim,
    ...(sand > ys.length / 2 ? { bare: 'sand' } : {}),
    cleared: [...off].map(n => [all[n].p.x, all[n].p.z] as const),
    cost: ys.at(-1)! - ys[0] + steep * 6,
  };
}
const found: (Ground & { cost: number })[] = [];
for (let z = -D / 2 + 20; z < D / 2 - 20; z++) {
  for (let x = -W / 2 + 20; x < W / 2 - 20; x++) {
    const g = level_(x, z);
    if (g) found.push(g);
  }
}
// Those the island leaves open for them first, then whatever else is best.
const left = (g: Ground) => GREENS.some(([x, z]) => Math.abs(g.x - x) < 3 && Math.abs(g.z - z) < 3);
found.sort((a, b) => Number(left(b)) - Number(left(a)) || a.cost - b.cost);
const grounds: Ground[] = [];
for (const { cost, ...g } of found) {
  if (grounds.length >= MOST || !grounds.every(o => Math.hypot(o.x - g.x, o.z - g.z) >= APART)) continue;
  // Somewhere that can be walked to from the middle of the island and away again, once it is there.
  g.name = g.bare ? SHORES[grounds.filter(o => o.bare).length] : NAMES[grounds.filter(o => !o.bare).length];
  grounds.push(g);
  console.log(
    `${g.name} ${g.x}, ${g.z} at ${g.y}, rim ${g.rim.join(' ')}, ${g.cleared.length} cleared, ${cost.toFixed(1)}: ${Math.round(Math.min(...PLACES.map(p => Math.hypot(p.x - g.x, p.z - g.z))))} m from ${[...PLACES].sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0].name}`,
  );
}
const made = buildLevel(cleared(level, grounds));
const nav = buildNav(made);
const farm = PLACES.find(p => p.name === 'Harvest Farm')!;
let from = -1;
for (let r = 0; r < 40 && from < 0; r += 0.5) {
  for (let a = 0; a < 6.28 && from < 0; a += 0.4) {
    const x = farm.x + r * Math.cos(a);
    const z = farm.z + r * Math.sin(a);
    const q = nodeAt(nav, x, lieAt(made, x, z), z, 0.75);
    if (q >= 0 && !nav.off[q] && !nav.wet[q]) from = q;
  }
}
const there = flood(nav, [from]);
const back = flood(nav, [from], { back: true });
const good = grounds.filter(g => {
  const q = nodeAt(nav, g.x, g.y, g.z);
  const ok = q >= 0 && there[q] && back[q];
  if (!ok) console.log(`${g.name} is cut off`);
  return ok;
});
for (const [x, y, z] of LOOT) {
  const q = nodeAt(nav, x, y, z, 0.75);
  if (q < 0 || !there[q] || !back[q]) console.log(`The find at ${x}, ${y}, ${z} can no longer be got to`);
}
const file = new URL('../../games/splashdown/visitors/grounds.ts', import.meta.url);
const text = readFileSync(file, 'utf8');
const start = text.indexOf('[\n', text.indexOf('export const GROUNDS'));
const end = text.indexOf('];', start);
const q = (s: string) => `'${s.replaceAll("'", '’')}'`;
writeFileSync(
  file,
  `${text.slice(0, start)}[\n${good.map(g => `  { name: ${q(g.name)}, x: ${g.x}, z: ${g.z}, y: ${g.y}, rim: [${g.rim.join(', ')}],${g.bare ? ` bare: ${q(g.bare)},` : ''} cleared: [${g.cleared.map(p => `[${p.join(', ')}]`).join(', ')}] },\n`).join('')}${text.slice(end)}`,
);
