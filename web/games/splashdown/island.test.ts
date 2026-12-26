import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { FAR, leap, setOff } from '../../scripts/splashdown-island/drives.ts';
import { inLane } from '../../scripts/splashdown-island/lanes.ts';
import { breath, footing, missed, rideAt, shores, snags, Swum } from '../../scripts/splashdown-island/reach.ts';
import { buildLevel } from './level.ts';
import { type Level } from '../../engine/level.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { unpack } from './pieces/country.ts';
import { pieceOf } from './pieces/index.ts';
import { fits } from '../../engine/body.ts';
import { isClear, layout, type Crate } from './drops/supply.ts';
import { ridesOf } from './rides/lines.ts';
import { cleared, GROUNDS, LOOSE, WIDE } from './visitors/grounds.ts';
import { HALF } from '../../engine/numbers.ts';
import { groundAt, overlaps, waterAt, type Mark } from '../../engine/world.ts';

/** The island in the game, or a draft of it: ISLAND names a folder with an island.json and a places.ts. */
const draft = process.env.ISLAND;
const from = (file: string, live: string) =>
  draft ? pathToFileURL(resolve(draft, file)) : new URL(live, import.meta.url);
const { ASHORE, CLEARINGS, LOOT, PLACES } = (await import(
  from('places.ts', './places.ts').href
)) as typeof import('./places.ts');

const level = cleared(JSON.parse(readFileSync(from('island.json', './levels/island.json'), 'utf8')) as Level);
const world = buildLevel(level);
const nav = buildNav(world);
const at = ([x, y, z]: readonly [number, number, number]) => `${x}, ${y}, ${z}`;
/** Whether feet there have a floor under them. */
const floored = (x: number, y: number, z: number) =>
  groundAt(world, x, z) >= y - 0.06 || overlaps(world, x - HALF, y - 0.1, z - HALF, x + HALF, y, z + HALF);
/** Somewhere to stand in the open at a place, as near its middle as there is. */
function ground(x: number, z: number) {
  for (let r = 0; r <= 40; r += 0.5) {
    for (let a = 0; a < Math.PI * 2; a += 0.4) {
      const X = x + r * Math.cos(a);
      const Z = z + r * Math.sin(a);
      const y = groundAt(world, X, Z);
      const q = nodeAt(nav, X, y, Z, 0.75);
      if (q >= 0 && !nav.off[q] && !nav.low[q] && !nav.wet[q] && Math.abs(nav.y[q] - y) < 0.1) return q;
    }
  }
  return -1;
}
const starts = ASHORE.map(p => ground(p.x, p.z));
// One place stands for them all, as long as each can be walked to from it and back.
const there = flood(nav, [starts[0]]);
const back = flood(nav, [starts[0]], { back: true });

test('the island is as big as four Castle Creeks and not too heavy', () => {
  assert.deepEqual([world.w, world.d], [640, 560]);
  assert.equal(world.bases.length + world.stands.length + world.spawns.length, 0, 'nothing on it belongs to a team');
  assert.ok(world.boxes.filter(b => !b.deco).length < 90_000);
});

test("its walls can't be climbed", () => {
  assert.ok(world.sheer);
});

test('there are sixteen to twenty-one places, four of them out at sea, well apart and on the map', () => {
  // More than that and their names run into one another on the map.
  assert.ok(PLACES.length >= 16 && PLACES.length <= 21);
  assert.equal(PLACES.length - ASHORE.length, 4);
  assert.equal(new Set(PLACES.map(p => p.name)).size, PLACES.length);
  for (const [i, p] of PLACES.entries()) {
    assert.ok(Math.abs(p.x) < world.w / 2 && Math.abs(p.z) < world.d / 2, p.name);
    for (const q of PLACES.slice(i + 1))
      assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 55, `${p.name} is next to ${q.name}`);
  }
});

test('anyone can walk from each place to every other', () => {
  for (const [i, p] of ASHORE.entries()) {
    assert.ok(starts[i] >= 0, `${p.name} has nowhere to stand`);
    assert.ok(there[starts[i]] && back[starts[i]], `${p.name} is cut off`);
  }
});

test('all loot lies on a dry floor with room to stand, and can be walked to and away from', () => {
  assert.ok(LOOT.length >= 240 && LOOT.length <= 320, `${LOOT.length} spots`);
  for (const l of LOOT) {
    const [x, y, z] = l;
    const q = nodeAt(nav, x, y, z, 0.75);
    assert.ok(fits(world, x, y + 0.01, z), `no room at ${at(l)}`);
    assert.ok(floored(x, y, z), `no floor at ${at(l)}`);
    assert.equal(waterAt(world, x, y, z), undefined, `under water at ${at(l)}`);
    assert.ok(q >= 0 && Math.abs(nav.y[q] - y) < 0.3, `nowhere to stand at ${at(l)}`);
    assert.ok(there[q], `no way to ${at(l)}`);
    assert.ok(back[q], `no way back from ${at(l)}`);
  }
});

test('supply drops land on level ground under open sky that can be walked to and away from', () => {
  assert.ok(CLEARINGS.length >= 90);
  for (const l of CLEARINGS) {
    const p: Crate['p'] = [...l];
    assert.ok(isClear(world, p), `no room, or something over ${at(l)}`);
    assert.equal(rideAt(world, p[0], p[2]), null, `in the way at ${at(l)}`);
    for (const [x, y, z] of [p, ...layout(p)]) {
      const q = nodeAt(nav, x, y, z, 0.75);
      assert.equal(waterAt(world, x, y + 0.05, z), undefined, `under water at ${at(l)}`);
      assert.ok(q >= 0 && there[q] && back[q], `no way to ${at(l)} or back`);
    }
  }
});

test('most of the loot is at the places, and every place on land has some', () => {
  const near = (p: (typeof PLACES)[number]) => LOOT.filter(([x, , z]) => Math.hypot(x - p.x, z - p.z) <= p.r).length;
  for (const p of ASHORE) assert.ok(near(p) >= 8, `${p.name} has ${near(p)}`);
  const all = PLACES.reduce((n, p) => n + near(p), 0) / LOOT.length;
  assert.ok(all > 0.6 && all < 0.8, `${Math.round(all * 100)}%`);
});

test('solo spawns are dry, clear and joined up', () => {
  assert.ok(world.scattered.length >= 60 && world.scattered.length <= 120, `${world.scattered.length} spawns`);
  for (const s of world.scattered) {
    const q = nodeAt(nav, s.x, s.y, s.z, 0.75);
    assert.ok(
      fits(world, s.x, s.y + 0.01, s.z) && waterAt(world, s.x, s.y, s.z) === undefined,
      `spawn at ${s.x}, ${s.z}`,
    );
    assert.ok(q >= 0 && there[q] && back[q], `spawn at ${s.x}, ${s.z} is cut off`);
  }
});

// ---- Out at sea, up in the air and well hidden
/** Where someone can get to who swims and takes rides as well, and gets off again. */
const swum = new Swum(world);
const brinks = shores(world, nav);
const landings = world
  .marks!.filter(m => m.to)
  .map(m => footing(nav, spot(m)))
  .filter(i => i >= 0);
const got = flood(nav, [starts[0], ...brinks, ...landings]);
const away = flood(nav, [starts[0], ...brinks], { back: true });
function spot(m: Mark) {
  return { x: m.to![0], y: m.to![1], z: m.to![2] };
}
const marksOf = (kind: string) => world.marks!.filter(m => m.kind === kind);
const name = (m: Mark) => `${m.is ?? ''} ${m.kind} at ${at([m.x, m.y, m.z])}`.trim();
const canReach = (m: Mark, r = 2.2) => {
  const q = footing(nav, m, r);
  return (q >= 0 && !!got[q]) || swum.near(m.x, m.y + 1, m.z, r);
};
/** Those put down by themselves, and not by a piece that sees to its own. */
const lone = (kind: string) =>
  marksOf(kind).filter(m =>
    level.pieces.some(p => (p.piece === 'mark' || p.piece === 'pirate-chest') && p.x === m.x && p.z === m.z),
  );

test('there is as much to find off the beaten track as there should be, none of it inside anything', () => {
  const chests = marksOf('chest');
  const gilded = chests.filter(m => m.is === 'gilded').length;
  const finds = marksOf('loot').length;
  assert.ok(gilded >= 5 && gilded <= 8, `${gilded} gilded chests`);
  assert.ok(chests.length - gilded >= 20 && chests.length - gilded <= 30, `${chests.length - gilded} wooden chests`);
  assert.ok(finds >= 120 && finds <= 260, `${finds} finds`);
  for (const kind of ['chest', 'loot', 'secret', 'vent', 'zip', 'cable']) {
    for (const m of marksOf(kind))
      assert.ok(
        !overlaps(world, m.x - 0.2, m.y + 0.95, m.z - 0.2, m.x + 0.2, m.y + 1.2, m.z + 0.2),
        `${name(m)} is inside something`,
      );
  }
});

test('every chest can be walked, swum or ridden to, and so can every secret', () => {
  for (const m of [...lone('chest'), ...lone('secret')]) assert.ok(canReach(m), `no way to the ${name(m)}`);
  // Those in a temple or a wreck are up to it, but there has to be a way there.
  for (const m of marksOf('chest')) assert.ok(canReach(m, 10), `nowhere near the ${name(m)}`);
  for (const m of marksOf('loot')) {
    if (m.y < 0) assert.ok(canReach(m, 6), `nobody can swim to the ${name(m)}`);
  }
});

test('there are twenty secrets, each once, and each has a name', () => {
  const table = JSON.parse(
    readFileSync(new URL('../../scripts/splashdown-island/secrets.json', import.meta.url), 'utf8'),
  ) as { n: number; name: string }[];
  const all = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.deepEqual(
    marksOf('secret')
      .map(m => m.n)
      .sort((a, b) => a! - b!),
    all,
  );
  assert.deepEqual(
    table.map(s => s.n),
    all,
  );
  assert.equal(new Set(table.map(s => s.name)).size, 20);
});

test('zip lines hang clear of everything from end to end, and end somewhere to walk on from', () => {
  const zips = marksOf('zip');
  assert.ok(zips.length >= 6);
  for (const m of zips) {
    const to = spot(m);
    const hit = snags(world, m, to);
    const q = footing(nav, to);
    assert.equal(
      hit.length,
      0,
      `${name(m)} runs into something at ${hit
        .slice(0, 1)
        .map(p => `${p.x.toFixed()}, ${p.y.toFixed()}, ${p.z.toFixed()}`)
        .join()}`,
    );
    assert.ok(m.y > to.y + 4, `${name(m)} hardly falls`);
    assert.ok(q >= 0 && away[q], `${name(m)} ends where nobody can go on from`);
    assert.ok(footing(nav, m, 3.5) >= 0 && got[footing(nav, m, 3.5)], `no way up to the ${name(m)}`);
  }
});

test('cannons shoot people over everything and onto open ground', () => {
  for (const m of marksOf('cannon')) {
    const to = spot(m);
    const q = footing(nav, to);
    assert.equal(missed(world, m, to).length, 0, `${name(m)} shoots people into something`);
    assert.ok(q >= 0 && away[q], `${name(m)} drops people where they are stuck`);
    assert.ok(
      !overlaps(world, to.x - 1.5, to.y + 0.6, to.z - 1.5, to.x + 1.5, to.y + 20, to.z + 1.5),
      `something stands where the ${name(m)} shoots`,
    );
  }
});

test('the cable car stops where its marks lead, and runs into nothing on the way', () => {
  const stops = marksOf('cable');
  assert.ok(stops.length >= 3);
  for (const m of stops)
    assert.ok(
      stops.some(o => o !== m && Math.hypot(o.x - m.to![0], o.z - m.to![2]) < 5),
      `${name(m)} leads nowhere`,
    );
  for (const c of ridesOf(world).cables) {
    for (const t of c.tracks) {
      for (let i = 0; i < t.x.length; i++) {
        const [x, y, z] = [t.x[i], t.y[i], t.z[i]];
        if (t.stops.some(s => Math.abs(s - i / 2) < 4.5)) continue;
        assert.ok(
          !overlaps(world, x - 0.9, y + 0.05, z - 0.9, x + 0.9, y + 3.5, z + 0.9),
          `a cable car runs into something at ${at([Math.round(x), Math.round(y), Math.round(z)])}`,
        );
      }
    }
  }
});

test('there is gentle, open ground for every show that may come to visit', () => {
  assert.ok(GROUNDS.length >= 14, `only ${GROUNDS.length} show grounds`);
  for (const m of [...marksOf('chest'), ...marksOf('secret')])
    assert.ok(
      !GROUNDS.some(
        g => Math.max(Math.abs(g.x - m.x), Math.abs(g.z - m.z)) < WIDE / 2 && m.y > g.y - 2 && m.y < g.y + 4,
      ),
      `the ${name(m)} is under a show`,
    );
});

test('boats float, and wheels and the balloon stand on dry ground with room to set off', () => {
  const craft = marksOf('craft');
  const kinds = new Set(craft.map(m => m.is));
  for (const is of ['buggy', 'cart', 'jetski', 'speedboat', 'sub', 'balloon', 'pedalo'])
    assert.ok(kinds.has(is), `there is no ${is}`);
  for (const m of craft) {
    const y = waterAt(world, m.x, m.y - 0.3, m.z);
    const deep = y === undefined ? 0 : y - groundAt(world, m.x, m.z);
    if (['jetski', 'speedboat', 'sub', 'pedalo'].includes(m.is!))
      assert.ok(deep >= (m.is === 'sub' ? 2.4 : 0.8), `the ${name(m)} is aground in ${deep.toFixed(1)} m`);
    else assert.equal(y, undefined, `the ${name(m)} is in the water`);
    if (m.is === 'balloon')
      assert.ok(
        !overlaps(world, m.x - 3.4, m.y + 4, m.z - 3.4, m.x + 3.4, m.y + 40, m.z + 3.4),
        `the ${name(m)} can't go up`,
      );
  }
});

test('every dock, stand, shed, ramp, balloon, zip line, cable car and cannon on land can be walked to, and away from', () => {
  const far = (x: number, z: number) =>
    Math.min(...PLACES.filter(p => p.sea).map(p => Math.hypot(p.x - x, p.z - z) - p.r)) < 0 ||
    Math.hypot(x - 126, z + 254) < 20;
  const walked = (x: number, y: number, z: number, r: number, up: number) => {
    for (let i = 0; i < nav.x.length; i++) {
      if (
        there[i] &&
        back[i] &&
        !nav.off[i] &&
        Math.abs(nav.y[i] - y) < up &&
        Math.hypot(nav.x[i] - x, nav.z[i] - z) < r
      )
        return true;
    }
    return false;
  };
  for (const p of level.pieces) {
    if (
      ['boat-dock', 'golf-cart-stand', 'buggy-shed', 'balloon-field', 'stunt-ramp'].includes(p.piece) &&
      !far(p.x, p.z)
    ) {
      const wet = waterAt(world, p.x, -1.2, p.z) !== undefined;
      if (p.piece === 'stunt-ramp' && wet) continue;
      const y = p.piece === 'boat-dock' ? groundAt(world, p.x, p.z) + (p.y ?? 0) : groundAt(world, p.x, p.z);
      assert.ok(
        walked(p.x, y, p.z, 6, p.piece === 'boat-dock' ? 0.4 : 2.5),
        `nobody can walk to the ${p.piece} at ${p.x}, ${p.z}`,
      );
    }
  }
  for (const m of ['zip', 'cable', 'cannon'].flatMap(k => marksOf(k))) {
    if (!far(m.x, m.z)) assert.ok(walked(m.x, m.y, m.z, 3.5, 1.5), `nobody can walk to the ${name(m)}`);
  }
});

test('whatever there is to drive has room where it waits, and gets clean away', () => {
  for (const m of marksOf('craft')) {
    if (m.is !== 'balloon') {
      const s = setOff(world, m);
      assert.ok(s.fits, `the ${name(m)} has no room`);
      assert.ok(s.slid < 0.3, `the ${name(m)} slides ${s.slid.toFixed(1)} m by itself`);
      assert.ok(
        s.went > FAR[m.is as keyof typeof FAR],
        `the ${name(m)} gets no further than ${s.went.toFixed(1)} m, to ${at([s.at.x, s.at.y, s.at.z])}`,
      );
    }
  }
});

test('nothing stands in the way up to a stunt ramp or where its leap comes down, and a buggy or a jet ski goes over each', () => {
  const ramps = level.pieces.filter(p => p.piece === 'stunt-ramp');
  assert.ok(ramps.length >= 6);
  for (const r of ramps) {
    const where = `the ramp at ${r.x}, ${r.z}`;
    for (const p of level.pieces) {
      if (LOOSE.has(p.piece) && p.piece !== 'free-for-all-spawn')
        assert.ok(!inLane(r, p.x, p.z, 0.5), `the ${p.piece} at ${p.x}, ${p.z} is in the way of ${where}`);
    }
    for (const g of GROUNDS) assert.ok(!inLane(r, g.x, g.z, WIDE / 2), `${g.name} is in the way of ${where}`);
    for (const aside of [-1.2, -0.7, 0, 0.7, 1.2]) {
      for (const boost of [false, true]) {
        const l = leap(world, r, aside, boost, 25);
        const how = `${where}, ${aside} m off its middle${boost ? ' and boosting' : ''}: ${JSON.stringify(l)}`;
        assert.ok(l.back >= 10, how);
        assert.equal(l.hit, undefined, how);
        assert.ok(l.lip > 8 && l.down > 6, how);
      }
    }
  }
});

test('a diver is never far from a breath, up, at a vent or in a room of air', () => {
  const vents = marksOf('vent');
  for (const kind of ['loot', 'chest', 'secret']) {
    for (const m of marksOf(kind)) {
      if (waterAt(world, m.x, m.y + 0.5, m.z) !== undefined && m.y < 0) {
        const far = breath(world, { x: m.x, y: m.y + 1, z: m.z }, vents);
        assert.ok(far < 19, `${far.toFixed(1)} m from the ${name(m)}`);
      }
    }
  }
});

test('nobody can see in under the side of a river, where no ground is drawn', () => {
  // The land as it was drawn, as there are caves under some of it.
  const land = level.pieces.find(p => p.piece === 'drawn-land')!.set as { heights: string[]; w: number };
  const levels = unpack(land.heights, land.w);
  const drawn = (x: number, z: number) => levels[Math.floor(z + level.d / 2) * land.w + Math.floor(x + land.w / 2)] / 2;
  const sea = Math.min(...world.water.map(q => q.y)) + 0.01;
  const strips = world.water.filter(q => q.y > sea);
  const bad = new Set<string>();
  for (const { x0, z0, x1, z1, y } of strips) {
    for (let x = x0 + 0.5; x < x1; x++) {
      for (let z = z0 + 0.5; z < z1; z++) {
        const bed = drawn(x, z);
        if (bed >= y) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const [X, Z] = [x + dx, z + dz];
          const beside = world.water.filter(q => X > q.x0 && X < q.x1 && Z > q.z0 && Z < q.z1).map(q => q.y);
          // Only the sea can be seen into.
          const low = Math.max(bed, drawn(X, Z), ...beside.filter(h => h > sea));
          if (low > y - 0.02) continue;
          const [ex, ez] = [x + dx * 0.47, z + dz * 0.47];
          const shut = (h: number) =>
            world.boxes.some(b => b.x0 < ex && b.x1 > ex && b.z0 < ez && b.z1 > ez && b.y0 < h && b.y1 > h);
          if (!shut(low + 0.01) || !shut((low + y) / 2) || !shut(y - 0.01)) bad.add(at([x, y, z]));
        }
      }
    }
  }
  assert.deepEqual([...bad], []);
});

test('nobody falls into deep water off a beach', () => {
  const land = level.pieces.find(p => p.piece === 'drawn-land')!.set as {
    heights: string[];
    cover: string[];
    w: number;
    colours: string[];
  };
  const Y = unpack(land.heights, land.w);
  const cover = unpack(land.cover, land.w);
  const sands = new Set(['#f0d9a0', '#e6cb8e'].map(c => land.colours.indexOf(c) + 1));
  const docks = level.pieces.filter(p => p.piece === 'boat-dock');
  const bad: string[] = [];
  for (let i = 6; i < land.w - 6; i++) {
    for (let k = 6; k < level.d - 6; k++) {
      const c = k * land.w + i;
      const x = i - land.w / 2;
      const z = k - level.d / 2;
      if (Y[c] > 1 || Y[c] < 0 || !sands.has(cover[c]) || docks.some(d => Math.hypot(d.x - x, d.z - z) < 22)) continue;
      for (const [a, b] of [
        [5, 0],
        [-5, 0],
        [0, 5],
        [0, -5],
      ]) {
        if (Y[c + a + b * land.w] < -7) bad.push(`${x + a}, ${z + b}`);
      }
    }
  }
  assert.equal(bad.length, 0, `deep at ${bad.slice(0, 5).join(' and ')}`);
});

test('nothing stands in the way of a door', () => {
  const back = (t: number, x: number, z: number) => {
    for (let i = t; i < 4; i++) [x, z] = [-z, x];
    return [x, z];
  };
  const things = level.pieces.filter(p => ['Nature and rock', 'Cover and props'].includes(pieceOf(p.piece).group));
  const bad: string[] = [];
  for (const h of level.pieces) {
    if (h.piece !== 'park-house' && h.piece !== 'seaside-hall') continue;
    const { fields } = pieceOf(h.piece);
    const of = (k: string) => (h.set as Record<string, unknown> | undefined)?.[k] ?? fields[k]?.is;
    const deep = [of('d'), of('w')].map(v => Number(v) / 2);
    for (const [i, side] of ['s', 'west', 'n', 'e'].entries()) {
      for (const [along, wide, sill] of (of(side) ?? []) as number[][]) {
        if (sill) continue;
        // As the house itself has it: how far out from the wall each thing is, and how far to the side of the door.
        for (const p of things) {
          const [x, z] = back(h.turn ?? 0, p.x - h.x, p.z - h.z);
          const out = [z, -x, -z, x][i] - deep[i % 2];
          const off = Math.abs((i % 2 ? z : x) - along);
          if (out > 0 && out < 4 && off < wide / 2 + 0.3)
            bad.push(`a ${p.piece} at ${p.x}, ${p.z} before the ${String(of('sign') ?? 'house')} at ${h.x}, ${h.z}`);
        }
      }
    }
  }
  assert.deepEqual(bad, []);
});
