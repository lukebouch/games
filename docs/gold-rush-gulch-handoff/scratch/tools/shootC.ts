// Pictures of any paintball level file, in the repo's lists or not, drawn as the game draws it.
//
//   node /tmp/gold-rush-gulch/tools/shoot.ts LEVEL.json [--out DIR] [--size 1280x720] [--day|--night] SHOT...
//
// SHOT is one of:
//   plan[:cut]                    2D floor plan from above (from-above.ts) with a 10 m grid, spawns (dots), flag stands (F), hill zone (box).
//                                 `cut` leaves out everything above that height (default 99: roofs show). plan:2.5 opens the ground floors.
//   over[:heading,el,near]        the whole map from the air. heading = compass degrees the camera LOOKS (0 north, 90 east); default 330.
//                                 el = degrees looking down (default 32). near = distance factor (default 0.7; smaller is closer).
//   NAME@x,z,heading[,pitch[,y]]  through a player's eyes standing at x,z. heading: 0 north (-z), 90 east (+x), 180 south, 270 west.
//                                 pitch degrees up (negative looks down), default 0. y = height of the FEET; left out, the ground there
//                                 (the highest floor under the sky is NOT looked for: give y to stand on a roof, a bridge deck or in a tunnel).
//   NAME@x,z,heading,pitch,y,fov  the same with another field of view (the game's is 74).
// Each shot is drawn by day and by night (`-day.png`, `-night.png`) unless --day or --night. The plan is drawn once.
// Night is drawn as bare eyes see it (fog ends at 65 m); the overview lifts the fog so the whole map shows.
// REPO=/path/to/checkout overrides the repo.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = process.env.REPO ?? '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64';
const need = createRequire(join(REPO, 'package.json'));
const { chromium } = need('@playwright/test');
const { createServer } = await import(pathToFileURL(need.resolve('vite')).href);

const args = process.argv.slice(2);
const take = (flag: string) => { const i = args.indexOf(flag); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const has = (flag: string) => { const i = args.indexOf(flag); if (i < 0) return false; args.splice(i, 1); return true; };
const out = resolve(take('--out') ?? '/tmp/gold-rush-gulch/shots'), [W, H] = (take('--size') ?? '1280x720').split('x').map(Number);
const onlyDay = has('--day'), onlyNight = has('--night'), T = Number(take('--t') ?? 0), tag = take('--tag') ?? '';
const file = args.shift();
if (!file || !args.length) { console.error('usage: shoot.ts LEVEL.json [--out DIR] [--size WxH] [--day|--night] SHOT...   (see the top of this file)'); process.exit(2); }
const level = readFileSync(resolve(file), 'utf8');
mkdirSync(out, { recursive: true });

const g = (p: string) => `/@fs${join(REPO, 'games/paintball', p)}`;
const PAGE = `<!doctype html><body style="margin:0;overflow:hidden;background:#000"><script type="module">
import { Field } from '${g('scene.ts')}';
import { bake } from '${g('bake.ts')}';
import { buildLevel } from '${g('level.ts')}';
import { byDay } from '${g('night.ts')}';
import { groundAt } from '${g('world.ts')}';
import { drawWorld } from '${g('from-above.ts')}';
const level = await (await fetch('/shoot-level.json')).json();
const night = buildLevel(level), day = byDay(night);
const done = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
const baked = {};
const sheet = () => { const c = document.body.appendChild(document.createElement('canvas')); c.style.cssText = 'display:none;width:100vw;height:100vh'; return c; };
const shown = c => { for (const x of document.querySelectorAll('canvas')) x.style.display = x === c ? 'block' : 'none'; };
const canvas = sheet(), flat = sheet(), f = new Field(canvas);
let set = '';
const rad = d => d * Math.PI / 180;
window.info = () => ({ w: night.w, d: night.d, boxes: night.boxes.length, lamps: night.lamps.length });
window.shoot = async (s, dark) => {
  shown(canvas);
  const key = dark ? 'night' : 'day', w = dark ? night : day;
  if (set !== key || s.t !== undefined) { f.setWorld(w, baked[key] ??= done(bake(w, true)), dark); set = key; }
  if (s.t) f.render(s.t, false, innerWidth, innerHeight);
  const fog = f.stage.fog, cam = f.cam;
  let at;
  if (s.over) {
    if (fog) [fog.near, fog.far] = [700, 2300];
    const t = Math.tan(rad(50) / 2), o = 0.85;
    const dist = s.near * (1.04 * Math.max(w.w / 2 / (t * innerWidth / innerHeight), (w.d / 2 * Math.sin(o) + 6 * Math.cos(o)) / t) + w.d / 4 * Math.cos(o));
    const el = rad(s.el), h = rad(s.heading), c = Math.cos(el);
    cam.fov = 50; cam.far = 2400;
    // Looking along the heading: the camera sits the other way from the middle of the map.
    cam.position.set(-Math.sin(h) * c * dist, Math.sin(el) * dist, Math.cos(h) * c * dist);
    cam.rotation.set(-el, -h, 0);
    at = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
  } else {
    if (fog) [fog.near, fog.far] = dark ? [12, 65] : [fog.near, fog.far];
    const feet = s.y ?? groundAt(w, s.x, s.z);
    cam.fov = s.fov ?? 74; cam.far = 1600;
    cam.position.set(s.x, feet + 1.65, s.z);
    cam.rotation.set(rad(s.pitch ?? 0), -rad(s.heading), 0);
    at = { x: s.x, feet, z: s.z };
  }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // A few frames, for the sun's shadow to be drawn and the quality to settle.
  for (let i = 0; i < 4; i++) { f.render(1 / 60, false, innerWidth, innerHeight); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }
  f.render(1 / 60, false, innerWidth, innerHeight);
  return at;
};
window.plan = cut => {
  shown(flat);
  const w = day, pad = 26, px = Math.min((innerWidth - pad * 2) / w.w, (innerHeight - pad * 2) / w.d), r = devicePixelRatio || 1;
  flat.width = innerWidth * r; flat.height = innerHeight * r;
  const c = flat.getContext('2d');
  c.scale(r, r); c.fillStyle = '#0a2a24'; c.fillRect(0, 0, innerWidth, innerHeight);
  const ox = innerWidth / 2, oz = innerHeight / 2, X = x => ox + x * px, Z = z => oz + z * px;
  c.save(); c.translate(ox, oz); c.scale(px, px); drawWorld(c, w, cut, -99, 1 / px); c.restore();
  c.font = '10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let x = Math.ceil(-w.w / 2 / 10) * 10; x <= w.w / 2; x += 10) {
    c.strokeStyle = x % 50 ? 'rgba(0,0,0,0.13)' : 'rgba(0,0,0,0.4)'; c.lineWidth = x ? 1 : 2;
    c.beginPath(); c.moveTo(X(x), Z(-w.d / 2)); c.lineTo(X(x), Z(w.d / 2)); c.stroke();
    if (x % 20 === 0) { c.fillStyle = '#fff'; c.fillText(x, X(x), Z(-w.d / 2) - 9); c.fillText(x, X(x), Z(w.d / 2) + 9); }
  }
  for (let z = Math.ceil(-w.d / 2 / 10) * 10; z <= w.d / 2; z += 10) {
    c.strokeStyle = z % 50 ? 'rgba(0,0,0,0.13)' : 'rgba(0,0,0,0.4)'; c.lineWidth = z ? 1 : 2;
    c.beginPath(); c.moveTo(X(-w.w / 2), Z(z)); c.lineTo(X(w.w / 2), Z(z)); c.stroke();
    if (z % 20 === 0) { c.fillStyle = '#fff'; c.fillText(z, X(-w.w / 2) - 12, Z(z)); c.fillText(z, X(w.w / 2) + 12, Z(z)); }
  }
  const dot = (x, z, col, n = 3) => { c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.arc(X(x), Z(z), n, 0, 7); c.fill(); c.stroke(); };
  for (const p of w.spawns) dot(p.x, p.z, p.side ? '#3b82f6' : '#ef4444');
  for (const p of w.scattered) dot(p.x, p.z, '#fde047', 2.5);
  for (const p of w.stands) { dot(p.x, p.z, p.side ? '#3b82f6' : '#ef4444', 6); c.fillStyle = '#fff'; c.fillText('F', X(p.x), Z(p.z)); }
  for (const l of w.ladders) { c.strokeStyle = '#f0f'; c.lineWidth = 2; c.strokeRect(X(l.x0) - 1, Z(l.z0) - 1, (l.x1 - l.x0) * px + 2, (l.z1 - l.z0) * px + 2); }
  const q = w.zone; if (q) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([5, 3]); c.strokeRect(X(q.x - q.w / 2), Z(q.z - q.d / 2), q.w * px, q.d * px); c.setLineDash([]); }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText('N up, x east, z south. cut ' + cut + '. red/blue dots spawns, yellow free-for-all, F flag stands, magenta ladders, dashed hill', 6, innerHeight - 7);
};
window.ready = true;
</script>`;

const vite = await createServer({ configFile: join(REPO, 'vite.config.ts'), root: REPO, server: { port: 0, hmr: false, fs: { strict: false } }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...process.platform === 'darwin' ? ['--use-angle=metal'] : []] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e: Error) => { failed = true; console.error('page error:', e.message); });
  page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') console.error('console:', m.text()); });
  const base = vite.resolvedUrls!.local[0];
  await page.route(base + 'shoot', (r: any) => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await page.route(base + 'shoot-level.json', (r: any) => r.fulfill({ contentType: 'application/json', body: level }));
  await page.goto(base + 'shoot');
  await page.waitForFunction('window.ready', null, { timeout: 180_000 });
  console.log('level', JSON.stringify(await page.evaluate('window.info()')));
  const save = async (name: string) => { const p = join(out, name + '.png'); writeFileSync(p, await page.locator('canvas:visible').screenshot()); console.log(p); };
  for (const shot of args) {
    if (shot.startsWith('plan')) {
      const cut = Number(shot.split(':')[1] ?? 99);
      await page.evaluate(`window.plan(${cut})`);
      await save(shot === 'plan' ? 'plan' : `plan-${cut}`);
      continue;
    }
    let name: string, spec: Record<string, unknown>;
    if (shot.startsWith('over')) {
      const [heading = 330, el = 32, near = 0.7] = (shot.split(':')[1] ?? '').split(',').filter(Boolean).map(Number);
      name = shot === 'over' ? 'over' : `over-${heading}`; spec = { over: true, heading, el, near, t: T };
    } else {
      const [n, rest] = shot.split('@');
      if (!rest) { console.error(`not a shot: ${shot}`); failed = true; continue; }
      const [x, z, heading = 0, pitch = 0, y, fov] = rest.split(',').map(v => v === '' ? undefined : Number(v));
      name = n; spec = { x, z, heading, pitch, y, fov, t: T };
    }
    for (const dark of [false, true]) {
      if (dark ? onlyDay : onlyNight) continue;
      const at = await page.evaluate(`window.shoot(${JSON.stringify(spec)}, ${dark})`);
      if (!dark || onlyNight) console.log(name, JSON.stringify(at));
      await save(`${name}${tag}-${dark ? 'night' : 'day'}`);
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
process.exit(failed ? 1 : 0);
