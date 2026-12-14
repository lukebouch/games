// Where robots spend their time on Gold Rush Gulch, by named place, mode and side.
import { readFileSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/';
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['g9-normal-a.json', 'g9-normal-b.json'];
const data = files.map(n => JSON.parse(readFileSync(D + n, 'utf8')));
const f = (v: number, d = 1) => v.toFixed(d);
const TEAM = [0, 2, 4, 5];
// Fold the two banks: a place on a side's own bank, or the other's. The north crossings are red's far ones and blue's near ones, so fold those too.
const fold = (k: string, team: number): string => {
  const own = team === 0 ? 'W' : 'E';
  const m = /^(.*) ([WE])$/.exec(k);
  if (m) return `${m[1]} (${m[2] === own ? 'own bank' : 'their bank'})`;
  const pairs: [string, string, string][] = [
    ['mesa walk NW', 'mesa walk SE', 'mesa walk'], ['bell tower', 'water tower', 'tower'], ['windmill', 'claim lookout', 'home lookout'], ['church/tower W', 'depot/tower E', 'chapel roof'],
    ['cavern W (wheel pit)', 'cavern E (hoard)', 'cavern'],
  ];
  for (const [w, e, name] of pairs) if (k === w || k === e) return `${name} (${(k === w) === (team === 0) ? 'own bank' : 'their bank'})`;
  // The mill rock is at red's end of the gulch (south, by red's near mesa... in fact the falls rock is reached from blue's mine yard): fold by which side's stairs are nearest.
  if (k === 'falls rock (N)' || k === 'mill rock (S)') return `gulch-head rock (${(k === 'mill rock (S)') === (team === 0) ? 'the one by their near mesa walk... own-side stairs' : 'the far one'})`;
  if (k === 'rope bridge N' || k === 'rope bridge S') return 'rope bridges';
  return k;
};
for (const mode of [0, 1, 2, 3, 4, 5, 6]) {
  const reg: Record<string, [number, number]> = {}, folded: Record<string, number> = {};
  let name = '', n = 0;
  for (const d of data) { const m = d.modes[mode]; if (!m) continue; name = m.name; n += m.matches.length; for (const [k, v] of Object.entries(m.regions) as [string, number[]][]) { const t = reg[k] ??= [0, 0]; t[0] += v[0]; t[1] += v[1]; } }
  if (!n) continue;
  const all = Object.values(reg).reduce((s, v) => s + v[0] + v[1], 0), teams = TEAM.includes(mode), tot = [0, 1].map(t => Object.values(reg).reduce((s, v) => s + v[t], 0));
  console.log(`\n${name} (n=${n})${teams ? ': share of all time out of base, then of red\'s time and of blue\'s' : ': share of all time'}`);
  for (const [k, v] of Object.entries(reg).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1])) console.log(`  ${k.padEnd(30)} ${f((v[0] + v[1]) / all * 100).padStart(5)}%${teams ? `   red ${f(v[0] / tot[0] * 100).padStart(5)}%  blue ${f(v[1] / tot[1] * 100).padStart(5)}%` : ''}`);
  if (teams) {
    for (const [k, v] of Object.entries(reg)) for (const t of [0, 1]) folded[fold(k, t)] = (folded[fold(k, t)] ?? 0) + v[t];
    console.log('  folded by whose bank it is:');
    for (const [k, v] of Object.entries(folded).sort((a, b) => b[1] - a[1])) console.log(`    ${k.padEnd(60)} ${f(v / all * 100).padStart(5)}%`);
  }
  const g = (keys: string[]) => Object.entries(reg).filter(([k]) => keys.some(s => k.startsWith(s))).reduce((s, [, v]) => s + v[0] + v[1], 0) / all * 100;
  console.log(`  LANES: main street + trestle ${f(g(['main street', 'trestle']))}%; gulch floor ${f(g(['gulch floor']))}%; rope bridges ${f(g(['rope bridge']))}%; roofs, balconies, towers ${f(g(['street roofs', 'bell tower', 'water tower', 'church/tower', 'depot/tower']))}%; mesa walks and the two rocks ${f(g(['mesa walk', 'falls rock', 'mill rock']))}%; tunnels ${f(g(['tunnels']))}%; caverns ${f(g(['cavern']))}%; indoors ${f(g(['indoors']))}%; backs, north and south ground ${f(g(['town backs', 'north ground', 'south ground']))}%; homes ${f(g(['home']))}%; other high ${f(g(['other high', 'windmill', 'claim']))}%`);
}
