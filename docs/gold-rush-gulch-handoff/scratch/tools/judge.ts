// Judges a level file that is not in the repo's lists, with the repo's own judge, and says how fair it is.
//   node /tmp/gold-rush-gulch/tools/judge.ts [level.json] [--quick]
// --quick leaves out the walker (most of the time). Exit code 1 if anything is wrong.
import { readFileSync } from 'node:fs';
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const P = `${REPO}/games/paintball`;
const { judgeSteps } = await import(`${P}/judge.ts`);
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
const { isLarge } = await import(`${P}/world.ts`);

const args = process.argv.slice(2), quick = args.includes('--quick');
const file = args.find(a => !a.startsWith('--')) ?? '/tmp/gold-rush-gulch/skeleton.json';
const level = JSON.parse(readFileSync(file, 'utf8'));
const t0 = performance.now();
const it = judgeSteps(level);
let problems: { check: string; text: string; at?: { x: number; y: number; z: number } }[] = [];
for (;;) {
  const r = it.next();
  if (r.done) { problems = r.value; break; }
  if (quick && r.value.doing === 'walker') { problems = []; console.log('(walker skipped: --quick; problems found before it are not shown, run without --quick)'); break; }
}
console.log(`${level.name}: ${level.w} x ${level.d} m, ${level.pieces.length} pieces, ${isLarge(level) ? 'LARGE' : 'not large'}; judged in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
for (const p of problems) console.log(`  [${p.check}] ${p.text}${p.at ? `  @ ${p.at.x.toFixed(1)}, ${p.at.y.toFixed(1)}, ${p.at.z.toFixed(1)}` : ''}`);
console.log(problems.length ? `${problems.length} problem(s)` : quick ? 'no verdict (quick)' : 'PASSES: no problems');

// How fair, in the judge's own measures.
try {
  const w = buildLevel(level), nav = N.buildNav(w);
  const at = (p: { x: number; y: number; z: number }) => N.nodeAt(nav, p.x, p.y, p.z);
  const len = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => { const p = N.path(nav, at(from), at(to)); if (!p) return NaN; let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
  const stat = (l: number[]) => `mean ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)}  min ${Math.min(...l).toFixed(1)}  max ${Math.max(...l).toFixed(1)}`;
  for (const side of [0, 1]) {
    const s = w.spawns.filter((q: { side: number }) => q.side === side), name = side ? 'blue' : 'red';
    console.log(`${name}: ${s.length} spawns; to hill ${stat(s.map((q: any) => len(q, w.zone)))}`);
    for (const st of w.stands) console.log(`  to ${st.side ? 'blue' : 'red'} stand (${st.x}, ${st.y}, ${st.z}): ${stat(s.map((q: any) => len(q, st)))}`);
  }
  const r = N.check(w, { nav });
  console.log(`standing places: ${r.nodes}, reached ${r.reached}; 8 m squares underground ${r.areas.filter((a: any) => a.level === 'under').length}, high up ${r.areas.filter((a: any) => a.level === 'up').length} (each needs 6)`);
  console.log(`boxes ${w.boxes.length} (solid ${w.boxes.filter((b: any) => !b.deco).length}), lamps ${w.lamps.length} (lanterns ${w.lamps.filter((l: any) => l.night).length}), ladders ${w.ladders.length}, water strips ${w.water.length}, ceiling ${w.ceiling}`);
} catch (e) { console.log('could not measure:', (e as Error).message); }
process.exit(problems.length ? 1 : 0);
