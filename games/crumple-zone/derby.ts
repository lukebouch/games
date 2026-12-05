// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import * as G from './rules.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { arenas, type Arena } from './arenas.ts';
import { PART, PARTS, WHEEL_AT, type Car } from './car.ts';
import { rig, type Heard, type Rig } from './engine.ts';
import { Fx } from './fx.ts';
import { height, solids, surface } from './ground.ts';
import { Hud, type Dot, type Row } from './hud.ts';
import { CarModel, sharedDispose } from './models.ts';
import { predict } from './predict.ts';
import { World } from './scene.ts';
import { COLORS, TICK } from '../../shared/protocol.ts';
import * as A from '../../shared/client/audio.ts';
import { replaying } from '../../shared/client/replay.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Owed } from '../../kit/canvas/smooth.ts';
import { mmss, nth, plural } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, axis, button, stick } from '../../kit/input/actions.ts';
import { capture } from '../../kit/input/capture.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { oneOf, preference } from '../../kit/input/store.ts';
import { angle, clamp } from '../../kit/math.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Countdown, Intro, Scores } from '../../kit/ui/parts.ts';
import { Vector3 } from 'three';

/** Where the chase camera sits behind and above, how quickly it follows, and how wide it sees, wider with speed. */
const BACK = 8.2, UP = 3.4, FOLLOW = 5.5, FOV = 62, FOV_FAST = 10;
/** Looking round the car: radians for each pixel the mouse moves (more when dragged), how far down and up from the usual height, and how long after the mouse stops, while moving, the camera swings back behind. */
const MOUSE = 0.0032, DRAG = 0.005, LOW = -0.3, HIGH = 0.95, SETTLE = 1.4;
type Cam = 'chase' | 'hood' | 'high';
const CAMS: Cam[] = ['chase', 'hood', 'high'];
const kept = preference<Cam>('crumple-zone:camera', 'chase', oneOf(...CAMS));
const CAM_WORDS: Record<Cam, string> = { chase: 'Chase camera', hood: 'Hood camera', high: 'Arena camera' };
const MODE_NAMES = ['Last car running', 'Points for damage', 'Crown'];
const MODE_TIPS = [
  'One engine each. Last one running wins.',
  'A point for every percent of engine you knock off someone. Wrecks score big.',
  'Wear the crown to score. Hit whoever has it to take it.',
];
const MPH = 2.237;

type Drawn = { model: CarModel; style: number; num: number; color: number; steer: number; dirt: number; mud: number; skidAt: number; marks: ({ x: number; y: number } | null)[]; pose: { x: number; y: number; z: number; h: number } };
type Float = { text: string; x: number; y: number; z: number; t: number; cls: string };

export async function derby(ctx: Context<G.Settings, G.Input>, say: (words: string | null) => void, first: G.View | null): Promise<Screen<G.View, G.Own> | null> {
  const { myId, signal, spectating } = ctx;
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1; canvas.setAttribute('aria-label', 'Cars smashing each other in an arena');
  const world = new World(canvas), fx = new Fx(world.scene);
  const box = el('div', 'cz-box', canvas);
  ctx.stage.append(box);
  let arena: Arena | null = null, arenaIx = -1;
  const setArena = (i: number) => {
    if (i === arenaIx) return;
    arenaIx = i; arena = arenas[i];
    world.setArena(arena); fx.clear();
    fx.floor((x, y) => height(arenas[arenaIx], x, y, snap?.edge ?? 0));
    ctx.place(arena.name);
  };
  if (first) {
    say('Raking the mud…');
    await new Promise(f => setTimeout(f, 30));
    if (signal.aborted) return null;
    setArena(first.arena);
  }
  const hud = new Hud(ctx.stage, signal);
  const models = new Map<number, Drawn>();
  signal.addEventListener('abort', () => { A.setIntensity(0); fx.dispose(); for (const d of models.values()) d.model.dispose(); sharedDispose(); world.dispose(); });

  // ---- driving ----
  let camMode: Cam = kept.get();
  const nextCam = () => { camMode = CAMS[(CAMS.indexOf(camMode) + 1) % CAMS.length]; kept.set(camMode); if (camMode === 'high') mouse.free(); hud.shout(CAM_WORDS[camMode], '', '', 0.9); };
  const input = actions(ctx, {
    steer: stick({ across: true, touch: { label: 'Steer' } }),
    gas: axis({
      less: { keys: ['KeyS', 'ArrowDown'], pad: ['LT'], touch: { label: 'Brake, then reverse', text: 'Brake', in: 'cz-pads', cls: 'cz-pad cz-brake' } },
      more: { keys: ['KeyW', 'ArrowUp'], pad: ['RT'], touch: { label: 'Gas', text: 'Gas', in: 'cz-pads', cls: 'cz-pad cz-gas' } },
    }),
    hb: button({ keys: ['Space'], pad: ['A', 'RB'], touch: { label: 'Handbrake', text: 'Hand brake', in: 'cz-pads', cls: 'cz-pad cz-hb' } }),
    horn: button({ keys: ['KeyH'], pad: ['X'], touch: { label: 'Horn', text: 'Horn', in: 'cz-pads', cls: 'cz-pad cz-horn' } }),
    cam: button({ keys: ['KeyC'], pad: ['Y'], run: nextCam, watching: true }),
    back: button({ keys: ['KeyQ'], pad: ['B'], watching: true }),
    look: stick({ keys: 'none', pad: 'right' }),
  }, { surface: canvas });

  // ---- looking round: the mouse held where the browser allows it, else dragged; the right stick ----
  const look = { yaw: 0, pitch: 0, at: -1e9 };
  const turnBy = (x: number, y: number, k: number) => { look.yaw = angle(look.yaw - x * k); look.pitch = clamp(look.pitch + y * k, LOW, HIGH); look.at = performance.now(); };
  const canLook = () => !!snap && snap.phase !== 'over' && camMode !== 'high' && device() === 'keys';
  const mouse = capture(canvas, {
    moved: (x, y) => turnBy(x, y, MOUSE),
    changed: () => { if (!mouse.locked) return; if (canLook()) canvas.focus({ preventScroll: true }); else mouse.free(); },
  }, signal);
  const toTake = () => canLook() && !mouse.locked && !mouse.loose;
  let dragging = false;
  canvas.addEventListener('mousedown', e => { if (e.button === 0) dragging = true; }, { signal });
  canvas.addEventListener('click', () => { if (toTake()) { canvas.focus({ preventScroll: true }); mouse.take(); } }, { signal });
  addEventListener('mouseup', () => { dragging = false; }, { signal });
  addEventListener('blur', () => { dragging = false; }, { signal });
  document.addEventListener('mousemove', e => { if (!mouse.locked && dragging && e.buttons && canLook()) turnBy(e.movementX, e.movementY, DRAG); }, { signal });
  const clickTo = el('div', 'cz-click', 'Click to look around with the mouse');
  clickTo.hidden = true; box.append(clickTo);

  // ---- state ----
  let stickLook: { x: number; y: number } | null = null;
  let snap: G.View | null = null, steerK = 0, lastLeft = 99, watched = 0, chose = -1e9, switched = -1e9, wreckedBy = 0, wreckedAt = -99, looking = false, honked = 0;
  const owed = new Owed(TICK), floats: Float[] = [], fought = new Map<number, number>(), drawnFocus = { x: 0, y: 0, z: 0 };
  const ahead = predict(myId, () => ({ arena: arenas[Math.max(0, arenaIx)], rules: { damage: G.DAMAGE[ctx.settings.damage] ?? 1, edge: snap?.edge ?? 0 }, bales: snap?.bales ?? [] }));
  const feel = { scrape: 0, skid: 0, mud: 0, speed: 0 };
  /** How hard each car is scraping and skidding, dying away between the events that say so. */
  const rubs = new Map<number, { scrape: number; skid: number }>();
  const rubOf = (id: number) => { let r = rubs.get(id); if (!r) rubs.set(id, r = { scrape: 0, skid: 0 }); return r; };
  let sounds: Rig | null = null, shake = 0;
  const cam = { x: 0, y: -40, z: 30, lx: 0, ly: 0, lz: 0, fov: FOV, set: false, seen: 0, orbit: 0 };
  const v3 = new Vector3();

  const clock = () => snap?.clock ?? 0;
  const driver = (id: number) => snap?.drivers.find(d => d.id === id);
  const who = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : ctx.players().find(p => p.id === id)?.name ?? 'Someone');
  const you = (id: number) => (id === myId ? 'You' : who(id));
  const mine = () => ahead.find(myId);
  const driving = () => { const c = mine(); return !spectating && !!c && P.alive(c) && snap?.phase === 'play'; };
  /** Left and right, as heard from the camera. */
  const pan = (x: number, y: number) => { const dx = x - cam.x, dy = y - cam.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(cam.ly - cam.y, cam.lx - cam.x); return clamp((dx * Math.sin(a) - dy * Math.cos(a)) / d, -1, 1); };
  /** How loud something there is: 1 right here, nothing far off. */
  const near = (x: number, y: number, reach = 22) => { const d = Math.hypot(x - drawnFocus.x, y - drawnFocus.y); return d > 160 ? 0 : 1 / (1 + (d / reach) ** 2); };
  const sound = (make: (vol: number) => (k: A.Kit) => void, x: number, y: number, least = 0.04, reach = 22) => { const v = near(x, y, reach); if (v > least) A.effect(make(v), clock(), pan(x, y)); };

  // ---- what the server says ----
  function view(v: G.View, own: G.Own) {
    const was = snap;
    setArena(v.arena);
    snap = v;
    if (!replaying()) A.setIntensity(v.hurry ? 1 : 0);
    ahead.snap(v.cars, v.time, own.ack, v.phase === 'play');
    if (v.phase !== 'play') ahead.off.clear();
    if (was?.phase !== v.phase) {
      if (v.phase === 'ready') { cam.set = false; look.yaw = look.pitch = 0; fx.clear(); for (const d of models.values()) { d.dirt = 0; } }
      if (v.phase === 'over') { mouse.free(); look.yaw = look.pitch = 0; }
      if (v.phase === 'play' && was) { A.effect(S.go, v.clock); hud.shout('SMASH!', 'Go!', 'good', 1.2); }
      if (v.phase === 'over') { const top = [...v.drivers].sort((a, b) => a.place - b.place)[0]; if (top) watched = top.id; }
    }
    const left = Math.ceil(v.left);
    if (v.phase === 'ready' && left <= 3 && left !== lastLeft && left > 0) A.effect(S.tick, v.clock);
    if (v.phase === 'play' && left <= 5 && left !== lastLeft) A.effect(S.tick, v.clock);
    lastLeft = left;
    for (const e of v.events) happen(e);
    words(v);
  }
  function float(text: string, x: number, y: number, z: number, cls = 'cz-float') { if (!replaying()) floats.push({ text, x, y, z: z + 2.4, t: 0, cls }); if (floats.length > 12) floats.shift(); }
  function happen(e: G.Event) {
    const t = clock();
    if (e.e === 'crash') {
      const s = clamp(e.n / 22, 0.12, 2), focus = focusId();
      if (e.b) { fought.set(e.a, performance.now()); fought.set(e.b, performance.now()); }
      if (!replaying()) { fx.sparks(e.x, e.y, e.z, s); fx.crash(e.x, e.y, e.z, s); }
      sound(v => S.crash(clamp(e.n / 16, e.b ? 0.3 : 0.15, 2), v, !!e.b), e.x, e.y, 0.02, 45); // louder than it looks, and heard across the arena
      if (e.n >= 10) { world.cheer(clamp(e.n / 40, 0.3, 1)); if (e.n >= 18) sound(() => S.roar(e.n / 40), e.x, e.y, 0); }
      if (e.a === focus || e.b === focus) shake = Math.max(shake, clamp(s * 0.8, 0.15, 1.2));
      if (e.b && e.db >= 6) float(e.tbone ? 'T-BONE!' : `−${Math.round(e.db)}%`, e.x, e.y, e.z, e.tbone ? 'cz-float big' : 'cz-float');
      if (e.b && e.a === myId && e.db >= 8) hud.shout(e.tbone ? 'T-BONE!' : e.db >= 25 ? 'MASSIVE HIT!' : 'SMASH!', `${who(e.b)} −${Math.round(e.db)}%`, 'good', 1.6);
      else if (e.b === myId && e.db >= 8) hud.shout(e.tbone ? 'T-BONED!' : 'HIT!', `by ${who(e.a)}`, 'bad', 1.4);
      // What you did to them, and what they did to you, plain to hear whatever the camera is looking at.
      if (e.b && !spectating) {
        const gave = e.a === myId ? e.db : e.b === myId ? e.da : 0, got = e.a === myId ? e.da : e.b === myId ? e.db : 0;
        if (gave >= 1) A.effect(S.dealt(gave), t);
        if (got >= 3 && got > gave) A.effect(S.took(got), t);
      }
    } else if (e.e === 'part') {
      const d = models.get(e.id);
      if (d && !replaying()) fx.debris(d.model.piece(e.part), e.x, e.y, e.z, e.vx, e.vy, e.vz);
      sound(S.tear, e.x, e.y);
      if (e.id === myId) hud.feed(`Your ${partWords(e.part)} came off`, 'bad');
    } else if (e.e === 'glass') {
      const light = PARTS[e.part].startsWith('light');
      if (!replaying()) fx.glass(e.x, e.y, e.z, light ? 0.2 : 1);
      sound(v => S.glass(light, v), e.x, e.y);
    } else if (e.e === 'wreck') {
      const c = ahead.find(e.id) ?? snap?.cars.find(q => q.id === e.id);
      fought.set(e.id, performance.now());
      if (e.by) fought.set(e.by, performance.now());
      // The engine going: at the engine, and smaller when seen from the seat behind it, so it doesn't white out the screen.
      const m = models.get(e.id);
      if (c && m && !e.fell && !replaying()) {
        v3.copy(m.model.anchors.engine); m.model.root.localToWorld(v3);
        const seat = e.id === focusId() && camMode === 'hood' ? 0.45 : 1;
        fx.crash(v3.x, v3.y, v3.z, 2 * seat); fx.sparks(v3.x, v3.y, v3.z, 1.5 * seat);
      }
      if (c) { if (e.fell) sound(S.fall, c.x, c.y, 0.02); else sound(v => S.wreck(e.id === myId, v), c.x, c.y, 0.02); }
      world.cheer(1); A.effect(S.roar(0.9), t);
      const line = e.fell ? (e.by ? `${you(e.by)} pushed ${e.id === myId ? 'you' : who(e.id)} into the pit` : `${you(e.id)} fell in the pit`) : e.by ? `${you(e.by)} wrecked ${e.id === myId ? 'you' : who(e.id)}` : `${you(e.id)} wrecked ${e.id === myId ? 'yourself' : 'themselves'}`;
      if (!replaying()) { ctx.feed(line); hud.feed(line, e.id === myId ? 'bad' : e.by === myId ? 'good' : ''); }
      if (e.id === myId) { wreckedBy = e.by; wreckedAt = performance.now(); hud.shout(e.fell ? 'INTO THE PIT' : 'WRECKED', e.by ? `by ${who(e.by)}` : '', 'bad', 3); shake = 1.2; }
      else if (e.by === myId) hud.shout(`WRECKED ${who(e.id).toUpperCase()}!`, snap?.mode === G.POINTS ? `+${G.WRECK_POINTS}` : '', 'good', 2.2);
    } else if (e.e === 'crown') {
      A.effect(S.crown(e.id === myId), t);
      const line = e.from ? `${you(e.id)} took the crown from ${e.from === myId ? 'you' : who(e.from)}` : `${you(e.id)} picked up the crown`;
      if (!replaying()) { ctx.feed(line); hud.feed(line, e.id === myId ? 'good' : e.from === myId ? 'bad' : ''); }
      if (e.id === myId) hud.shout('YOU HAVE THE CROWN', 'keep it', 'good'); else if (e.from === myId) hud.shout('CROWN LOST', `${who(e.id)} has it`, 'bad');
    } else if (e.e === 'back') {
      if (e.id === myId) { A.effect(S.back, t); hud.shout('BACK IN', 'a fresh car', 'good', 1.2); wreckedBy = 0; }
      const d = models.get(e.id); if (d) d.dirt = 0;
      if (!replaying()) hud.feed(`${you(e.id)} ${e.id === myId ? 'are' : 'is'} back in`);
    } else if (e.e === 'horn') {
      if (e.id === myId) return; // heard when pressed
      const c = ahead.find(e.id);
      if (c) sound(v => S.horn(e.id, v), c.x, c.y);
    }
  }
  const partWords = (p: number) => ({ bumperF: 'front bumper', bumperR: 'rear bumper', hood: 'hood', trunk: 'trunk lid', doorFL: 'door', doorFR: 'door', doorRL: 'door', doorRR: 'door', wheelFL: 'front wheel', wheelFR: 'front wheel', wheelRL: 'rear wheel', wheelRR: 'rear wheel' } as Record<string, string>)[PARTS[p]] ?? 'part';
  /** What the browser's own run of the physics says: only the little things, as the server says the hits. */
  function felt(hits: P.Hit[]) {
    const focus = focusId();
    for (const e of hits) {
      if (e.e === 'scrape') { if (!replaying() && !still()) fx.sparks(e.x, e.y, e.z, clamp(e.n / 14, 0.05, 0.5)); const r = rubOf(e.id); r.scrape = Math.max(r.scrape, clamp(e.n / 8, 0.3, 1)); }
      else if (e.e === 'skid') { const r = rubOf(e.id); r.skid = Math.max(r.skid, clamp(e.n / 8, 0.2, 1)); }
      else if (e.e === 'land') { const c = ahead.find(e.id); if (c) { sound(v => S.land(clamp(e.n / 8, 0.2, 1) * v), c.x, c.y); if (!replaying()) fx.crash(c.x, c.y, c.z + 0.2, clamp(e.n / 20, 0.1, 0.5)); } if (e.id === focus) shake = Math.max(shake, clamp(e.n / 14, 0.1, 0.6)); }
      else if (e.e === 'bale') sound(v => S.bale(clamp(e.n / 8, 0.2, 1) * v), e.x, e.y);
    }
  }

  // ---- words round the screen ----
  const intro = mount<{ left: number; arena: number; mode: number }>(ctx.stage, signal, ({ left, arena: a, mode }) => [left > 1 ? Intro({ over: MODE_NAMES[mode], name: arenas[a].name, tip: spectating ? arenas[a].about : MODE_TIPS[mode] }) : null, Countdown({ left, from: 3 })], { cls: 'cz-intro' });
  type End = { id: number; color: number; name: string; place: number; score: string; wrecks: number; dealt: number };
  const card = mount<{ mode: number; rows: End[] }>(ctx.stage, signal, ({ mode, rows }) => Card({ title: 'Final standings', children: Scores({
    rows, id: r => r.id, me: r => r.id === myId, color: r => r.color,
    columns: [{ cell: r => nth(r.place) }, { name: true, cell: r => r.name }, { head: 'wrecks', cell: r => r.wrecks }, { head: 'damage dealt', cell: r => `${Math.round(r.dealt)}%` }, { head: ['', 'points', 'seconds'][mode], cls: 'score', cell: r => r.score }],
  }) }));
  const scoreOf = (d: G.Driver, mode: number, c?: Car) => (mode === G.LAST ? (d.out ? 'out' : c ? `${Math.round(c.engine * 100)}%` : '') : String(Math.floor(d.score)));
  function words(v: G.View) {
    const playing = v.phase === 'play', left = Math.ceil(v.left);
    ctx.clock(playing ? mmss(v.left) : '');
    ctx.banner('');
    const me = v.cars.find(c => c.id === myId), meD = driver(myId);
    ctx.hint(v.phase === 'over' ? '' : spectating || !me || !P.alive(me) && !(meD && meD.back > 0)
      ? `Watching ${who(watched || focusId())}. ${forDevice({ keys: 'Left and right change who you watch. C changes the camera, the mouse looks around.', pad: 'Left and right change who you watch. Y changes the camera, the right stick looks around.', touch: 'Drag left or right to change who you watch.' })}`
      : forDevice({
        keys: 'W gas, S brake and reverse, A/D steer, Space handbrake, H horn, C camera, the mouse looks around, hold Q to look back.',
        pad: 'RT gas, LT brake and reverse, left stick steers, A handbrake, X horn, Y camera, right stick looks around, hold B to look back.',
        touch: '',
      }));
    ctx.marks(new Map(v.drivers.filter(d => !isRobot(d.id)).map(d => [d.id, { out: d.out, note: v.mode === G.LAST ? (d.out ? '' : `${plural(d.wrecks, 'wreck')}`) : String(Math.floor(d.score)) }])));
    intro.show(v.phase === 'ready' ? { left, arena: v.arena, mode: v.mode } : null);
    const sorted = [...v.drivers].sort((a, b) => a.place - b.place);
    card.show(v.phase === 'over' ? { mode: v.mode, rows: sorted.map(d => ({ id: d.id, color: d.color, name: you(d.id), place: d.place, score: v.mode === G.LAST ? (d.out ? '' : 'running') : String(Math.floor(d.score)), wrecks: d.wrecks, dealt: d.dealt })) } : null);
    hud.show(v.phase !== 'over');
    input.show(playing);
    hud.standings(v.phase === 'over' ? null : { title: v.mode === G.LAST ? `${v.cars.filter(c => P.alive(c)).length} still running` : MODE_NAMES[v.mode], rows: sorted.map((d): Row => ({
      id: d.id, name: you(d.id), color: d.color, me: d.id === myId, out: d.out, crown: v.crown === d.id, back: d.back,
      score: scoreOf(d, v.mode, v.cars.find(c => c.id === d.id)), sub: v.mode === G.LAST ? (d.wrecks ? plural(d.wrecks, 'wreck') : '') : d.wrecks ? plural(d.wrecks, 'wreck') : '',
    })) });
  }

  // ---- every tick ----
  function controls() {
    const r = input.read();
    // Keys turn the wheel in over a moment rather than snapping it.
    if (r.steer.from === 'keys' || !r.steer.from) steerK += clamp(r.steer.x - steerK, -TICK * (Math.sign(r.steer.x) === Math.sign(steerK) || !r.steer.x ? 4.5 : 9), TICK * (Math.sign(r.steer.x) === Math.sign(steerK) || !r.steer.x ? 4.5 : 9));
    else steerK = Math.sign(r.steer.x) * Math.abs(r.steer.x) ** 1.3;
    const q = (n: number) => Math.round(clamp(n, -1, 1) * 100) / 100;
    return { r, k: { dx: q(steerK), dy: q(-r.gas), hb: r.hb.on, horn: r.horn.on } };
  }
  function tick() {
    const { r, k } = controls();
    owed.tick();
    looking = r.back.on;
    stickLook = r.look.from === 'pad' && Math.hypot(r.look.x, r.look.y) > 0.25 ? { x: r.look.x, y: r.look.y } : null;
    if (!snap) return;
    if (!driving() && r.steer.hit && r.steer.dx) cycle(r.steer.dx);
    if (snap.phase !== 'play') return;
    if (r.horn.hit && driving() && performance.now() - honked > 300) { honked = performance.now(); A.effect(S.horn(myId, 1), clock()); }
    const sent = ahead.send(k, !spectating);
    if (!spectating) ctx.send(sent);
    felt(ahead.run(sent));
  }
  /** Changes who is watched, by hand. */
  function cycle(dir: number) {
    const on = (snap?.cars ?? []).filter(c => c.on).map(c => c.id).sort((a, b) => a - b);
    if (!on.length) return;
    const at = on.indexOf(watched || focusId());
    watched = on[(at + dir + on.length) % on.length]; chose = performance.now();
  }
  /** Whose car the camera is on: our own while it runs, then whatever is worth watching. */
  function focusId(): number {
    const v = snap;
    if (!v) return myId;
    const me = v.cars.find(c => c.id === myId), meD = driver(myId);
    if (v.phase === 'over') return watched || myId;
    if (!spectating && me && (P.alive(me) || me.on && (meD?.back ?? 0) > 0 || performance.now() - wreckedAt < 3500)) return myId;
    const now = performance.now(), on = v.cars.filter(c => c.on);
    if (watched && now - chose < 10000 && on.some(c => c.id === watched)) return watched;
    // Whoever wrecked us, for a while, then whoever is in a fight, or wears the crown.
    if (wreckedBy && now - wreckedAt < 9000 && on.some(c => c.id === wreckedBy && P.alive(c))) return wreckedBy;
    const cur = on.find(c => c.id === watched && P.alive(c));
    const score = (c: Car) => (P.alive(c) ? 1 + Math.min(1, Math.hypot(c.vx, c.vy) / 10) : 0) + (v.crown === c.id ? 1.5 : 0) + Math.max(0, 3 - (now - (fought.get(c.id) ?? -1e9)) / 2000) + (c.id === watched ? 1.2 : 0);
    const best = on.reduce<Car | undefined>((a, b) => (!a || score(b) > score(a) ? b : a), undefined);
    if (best && (!cur || now - switched > 4000) && best.id !== watched) { switched = now; watched = best.id; }
    return watched || best?.id || myId;
  }

  // ---- every frame ----
  let w0 = 0, h0 = 0, mapAt = 0;
  function frame(now: number, dt: number) {
    if (!snap || !arena) return;
    const w = box.clientWidth, ht = box.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.75);
    if (w !== w0 || ht !== h0) { w0 = w; h0 = ht; world.resize(w, ht, dpr); }
    if (!w || !ht) return;
    clickTo.hidden = !canLook() || mouse.locked || mouse.loose || snap.phase !== 'play';
    ahead.off.fade(dt);
    const on = snap.phase === 'play' ? owed.frame(dt) : 0, focus = focusId();
    const seen = new Set<number>();
    for (const c of ahead.bodies) {
      seen.add(c.id);
      const d = drawn(c.id);
      if (!d) continue;
      d.model.root.visible = c.on;
      if (!c.on) continue;
      const o = ahead.off.get(c.id), x = c.x + c.vx * on + o.x, y = c.y + c.vy * on + o.y, z = c.z + c.vz * on + o.z, hh = c.h + c.w * on + o.h;
      d.pose.x = x; d.pose.y = y; d.pose.z = z; d.pose.h = hh;
      const steer = P.alive(c) ? P.steerOf(c, c.k.dx) : 0;
      d.steer += (steer - d.steer) * Math.min(1, dt * 14);
      const ground = surface(arena, x, y), speed = Math.hypot(c.vx, c.vy);
      if (!c.air) d.dirt = Math.min(1, d.dirt + dt * ground.mud * Math.min(1, speed / 8) * 0.035);
      d.model.update({ x, y, z, h: hh, roll: c.roll, pitch: c.pitch, vx: c.vx, vy: c.vy, steer: d.steer, crush: c.crush, roof: c.roof, parts: c.parts, engine: c.engine, wrecked: c.wrecked, dirt: d.dirt }, dt);
      // Smoke and steam from the engine bay, fire once it's going.
      v3.copy(d.model.anchors.engine); d.model.root.localToWorld(v3);
      fx.smoke(c.id, v3.x, v3.y, v3.z, c.engine, c.radiator, c.wrecked > 0, c.vx, c.vy, dt);
      if (!c.air && !replaying()) tread(c, d, x, y, hh, ground.mud, ground.oil, dt);
    }
    for (const [id, d] of models) if (!seen.has(id)) { world.scene.remove(d.model.root); d.model.dispose(); models.delete(id); }
    const f = models.get(focus), fc = ahead.find(focus);
    if (f && fc?.on) { drawnFocus.x = f.pose.x; drawnFocus.y = f.pose.y; drawnFocus.z = f.pose.z; }
    camera(dt, f && fc?.on ? f : null, fc ?? null);
    const crowned = snap.crown ? models.get(snap.crown) : undefined;
    const crown = crowned && ahead.find(snap.crown)?.on ? { x: crowned.pose.x, y: crowned.pose.y, z: crowned.pose.z + 1.1 } : snap.crownAt ? { ...snap.crownAt, z: height(arena, snap.crownAt.x, snap.crownAt.y, snap.edge) } : null;
    world.update({ edge: snap.edge, bales: snap.bales, now, dt, crown });
    fx.step(dt, world.camera);
    hear(focus, dt);
    overlay(focus, fc ?? null, now, dt, w, ht);
    world.render();
  }
  function drawn(id: number): Drawn | null {
    const dr = driver(id);
    let d = models.get(id);
    if (d && dr && (d.style !== dr.style || d.num !== dr.num || d.color !== dr.color)) { world.scene.remove(d.model.root); d.model.dispose(); models.delete(id); d = undefined; }
    if (!d) {
      if (!dr) return null;
      const model = new CarModel({ style: dr.style, color: COLORS[dr.color], num: dr.num });
      world.scene.add(model.root);
      models.set(id, d = { model, style: dr.style, num: dr.num, color: dr.color, steer: 0, dirt: 0, mud: 0, skidAt: 0, marks: [null, null, null, null], pose: { x: 0, y: 0, z: 0, h: 0 } });
    }
    return d;
  }
  /** Tyre marks, ruts and flung mud, from where each wheel is drawn. */
  function tread(c: G.Driven, d: Drawn, x: number, y: number, hh: number, mud: number, oil: number, dt: number) {
    const cs = Math.cos(hh), sn = Math.sin(hh), fwd = c.vx * cs + c.vy * sn, side = Math.abs(-c.vx * sn + c.vy * cs);
    const braking = c.k.dy > 0.3 && fwd > 4, spinning = c.k.dy < -0.5 && Math.abs(fwd) < 6 && P.alive(c);
    const slip = Math.max(side > 2.2 ? (side - 2.2) / 5 : 0, c.k.hb && Math.abs(fwd) > 3 ? 0.7 : 0, braking ? 0.5 : 0, spinning && mud > 0.2 ? 0.6 : 0);
    WHEEL_AT.forEach(([wx, wy], i) => {
      const gone = c.parts[PART.wheelFL + i] <= 0, px = x + wx * cs - wy * sn, py = y + wx * sn + wy * cs;
      // A hub with no wheel on it gouges a line wherever it goes.
      const mark = gone && Math.hypot(c.vx, c.vy) > 1 ? [1, true] as const : slip > 0.05 && oil < 0.5 ? [slip, mud > 0.3] as const : mud > 0.35 && Math.hypot(c.vx, c.vy) > 2 ? [0.15, true] as const : null;
      const last = d.marks[i];
      if (!mark) return;
      // Stamps end to end from the last one (as long as fx.skid's) and along the way the wheel went, so a fast car, a slow frame,
      // a mark that flickers on and off or a car shoved sideways all leave an even line, not dashes.
      const step = mark[1] ? 0.5 : 0.45, gap = last ? Math.hypot(px - last.x, py - last.y) : 0;
      if (!last || gap > 1.2) { fx.skid(px, py, Math.hypot(c.vx, c.vy) > 1 ? Math.atan2(c.vy, c.vx) : hh, mark[0], mark[1]); d.marks[i] = { x: px, y: py }; return; }
      const n = Math.floor(gap / step), way = Math.atan2(py - last.y, px - last.x);
      for (let j = 1; j <= n; j++) fx.skid(last.x + (px - last.x) * j * step / gap, last.y + (py - last.y) * j * step / gap, way, mark[0], mark[1]);
      if (n) d.marks[i] = { x: last.x + (px - last.x) * n * step / gap, y: last.y + (py - last.y) * n * step / gap };
    });
    d.mud += dt * (mud > 0.2 ? (Math.abs(fwd) * 0.8 + (spinning ? 14 : 0) + slip * 10) * mud : 0);
    if (d.mud >= 1 && !still()) {
      const n = Math.min(4, Math.floor(d.mud)); d.mud -= n;
      for (const [wx, wy] of WHEEL_AT.slice(2)) { const px = x + wx * cs - wy * sn, py = y + wx * sn + wy * cs; fx.mud(px, py, 0.3 + c.z, -c.vx * 0.4 - cs * (spinning ? 6 : 2), -c.vy * 0.4 - sn * (spinning ? 6 : 2), clamp(n * 0.25 * mud, 0.1, 1)); }
    } else if (!still()) d.mud = Math.min(d.mud, 3);
  }
  function camera(dt: number, f: Drawn | null, c: G.Driven | null) {
    const k = world.camera, a = arena!;
    if (!f || !c) {
      // Nobody to follow: high over the arena.
      k.position.set(0, -a.h * 0.6, Math.max(a.w, a.h) * 0.55); k.lookAt(0, 0, 0); k.fov = 55; k.updateProjectionMatrix();
      cam.x = k.position.x; cam.y = k.position.y; cam.z = k.position.z; cam.lx = 0; cam.ly = 0;
      return;
    }
    const over = snap!.phase === 'over', p = f.pose, speed = Math.hypot(c.vx, c.vy), fwd = c.vx * Math.cos(p.h) + c.vy * Math.sin(p.h);
    const cut = cam.seen !== c.id || !cam.set || !dt;
    cam.seen = c.id; cam.set = true;
    let mode = over ? 'chase' : camMode;
    if (mode === 'hood' && c.id !== myId && spectating) mode = 'chase';
    if (over) cam.orbit += still() ? 0 : dt * 0.3; else cam.orbit = 0;
    steerLook(dt, speed);
    if (mode === 'hood') {
      // From inside, above the dash and behind the windshield, so whatever is bent, popped open or cracked out there is in the way.
      // xa and belt are where the windshield meets the hood. Looking back is from over the roof.
      const hood = f.model.anchors.hood, root = f.model.root, xa = hood.x - 0.25, belt = hood.z - 0.28;
      root.updateMatrixWorld();
      if (looking) v3.set(xa - 1.6, 0, belt + 0.95); else v3.set(xa - 0.9, 0.12, belt + 0.3);
      root.localToWorld(v3);
      cam.x = v3.x; cam.y = v3.y; cam.z = v3.z;
      // Turning the head, not the whole way round: that's what looking back is for.
      const hy = looking ? Math.PI : clamp(look.yaw, -1.9, 1.9), hp = clamp(look.pitch, -0.3, 0.5);
      v3.set(Math.cos(hy) * 20, 0.12 + Math.sin(hy) * 20, belt + (looking ? 0.2 : 0.1) - hp * 14); root.localToWorld(v3);
      cam.lx = v3.x; cam.ly = v3.y; cam.lz = v3.z;
      cam.fov += (FOV - 10 + Math.min(1, speed / 22) * FOV_FAST - cam.fov) * Math.min(1, dt * 4);
    } else if (mode === 'high') {
      // From up in the stands, on the side nearest the car, looking at it.
      const out = Math.atan2(p.y, p.x) || -Math.PI / 2, r = Math.max(a.w, a.h) * 0.62;
      const tx = Math.cos(out) * r * 0.75, ty = Math.sin(out) * r * 0.75, tz = 22;
      const kk = cut ? 1 : 1 - Math.exp(-dt * 1.5);
      cam.x += (tx - cam.x) * kk; cam.y += (ty - cam.y) * kk; cam.z += (tz - cam.z) * kk;
      cam.lx += (p.x - cam.lx) * (cut ? 1 : 1 - Math.exp(-dt * 6)); cam.ly += (p.y - cam.ly) * (cut ? 1 : 1 - Math.exp(-dt * 6)); cam.lz = p.z + 0.5;
      cam.fov += (40 - cam.fov) * Math.min(1, dt * 3);
    } else {
      // Behind the way it points, turning toward the way it is going when it slides, but never swinging round when reversing.
      // Looked round with the mouse or the stick, the camera goes round the car on a ball, higher or lower as well.
      const turned = Math.abs(look.yaw) > 0.05, el0 = Math.atan2(UP, BACK), r0 = Math.hypot(UP, BACK), el = el0 + look.pitch, back = r0 * Math.cos(el);
      const slideTo = speed > 4 && fwd > 0 && !turned ? Math.atan2(c.vy, c.vx) : p.h, yaw0 = p.h + angle(slideTo - p.h) * 0.35 + (looking ? Math.PI : 0) + cam.orbit + look.yaw;
      const want = { x: p.x - Math.cos(yaw0) * back, y: p.y - Math.sin(yaw0) * back, z: p.z + r0 * Math.sin(el) };
      const floor = height(a, want.x, want.y, snap!.edge);
      want.z = Math.max(want.z, (floor > -10 ? floor : p.z) + 1.4);
      const kk = cut ? 1 : 1 - Math.exp(-dt * (performance.now() - look.at < 300 ? FOLLOW * 3 : FOLLOW));
      // Round the car rather than through it: follow the angle and the distance separately.
      const ca = Math.atan2(cam.y - p.y, cam.x - p.x), wa = Math.atan2(want.y - p.y, want.x - p.x), dist = Math.hypot(cam.x - p.x, cam.y - p.y);
      const na = cut ? wa : ca + angle(wa - ca) * kk, nd = cut ? back : dist + (back - dist) * kk;
      // Never behind a wall: come in front of it, and up to look down over the car.
      const room = clear(p.x, p.y, Math.cos(na), Math.sin(na), nd);
      cam.x = p.x + Math.cos(na) * room; cam.y = p.y + Math.sin(na) * room; cam.z += (want.z + (nd - room) * 0.6 - cam.z) * (cut ? 1 : kk);
      // A little past the car the way the camera looks, further when driving that way.
      const way = p.h + (looking ? Math.PI : 0) + look.yaw, lead = 2 + clamp(fwd, -4, 12) * 0.25 * Math.max(0, Math.cos(look.yaw)), lx = p.x + Math.cos(way) * lead, ly = p.y + Math.sin(way) * lead;
      const lk = cut ? 1 : 1 - Math.exp(-dt * 8);
      cam.lx += (lx - cam.lx) * lk; cam.ly += (ly - cam.ly) * lk; cam.lz = p.z + 1.1;
      cam.fov += (FOV + Math.min(1, speed / 22) * FOV_FAST - cam.fov) * Math.min(1, dt * 3);
    }
    let sx = 0, sy = 0, sz = 0;
    if (shake > 0) { if (!still()) { const t = performance.now() / 1000; sx = Math.sin(t * 61) * shake * 0.25; sy = Math.cos(t * 53) * shake * 0.25; sz = Math.sin(t * 47) * shake * 0.18; } shake = Math.max(0, shake - dt * 2.4); }
    // Inside the car, shaking where it looks rather than where it is, which would put the eye through the pillars.
    const inside = mode === 'hood', move = inside ? 0.1 : 1, turn = inside ? 8 : 0.5;
    k.position.set(cam.x + sx * move, cam.y + sy * move, cam.z + sz * move);
    k.lookAt(cam.lx + sx * turn, cam.ly + sy * turn, cam.lz + sz * (inside ? turn : 0));
    k.near = mode === 'hood' ? 0.03 : 0.1; k.fov = cam.fov; k.updateProjectionMatrix();
  }
  /** The right stick looks where it's pushed while held. The mouse's look stays put while still, until the car's been going a moment, then swings back behind. */
  function steerLook(dt: number, speed: number) {
    if (stickLook) {
      const ty = Math.atan2(-stickLook.x, -stickLook.y) * Math.min(1, Math.hypot(stickLook.x, stickLook.y)), k = 1 - Math.exp(-dt * 10);
      look.yaw = angle(look.yaw + angle(ty - look.yaw) * k); look.pitch += (0 - look.pitch) * k; look.at = performance.now();
      return;
    }
    if (performance.now() - look.at < SETTLE * 1000 || speed < 3) return;
    const k = 1 - Math.exp(-dt * 2.2);
    look.yaw = angle(look.yaw * (1 - k)); look.pitch *= 1 - k;
  }
  /** How far out from a spot the camera can go that way before a wall is in the way. */
  function clear(x: number, y: number, dx: number, dy: number, most: number) {
    let best = most;
    for (const g of solids(arena!).segs) {
      const ex = g.bx - g.ax, ey = g.by - g.ay, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((g.ax - x) * ey - (g.ay - y) * ex) / den, u = ((g.ax - x) * dy - (g.ay - y) * dx) / den;
      if (t > 0 && t < best + 0.8 && u >= 0 && u <= 1) best = Math.min(best, Math.max(0.3, t - 0.8)); // with its back to a wall, from nearly overhead rather than from over it
    }
    return best;
  }
  /** Engines and everything else that keeps sounding. */
  function hear(focus: number, dt: number) {
    if (!sounds) { const bed = A.bed(signal); if (bed) sounds = rig(bed, signal); }
    for (const r of rubs.values()) { r.scrape = Math.max(0, r.scrape - dt * 5); r.skid = Math.max(0, r.skid - dt * 4); }
    feel.scrape = rubs.get(focus)?.scrape ?? 0; feel.skid = rubs.get(focus)?.skid ?? 0;
    const fc = ahead.find(focus);
    feel.speed = fc ? Math.hypot(fc.vx, fc.vy) : 0; feel.mud = fc && arena ? surface(arena, fc.x, fc.y).mud : 0;
    if (!sounds || !snap) return;
    const going = snap.phase !== 'over', cars: Heard[] = [];
    for (const c of ahead.bodies) {
      if (!c.on) continue;
      const d = models.get(c.id), v = P.speedOf(c), run = P.alive(c) && going;
      const blip = snap.phase === 'ready' && isRobot(c.id) && Math.sin(performance.now() / 1000 * (2 + (c.id % 5) * 0.21) + c.id) > 0.6;
      const gas = !run ? 0 : snap.phase === 'ready' ? (blip ? 1 : 0) : c.k.dy < 0 ? -c.k.dy : c.k.dy > 0 && v < 0.5 ? c.k.dy : 0;
      cars.push({
        id: c.id, x: d?.pose.x ?? c.x, y: d?.pose.y ?? c.y, v: snap.phase === 'ready' ? 0 : v, gas, running: run, air: c.air,
        misfire: run && c.engine < 0.3 && P.powerOf(c) < 0.1, burning: c.wrecked > 0 || c.engine < 0.15, steam: P.boiling(c),
        scrape: rubs.get(c.id)?.scrape ?? 0, skid: rubs.get(c.id)?.skid ?? 0,
        note: 0.9 + ((Math.abs(c.id) * 7) % 9) * 0.025,
      });
    }
    sounds.update(cars, focus, { x: cam.x, y: cam.y }, pan, feel, !document.hidden, dt);
  }
  /** Names over cars, words that float up from hits, the map, the speed and your damage. */
  function overlay(focus: number, fc: G.Driven | null, now: number, dt: number, w: number, ht: number) {
    const v = snap!, k = world.camera;
    hud.begin();
    const at = (x: number, y: number, z: number) => { v3.set(x, y, z).project(k); return v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1 ? { x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * ht } : null; };
    if (v.phase !== 'over') for (const c of ahead.bodies) {
      if (!c.on || (c.id === focus && camMode !== 'high')) continue;
      const d = models.get(c.id);
      if (!d) continue;
      const far = Math.hypot(d.pose.x - cam.x, d.pose.y - cam.y);
      if (far > 70) continue;
      const p = at(d.pose.x, d.pose.y, d.pose.z + 2.1);
      if (!p) continue;
      const dead = !P.alive(c);
      hud.tag(`n${c.id}`, `${v.crown === c.id ? '♛ ' : ''}${you(c.id)}${dead ? ' · wrecked' : v.mode === G.LAST || far < 25 ? ` · ${Math.round(c.engine * 100)}%` : ''}`, p.x, p.y, `cz-name${dead ? ' dead' : ''}${c.id === myId ? ' me' : ''}`);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.t += dt;
      if (f.t > 1.4) { floats.splice(i, 1); continue; }
      const p = at(f.x, f.y, f.z + f.t * 1.2);
      if (p) hud.tag(`f${i}${f.text}`, f.text, p.x, p.y, `${f.cls}${f.t > 1 ? ' fade' : ''}`);
    }
    hud.end();
    const c = fc?.on ? fc : null;
    hud.speed(c && v.phase === 'play' ? Math.abs(P.speedOf(c)) * MPH : null);
    hud.damage(c ? { crush: c.crush.map(n => Math.round(n * 50) / 50), parts: c.parts.map(n => Math.round(n * 20) / 20), engine: Math.round(c.engine * 100) / 100, radiator: Math.round(c.radiator * 100) / 100, misfire: c.engine < 0.3 && P.alive(c), boiling: P.boiling(c), wrecked: c.wrecked > 0 || c.engine <= 0 } : null);
    // The map, ten times a second.
    if (now - mapAt > 0.1 || now < mapAt) {
      mapAt = now;
      const dots: Dot[] = ahead.bodies.filter(q => q.on).map(q => { const d = models.get(q.id); return { id: q.id, x: Math.round((d?.pose.x ?? q.x) * 2) / 2, y: Math.round((d?.pose.y ?? q.y) * 2) / 2, h: Math.round(q.h * 20) / 20, color: driver(q.id)?.color ?? 0, me: q.id === focus, dead: !P.alive(q), crown: v.crown === q.id }; });
      dots.sort((a, b) => +a.me - +b.me);
      hud.minimap({ arena: arenaIx, edge: Math.round(v.edge * 4) / 4, dots, crownAt: v.crown ? null : v.crownAt && { x: Math.round(v.crownAt.x), y: Math.round(v.crownAt.y) } });
    }
    // Wrecked or waiting: what happens next.
    const meD = driver(myId), me = v.cars.find(q => q.id === myId);
    if (!spectating && v.phase === 'play' && meD) {
      if (meD.back > 0) hud.hold('WRECKED', `Back in ${Math.ceil(meD.back)}`, 'bad');
      else if (meD.out && performance.now() - wreckedAt > 3200 && performance.now() - wreckedAt < 7000) hud.hold('OUT', `Watching ${who(focus)}`, '');
      else if (me && P.alive(me) && me.engine < 0.15 && Math.floor(now * 2) % 2) hud.hold('ENGINE ON FIRE', 'one more hit and it’s over', 'bad');
    }
  }
  /** The same match on a new connection, which counts our controls afresh. */
  function rejoined() { ahead.keys.restart(); }
  return { view, tick, frame, rejoined };
}
