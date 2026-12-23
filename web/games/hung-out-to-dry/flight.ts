// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import * as G from './rules.ts';
import * as L from './land.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { Eye } from './camera.ts';
import { Director } from './director.ts';
import type { Drawn } from './drawn.ts';
import { Ears } from './ears.ts';
import { Engine } from './engine.ts';
import { panels } from './hud.ts';
import { build, type Built } from './island.ts';
import { GAP, LEAD, Trail, falling } from './line.ts';
import { Ahead } from './predict.ts';
import { World } from './scene.ts';
import { steering } from './steer.ts';
import { COLORS } from '../../shared/protocol.ts';
import { effect, type Kit } from '../../shared/client/audio.ts';
import { padReader } from '../../shared/client/pad.ts';
import { replaying } from '../../shared/client/replay.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { onKey } from '../../kit/input/guard.ts';
import { ranked } from '../../kit/match/standings.ts';
import { angle, clamp, lerp } from '../../kit/math.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';

/** Others are drawn this far behind. */
const BEHIND = 0.1;
/** When views are late, the others fly on as they were for this long before they stop. */
const GUESS_AHEAD = 0.1;
/** Your own laundry shrinks away from here to here as it nears the camera. */
const HIDE = [7, 13] as const;
type Shot = { by: number; x: number; y: number; z: number; v: G.Vec; t: number; said: boolean };
type Flying = { n: number; p: G.Vec; kind: number; t: number; to: number };

export async function flight(ctx: Context<G.Settings, G.Input>, say: (words: string | null) => void): Promise<Screen<G.View, G.Own> | null> {
  const { myId, signal, spectating } = ctx;
  // ---- the world, a slice at a time, so the page stays alive ----
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1; canvas.setAttribute('aria-label', 'Planes over an island');
  const world = new World(canvas, on => say(on ? 'The graphics stopped. Waiting for them to come back…' : null));
  signal.addEventListener('abort', () => world.dispose());
  say('Hanging out the washing…');
  const it = build();
  let land: Built | null = null;
  for (let t = performance.now(); !land;) {
    const r = it.next();
    if (r.done) { land = r.value; break; }
    if (performance.now() - t > 24) { say(`Hanging out the washing… ${Math.round(r.value * 100)}%`); await new Promise(f => setTimeout(f)); t = performance.now(); if (signal.aborted) return null; }
  }
  if (signal.aborted) return null;
  world.setLand(land);
  const box = el('div', 'hd-box', canvas);
  ctx.stage.append(box);
  // ---- state ----
  const ahead = new Ahead(), past = new Timeline<{ time: number; v: G.View }>(), all = new Map<number, Drawn>(), engine = new Engine(signal), ears = new Ears(signal, engine), director = new Director(), pegs = L.pegs();
  let snap: G.View | null = null, own: G.Own = { ack: 0, me: null, pins: 0, pinIn: 0, out: 0, life: 0 }, loose: G.Loose[] = [], shots: Shot[] = [], flying: Flying[] = [];
  let lastTick = 0, wasBoost = false, wasRoll = 0, wasDry = false, wasPins = G.PINS, wasSafe = false, watched = 0, ready = false;
  const eye = new Eye(world.cam), cam = eye.at;
  const who = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : ctx.players().find(p => p.id === id)?.name ?? 'Someone');
  const you = (id: number) => (id === myId ? 'You' : who(id)), plane = (id: number) => snap?.players.find(p => p.id === id);
  const drawn = (id: number) => { let d = all.get(id); if (!d) all.set(id, d = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, v: P.CRUISE, f: 0, on: false, life: -1, trail: new Trail(), hang: [], tips: [] }); return d; };
  const steer = steering(ctx, canvas, box, () => !spectating && !!snap && snap.phase !== 'over', words => { hud.toast(words); hud.menu(); });
  const hud = panels(ctx, canvas, world.cam, cam, () => steer, who);
  hud.menu();
  /** Heard at once, quieter the further off. */
  function sound(make: (vol: number) => (k: Kit) => void, p: readonly number[], reach = 260) {
    const dx = p[0] - cam.x, dy = p[1] - cam.y, dz = p[2] - cam.z, d = Math.hypot(dx, dy, dz), vol = (1 - d / reach) ** 1.5;
    if (d < reach && vol > 0.04) effect(make(vol), snap!.clock - 0.2, (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / Math.max(1, d));
  }
  const tell = (s: (k: Kit) => void) => effect(s, snap!.clock - 0.2);

  function view(v: G.View, o: G.Own) {
    const was = snap, now = performance.now() / 1000, going = v.phase === 'play';
    snap = v; own = o;
    if (v.loose) loose = v.loose;
    past.push({ time: v.time, v }, now);
    if (v.trails && !replaying()) for (const t of v.trails) { const d = drawn(t.id); d.trail.pts = []; for (let i = 0; i + 2 < t.pts.length; i += 3) d.trail.pts.push({ x: t.pts[i], y: t.pts[i + 1], z: t.pts[i + 2] }); d.life = plane(t.id)?.life ?? -1; }
    const life = ahead.life;
    ahead.snap(o, going && !spectating);
    if (o.life !== life && o.me) { eye.cut(); if (life) tell(S.back); }
    for (const e of v.events) happen(e);
    for (const id of all.keys()) if (!v.players.some(p => p.id === id)) all.delete(id);
    const left = Math.ceil(v.left);
    if ((going && left <= 10 || v.phase === 'ready') && left !== lastTick) tell(S.tick);
    lastTick = left;
    if (was?.phase === 'ready' && going) ctx.banner('Go!'); else if (!going || v.left < ctx.settings.minutes * 60 - 1) ctx.banner('');
    hud.view(v, { what: director.hoop ? 'The hoop' : `Watching ${who(watched)}`, auto: director.auto });
    steer.show(going);
  }
  const burst: World['puffs']['burst'] = (...a) => { if (!replaying()) world.puffs.burst(...a); };
  function happen(e: G.Event) {
    if (e.e === 'take' || e.e === 'catch') { const n = plane(e.id)?.kinds.length ?? 1; const what = e.e === 'take' ? S.take : S.grab; if (e.id === myId) tell(what(n)); else sound(v => what(n, v * 0.5), e.p, 120); burst(e.p, 4, '#fff6e0', 5, 0.3); }
    else if (e.e === 'cut') {
      if (e.on === myId || e.by === myId) tell(S.cut(e.on === myId)); else sound(v => S.cut(false, v), e.p);
      burst(e.p, 14, '#ffe27a', 13, 0.5); burst(e.p, 12, '#ffffff', 8, 0.55);
      if (e.by === myId) hud.shout(`Cut! ${e.n} off ${who(e.on)}`); else if (e.on === myId) { hud.shout(`${who(e.by)} cut ${e.n} off you`, true); eye.shake = 0.6; }
      if (!replaying()) ctx.feed(`${you(e.by)} cut ${e.n} off ${e.on === myId ? 'you' : who(e.on)}`);
      director.happened(e.by);
    } else if (e.e === 'crash') {
      if (e.id === myId) { tell(S.crash()); eye.shake = 1; hud.shout(e.n ? `Crashed! ${e.n} lost` : 'Crashed!', true); } else sound(S.crash, e.p, 340);
      burst(e.p, 26, '#6b4a30', 14, 1); burst(e.p, 20, '#fff0d2', 11, 0.9);
    } else if (e.e === 'bank') {
      if (e.id === myId) { tell(S.bank(e.n)); hud.shout(`+${e.n} delivered`); } else sound(v => S.bank(e.n, v), e.p, 400);
      burst(e.p, 24, COLORS[plane(e.id)?.color ?? 0], 14, 0.6);
      if (!replaying()) { ctx.feed(`${you(e.id)} delivered ${e.n}`); const d = all.get(e.id); if (d) for (let i = 0; i < e.n; i++) flying.push({ n: i, p: [d.hang[3 + i * 3] ?? d.x, d.hang[4 + i * 3] ?? d.y, d.hang[5 + i * 3] ?? d.z], kind: i, t: 0, to: snap!.hoop.at }); }
    } else if (e.e === 'pin') { if (e.id === myId) tell(S.pin()); else sound(S.pin, e.p); if (!replaying()) shots.push({ by: e.id, x: e.p[0], y: e.p[1], z: e.p[2], v: e.v, t: 0, said: false }); }
    else if (e.e === 'warn') { tell(S.warn); hud.toast('The hoop is about to move'); }
    else if (e.e === 'move') { tell(S.move); hud.shout('The hoop has moved'); }
    else if (e.e === 'scrape') { if (e.id === myId) { tell(S.scrape()); eye.shake = 0.35; } else sound(S.scrape, e.p, 140); burst(e.p, 8, '#8a6b4a', 6, 0.35); }
    else if (e.e === 'splash') { if (e.id === myId) tell(S.splash()); else sound(S.splash, e.p, 160); burst(e.p, 12, '#dff3f2', 7, 0.35); }
  }

  const round = (v: number) => Math.round(v * 64) / 64;
  function tick() {
    const { k, fired } = steer.controls();
    if (fired && !own.pins && own.me) tell(S.empty);
    if (spectating) { const pad = pads(); if (pad?.hit('right', 'RB')) cycle(1)(); else if (pad?.hit('left', 'LB')) cycle(-1)(); else if (pad?.hit('A')) free(); }
    if (spectating || !snap) return;
    const c = { ...k, x: round(k.x), y: round(k.y) };
    const going = snap.phase === 'play';
    if (!going) return;
    ctx.send(ahead.tick(c, true));
    const me = ahead.me;
    if (!me) { wasBoost = false; wasRoll = 0; return; }
    const on = P.boosting(me, k);
    if (on && !wasBoost) tell(S.boost);
    if (me.roll > wasRoll + 0.5) tell(S.roll);
    if (me.dry && !wasDry) tell(S.spent);
    if (own.pins > wasPins) tell(S.reload);
    const safe = !!((plane(myId)?.f ?? 0) & G.SAFE);
    if (wasSafe && !safe) tell(S.bare);
    wasBoost = on; wasRoll = me.roll; wasDry = me.dry; wasPins = own.pins; wasSafe = safe;
  }

  // ---- every frame ----
  function place(now: number, dt: number, part: number) {
    const { a, b, f } = past.at(performance.now() / 1000, BEHIND, GUESS_AHEAD);
    for (const p of snap!.players) {
      const d = drawn(p.id), mine = p.id === myId && !spectating ? ahead.at(part) : null;
      if (mine) {
        if (d.life !== ahead.life) { d.trail.reset(); d.life = ahead.life; }
        Object.assign(d, { x: mine.x, y: mine.y, z: mine.z, yaw: mine.yaw, pitch: mine.pitch, w: mine.w, roll: mine.roll, side: mine.side, v: mine.v, f: p.f, on: true });
      } else if (p.id === myId && !spectating) d.on = false;
      else {
        const pa = a.v.players.find(q => q.id === p.id), pb = b.v.players.find(q => q.id === p.id), to = pb ?? pa ?? p, from = pa && pa.life === to.life ? pa : to;
        d.on = !((from.f | (f > 0.5 ? to.f : 0)) & G.IS_OUT) && !!(pa ?? pb);
        if (d.life !== to.life) { d.trail.reset(); d.life = to.life; }
        const x = lerp(from.p[0], to.p[0], f), y = lerp(from.p[1], to.p[1], f), z = lerp(from.p[2], to.p[2], f);
        if (dt) d.v += (clamp(Math.hypot(x - d.x, y - d.y, z - d.z) / dt, 0, 120) - d.v) * Math.min(1, dt * 4);
        const r0 = from.p[6], r1 = to.p[6];
        Object.assign(d, { x, y, z, yaw: from.p[3] + angle(to.p[3] - from.p[3]) * f, pitch: lerp(from.p[4], to.p[4], f), w: lerp(from.p[5], to.p[5], f), roll: r1 > r0 ? r1 : Math.max(0, lerp(r0, r1, f)), side: to.f & G.LEFT ? -1 : 1, f: to.f });
      }
      if (!d.on) continue;
      d.trail.push(d.x, d.y, d.z, LEAD + GAP * G.FULL);
      d.trail.hang(d.x, d.y, d.z, p.kinds.length, d.hang);
    }
    void now;
  }
  function paint(now: number, dt: number) {
    world.begin();
    for (const p of snap!.players) {
      const d = drawn(p.id);
      if (!d.on) continue;
      const lean = P.lean(d), safe = !!(d.f & G.SAFE);
      world.planes.put(p.id, p.color, p.team, d.x, d.y, d.z, d.yaw, d.pitch, lean, safe);
      const own = p.id === watched, fast = !!(d.f & G.BOOSTING) || own && !spectating && wasBoost, s = Math.sin(d.yaw), c = Math.cos(d.yaw);
      for (const q of [-1, 1]) if (fast && !still()) { const l = 4.4 * Math.cos(lean); d.tips.unshift([d.x + c * q * l, d.y + 0.9 + Math.sin(lean) * q * 4.4, d.z - s * q * l]); }
      if (!fast) d.tips.splice(-2);
      if (d.tips.length > 12) d.tips.length = 12;
      for (let i = 0; i + 2 < d.tips.length; i++) { const [a, b] = [d.tips[i], d.tips[i + 2]]; world.washing.rope(a[0], a[1], a[2], b[0], b[1], b[2], 0.04 * (1 - i / 12)); }
      // From the tail, down to the line and along it.
      const tail = 3.5, cp = Math.cos(d.pitch);
      let x = d.x + s * cp * tail, y = d.y - Math.sin(d.pitch) * tail + 0.05, z = d.z + c * cp * tail;
      const n = p.kinds.length;
      for (let i = 0; i < n; i++) {
        const o = 3 + i * 3, hx = d.hang[o], hy = d.hang[o + 1] + Math.sin(now * 5 - i * 0.9) * 0.12, hz = d.hang[o + 2], far = own ? Math.hypot(hx - cam.x, hy - cam.y, hz - cam.z) : 99, k = clamp((far - HIDE[0]) / (HIDE[1] - HIDE[0]), 0, 1);
        if (k > 0.02) {
          world.washing.rope(x, y, z, hx, hy, hz, 0.03 + 0.03 * k);
          // It turns on the line to show whoever is looking its face, and never edge on.
          const yaw = Math.atan2(cam.x - hx, cam.z - hz) + Math.sin(now * 2.1 + i * 1.7) * 0.22;
          world.washing.laundry({ kind: +p.kinds[i], x: hx, y: hy, z: hz, yaw, size: 1.5 * k, seed: Math.imul(i * 5 + +p.kinds[i] + p.color + 1, 2654435761) >>> 24, blow: -0.5 });
        }
        x = hx; y = hy; z = hz;
      }
    }
    const { hoop, pegs: bits, time } = snap!, t = past.time(performance.now() / 1000);
    for (let i = 0; i < pegs.length; i++) if (parseInt(bits[Math.floor(i / L.PEGS)] ?? '0', 32) >> i % L.PEGS & 1) {
      const g = pegs[i], s = L.strung()[Math.floor(i / L.PEGS)];
      world.washing.laundry({ kind: g.kind, x: g.x, y: g.y, z: g.z, yaw: s.yaw, size: 2.7, seed: i, blow: 0.15 });
    }
    for (const l of loose) {
      const a = falling(l, Math.max(t, time - 0.2));
      world.washing.laundry({ kind: l.kind, x: a.x, y: a.y + 1.2, z: a.z, yaw: l.id + now * 0.9, roll: Math.sin(now * 2 + l.id) * 0.5, size: 2.1, seed: l.id, blow: 0.5 });
    }
    flying = flying.filter(f => (f.t += dt) < 0.7 + f.n * 0.03);
    for (const f of flying) { const u = clamp((f.t - f.n * 0.03) / 0.7, 0, 1), to = L.spots()[f.to], x = lerp(f.p[0], to.x, u), y = lerp(f.p[1], to.y, u) + Math.sin(u * Math.PI) * 5, z = lerp(f.p[2], to.z, u), far = Math.hypot(x - cam.x, y - cam.y, z - cam.z), k = clamp((far - HIDE[0]) / (HIDE[1] - HIDE[0]), 0, 1); if (k > 0.02) world.washing.laundry({ kind: f.kind, x, y, z, yaw: now * 5 + f.n, size: 1.5 * (1 - u * 0.7) * k, seed: f.n * 7 + f.kind, blow: 0 }); }
    shots = shots.filter(s => (s.t += dt) < G.PIN_LIFE);
    for (const s of shots) { const k = s.t; world.washing.clothespin(s.x + s.v[0] * k, s.y + s.v[1] * k, s.z + s.v[2] * k, Math.atan2(-s.v[0], -s.v[2]), Math.atan2(s.v[1], Math.hypot(s.v[0], s.v[2])), now * 14); }
    world.hoops.put(0, L.spots()[hoop.at], now);
    world.hoops.put(1, hoop.left < G.WARN ? L.spots()[hoop.next] : null, now);
  }
  const subjects = () => snap!.players.map(p => { const d = all.get(p.id); return { id: p.id, n: p.kinds.length, x: d?.x ?? p.p[0], y: d?.y ?? p.p[1], z: d?.z ?? p.p[2], on: !!d?.on }; });
  function look(now: number, dt: number) {
    const over = snap!.phase === 'over', hoop = L.spots()[snap!.hoop.at], best = ranked(snap!.players, p => p.score)[0];
    if (!spectating) watched = over && best ? best.id : myId;
    else { director.watch(subjects(), hoop, now); watched = director.who; }
    const d = all.get(watched);
    eye.look(dt, { who: watched, d, fast: watched === myId && !spectating ? wasBoost : !!((d?.f ?? 0) & G.BOOSTING), hoop, hoopShot: spectating && director.hoop, over });
  }
  // ---- over it all ----
  const gaps = new Map<number, { far: number; said: boolean }>();
  function frame(now: number, dt: number, part: number) {
    if (!snap || signal.aborted) return;
    const w = box.clientWidth, ht = box.clientHeight;
    ahead.fade(dt);
    place(now, dt, part); look(now, dt); paint(now, dt);
    world.render(dt, w, ht);
    hud.frame(w, ht, { snap, all, watched, me: ahead.me, own });
    const d = all.get(watched);
    engine.set(d?.on && snap.phase === 'play' && !director.hoop ? d.v / P.CRUISE : 0, wasBoost || !!((d?.f ?? 0) & G.BOOSTING), plane(watched)?.kinds.length ?? 0);
    ears.frame(dt, cam, snap, all, director.hoop ? 0 : watched, watched);
    for (const p of snap.players) {
      // Heard as it goes by, at its nearest.
      const o = all.get(p.id);
      if (!o?.on || p.id === watched) { gaps.delete(p.id); continue; }
      const far = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z), was = gaps.get(p.id);
      if (was && was.far < 42 && far > was.far && !was.said) { was.said = true; sound(v => S.pass(Math.min(1, v * 1.3)), [o.x, o.y, o.z], 70); }
      gaps.set(p.id, { far, said: !!was?.said && far < 80 });
    }
    for (const q of shots) if (!q.said && q.by !== myId) { const k = q.t, x = q.x + q.v[0] * k, y = q.y + q.v[1] * k, z = q.z + q.v[2] * k; if (Math.hypot(x - cam.x, y - cam.y, z - cam.z) < 22) { q.said = true; sound(S.whizz, [x, y, z], 60); } }
    if (!ready) { ready = true; say(null); }
  }
  const cycle = (by: number) => () => { if (snap) director.step(subjects(), by); }, free = () => director.free();
  if (spectating) { onKey(signal, { ArrowRight: cycle(1), KeyD: cycle(1), ArrowLeft: cycle(-1), KeyA: cycle(-1), Space: free }); canvas.addEventListener('click', cycle(1), { signal }); }
  const pads = padReader();
  // For measuring and looking from outside (scripts/hung-out-visit.ts).
  (globalThis as { hungOutToDry?: unknown }).hungOutToDry = { stats: () => world.stats(), from: (at: number[] | null) => { eye.from = at; } };
  /** Back on a new connection to the same match. */
  function rejoined() { ahead.restart(); }
  return { view, tick, frame, rejoined };
}
