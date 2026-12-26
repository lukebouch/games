// node --expose-gc scripts/splashdown-island/land-check.mjs
// How the draft land.mjs wrote plays: what it weighs, whether anyone can be stuck, and whether every place can be
// walked to and from.
import { readFileSync } from 'node:fs';
import { faults } from '../../engine/faults.ts';
import { catalogue } from '../../games/splashdown/pieces/index.ts';
import { buildLevel } from '../../games/splashdown/level.ts';
import { buildNav, flood, nodeAt } from '../../engine/nav.ts';
import { groundAt, lieAt, overlaps, waterAt } from '../../engine/world.ts';
import { FAR, setOff, tour } from './drives.ts';
import { Swum, breath, footing, missed, shores, snags } from './reach.ts';

const dir = new URL('../../node_modules/.cache/splashdown/draft/', import.meta.url);
const read = f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const level = read('island.json');
const { places, stops, roads } = read('places.json');
const t0 = performance.now();
const w = buildLevel(level);
const t1 = performance.now();
const used = () => {
  globalThis.gc?.();
  const m = process.memoryUsage();
  return m.heapUsed + m.arrayBuffers;
};
console.log('faults', faults(level, catalogue));
const before = used();
const t2 = performance.now();
const n = buildNav(w, 0.5);
const t3 = performance.now();
const len = n.x.length;
console.log({
  build: Math.round(t1 - t0),
  nav: Math.round(t3 - t2),
  navMB: Math.round((used() - before) / 1e6),
  nodes: len,
  edges: n.to.length,
  boxes: w.boxes.length,
  solid: w.boxes.filter(b => !b.deco).length,
  water: w.water.length,
});
const at = p => nodeAt(n, p.x + 0.3, p.y ?? groundAt(w, p.x + 0.3, p.z + 0.3), p.z + 0.3);
const start = at(places.find(p => p.name === 'Boardwalk Park'));
const brinks = shores(w, n);
const rides = w.marks
  .filter(m => m.to)
  .map(m => footing(n, { x: m.to[0], y: m.to[1], z: m.to[2] }))
  .filter(i => i >= 0);
const to = flood(n, [start, ...brinks, ...rides]);
const from = flood(n, [start, ...brinks], { back: true });
// On foot alone, which is how robots go about.
const walked = flood(n, [start]);
const home = flood(n, [start], { back: true });
for (const p of [
  ...places.filter(p => !p.sea),
  ...stops,
  ...w.scattered.map((s, i) => ({ ...s, name: `spawn ${i}` })),
]) {
  const i = at(p);
  if (i < 0 || !walked[i] || !home[i])
    console.log('CUT OFF', p.name, p.x, p.z, i < 0 ? 'nowhere to stand' : !walked[i] ? 'no way in' : 'no way out');
}
// Stuck: somewhere on the ground with no way back. Unreached but escapable is only a crag's top, to be landed on.
const stuck = new Map();
const tops = new Map();
let bad = 0;
let high = 0;
for (let i = 0; i < len; i++) {
  if (n.off[i]) continue;
  const key = `${Math.round(n.x[i] / 12) * 12},${Math.round(n.z[i] / 12) * 12}`;
  if (!from[i]) {
    bad++;
    stuck.set(key, (stuck.get(key) ?? 0) + 1);
  } else if (!to[i]) {
    high++;
    tops.set(key, (tops.get(key) ?? 0) + 1);
  }
}
const most = m =>
  [...m]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([k, v]) => `${k} (${v})`)
    .join('  ');
console.log('stuck', bad, `${((bad / len) * 100).toFixed(3)}%`, most(stuck));
console.log('only from the air', high, `${((high / len) * 100).toFixed(2)}%`, most(tops));

// Inside each building, the floors nobody can walk to, or can't leave.
const { sites = [] } = read('places.json');
for (const s of sites) {
  const floors = new Map();
  const g = groundAt(w, s.x + 0.3, s.z + 0.3);
  for (let i = 0; i < len; i++) {
    if (n.off[i] || n.x[i] < s.foot[0] || n.x[i] > s.foot[2] || n.z[i] < s.foot[1] || n.z[i] > s.foot[3]) continue;
    const y = Math.round((n.y[i] - g) * 2) / 2;
    const f = floors.get(y) ?? [0, 0, 0];
    f[0]++;
    if (!to[i]) f[1]++;
    if (!from[i]) f[2]++;
    floors.set(y, f);
  }
  const bad = [...floors]
    .filter(([, f]) => f[1] > 3 || f[2])
    .map(([y, f]) => `${y} m up: ${f[1]} of ${f[0]} out of reach, ${f[2]} shut in`);
  if (bad.length) console.log(s.name, s.x, s.z, bad.join('; '));
}

// ---- The rides, and what there is to drive
const tell = p => `${p.x.toFixed(0)},${p.y.toFixed(1)},${p.z.toFixed(0)}`;
const some = l =>
  `${l.length}: ${l
    .filter((_, i) => i % Math.ceil(l.length / 6) === 0)
    .map(tell)
    .join(' ')}`;
const buried = {};
for (const m of w.marks) {
  const name = `${m.kind}${m.is ? ` ${m.is}` : ''} ${tell(m)}`;
  if (m.kind !== 'craft' && overlaps(w, m.x - 0.2, m.y + 0.95, m.z - 0.2, m.x + 0.2, m.y + 1.2, m.z + 0.2))
    (buried[m.kind] ??= []).push(m);
  if (m.to && m.kind !== 'cable') {
    const b = { x: m.to[0], y: m.to[1], z: m.to[2] };
    const way = m.kind === 'zip' ? snags(w, m, b) : missed(w, m, b);
    const q = footing(n, b);
    console.log(
      name,
      'to',
      tell(b),
      `${Math.round(Math.hypot(b.x - m.x, b.z - m.z))} m`,
      way.length ? `IN THE WAY ${some(way)}` : 'clear',
      q < 0 ? 'NOWHERE TO LAND' : from[q] ? '' : 'NO WAY ON',
    );
  }
  if (m.kind === 'zip' || m.kind === 'cannon' || m.kind === 'cable') {
    const q = footing(n, m, 3.5);
    if (q < 0 || !to[q]) console.log('NO WAY TO GET TO', name);
  }
  if (m.kind === 'craft') {
    const water = waterAt(w, m.x, m.y - 0.3, m.z);
    const deep = water === undefined ? 0 : water - groundAt(w, m.x, m.z);
    const boat = ['jetski', 'speedboat', 'sub', 'pedalo'].includes(m.is);
    if (boat ? deep < (m.is === 'sub' ? 2.4 : 0.8) : water !== undefined)
      console.log('CRAFT NOT AT HOME', name, 'depth', deep.toFixed(1));
    const wide = m.is === 'balloon' ? 3.4 : 1.2;
    const tall = m.is === 'balloon' ? 16 : 2;
    if (overlaps(w, m.x - wide, m.y + (m.is === 'balloon' ? 4 : 0.9), m.z - wide, m.x + wide, m.y + tall, m.z + wide))
      console.log('NO ROOM FOR', name);
  }
}
for (const [kind, l] of Object.entries(buried)) console.log('IN SOMETHING', kind, some(l));
// Driven with the game's own wheels: everything straight off from where it waits, and a cart and a buggy along every
// road, there and back.
for (const m of w.marks.filter(m => m.kind === 'craft' && m.is !== 'balloon')) {
  const s = setOff(w, m);
  if (!s.fits || s.slid > 0.3 || s.went < FAR[m.is])
    console.log(
      'BOXED IN',
      m.is,
      tell(m),
      `slides ${s.slid.toFixed(1)} m${s.fits ? '' : ', has no room'} and gets ${s.went.toFixed(0)} m, to`,
      tell(s.at),
    );
}
for (const r of roads) {
  if (r.kind === 'road' || r.kind === 'dirt') {
    for (const is of ['cart', 'buggy']) {
      for (const line of [r.line, [...r.line].reverse()]) {
        const s = tour(w, is, line, line[0][2]);
        if (s)
          console.log(
            'STUCK',
            is,
            'on the',
            r.kind,
            'from',
            line[0].slice(0, 2).map(Math.round).join(),
            'at',
            tell(s),
            `${(s.of * 100).toFixed(0)}% of the way`,
          );
      }
    }
  }
}
// How steep the ways a cart takes are, over some six metres of each, bridges and all.
for (const r of roads) {
  if (r.kind === 'road' || r.kind === 'dirt') {
    let worst = 0;
    let where = '';
    let y = null;
    const ys = r.line.map(([x, z]) => {
      const q = nodeAt(n, x, y ?? lieAt(w, x, z), z, 1);
      return (y = q < 0 ? y : n.y[q]);
    });
    const far = [0];
    for (let i = 1; i < ys.length; i++)
      far.push(far[i - 1] + Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]));
    for (let i = 0, k = 0; i < ys.length; i++) {
      const [a, b] = r.line[i];
      while (k < ys.length && far[k] - far[i] < 6) k++;
      if (k === ys.length) break;
      const g = Math.abs(ys[k] - ys[i]) / (far[k] - far[i]);
      if (g > worst) {
        worst = g;
        where = `${a.toFixed(0)},${b.toFixed(0)}`;
      }
    }
    if (worst > (r.kind === 'road' ? 0.32 : 0.42))
      console.log('STEEP', r.kind, r.pts[0].join(), 'to', r.pts.at(-1).join(), worst.toFixed(2), 'at', where);
  }
}

// ---- Under the sea: how far the nearest breath is, and whether all there is to find can be swum to
{
  const swum = new Swum(w);
  const vents = w.marks.filter(m => m.kind === 'vent');
  const far = [];
  let sum = 0;
  let cells = 0;
  let worst = 0;
  let high = 0;
  const lost = {};
  for (let x = 1 - w.w / 2; x < w.w / 2; x += 3) {
    for (let z = 1 - w.d / 2; z < w.d / 2; z += 3) {
      const y = groundAt(w, x, z);
      if (y > -3 || !swum.near(x, y + 1, z, 1)) continue;
      const b = breath(w, { x, y: y + 1, z }, vents);
      cells++;
      sum += b;
      worst = Math.max(worst, b);
      if (b > 13) far.push({ x, y, z, b });
    }
  }
  console.log(
    'to the nearest breath',
    { mean: +(sum / cells).toFixed(1), worst: +worst.toFixed(1) },
    far.length ? `over 13 m at ${some(far.sort((a, b) => b.b - a.b))}` : '',
  );
  for (const m of w.marks) {
    if (['loot', 'chest', 'secret', 'vent'].includes(m.kind)) {
      const q = footing(n, m, 2.2);
      if (!(q >= 0 && to[q]) && !swum.near(m.x, m.y + 1, m.z, 1.8)) {
        if (m.kind === 'loot' && m.y > 5) high++;
        else (lost[`${m.kind} ${m.is ?? m.n ?? ''}`] ??= []).push(m);
      }
    }
  }
  for (const [what, l] of Object.entries(lost)) console.log('OUT OF REACH', what, some(l));
  console.log('finds only a glider gets to', high);
}
