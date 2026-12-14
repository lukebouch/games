// Each team's walking distances to the hill and stands spawn by spawn, and where the first differing pair's paths part.
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const w = buildLevel(JSON.parse(readFileSync(process.argv[2], 'utf8'))), nav = N.buildNav(w);
const at = (p: any) => N.nodeAt(nav, p.x, p.y, p.z);
const route = (from: any, to: any) => N.path(nav, at(from), at(to));
const len = (from: any, p: any[]) => { let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
const red = w.spawns.filter((q: any) => q.side === 0), blue = w.spawns.filter((q: any) => q.side === 1);
// pair each red spawn with the blue one opposite
const pairs = red.map((r: any) => [r, blue.find((b: any) => Math.abs(b.x + r.x) < 0.01 && Math.abs(b.z + r.z) < 0.01)]);
const targets: [string, any, any][] = [['hill', w.zone, w.zone], ['own', w.stands.find((s: any) => s.side === 0), w.stands.find((s: any) => s.side === 1)], ['enemy', w.stands.find((s: any) => s.side === 1), w.stands.find((s: any) => s.side === 0)]];
let shown = 0;
for (const [name, tr, tb] of targets) for (const [r, b] of pairs) {
  if (!b) { console.log('no twin for', r.x, r.z); continue; }
  const a = route(r, tr), c = route(b, tb), la = len(r, a), lc = len(b, c);
  if (Math.abs(la - lc) > 0.02) {
    console.log(`${name} from ${r.x},${r.z}: red ${la.toFixed(2)} blue ${lc.toFixed(2)}`);
    if (shown++ < Number(process.argv[3] ?? 2)) { const fa = a.map((t: any) => `${t.x.toFixed(1)},${t.y.toFixed(1)},${t.z.toFixed(1)}`), fb = c.map((t: any) => `${(-t.x).toFixed(1)},${t.y.toFixed(1)},${(-t.z).toFixed(1)}`); for (let j = 0; j < Math.max(fa.length, fb.length); j++) if (fa[j] !== fb[j]) { console.log('   ', j, fa.slice(Math.max(0, j - 2), j + 6).join(' > '), '\n    ', j, fb.slice(Math.max(0, j - 2), j + 6).join(' > ')); break; } }
  }
}
console.log('zone', w.zone, 'node', nav.nodes ? '' : '', at(w.zone));
