// Heat maps over the plan: where robots were, where they were splatted, and where the flag went.
//   node heat.ts
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const REPO = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const need = createRequire(REPO + '/package.json'), { chromium } = need('@playwright/test');
const D = '/tmp/gold-rush-gulch/review-play/', W = 1920, H = 1080;
mkdirSync(D + 'heat', { recursive: true });
const load = (re: RegExp) => readdirSync(D + 'data').filter(n => re.test(n)).map(n => JSON.parse(readFileSync(D + 'data/' + n, 'utf8')));
const uri = (p: string) => 'data:image/png;base64,' + readFileSync(p).toString('base64');
type Pic = { name: string; title: string; note: string; plan: string; w: number; d: number; cells?: { gx: number; cell: number; v: number[]; max?: number; hue?: string }; dots?: [number, number, string, number?][]; lines?: [number, number, number, number, string, number?][]; sq?: [number, number, number, string][]; key?: [string, string][] };
const pics: Pic[] = [];
const g9 = load(/^g9-normal-[ab]\.json$/), all9 = load(/^g9-(normal-[ab]|lots|night|more-\d+)\.json$/), g7 = load(/^g7-normal\.json$/);
const P9 = D + 'plans/plan.png', P9c = D + 'plans/plan-2.5.png', P7 = D + 'plans-pc/plan.png';
const sum = (sets: any[], mode: number, layers: number[]) => { const o = new Array(sets[0].gx * sets[0].gz).fill(0); for (const d of sets) { const m = d.modes[mode]; if (!m) continue; for (const li of layers) for (const s of m.grids[li]) s.forEach((v: number, c: number) => { o[c] += v; }); } return o; };
const n = (sets: any[], mode: number) => sets.reduce((s, d) => s + (d.modes[mode]?.matches.length ?? 0), 0);
const L = { tunnel: 0, pit: 1, ground: 2, indoor: 3, up: 4 }, ALL = [0, 1, 2, 3, 4];
const names: Record<number, string> = { 0: 'Team Battle', 1: 'Free-for-All', 2: 'Capture the Hill', 3: 'King of the Hill', 4: 'Capture the Flag', 5: 'Elimination', 6: 'Last One Standing' };
const key: [string, string][] = [['#2b0a4f', 'seldom'], ['#b5367a', ''], ['#fb8761', ''], ['#fcfdbf', 'most']];

// Where robots were, by mode.
for (const mode of [0, 1, 2, 3, 4]) pics.push({ name: `presence-${mode}-${names[mode].toLowerCase().replaceAll(' ', '-')}`, title: `Gold Rush Gulch, ${names[mode]}: where robots were (${n(g9, mode)} matches, 8 players, every level)`, note: 'Brightness is the cube root of time spent in each 2 m square (twice as bright is eight times the time); squares never entered are left clear.', plan: P9, w: 192, d: 144, cells: { gx: 96, cell: 2, v: sum(g9, mode, ALL) }, key });
pics.push({ name: 'presence-under', title: `Gold Rush Gulch, every mode: time below ground (tunnels, caverns and the gulch floor), ${Object.keys(names).reduce((s, m) => s + n(all9, +m), 0)} matches`, note: 'The same scale as one picture: the gulch floor is used, the tunnels at x = -36 and 36 and the two caverns hardly at all.', plan: P9c, w: 192, d: 144, cells: { gx: 96, cell: 2, v: ALL.slice(0, 7).reduce((o, _, i) => o, new Array(96 * 72).fill(0)).map((_, c) => [0, 1, 2, 3, 4, 5, 6].reduce((s, m) => s + sum(all9, m, [L.tunnel, L.pit])[c], 0)) }, key });
pics.push({ name: 'presence-up', title: 'Gold Rush Gulch, every mode: time up high (roofs, balconies, towers, mesa walks, rocks)', note: 'The saloon and hotel roofs and the street balconies carry nearly all of it; towers, windmill and claim lookout are almost empty.', plan: P9, w: 192, d: 144, cells: { gx: 96, cell: 2, v: new Array(96 * 72).fill(0).map((_, c) => [0, 1, 2, 3, 4, 5, 6].reduce((s, m) => s + sum(all9, m, [L.up])[c], 0)) }, key });
pics.push({ name: 'presence-pirate-cove-team-battle', title: `Pirate Cove, Team Battle, for comparison (${n(g7, 0)} matches, 8 players)`, note: 'The same drawing as Gold Rush Gulch.', plan: P7, w: 172, d: 132, cells: { gx: 86, cell: 2, v: sum(g7, 0, ALL) }, key });
pics.push({ name: 'presence-pirate-cove-capture-the-hill', title: `Pirate Cove, Capture the Hill, for comparison (${n(g7, 2)} matches, 8 players)`, note: 'The same drawing as Gold Rush Gulch.', plan: P7, w: 172, d: 132, cells: { gx: 86, cell: 2, v: sum(g7, 2, ALL) }, key });

// Splats: victims as dots by side; long ones as lines.
const outs = (sets: any[], mode: number) => sets.flatMap(d => (d.modes[mode]?.outs ?? []) as any[][]).filter(o => o[13] === 1);
for (const mode of [0, 2]) {
  const O = outs(g9, mode), far = O.filter(o => Math.hypot(o[2] - o[5], o[4] - o[7]) > 60);
  pics.push({ name: `splats-${mode}-${names[mode].toLowerCase().replaceAll(' ', '-')}`, title: `Gold Rush Gulch, ${names[mode]}: ${O.length} splats in ${n(g9, mode)} matches`, note: `Dots are where players were splatted (red team red, blue team blue). Yellow lines are the ${far.length} shots of over 60 m, from shooter (ring) to victim.`, plan: P9, w: 192, d: 144, dots: [...O.map(o => [o[2], o[4], o[8] === 0 ? 'rgba(255,70,70,0.45)' : 'rgba(80,150,255,0.5)', 2.2] as [number, number, string, number]), ...far.map(o => [o[5], o[7], 'ring', 4] as [number, number, string, number])], lines: far.map(o => [o[5], o[7], o[2], o[4], 'rgba(255,230,60,0.35)', 1]) });
}
{
  const O = outs(g9, 2).filter(o => o[14] === 1);
  pics.push({ name: 'hill-shooters', title: `Gold Rush Gulch, Capture the Hill: where the ${O.length} shots that splatted someone on the hill came from`, note: 'Each line runs from the shooter (dot, coloured by team) to the victim on the trestle. None came from a roof, a balcony or a tower.', plan: P9, w: 192, d: 144, lines: O.map(o => [o[5], o[7], o[2], o[4], 'rgba(255,255,255,0.10)', 1]), dots: O.map(o => [o[5], o[7], o[9] === 0 ? 'rgba(255,70,70,0.7)' : 'rgba(80,150,255,0.75)', 3]) });
}
// Soon after coming in.
for (const mode of [1, 4]) {
  const O = outs(g9, mode).filter(o => o[10] < 5 || (o[11] >= 0 && o[11] < 3));
  pics.push({ name: `early-${mode}-${names[mode].toLowerCase().replaceAll(' ', '-')}`, title: `Gold Rush Gulch, ${names[mode]}: ${O.length} of ${outs(g9, mode).length} splats came within 5 s of coming in (or 3 s of the shield going)`, note: 'Victim (filled dot) and the shooter (ring), joined.', plan: P9, w: 192, d: 144, lines: O.map(o => [o[5], o[7], o[2], o[4], 'rgba(255,230,60,0.25)', 1]), dots: [...O.map(o => [o[2], o[4], 'rgba(255,90,60,0.7)', 3] as [number, number, string, number]), ...O.map(o => [o[5], o[7], 'ring', 3] as [number, number, string, number])] });
}
// The flag.
{
  const C = JSON.parse(readFileSync(D + 'data/carries.json', 'utf8')) as { of: number; end: string; path: number[][] }[];
  const lines: Pic['lines'] = [], dots: Pic['dots'] = [];
  for (const pass of [0, 1]) for (const c of C) {
    const ok = c.end === 'score'; if (ok !== !!pass) continue;
    for (let i = 1; i < c.path.length; i++) { const a = c.path[i - 1], b = c.path[i]; if (a[3] && b[3] && Math.hypot(a[0] - b[0], a[2] - b[2]) < 8) lines.push([a[0], a[2], b[0], b[2], ok ? 'rgba(120,255,120,0.55)' : 'rgba(255,120,60,0.28)', ok ? 1.6 : 1]); if (a[3] && !b[3]) dots.push([b[0], b[2], 'rgba(255,255,255,0.75)', 2.5]); }
  }
  pics.push({ name: 'flag-runs', title: `Gold Rush Gulch, Capture the Flag: all ${C.length} flag runs in 80 matches (8 players); ${C.filter(c => c.end === 'score').length} got home`, note: 'Green: runs that scored. Orange: runs that failed. White dots: where the flag was dropped. Every run that scored crossed on the trestle.', plan: P9, w: 192, d: 144, lines, dots });
  for (const v of ['A', 'B']) {
    const sets = load(new RegExp(`^var${v}-ctf-(0|40)\\.json$`)), Cv = sets.flatMap(d => (d.modes[4].matches as any[]).flatMap(m => m.carries as any[]));
    const l2: Pic['lines'] = [], d2: Pic['dots'] = [];
    for (const pass of [0, 1]) for (const c of Cv) { const ok = c.end === 'score'; if (ok !== !!pass) continue; for (let i = 1; i < c.path.length; i++) { const a = c.path[i - 1], b = c.path[i]; if (a[3] && b[3] && Math.hypot(a[0] - b[0], a[2] - b[2]) < 8) l2.push([a[0], a[2], b[0], b[2], ok ? 'rgba(120,255,120,0.4)' : 'rgba(255,120,60,0.22)', ok ? 1.4 : 1]); if (a[3] && !b[3]) d2.push([b[0], b[2], 'rgba(255,255,255,0.7)', 2.5]); } }
    pics.push({ name: `flag-runs-variant-${v}`, title: `Flag stands moved to ${v === 'A' ? '(-58, 20) and (58, -20)' : '(-46, 23) and (46, -23)'}: ${Cv.length} flag runs in 80 matches; ${Cv.filter(c => c.end === 'score').length} got home`, note: 'The plan behind still shows the stands where they are built (F). Green: scored. Orange: failed. White dots: drops.', plan: P9, w: 192, d: 144, lines: l2, dots: d2 });
  }
}
// Standing about.
{
  const S = [0, 1, 2, 3, 4, 5, 6].flatMap(m => g9.flatMap(d => d.modes[m].stuck as any[][]).filter(s => !/^(hold|hill|guard)/.test(String(s[8]))));
  pics.push({ name: 'standing', title: `Gold Rush Gulch, every mode: ${S.length} times a robot stood in one place 5 s or more when its plan was to be moving`, note: 'Not holding a spot, guarding a flag or holding the hill. Spread over the street and the roofs; no one place traps them.', plan: P9, w: 192, d: 144, dots: S.map(s => [s[2], s[4], 'rgba(255,230,60,0.5)', 2.5]) });
}
// Never visited, and how much each place sees.
{
  const N = JSON.parse(readFileSync(D + 'data/never.json', 'utf8')) as number[][];
  pics.push({ name: 'never-visited', title: `Gold Rush Gulch: the ${N.length} walkable 2 m squares no robot entered in 1,368 matches`, note: 'Magenta squares. All but a handful are the outer corners behind the two homes.', plan: P9, w: 192, d: 144, sq: N.map(p => [p[0], p[2], 2, 'rgba(255,0,255,0.85)']) });
  const o = JSON.parse(readFileSync(D + 'data/open-9.json', 'utf8')), v = new Array(96 * 72).fill(0);
  for (let i = 0; i < o.x.length; i++) { if (o.y[i] < -1.3 || o.y[i] > 1.3) continue; const c = Math.floor((o.z[i] + 72) / 2) * 96 + Math.floor((o.x[i] + 96) / 2); v[c] = Math.max(v[c], o.sees[i]); }
  pics.push({ name: 'open-ground', title: 'Gold Rush Gulch: how much of the map each place at ground level sees', note: `Linear scale, brightest = ${(Math.max(...v) * 100).toFixed(0)}% of all standing places. The gulch rim and the open ground north and south see most; Main Street between the two rows sees only along itself.`, plan: P9, w: 192, d: 144, cells: { gx: 96, cell: 2, v, max: -1 }, key });
}

const page = (p: Pic) => `<html><body style="margin:0;background:#000"><canvas id="c" width="${W}" height="${H}"></canvas><script>
const p = ${JSON.stringify({ ...p, plan: undefined })}, c = document.getElementById('c').getContext('2d'), img = new Image();
img.onload = () => {
  c.drawImage(img, 0, 0, ${W}, ${H}); c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, ${W}, ${H});
  const px = Math.min((${W} - 52) / p.w, (${H} - 52) / p.d), X = x => ${W / 2} + x * px, Z = z => ${H / 2} + z * px;
  const ramp = t => { const s = [[43,10,79],[114,31,129],[181,54,122],[251,135,97],[252,253,191]], a = Math.min(3.999, Math.max(0, t * 4)), i = Math.floor(a), f = a - i; return 'rgba(' + s[i].map((v, k) => Math.round(v + (s[i + 1][k] - v) * f)).join(',') + ',' + (0.2 + 0.75 * t).toFixed(2) + ')'; };
  if (p.cells) { const g = p.cells, lin = g.max === -1, top = Math.max(...g.v), lt = Math.log(1 + top); g.v.forEach((v, i) => { if (!v) return; const x = (i % g.gx) * g.cell - p.w / 2, z = Math.floor(i / g.gx) * g.cell - p.d / 2; c.fillStyle = ramp(lin ? v / top : Math.pow(v / top, 0.33)); c.fillRect(X(x), Z(z), g.cell * px + 0.5, g.cell * px + 0.5); }); }
  for (const s of p.sq || []) { c.fillStyle = s[3]; c.fillRect(X(s[0] - s[2] / 2), Z(s[1] - s[2] / 2), s[2] * px, s[2] * px); }
  for (const l of p.lines || []) { c.strokeStyle = l[4]; c.lineWidth = l[5] || 1; c.beginPath(); c.moveTo(X(l[0]), Z(l[1])); c.lineTo(X(l[2]), Z(l[3])); c.stroke(); }
  for (const d of p.dots || []) { c.beginPath(); c.arc(X(d[0]), Z(d[1]), d[3] || 2, 0, 7); if (d[2] === 'ring') { c.strokeStyle = 'rgba(255,230,60,0.9)'; c.lineWidth = 1.2; c.stroke(); } else { c.fillStyle = d[2]; c.fill(); } }
  c.fillStyle = 'rgba(0,0,0,0.8)'; c.fillRect(0, 0, ${W}, 24); c.fillRect(0, ${H} - 22, ${W}, 22);
  c.font = 'bold 15px sans-serif'; c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(p.title, 8, 12);
  c.font = '13px sans-serif'; c.fillText(p.note + '  North up; x runs east, z south; the grid is 10 m.', 8, ${H} - 11);
  if (p.cells) (p.key || []).forEach((k, i) => { c.fillStyle = k[0]; c.fillRect(${W} - 260 + i * 44, 5, 40, 14); c.fillStyle = i < 2 ? '#fff' : '#000'; c.font = '11px sans-serif'; c.fillText(k[1], ${W} - 256 + i * 44, 12); });
  window.ready = true;
};
img.src = ${JSON.stringify(uri(p.plan))};
</script></body></html>`;
const browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: W, height: H } });
for (const p of pics) { await tab.goto('about:blank'); await tab.setContent(page(p)); await tab.waitForFunction('window.ready === true'); await tab.screenshot({ path: `${D}heat/${p.name}.png` }); console.log(`${D}heat/${p.name}.png`); }
await browser.close();
