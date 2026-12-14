// Shared by the measuring scripts here: a Vite server over a frozen copy of the working tree, Playwright Chromium on the GPU, and a page that
// draws any level with the game's own scene.ts and bake.ts. Adapted from /tmp/gold-rush-gulch/tools/shoot.ts.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The copy of the working tree taken when measuring began, so that nobody's edits change the numbers half way. */
export const REPO = process.env.REPO ?? '/tmp/gold-rush-gulch/review-perf/build/branch';
const need = createRequire(join(REPO, 'package.json'));
const { chromium } = need('@playwright/test');
const { createServer } = await import(pathToFileURL(need.resolve('vite')).href);
export const FILES: string[] = (await import(pathToFileURL(join(REPO, 'games/paintball/maps/files.ts')).href)).FILES;
export const OUT = '/tmp/gold-rush-gulch/review-perf/out';

const g = (p: string) => `/@fs${join(REPO, 'games/paintball', p)}`;
const PAGE = `<!doctype html><body style="margin:0;overflow:hidden;background:#000"><canvas id="c" style="display:block;width:100vw;height:100vh"></canvas><script type="module">
import { Field } from '${g('scene.ts')}';
import { bake } from '${g('bake.ts')}';
import { buildLevel } from '${g('level.ts')}';
import { byDay } from '${g('night.ts')}';
import { groundAt } from '${g('world.ts')}';
import { Ambience } from '${g('ambience.ts')}';
const T = () => performance.now();
const done = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
const canvas = document.getElementById('c');
const rad = d => d * Math.PI / 180;
const px = new Uint8Array(4);
let f = null, gl = null, w = null, b = null, dark = false, amb = null, counts = null, cats = new Map(), level = null, nightW = null;
const kept = {};
/** Waits for the graphics card to have drawn everything asked of it. */
const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
const draw = (dt = 1 / 60) => f.render(dt, false, innerWidth, innerHeight);
/** Where the game's own fly-over looks from (arena.ts flyOver), a way round the field. */
const flyover = a => { const size = Math.max(w.w, w.d), r = size * 0.45, x = Math.sin(a) * r, z = Math.cos(a) * r, y = size * 0.22 + 6; return { fly: true, x, y, z, yaw: Math.atan2(x, z), pitch: -Math.atan2(y - 1, Math.hypot(x, z) + 1) }; };
window.view = s => {
  const cam = f.cam;
  if (s.over !== undefined) s = flyover(rad(s.over));
  if (s.fly) { cam.fov = 60; cam.position.set(s.x, s.y, s.z); cam.rotation.set(s.pitch, s.yaw, 0); }
  else { const feet = s.y ?? groundAt(w, s.x, s.z); cam.fov = s.fov ?? 74; cam.position.set(s.x, feet + 1.65, s.z); cam.rotation.set(rad(s.pitch ?? 0), -rad(s.heading), 0); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return { x: cam.position.x, y: cam.position.y, z: cam.position.z };
};
/** As arena.ts darkness() leaves it each frame of a night with nobody's light on. */
const lightsOut = () => { if (dark) { f.updateFrustum(innerWidth, innerHeight); f.shine([]); } };
/** Names every mesh the scene draws by what it is for, in the order scene.ts makes them. */
function tag() {
  cats = new Map(); fogCull = null;
  for (const m of f.land) cats.set(m, m.geometry.attributes.color ? 'static field' : 'ground (textured plateaus)');
  const ex = f.extras; let i = 0;
  for (const q of w.bases) cats.set(ex[i++], 'base shields');
  if (w.water.length) cats.set(ex[i++], 'water in the map');
  if (!w.backdrop.land || dark) for (const q of w.backdrop.clouds) for (let k = 0; k < 2; k++) cats.set(ex[i++], 'clouds');
  for (const p of b.vista.parts) cats.set(ex[i++], 'vista');
  if (b.vista.water) cats.set(ex[i++], 'vista water');
  const shows = dark ? w.boxes.filter(q => q.emit === 'show').length : 0;
  for (let k = 0; k < shows * 2; k++) cats.set(ex[i++], 'night show');
  let n = 0;
  for (const part of [...b.wheels, ...b.vista.moving]) { const m = ex[i++]; m.userData.axle = n++; m.userData.kind = part.motion.kind; cats.set(m, (part.motion.kind === 'freight' ? 'far train' : n <= b.wheels.length ? 'axle: ' : 'vista moving: ') + (part.motion.kind === 'freight' ? '' : part.motion.kind)); }
  if (!dark && w.backdrop.land) { cats.set(ex[i++], 'clouds'); if (w.backdrop.land.mist) cats.set(ex[i++], 'clouds'); }
  cats.set(ex[i++], 'sky dome');
  if (dark) { cats.set(ex[i++], 'stars'); for (const q of w.boxes) if (q.emit === 'meteors') cats.set(ex[i++], 'meteors'); }
  if (w.lamps.length) cats.set(ex[i++], 'lamp halos');
  if (i !== ex.length) throw new Error('extras are not as expected: ' + i + ' of ' + ex.length);
  cats.set(f.wildlife.mesh, 'particles (birds, leaves, embers, spray, tumbleweeds)'); cats.set(f.smoke.mesh, 'smoke');
  cats.set(f.things.mesh, 'players and balls'); cats.set(f.shades.mesh, 'players and balls'); cats.set(f.ghosts.mesh, 'players and balls'); cats.set(f.paint.mesh, 'paint');
  f.stage.traverse(o => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    const cat = cats.get(o) ?? 'other';
    o.onAfterRender = () => {
      if (!counts) return;
      const geo = o.geometry, n = o.isInstancedMesh ? o.count : 1;
      if (o.isInstancedMesh && !n) return;
      const tri = o.isPoints ? 0 : (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * n;
      const c = counts[cat] ??= { calls: 0, tris: 0, meshes: 0 };
      // Three draws what is see-through and two-sided twice: the back, then the front.
      const twice = o.material.transparent && o.material.side === 2 && !o.material.forceSinglePass && !o.isSprite && !o.isPoints ? 2 : 1;
      c.calls += twice; c.tris += tri * twice; c.meshes++;
    };
  });
}
window.load = async (name, night, fresh = true) => {
  const t = {};
  let a = T();
  level = await (await fetch('/level/' + name + '.json')).json();
  t.fetchParse = T() - a; a = T();
  nightW = buildLevel(level); t.build = T() - a;
  dark = night; w = night ? nightW : byDay(nightW);
  a = T(); b = done(bake(w, true)); t.bake = T() - a;
  kept[name + night] = b;
  a = T(); if (!f) { f = new Field(canvas); gl = canvas.getContext('webgl2'); } t.field = T() - a;
  a = T(); f.setWorld(w, b, night); t.setWorld = T() - a;
  window.view({ over: 34 });
  a = T(); draw(); finish(); t.firstFrame = T() - a;
  a = T(); draw(); finish(); t.secondFrame = T() - a;
  t.total = t.fetchParse + t.build + t.bake + t.field + t.setWorld + t.firstFrame;
  amb = new Ambience(w);
  tag(); lightsOut();
  return t;
};
/** The same map by day or by night, baked afresh the first time. */
window.time = night => {
  if (dark === night) return;
  dark = night; w = night ? nightW : byDay(nightW);
  b = kept[level.name + night] ??= done(bake(w, true));
  f.setWorld(w, b, night); amb = new Ambience(w); tag(); lightsOut();
  for (let i = 0; i < 3; i++) draw(); finish();
};
window.info = () => {
  let geo = 0, verts = 0, tris = 0; const seen = new Set(); let meshes = 0;
  for (const m of [...f.land, ...f.extras]) {
    const q = m.geometry; meshes++;
    if (seen.has(q)) continue; seen.add(q);
    for (const k in q.attributes) geo += q.attributes[k].array.byteLength;
    if (q.index) geo += q.index.array.byteLength;
    verts += q.attributes.position.count; tris += m.isPoints ? 0 : (q.index ? q.index.count : q.attributes.position.count) / 3;
  }
  const bakedBytes = o => { let n = 0; for (const k of ['pos', 'nor', 'col', 'light', 'bounce', 'idx']) n += o[k]?.byteLength ?? 0; return n; };
  let bk = bakedBytes(b) + b.wheels.reduce((s, x) => s + bakedBytes(x), 0) + b.vista.parts.reduce((s, x) => s + bakedBytes(x), 0) + b.vista.moving.reduce((s, x) => s + bakedBytes(x), 0);
  if (b.ground) bk += bakedBytes(b.ground.mesh) + b.ground.data.byteLength + b.ground.lightData.byteLength + b.ground.bounceData.byteLength;
  const shadow = f.sun.shadow.mapSize.x;
  const r = f.gl.info;
  return {
    w: w.w, d: w.d, boxes: w.boxes.length, lamps: w.lamps.length, meshes, land: f.land.length, extras: f.extras.length, moving: f.moving.length, wheels: b.wheels.length, vistaParts: b.vista.parts.length, vistaMoving: b.vista.moving.length,
    geometryBytes: geo, verts, tris, bakedBytes: bk, groundTexBytes: b.ground ? w.w * w.d * 4 + 2 * (w.w + 1) * (w.d + 1) * 4 : 0, shadowSize: shadow, shadowBytes: shadow * shadow * 4,
    geometries: r.memory.geometries, textures: r.memory.textures, programs: r.programs.length, renderer: (() => { const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })(), heap: performance.memory?.usedJSHeapSize,
  };
};
window.tier = t => { f.lighting = t; draw(1); for (let i = 0; i < 12; i++) draw(); finish(); };
/** Frames back to back, then the wait for the card. Milliseconds a frame: the page's own share, and all of it. */
window.batch = frames => {
  const a = T(); for (let i = 0; i < frames; i++) draw(); const c = T(); finish(); const e = T();
  const s = f.stats();
  return { cpu: (c - a) / frames, all: (e - a) / frames, calls: s.calls, tris: s.triangles, ratio: s.ratio, lighting: s.lighting, programs: f.gl.info.programs.length, textures: s.textures, geometries: s.geometries };
};
/** One frame, counted by what each mesh is for. */
window.breakdown = () => {
  for (let i = 0; i < 3; i++) draw();
  counts = {}; draw(); const out = counts; counts = null;
  const s = f.stats();
  return { calls: s.calls, tris: s.triangles, by: out, particles: f.wildlife.count, smoke: f.smoke.count };
};
/** Shows or hides everything of some kinds, for what leaving them out saves. Outdoors' particles are stopped at the source, and 'moving' stops the poses being worked out. */
const outdoors = { it: undefined };
let fogCull = null;
window.hide = kinds => {
  fogCull ??= f.fogCull.slice();
  const off = m => kinds.some(k => (cats.get(m) ?? '').startsWith(k));
  for (const [m] of cats) if (m !== f.wildlife.mesh && m !== f.smoke.mesh && m !== f.things.mesh && m !== f.shades.mesh && m !== f.ghosts.mesh && m !== f.paint.mesh) m.visible = !off(m);
  f.fogCull = fogCull.filter(m => !off(m));
  if (kinds.includes('particles')) { if (f.outdoors) { outdoors.it = f.outdoors; f.outdoors = undefined; } } else if (outdoors.it) { f.outdoors = outdoors.it; outdoors.it = undefined; }
  if (kinds.includes('moving')) { if (!kept.moving) { kept.moving = f.moving; f.moving = []; } } else if (kept.moving) { f.moving = kept.moving; kept.moving = null; }
  for (let i = 0; i < 4; i++) draw(); finish();
};
/** Every place someone comes in or stands, looked at all the way round: the heaviest by triangles and by draw calls. */
window.search = (step = 30) => {
  const places = [...w.spawns, ...w.scattered, ...w.stands.map(s => ({ x: s.x, y: s.y, z: s.z })), { x: w.zone.x, y: w.zone.y, z: w.zone.z }], out = [];
  for (const p of places) for (let h = 0; h < 360; h += step) {
    window.view({ x: p.x, z: p.z, y: p.y, heading: h });
    draw(); const s = f.stats();
    out.push({ x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), heading: h, calls: s.calls, tris: s.triangles });
  }
  finish();
  return out;
};
/** Each moving mesh: what it is, how big, and how far from the eye. */
window.axles = () => { const eye = f.cam.position; return [...cats].filter(([m, c]) => c.startsWith('axle') || c === 'far train' || c.startsWith('vista moving')).map(([m, c]) => { const q = m.geometry, s = q.boundingSphere; return { cat: c, tris: (q.index ? q.index.count : q.attributes.position.count) / 3, verts: q.attributes.position.count, r: +s.radius.toFixed(2), x: +m.position.x.toFixed(1), y: +m.position.y.toFixed(1), z: +m.position.z.toFixed(1), far: +Math.hypot(m.position.x - eye.x, m.position.y - eye.y, m.position.z - eye.z).toFixed(1) }; }); };
/** The fly-over from every side: triangles and calls. */
window.around = (step = 30) => { const out = []; for (let a = 0; a < 360; a += step) { window.view({ over: a }); draw(); const s = f.stats(); out.push({ over: a, calls: s.calls, tris: s.triangles }); } finish(); return out; };
/** What the new features cost the page each frame, apart from drawing: microseconds a call. */
window.micro = (n = 4000) => {
  const eye = f.cam.position, out = {};
  let t = 100, a = T();
  for (let i = 0; i < n; i++) { t += 1 / 60; for (const move of f.moving) move(t); }
  out.moving = (T() - a) / n * 1000; out.movers = f.moving.length;
  t = 100; a = T();
  if (f.outdoors) for (let i = 0; i < n; i++) { t += 1 / 60; f.wildlife.begin(); f.smoke.begin(); f.outdoors.draw(w, f.wildlife, f.smoke.rig, eye, t, dark); f.wildlife.end(); f.smoke.end(); }
  out.outdoors = (T() - a) / n * 1000; out.particles = f.wildlife.count; out.smoke = f.smoke.count;
  const ear = { x: eye.x, y: eye.y, z: eye.z, yaw: 0 }, am = new Ambience(w);
  t = 100; a = T(); let heard = 0;
  for (let i = 0; i < n * 10; i++) { t += 1 / 60; heard += am.tick(1 / 60, ear, dark, t).length; }
  out.ambience = (T() - a) / (n * 10) * 1000; out.heardPerMin = heard / (n * 10 / 60) * 60;
  a = T(); for (let i = 0; i < n; i++) am.ring([eye.x, eye.y, eye.z]);
  out.ring = (T() - a) / n * 1000;
  return out;
};
/** As a match runs: a frame for every one the screen shows, with the map's sounds ticking, for so many seconds. */
window.run = seconds => new Promise(res => {
  const t0 = T(); let last = t0, n = 0; const ear = { x: 0, y: 0, z: 0, yaw: 0 };
  const step = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const p = f.cam.position; ear.x = p.x; ear.y = p.y; ear.z = p.z;
    amb.tick(dt, ear, dark, f.clock);
    f.updateFrustum(innerWidth, innerHeight);
    draw(dt); n++;
    if (now - t0 < seconds * 1000) requestAnimationFrame(step); else res({ frames: n, ms: now - t0 });
  };
  requestAnimationFrame(step);
});
window.ready = true;
</script>`;

export type Rig = Awaited<ReturnType<typeof start>>;
export async function start({ width = 1280, height = 720 } = {}) {
  const vite = await createServer({ configFile: join(REPO, 'vite.config.ts'), root: REPO, cacheDir: '/tmp/gold-rush-gulch/review-perf/.vite', server: { port: 0, hmr: false, fs: { strict: false } }, logLevel: 'warn' });
  await vite.listen();
  const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...process.platform === 'darwin' ? ['--use-angle=metal'] : []] });
  const base = vite.resolvedUrls!.local[0];
  const open = async () => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e: Error) => console.error('page error:', e.message));
    page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') console.error('console:', m.text()); });
    await page.route(base + 'perf', (r: any) => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await page.route(base + 'level/*.json', (r: any) => r.fulfill({ contentType: 'application/json', body: readFileSync(join(REPO, 'games/paintball/levels', r.request().url().split('/').pop()!)) }));
    await page.goto(base + 'perf');
    await page.waitForFunction('window.ready', null, { timeout: 180_000 });
    const cdp = await page.context().newCDPSession(page);
    return { page, cdp, call: <T = any>(js: string) => page.evaluate(js) as Promise<T>, throttle: (rate: number) => cdp.send('Emulation.setCPUThrottlingRate', { rate }) };
  };
  return { open, close: async () => { await browser.close(); await vite.close(); } };
}
export const median = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length ? s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2 : NaN; };
export const quart = (l: number[], p: number) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
