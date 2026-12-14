// Every piece with its fields, as the level file wants them.  node /tmp/gold-rush-gulch/tools/catalogue.ts [word in an id or group]...
const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
await import(`${REPO}/games/paintball/pieces/index.ts`);
const { PIECES } = await import(`${REPO}/games/paintball/pieces/piece.ts`);
const words = process.argv.slice(2);
for (const p of PIECES) {
  if (words.length && !words.some(w => p.id.includes(w) || p.group.toLowerCase().includes(w.toLowerCase()))) continue;
  const f = Object.entries(p.fields as Record<string, any>).map(([k, v]) => v.kind === 'number' ? `${k}=${v.is}[${v.min}..${v.max}/${v.step}]` : v.kind === 'choice' ? `${k}=${v.is}{${v.of.join('|')}}` : v.kind === 'yes' ? `${k}=${v.is}` : v.kind === 'colour' ? `${k}=${v.is}` : `${k}:${v.kind}=${JSON.stringify(v.is)}`).join('  ');
  console.log(`${p.id}  (${p.group}; ${p.layer}${p.y ? `; y ${p.y}` : ''}${p.digs ? '; digs' : ''})\n    ${f}`);
}
