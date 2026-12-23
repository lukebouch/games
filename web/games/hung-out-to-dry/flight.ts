// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import * as G from './rules.ts';
import * as L from './land.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { Eye } from './camera.ts';
import { Colors } from './colors.ts';
import { Director } from './director.ts';
import type { Drawn } from './drawn.ts';
import { Engine } from './engine.ts';
import { panels } from './hud.ts';
import { build, type Built } from './island.ts';
import { GAP, LEAD, Trail, falling } from './line.ts';
import { Moments } from './moments.ts';
import { HOLD, Parade } from './parade.ts';
import { Ahead } from './predict.ts';
import { World } from './scene.ts';
import { steering } from './steer.ts';
import { effect, type Kit } from '../../shared/client/audio.ts';
import { padReader } from '../../shared/client/pad.ts';
import { replaying } from '../../shared/client/replay.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { onKey } from '../../kit/input/guard.ts';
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
/** On its way into the hoop. */
type Flying = { n: number; wait: number; p: G.Vec; kind: number; seed: number; t: number; to: number };
/** On its way from where it hung, or fell, to piece `i` of someone's line. */
type Whisk = { id: number; i: number; p: G.Vec; t: number };
const WHISK = 0.42, POUR = 0.55, WHIP = 0.6;
/** The lap of honor, and until it starts, how everyone flies on. */
type Lap = { t: number; parade: Parade; bodies: Map<number, P.Body>; on: boolean };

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
  const ahead = new Ahead(), past = new Timeline<{ time: number; v: G.View }>(), all = new Map<number, Drawn>(), engine = new Engine(signal), director = new Director(), pegs = L.pegs(), colors = new Colors();
  let snap: G.View | null = null, own: G.Own = { ack: 0, me: null, pins: 0, pinIn: 0, out: 0, life: 0 }, loose: G.Loose[] = [], lap: Lap | null = null;
  const shots: Shot[] = [], flying: Flying[] = [], whisks: Whisk[] = [];
  let lastTick = 0, wasBoost = false, wasRoll = 0, wasDry = false, wasPins = G.PINS, wasSafe = false, watched = 0, ready = false;
  const eye = new Eye(world.cam), cam = eye.at, moments = new Moments(world), whips = new Map<number, number>();
  const who = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : ctx.players().find(p => p.id === id)?.name ?? 'Someone');
  const you = (id: number) => (id === myId ? 'You' : who(id)), plane = (id: number) => snap?.players.find(p => p.id === id);
  const drawn = (id: number) => { let d = all.get(id); if (!d) all.set(id, d = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, roll: 0, side: 1, v: P.CRUISE, f: 0, on: false, life: -1, trail: new Trail(), hang: [] }); return d; };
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
    for (const e of v.events) happen(e, was);
    colors.settle(v.players, loose);
    // The newest are the last on the line.
    for (const p of v.players) { let n = p.kinds.length; for (let i = whisks.length - 1; i >= 0; i--) if (whisks[i].id === p.id && whisks[i].i < 0) whisks[i].i = Math.max(0, --n); }
    for (const id of all.keys()) if (!v.players.some(p => p.id === id)) { all.delete(id); moments.gone(id); whips.delete(id); }
    const left = Math.ceil(v.left);
    if ((going && left <= 10 || v.phase === 'ready') && left !== lastTick) tell(S.tick);
    lastTick = left;
    if (was?.phase === 'ready' && going) ctx.banner('Go!'); else if (!going || v.left < ctx.settings.minutes * 60 - 1) ctx.banner('');
    hud.view(v, { what: director.hoop ? 'The hoop' : `Watching ${who(watched)}`, auto: director.auto });
    steer.show(going);
  }
  /** The one place everything that happens is answered: what is heard, what is said, what is seen and what is felt. */
  function happen(e: G.Event, was: G.View | null) {
    const show = !replaying(), d = 'id' in e ? all.get(e.id) : undefined;
    if (e.e === 'take' || e.e === 'catch') {
      const n = plane(e.id)?.kinds.length ?? 1, what = e.e === 'take' ? S.take : S.grab;
      colors.took(e.id, e.p, e.e === 'catch', snap!.time);
      if (e.id === myId) tell(what(n)); else sound(v => what(n, v * 0.5), e.p, 120);
      if (show) { moments.take(e.p, e.e === 'catch'); whisks.push({ id: e.id, i: -1, p: e.p, t: 0 }); }
    } else if (e.e === 'cut') {
      colors.lost(e.on, e.n, loose);
      if (e.on === myId || e.by === myId) tell(S.cut(e.on === myId)); else sound(v => S.cut(false, v), e.p);
      if (show) { moments.cut(e.p, e.n, all.get(e.by)); whips.set(e.on, 0); }
      if (e.by === myId) { hud.shout(`Cut! ${e.n} off ${who(e.on)}`); eye.knock(0.35); } else if (e.on === myId) { hud.shout(`${who(e.by)} cut ${e.n} off you`, true); eye.knock(0.8); }
      if (show) ctx.feed(`${you(e.by)} cut ${e.n} off ${e.on === myId ? 'you' : who(e.on)}`);
      director.happened(e.by);
    } else if (e.e === 'crash') {
      colors.lost(e.id, e.n, loose);
      if (e.id === myId) { tell(S.crash()); eye.knock(1); hud.shout(e.n ? `Crashed! ${e.n} lost` : 'Crashed!', true); } else sound(S.crash, e.p, 340);
      const p = plane(e.id);
      if (show) moments.crash(e.p, e.id, e.n, d, p?.color ?? 0, p?.team ?? G.SOLO);
    } else if (e.e === 'bank') {
      if (e.id === myId) { tell(S.bank(e.n)); hud.shout(`+${e.n} delivered`); eye.knock(0.4); } else sound(v => S.bank(e.n, v), e.p, 400);
      if (show) {
        const p = plane(e.id), kinds = was?.players.find(q => q.id === e.id)?.kinds ?? '', gap = Math.min(0.035, 0.5 / e.n);
        ctx.feed(`${you(e.id)} delivered ${e.n}`);
        moments.bank(e.p, e.n, d, p?.color ?? 0, L.spots()[snap!.hoop.at].yaw);
        if (d) for (let i = 0; i < e.n; i++) { const kind = +(kinds[i] ?? i % L.KINDS); flying.push({ n: i, wait: i * gap, p: [d.hang[3 + i * 3] ?? d.x, d.hang[4 + i * 3] ?? d.y, d.hang[5 + i * 3] ?? d.z], kind, seed: colors.worn(e.id, i, kind), t: 0, to: snap!.hoop.at }); }
      }
      colors.lost(e.id, e.n, []);
    } else if (e.e === 'pin') { if (e.id === myId) tell(S.pin()); else sound(S.pin, e.p); if (show) { moments.pin(e.p, e.v); shots.push({ by: e.id, x: e.p[0], y: e.p[1], z: e.p[2], v: e.v, t: 0, said: false }); } }
    else if (e.e === 'warn') { tell(S.warn); hud.toast('The hoop is about to move'); }
    else if (e.e === 'move') { tell(S.move); hud.shout('The hoop has moved'); if (show && was) moments.move(L.spots()[was.hoop.at], L.spots()[snap!.hoop.at]); }
    else if (e.e === 'scrape') { if (e.id === myId) { tell(S.scrape()); eye.knock(0.45); } else sound(S.scrape, e.p, 140); if (show) moments.scrape(e.p, d); }
    else if (e.e === 'splash') { if (e.id === myId) tell(S.splash()); else sound(S.splash, e.p, 160); if (show) moments.splash(e.p, d); }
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
  /** Seconds until the match starts, evenly, however views come. */
  const until = () => (snap!.phase === 'ready' ? Math.max(0, snap!.time + snap!.left - past.time(performance.now() / 1000)) : 0);
  /** Once it is over everyone flies on for a moment, and then there is the lap of honor. */
  function honor(dt: number) {
    const { players, teams } = snap!;
    if (!lap) {
      lap = { t: 0, parade: new Parade(players, teams), bodies: new Map(), on: false };
      for (const [id, d] of all) if (d.on) lap.bodies.set(id, { ...P.newBody(d.x, d.y, d.z, d.yaw), pitch: d.pitch, w: d.w, v: d.v, roll: d.roll, side: d.side });
      wasBoost = false;
    }
    lap.t += Math.min(dt, 0.1);
    const start = !lap.on && lap.t >= HOLD, t = lap.t - HOLD;
    if (start) { lap.on = true; world.hoops.hide(); const p = lap.parade.at(lap.parade.lead, 1.5); if (!replaying()) for (let i = 0; i < world.puffs.some(40); i++) moments.afloat(p.x, p.y, p.z, 34); }
    for (const p of players) {
      const d = drawn(p.id), b = lap.bodies.get(p.id);
      d.f = 0;
      if (!lap.on) { if (b && !P.step(b, P.IDLE, Math.min(dt, 0.05))) Object.assign(d, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch, w: b.w, roll: b.roll }); d.on &&= !!b; }
      else {
        if (start) { d.trail.reset(); for (let k = 100; k > 0; k--) { const q = lap.parade.at(p.id, t - k / 30); d.trail.push(q.x, q.y, q.z, LEAD + GAP * G.FULL); } d.life = -2; }
        Object.assign(d, lap.parade.at(p.id, t), { roll: 0, v: P.CRUISE, on: true });
      }
      if (!d.on) continue;
      d.trail.push(d.x, d.y, d.z, LEAD + GAP * G.FULL);
      d.trail.hang(d.x, d.y, d.z, (lap.on ? lap.parade.line(p.id) : p.kinds).length, d.hang);
    }
    if (lap.on && !still() && Math.random() < dt * 9) { const p = lap.parade.at(lap.parade.lead, t + 1.4); moments.afloat(p.x, p.y, p.z, 26); }
  }
  function place(now: number, dt: number, part: number) {
    if (snap!.phase === 'over') { honor(dt); return; }
    const { a, b, f } = past.at(performance.now() / 1000, BEHIND, GUESS_AHEAD), bob = still() ? 0 : clamp((until() - 0.25) * 1.6, 0, 1);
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
      // Until the start they hold their places in the row like boats at a mooring, and are back in them by then.
      if (bob) { d.y += Math.sin(now * 1.9 + p.id * 2.1) * 0.55 * bob; d.x += Math.sin(now * 1.1 + p.id) * 0.5 * bob; d.w = Math.sin(now * 1.4 + p.id * 1.7) * 0.16 * bob; d.pitch = Math.cos(now * 1.9 + p.id * 2.1) * 0.05 * bob; }
    }
  }
  /** How much of something shows, which is none right in front of the camera. */
  const clear = (x: number, y: number, z: number) => clamp((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - HIDE[0]) / (HIDE[1] - HIDE[0]), 0, 1);
  /** Lets go of what has been going on for longer than it lasts, in place, as this is every frame. */
  function aged(a: { t: number; wait?: number }[], dt: number, life: number) { let n = 0; for (const q of a) if ((q.t += dt) < life + (q.wait ?? 0)) a[n++] = q; a.length = n; }
  function whisked(id: number, i: number) { for (const w of whisks) if (w.id === id && w.i === i) return w; return null; }
  function paint(now: number, dt: number) {
    const { washing } = world, over = !!lap?.on;
    world.begin();
    aged(whisks, dt, WHISK);
    for (const p of snap!.players) {
      const d = drawn(p.id);
      if (!d.on) continue;
      world.wreck.gone(p.id);
      world.planes.put(p.id, p.color, p.team, d.x, d.y, d.z, d.yaw, d.pitch, P.lean(d));
      const own = p.id === watched && !over, kinds = over ? lap!.parade.line(p.id) : p.kinds, n = kinds.length;
      moments.fly(p.id, d, dt, !!(d.f & G.BOOSTING) || own && !spectating && wasBoost, own && (!spectating || director.shot === 'chase'));
      // From the tail, down to the line and along it.
      const s = Math.sin(d.yaw), c = Math.cos(d.yaw), tail = 3.5, cp = Math.cos(d.pitch);
      let x = d.x + s * cp * tail, y = d.y - Math.sin(d.pitch) * tail + 0.05, z = d.z + c * cp * tail;
      for (let i = 0; i < n; i++) {
        const o = 3 + i * 3, hx = d.hang[o], hy = d.hang[o + 1] + Math.sin(now * 5 - i * 0.9) * 0.12, hz = d.hang[o + 2], k = own || over ? clear(hx, hy, hz) : 1;
        if (k > 0.02) washing.rope(x, y, z, hx, hy, hz, 0.03 + 0.03 * k);
        const kind = +kinds[i], seed = colors.worn(p.id, i, kind), w = whisked(p.id, i);
        // It turns on the line to show whoever is looking its face, and never edge on.
        const yaw = Math.atan2(cam.x - hx, cam.z - hz) + Math.sin(now * 2.1 + i * 1.7) * 0.22;
        if (w) {
          // Snatched to the front of the line, and then down it to its place.
          const u = w.t / WHISK, g = 1 - (1 - Math.min(1, u * 1.5)) ** 2, j = lerp(Math.min(i, 1), i, clamp((u - 0.45) / 0.55, 0, 1) ** 2), a = 3 + Math.floor(j) * 3, b = Math.min(3 + i * 3, a + 3), f = j % 1;
          const X = lerp(w.p[0], lerp(d.hang[a], d.hang[b], f), g), Y = lerp(w.p[1], lerp(d.hang[a + 1], d.hang[b + 1], f), g) + Math.sin(g * Math.PI) * 1.6, Z = lerp(w.p[2], lerp(d.hang[a + 2], d.hang[b + 2], f), g), q = clear(X, Y, Z);
          if (q > 0.02) washing.laundry({ kind, x: X, y: Y, z: Z, yaw: yaw + (1 - u) * 7, roll: Math.sin(u * Math.PI) * 1.3, size: lerp(2.6, 1.5, u) * q, seed, blow: -1.6 * (1 - u) - 0.5 });
        } else if (k > 0.02) washing.laundry({ kind, x: hx, y: hy, z: hz, yaw, size: 1.5 * k, seed, blow: -0.5 });
        x = hx; y = hy; z = hz;
      }
      // What is left of a cut line cracks like a whip.
      const t = whips.get(p.id);
      if (t !== undefined) {
        const u = t / WHIP; if (u >= 1) whips.delete(p.id); else whips.set(p.id, t + dt);
        for (let i = 1, l = 6.5 * (1 - u) ** 0.7; i <= 9 && u < 1 && clear(x, y, z) > 0.5; i++) { const g = i / 9, bend = Math.sin(g * 5 - t * 24) * 2.1 * g * (1 - u), X = x + s * l / 9 + c * bend * 0.35, Y = y + bend * 0.32 - g * 0.12, Z = z + c * l / 9 - s * bend * 0.35; washing.rope(x, y, z, X, Y, Z, 0.055); x = X; y = Y; z = Z; }
      }
    }
    const { hoop, pegs: bits, time } = snap!, t = past.time(performance.now() / 1000);
    for (let i = 0; i < pegs.length; i++) if (parseInt(bits[Math.floor(i / L.PEGS)] ?? '0', 32) >> i % L.PEGS & 1) {
      const g = pegs[i], s = L.strung()[Math.floor(i / L.PEGS)];
      washing.laundry({ kind: g.kind, x: g.x, y: g.y, z: g.z, yaw: s.yaw, size: 2.7, seed: i, blow: 0.15 });
    }
    if (!over) for (const l of loose) {
      // Thrown up first. It is only where it looks to be a moment later, but never further off than it can be caught from.
      const a = falling(l, Math.max(t, time - 0.2)), age = Math.max(0, t - l.t), up = age < 1.4 ? Math.sin(age / 1.4 * Math.PI) * (2.6 + l.id % 3 * 1.1) : 0, wild = Math.exp(-age * 1.8);
      washing.laundry({ kind: l.kind, x: a.x, y: a.y + 1.2 + up, z: a.z, yaw: l.id + now * 0.9 - wild * 9, roll: Math.sin(now * 2 + l.id) * 0.5 + wild * Math.sin(age * 9 + l.id) * 1.6, size: 2.1, seed: colors.dropped(l), blow: 0.5 });
    }
    aged(flying, dt, POUR);
    for (const f of flying) {
      // In a spiral, closing on the middle of the hoop.
      const u = clamp((f.t - f.wait) / POUR, 0, 1), g = u * u * (3 - 2 * u), to = L.spots()[f.to], a = f.n * 0.9 + u * 7, r = Math.sin(u * Math.PI) * 4.5, x = lerp(f.p[0], to.x, g) + Math.cos(a) * r * Math.cos(to.yaw), y = lerp(f.p[1], to.y, g) + Math.sin(a) * r + Math.sin(u * Math.PI) * 2, z = lerp(f.p[2], to.z, g) - Math.cos(a) * r * Math.sin(to.yaw), k = clear(x, y, z);
      if (k > 0.02) washing.laundry({ kind: f.kind, x, y, z, yaw: now * 6 + f.n, roll: u * 5, size: (1.5 + Math.sin(u * Math.PI) * 0.7) * (1 - u ** 4) * k, seed: f.seed, blow: 0.6 });
    }
    aged(shots, dt, G.PIN_LIFE);
    for (const s of shots) {
      const k = s.t, x = s.x + s.v[0] * k, y = s.y + s.v[1] * k + 1.8 * Math.exp(-k * 7), z = s.z + s.v[2] * k, d = all.get(s.by), out = Math.min(1, k * 12);
      washing.clothespin(x, y, z, Math.atan2(-s.v[0], -s.v[2]), Math.atan2(s.v[1], Math.hypot(s.v[0], s.v[2])), now * 14);
      moments.twang(s, k, out, d);
    }
    if (!over) {
      const me = plane(watched), n = me?.kinds.length ?? 0, at = L.spots()[hoop.at], going = hoop.left < G.WARN;
      world.hoops.put(at, going ? L.spots()[hoop.next] : null, hoop.left, n > 0, now, dt);
      if (!replaying()) moments.lather(at, going ? 5 + (G.WARN - hoop.left) * 1.6 : n ? 5 : 0, dt);
    }
    moments.update(dt);
  }
  const subjects = () => snap!.players.map(p => { const d = all.get(p.id); return { id: p.id, n: p.kinds.length, x: d?.x ?? p.p[0], y: d?.y ?? p.p[1], z: d?.z ?? p.p[2], on: !!d?.on }; });
  const nobody = new Map<number, Drawn>();
  function look(now: number, dt: number) {
    const hoop = L.spots()[snap!.hoop.at];
    if (lap?.on) watched = lap.parade.lead;
    else if (!spectating) watched = myId;
    else if (snap!.phase !== 'over') { if (eye.lost) { eye.lost = false; director.lost(); } director.watch(subjects(), hoop, now); watched = director.who; }
    const d = all.get(watched);
    eye.look(dt, {
      who: watched, d, fast: watched === myId && !spectating ? wasBoost : !!((d?.f ?? 0) & G.BOOSTING), hoop, shot: spectating ? director.shot : 'chase', others: spectating ? all : nobody,
      fallen: d?.on ? null : world.wreck.pilot(watched), left: spectating ? 0 : until(), lap: lap?.on ? lap.parade.front : 0,
    });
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
