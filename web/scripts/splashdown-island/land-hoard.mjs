// node scripts/splashdown-island/land-hoard.mjs
// Hides treasure about the draft land.mjs wrote, once everything else stands: chests, finds nobody can walk to, and
// marks for the secrets. Adds them to island.json, and writes secrets.json here.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildLevel } from '../../games/splashdown/level.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { unpack } from '../../games/splashdown/pieces/country.ts';
import { fits } from '../../engine/body.ts';
import { airy, cast, groundAt, overlaps, waterAt } from '../../engine/world.ts';
import { allSeasons, bareGround, fitsPlinth } from './bare.ts';
import { CHESTS, ROOFS, SECRETS } from './hoard.mjs';
import { onGreen } from './greens.ts';
import { Swum, afoot, shores } from './reach.ts';
import { SUNK } from './sea.mjs';
import { hash } from './sums.mjs';

const dir = new URL('../../node_modules/.cache/splashdown/draft/', import.meta.url);
const file = new URL('island.json', dir);
const level = JSON.parse(readFileSync(file, 'utf8'));
const { sites, places, bare } = JSON.parse(readFileSync(new URL('places.json', dir), 'utf8'));
// Whatever was hidden last time comes after all the rest.
level.pieces.length = bare;
const lap = (t => name => {
  const now = performance.now();
  console.log(`${name} ${Math.round(now - t)} ms`);
  t = now;
})(performance.now());
/** The land as it is drawn, before any cave is dug in it: what a piece's height is measured from. */
const drawn = level.pieces[0].set;
const heights = unpack(drawn.heights, drawn.w);
const land = (x, z) => heights[Math.floor(z + 0.01 + level.d / 2) * drawn.w + Math.floor(x + 0.01 + drawn.w / 2)] / 2;
const w = buildLevel(level);
const clear = bareGround(w, allSeasons(w));
const n = buildNav(w);
const swum = new Swum(w);
const more = [];
const home = places.find(p => p.name === 'Boardwalk Park');
/** Where a walk from the park gets to, and where that, a swim and the rides do. */
const walked = flood(n, [afoot(w, n, home)]);
const rides = w.marks
  .filter(m => m.to)
  .map(m => nodeAt(n, m.to[0], m.to[1], m.to[2], 1.2))
  .filter(i => i >= 0);
const got = flood(n, [afoot(w, n, home), ...shores(w, n), ...rides]);
const put = (piece, x, y, z, set, turn = 0) =>
  more.push({
    piece,
    x,
    z,
    y: Math.round((y - land(x, z)) * 100) / 100,
    ...(turn ? { turn } : {}),
    ...(set ? { set } : {}),
  });
const TURN = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];
const room = (x, y, z, r, h = 1.8) => !overlaps(w, x - r, y + 0.05, z - r, x + r, y + h, z + r);
// A navigation point may have just one foot on a ledge. Check under the actual item too.
const supported = (x, y, z, r, d) =>
  [-r, r].every(a =>
    [-d, d].every(b => {
      const floor = cast(w, x + a, y + 0.2, z + b, 0, -1, 0, 0.3);
      return floor && Math.abs(floor.y - y) < 0.05;
    }),
  );
/** How far it is that way before something is in it, up to `far`. */
const sees = (x, y, z, dx, dz, far) => cast(w, x, y + 0.9, z, dx, 0, dz, far)?.dist ?? far;

lap('built');

// ---- Chests
/** The best spot for one, but for those it has been turned away from. */
const choose = c => {
  let best = null;
  let most = -Infinity;
  const weigh = (x, y, z, under) => {
    if (
      c.not?.some(p => Math.hypot(p.x - x, p.z - z) < 1.6 && Math.abs(p.y - y) < 1) ||
      !room(x, y, z, 0.72, 1.3) ||
      // Carpet and thin floor trim can run under the feet of a chest.
      !clear({ x, y: y + 0.05, z }, 0.72, 1.25)
    )
      return;
    const open = TURN.map(([a, b]) => sees(x, y, z, a, b, 5));
    const turn = open.indexOf(Math.max(...open));
    const [a, b] = TURN[turn];
    // The base is 1.3 by 0.8 m, with the hinge across its long edge.
    if (!supported(x, y, z, a ? 0.4 : 0.65, a ? 0.65 : 0.4)) return;
    const back = open[(turn + 2) % 4];
    if (open[turn] < 2.2) return;
    // A corner is best, then a wall behind it, and where it can be stood before.
    const sides = open.filter((v, i) => i !== turn && v < 1.9).length;
    const near = Math.hypot(x - c.x, z - c.z);
    if (!under) {
      const q = nodeAt(n, x + a * 1.3, y, z + b * 1.3, 0.6);
      if (q < 0 || !got[q] || n.low[q]) return;
    }
    const roof = cast(w, x, y + 1.5, z, 0, 1, 0, 7) ? 1 : 0;
    const score =
      sides * 2 +
      (back < 1.9 ? 1.5 : 0) +
      roof * (c.shut ? 4 : 0) +
      (c.top ? y * 1.5 : c.y === undefined ? 0 : -Math.abs(y - c.y) * 3) -
      near * (c.r < 3 ? 2 : 0.25) +
      hash(x, z, 401) * 0.5;
    if (score > most) {
      most = score;
      best = { x, y, z, turn };
    }
  };
  if (c.sea) {
    for (let x = c.x - c.r; x <= c.x + c.r; x++) {
      for (let z = c.z - c.r; z <= c.z + c.r; z++) {
        const y = groundAt(w, x, z);
        if (
          Math.hypot(x - c.x, z - c.z) <= c.r &&
          y < -2.5 &&
          [-1, 1].every(d => groundAt(w, x + d, z) === y && groundAt(w, x, z + d) === y) &&
          swum.near(x, y + 1, z, 1)
        )
          weigh(x, y, z, true);
      }
    }
  } else {
    for (let i = 0; i < n.x.length; i++) {
      if (
        got[i] &&
        !n.off[i] &&
        !n.low[i] &&
        Math.hypot(n.x[i] - c.x, n.z[i] - c.z) <= c.r &&
        waterAt(w, n.x[i], n.y[i] + 0.1, n.z[i]) === undefined &&
        (c.y === undefined || Math.abs(n.y[i] - c.y) < 3)
      )
        weigh(n.x[i], n.y[i], n.z[i], false);
    }
  }
  return best;
};

// One in a doorway or at the head of a ladder shuts people out. Those are put somewhere else.
for (let t = 0, todo = CHESTS; todo.length && t < 5; t++) {
  for (const c of todo) c.found = choose(c);
  more.length = 0;
  for (const c of CHESTS) {
    if (c.found)
      put('pirate-chest', c.found.x, c.found.y, c.found.z, c.gilded ? { look: 'gilded' } : undefined, c.found.turn);
  }
  const v = buildLevel({ ...level, pieces: [...level.pieces, ...more] });
  const m = buildNav(v);
  const still = flood(
    m,
    [afoot(v, m, home), ...shores(v, m), ...rides.map(i => nodeAt(m, n.x[i], n.y[i], n.z[i], 1))].filter(i => i >= 0),
  );
  todo = CHESTS.filter(c => {
    if (!c.found || c.sea) return false;
    let shut = 0;
    for (let i = 0; i < m.x.length; i++) {
      if (
        !still[i] &&
        !m.off[i] &&
        !m.low[i] &&
        Math.abs(m.y[i] - c.found.y) < 1.6 &&
        Math.hypot(m.x[i] - c.found.x, m.z[i] - c.found.z) < 7
      ) {
        const q = nodeAt(n, m.x[i], m.y[i], m.z[i], 0.3);
        if (q >= 0 && got[q]) shut++;
      }
    }
    if (shut > 6) {
      (c.not ??= []).push(c.found);
      console.log('in the way at', c.at, shut);
    }
    return shut > 6;
  });
}
for (const c of CHESTS)
  console.log(
    c.found ? `chest at ${c.at}: ${c.found.x}, ${c.found.y}, ${c.found.z}` : `NO ROOM FOR A CHEST at ${c.at}`,
  );
lap('chests');

// ---- The secrets, each a step from what it is about, in plain sight of it
const table = [];
for (const s of SECRETS) {
  let best = null;
  let most = Infinity;
  for (let r = 0; r <= 9 && !best; r += 0.5) {
    for (let a = 0; a < 6.28; a += r ? 0.6 / r : 7) {
      const x = Math.round((s.x + r * Math.cos(a)) * 2) / 2;
      const z = Math.round((s.z + r * Math.sin(a)) * 2) / 2;
      const q = s.sea ? -1 : nodeAt(n, x, s.y ?? groundAt(w, x, z), z, 2.5);
      const y = s.sea
        ? (cast(w, x, groundAt(w, x, z) + 3, z, 0, -1, 0, 9)?.y ?? groundAt(w, x, z))
        : q < 0
          ? NaN
          : n.y[q];
      if (Number.isNaN(y) || !(s.sea ? swum.near(x, y + 1, z, 1) : got[q]) || !room(x, y, z, 0.3, 1.2)) continue;
      const off = Math.hypot(x - s.x, z - s.z) + Math.abs(y - groundAt(w, x, z)) * 0.5;
      if (off < most) {
        most = off;
        best = { x, y, z };
      }
    }
  }
  if (!best) {
    console.log('NO ROOM FOR SECRET', s.n, s.name);
    continue;
  }
  put('mark', best.x, best.y, best.z, { kind: 'secret', n: s.n });
  table.push({ n: s.n, name: s.name, x: best.x, y: best.y, z: best.z });
  if (Math.hypot(best.x - s.x, best.z - s.z) > 4.5) console.log('far off', s.name, best);
}
writeFileSync(
  new URL('secrets.json', import.meta.url),
  `[\n${table.map(s => `  ${JSON.stringify(s)}`).join(',\n')}\n]\n`,
);

lap('secrets');

// ---- Finds under the sea: thick where there is something to see, and here and there in the open
const finds = w.marks.filter(m => m.kind === 'loot' || m.kind === 'chest').map(m => [m.x, m.y, m.z]);
for (const c of CHESTS) {
  if (c.found) finds.push([c.found.x, c.found.y, c.found.z]);
}
{
  const list = [];
  for (let x = 2 - w.w / 2; x < w.w / 2 - 2; x++) {
    for (let z = 2 - w.d / 2; z < w.d / 2 - 2; z++) {
      const X = x + 0.5;
      const Z = z + 0.5;
      const y = groundAt(w, X, Z);
      if (
        y > -3.2 ||
        !fitsPlinth(w, X, y, Z) ||
        !room(X, y, Z, 0.45, 1.4) ||
        !clear({ x: X, y, z: Z }, 0.5, 1.4) ||
        waterAt(w, X, y + 0.3, Z) === undefined ||
        !swum.near(X, y + 1, Z, 0.6)
      )
        continue;
      const sight = Math.min(
        ...SUNK.map(s =>
          Math.hypot(Math.max(0, Math.abs(X - s.x) - s.w / 2), Math.max(0, Math.abs(Z - s.z) - s.d / 2)),
        ),
      );
      const hid = TURN.filter(([a, b]) => sees(X, y, Z, a, b, 3) < 3).length;
      list.push({ x: X, y, z: Z, sight, order: Math.min(sight, 30) * 0.2 - hid * 1.5 + 4 * hash(x, z, 403) });
    }
  }
  list.sort((a, b) => a.order - b.order);
  let near = 0;
  let far = 0;
  for (const [reach, gap] of [
    [14, 19.5],
    [999, 36],
  ]) {
    for (const c of list) {
      if (c.sight <= reach && finds.every(([x, y, z]) => Math.hypot(x - c.x, (y - c.y) * 0.7, z - c.z) >= gap)) {
        finds.push([c.x, c.y, c.z]);
        put('mark', c.x, c.y, c.z, { kind: 'loot' });
        if (reach < 99) near++;
        else far++;
      }
    }
  }
  console.log({ sunkFinds: near, inTheOpen: far, of: list.length });
}

lap('finds');

// The hot pool by the bath house goes off now and then, with whoever is standing in it.
put('mark', -80, 10.3, 50, { kind: 'geyser', n: 40 });

// ---- And on high: roofs and heads to land on, and the tops of rocks no path goes to
{
  const high = [];
  const add = (x, y, z, of) => {
    if (!onGreen(x, z, 4) && high.every(h => Math.hypot(h.x - x, h.z - z) > 24)) {
      high.push({ x, y, z });
      put('mark', x, y, z, { kind: 'loot' });
      console.log(`on high at ${of}: ${x}, ${y}, ${z}`);
    }
  };
  const lone = (x, y, z) => {
    const q = nodeAt(n, x, y, z, 0.4);
    return q < 0 || !walked[q];
  };
  // Centre the plinth if there's less than one grid step left over to position it.
  const onTop = (at, lo, hi) => (hi - lo < 1.8 ? Math.round(((lo + hi) / 2) * 100) / 100 : at);
  for (const piece of ROOFS) {
    for (const s of level.pieces.filter(p => p.piece === piece).slice(0, 1)) {
      const f = sites.find(t => t.x === s.x && t.z === s.z)?.foot ?? [s.x - 6, s.z - 6, s.x + 6, s.z + 6];
      let best = null;
      for (let x = f[0]; x <= f[2]; x += 0.5) {
        for (let z = f[1]; z <= f[3]; z += 0.5) {
          const h = cast(w, x, groundAt(w, x, z) + 60, z, 0, -1, 0, 70);
          if (!h || h.y < groundAt(w, x, z) + 3 || (best && h.y <= best.y + 0.01)) continue;
          const roof = w.boxes[h.box];
          const u = roof ? onTop(x, roof.x0, roof.x1) : x;
          const v = roof ? onTop(z, roof.z0, roof.z1) : z;
          const y = Math.round(h.y * 100) / 100;
          if (fitsPlinth(w, u, y, v) && fits(w, u, y + 0.02, v) && clear({ x: u, y, z: v }, 0.5, 1.4) && lone(u, y, v))
            best = { x: u, y, z: v };
        }
      }
      if (best) add(best.x, best.y, best.z, piece);
      else console.log('no top to land on', piece);
    }
  }
  const back = flood(n, [afoot(w, n, home)], { back: true });
  const tops = [];
  for (let i = 0; i < n.x.length; i++) {
    if (
      !walked[i] &&
      back[i] &&
      !n.off[i] &&
      !n.low[i] &&
      !n.wet[i] &&
      n.y[i] > 6 &&
      !airy(w, n.x[i], n.y[i], n.z[i]) &&
      room(n.x[i], n.y[i], n.z[i], 0.6) &&
      clear({ x: n.x[i], y: n.y[i], z: n.z[i] }, 0.5, 1.4) &&
      fitsPlinth(w, n.x[i], n.y[i], n.z[i])
    )
      tops.push(i);
  }
  tops.sort((a, b) => n.y[b] - n.y[a] || a - b);
  for (const i of tops) {
    if (high.length >= 20) break;
    if (high.every(h => Math.hypot(h.x - n.x[i], h.z - n.z[i]) > 60)) add(n.x[i], n.y[i], n.z[i], 'a rock');
  }
}
lap('high');
level.pieces.push(...more);
writeFileSync(file, JSON.stringify(level));
console.log({
  hoard: more.length,
  chests: more.filter(p => p.piece === 'pirate-chest').length + w.marks.filter(m => m.kind === 'chest').length,
  loot: more.filter(p => p.set?.kind === 'loot').length + w.marks.filter(m => m.kind === 'loot').length,
});
