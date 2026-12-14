import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { lieAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { patches, sky } from './lib.ts';
const id = +(process.argv[2] ?? 9), w = worldOf(id), n = buildNav(w);
const reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
const f = (v: number) => v.toFixed(1);
const show = (title: string, ok: (i: number) => boolean, min = 6) => {
  console.log(`\n${title}`);
  for (const p of patches(n, ok)) if (p.n >= min) console.log(`  ${String(p.n).padStart(5)} nodes (${(p.n * 0.25).toFixed(0)} m2)  x ${f(p.x0)}..${f(p.x1)}  z ${f(p.z0)}..${f(p.z1)}  y ${f(p.y0)}..${f(p.y1)}`);
};
const h = (i: number) => n.y[i] - lieAt(w, n.x[i], n.z[i]);
show('UP, reachable, meant for standing', i => reach[i] && !n.off[i] && h(i) > 1.3);
show('UP, reachable, off (not meant to be stood on)', i => !!reach[i] && !!n.off[i] && h(i) > 1.3, 2);
show('UP, NOT reachable, not off', i => !reach[i] && !n.off[i] && h(i) > 1.3, 2);
show('UNDER with a roof (tunnels, rooms)', i => !!reach[i] && h(i) < -1.3 && !sky(w, n.x[i], n.y[i], n.z[i]));
show('UNDER open to the sky (pits)', i => !!reach[i] && h(i) < -1.3 && sky(w, n.x[i], n.y[i], n.z[i]), 20);
console.log('\nnodes', n.x.length, 'reached', reach.reduce((a, b) => a + b, 0), 'off+reached', [...reach].filter((r, i) => r && n.off[i]).length);
