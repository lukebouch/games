// Plays whole matches of robots, to tune robot.ts and the numbers in rules.ts and damage.ts:
// node games/crumple-zone/sim.ts [matches] [arena, or - for each] [mode, or - for each] [cars] [skill]
import * as G from './rules.ts';
import { arenas } from './arenas.ts';
import { crumpleZone } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const [runs = 6] = process.argv.slice(2, 3).map(Number), arg = (i: number) => process.argv[i] && process.argv[i] !== '-' ? +process.argv[i] : null;
const only = arg(3), mode = arg(4), cars = arg(5) ?? 8, skill = arg(6) ?? 1;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const MODES = ['Last car running', 'Points', 'Crown'];
for (const m of mode === null ? [0, 1, 2] : [mode]) for (const a of only === null ? arenas.map((_, i) => i) : [only]) {
  const length: number[] = [], wrecks: number[] = [], falls: number[] = [], lone: number[] = [], scores: string[] = [], crowns: number[] = [];
  let ms = 0, ticks = 0, slowest = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const t = testMatch(crumpleZone, 1, { ...G.defaults(), arena: a, mode: m, fill: cars, skill }, { seed });
    t.remove(1);
    let w = 0, f = 0, solo = 0, c = 0;
    while (!t.over && t.time < 600) {
      const at = performance.now(); t.tick(); const d = performance.now() - at;
      ms += d; ticks++; if (ticks > 300) slowest = Math.max(slowest, d);
      for (const e of t.m.view().events) {
        if (e.e === 'wreck') { w++; if (e.fell) { f++; if (!e.by) solo++; } }
        if (e.e === 'crown' && e.id) c++;
      }
    }
    length.push(Math.round(t.m.time - G.READY)); wrecks.push(w); falls.push(f); lone.push(solo); crowns.push(c);
    scores.push(t.m.standings().map(s => (m === G.LAST ? Math.round((s.car?.engine ?? 0) * 100) : s.score)).join('/'));
  }
  console.log(`${MODES[m].padEnd(17)} ${arenas[a].name.padEnd(13)} median ${median(length)} s (${length.join(' ')}), wrecks ${median(wrecks)}, falls ${falls.reduce((x, y) => x + y, 0)} (${lone.reduce((x, y) => x + y, 0)} by themselves)${m === G.CROWN ? `, crown changed ${median(crowns)}` : ''}`);
  console.log(`  scores ${scores.slice(0, 6).join('  ')}   ${(ms / ticks).toFixed(3)} ms a tick, slowest ${slowest.toFixed(1)}`);
}
