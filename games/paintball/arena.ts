// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import { Climb } from './climb.ts';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { crowded, placeFor } from './gear.ts';
import { bake, type Scene } from './bake.ts';
import { Guns, Hud, Outfits } from './hud.ts';
import { BEHIND as THIRD, INSIDE, FACING, FIRST, VIEWS, aimedAt, place, roomFor } from './behind.ts';
import { FOV, Input, SENS, type Prefs } from './input.ts';
import { colorOf, paintColor } from './look.ts';
import { LAMP, OUT_FOR, POSE, cloth, fighter, grenade, hands, helicopter, sentry, banner, torch, type Hold, type Pose } from './models.ts';
import { Tension } from './tension.ts';
import { Minimap, type Dot, type Pin } from './minimap.ts';
import { Predictor } from './predict.ts';
import { EYES, Field, HOT, SCOPE, THERMAL, type Beam } from './scene.ts';
import { byDay, falls, glows, lampsIn, shineOf, throughLeaves } from './night.ts';
import { levelOf } from './maps/fetch.ts';
import { fieldFor, radiusOf } from './ring.ts';
import { buildLevel, type Level } from './level.ts';
import { baseAt, cast, overlaps, sees, type World } from './world.ts';
import { TICK } from '../../shared/protocol.ts';
import { replay, replaying } from '../../shared/client/replay.ts';
import { reportError } from '../../shared/client/report.ts';
import { Outdated } from '../../shared/client/load.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { onKey, onLeave, playable } from '../../kit/input/guard.ts';
import { padReader } from '../../shared/client/pad.ts';
import { button, drawn, el, show } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';
import { device, forDevice, type Device } from '../../kit/input/device.ts';
import { clamp, lerp as mix, angle as turn } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Input as Sent } from './wire.ts';
import { hear, type Body as Head, type Ear } from '../../kit/proximity.ts';
import { walls } from './earshot.ts';
import { effect, setIntensity, type Kit } from '../../shared/client/audio.ts';

/** What each gun sounds like. */
const SOUND: Record<G.Gun, typeof S.shot> = { [G.RIFLE]: S.shot, [G.SNIPER]: S.snipe, [G.PISTOL]: S.pop, [G.MACHINE]: S.rattle };
/** How far off the binoculars feel someone's warmth just out of view. */
const HEAT_FAR = 90;
/** Baked maps, kept for rematches. Those after the last are the same ones by night. */
const baked = new Map<number, Scene>();
/** Finished maps, built once from their level. Never change one. */
const worlds = new Map<number, World>();
/** How long you see yourself fall before you watch whoever did it. */
const FALL_FOR = 0.6;
/** How long after being splatted a body is as it stays lying. */
const LYING = OUT_FOR - 0.3;
const CONTROLS = {
  keys: [['Move', 'W A S D'], ['Fire', 'Click'], ['Jump', 'Space'], ['Crouch', 'C'], ['Sprint', 'Hold Shift'], ['Reload', 'R'], ['Zoom, throw, place', 'Right click or F'], ['Hotbar', '1 to 4, or Q'], ['Change gun', 'E in your base'], ['Helicopter', 'Hold E by it, then Space and C'], ['See yourself', 'V'], ['Map', 'Y'], ['Scores', 'Tab'], ['Menu', 'Esc']],
  pad: [['Fire', 'RT'], ['Jump', 'A'], ['Crouch', 'B'], ['Sprint', 'Click left stick'], ['Reload', 'X'], ['Zoom, throw, place', 'LT'], ['Next item', 'LB'], ['Helicopter', 'Hold Left by it, then A and B'], ['See yourself', 'Down'], ['Scores', 'Y'], ['Menu', 'Menu button']],
  touch: [['Move', 'Drag on the left'], ['Sprint', 'Drag all the way up'], ['Look', 'Drag on the right'], ['See yourself', 'View'], ['Helicopter', 'Hold Fly by it, then Jump and Crouch']],
};

/** What the night adds to them. */
const AFTER_DARK = { keys: [['Flashlight', 'T'], ['Thermal', '4, then zoom']], pad: [['Flashlight', 'Up'], ['Thermal', 'LB, then LT']], touch: [['Flashlight', 'Light'], ['Thermal', 'Swap, then Zoom']] };

type Seen = { time: number; v: K.View };
type Ball = { b: number; by: number; seq: number; ball: P.Ball; c: string; /** Where it is drawn from, until it has caught up with where it is. */ dx: number; dy: number; dz: number; age: number; px: number; py: number; pz: number; spent: boolean; seed: number; gun: G.Gun; /** Fired by us, and not by a sentry of ours. */ mine: boolean };
type Body = { x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; shown: boolean; stride: number; pace: number; crouch: number; kick: number; load: number; stow: number; out: number; paint: string; light: Float32Array; next: number; f: number; life: number; fy: number };
type Drop = { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; at: number; life: number; c: string; /** Steam, which rises. */ rise?: true };

/** Throws if there is no WebGL. `say` shows a message in place of the game, or null to show the game, with a button that calls `again` if there is one. */
export function arena(ctx: Context<G.Settings, Sent>, say: (text: string | null, again?: () => void) => void): Screen<K.View, K.Own> {
  const { myId, signal, spectating } = ctx, { settings } = ctx, night = G.isNight(settings);
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1; canvas.setAttribute('aria-label', 'The field');
  const field = new Field(canvas);
  const zone = (cls: string, label: string, s = '') => { const e = el('div', 'pb-touch ' + cls, s); e.ariaLabel = label; return e; };
  const zones = { look: zone('look', 'Look around'), move: zone('move', 'Move'), fire: zone('fire', 'Fire', 'Fire'), jump: zone('jump', 'Jump', 'Jump'), duck: zone('duck', 'Crouch', 'Crouch'), reload: zone('reload', 'Reload', 'Reload'), zoom: zone('zoom', 'Zoom', 'Zoom'), swap: zone('swap', 'Next item', 'Swap'), light: zone('light', 'Flashlight', 'Light'), board: zone('board', 'Get in or out of the helicopter', 'Fly') };
  const box = el('div', 'pb-box', canvas);
  ctx.stage.append(box);
  const hud = new Hud(ctx.stage, signal, ctx.players, myId, g => choose(g));
  const minimap = new Minimap(hud.root);
  const gear = button('pb-gear', () => input.openMenu(), drawn('', '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M3 5h18v3H3zm0 6h18v3H3zm0 6h18v3H3z"/></svg>'));
  gear.ariaLabel = 'Settings';
  const viewer = button('pb-gear pb-view', () => input.turnView(), 'View');
  viewer.ariaLabel = 'Change how you see yourself';
  if (!spectating) ctx.stage.append(...Object.values(zones).filter(z => night || z !== zones.light), gear, viewer);
  // ---- the menu over the game ----
  const play = () => { input.resume(); canvas.focus({ preventScroll: true }); };
  const slider = (name: string, at: number, [min, max]: [number, number], step: number, shown: string, set: (n: number) => void, done?: (n: number) => void) =>
    h('label', null, name, h('input', { type: 'range', min, max, step, value: at, onInput: (e: InputEvent) => set(+(e.currentTarget as HTMLInputElement).value), onChange: (e: Event) => done?.(+(e.currentTarget as HTMLInputElement).value) }), h('output', null, shown));
  type Menu = { device: Device; waiting: boolean; people: number; robots: number; prefs: Prefs; pick: G.Gun | null; c: string; team: number };
  const menu = mount<Menu>(ctx.stage, signal, ({ device: d, waiting, people, robots, prefs: p, pick, c, team }) => [
    h('header', null,
      h('h2', null, 'Paintball'),
      people === 1 && h('p', { class: 'pb-practice' }, robots ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.` : 'Practice alone: look around and shoot anything.')),
    h('div', { class: 'pb-cols' },
      pick !== null && h('section', null, h('h3', null, 'Gun'), h(Guns, { on: pick, c, choose: g => choose(g) })),
      h('section', null, h('h3', null, 'Outfit'), h(Outfits, { on: p.outfit, c, team, pad: d === 'pad', big: true, choose: outfit => input.set({ outfit }) })),
      h('section', null,
        h('h3', null, 'Settings'),
        slider('Look speed', p.sens, SENS, 0.05, p.sens.toFixed(2), sens => input.set({ sens })),
        slider('Field of view', p.fov, FOV, 1, String(p.fov), fov => input.set({ fov })),
        h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p.invert, onChange: (e: Event) => input.set({ invert: (e.currentTarget as HTMLInputElement).checked }) }), 'Turn up and down over'),
        night && d === 'keys' && h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p.wheelUp, onChange: (e: Event) => input.set({ wheelUp: (e.currentTarget as HTMLInputElement).checked }) }), 'Scroll up for a brighter light'),
        h('div', { class: 'pb-keys' },
          h('h3', null, 'Controls'),
          h('dl', null, [...forDevice(CONTROLS, d), ...(night ? forDevice(AFTER_DARK, d) : [])].map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b))))))),
    h('footer', null,
      h('span', null, [pick !== null && G.GUNS[pick].name, G.OUTFIT_NAMES[p.outfit]].filter(Boolean).join(' · ')),
      h(Button, { cls: 'go', act: play, children: waiting ? 'One moment…' : forDevice({ keys: 'Click to play', pad: 'Press A to play', touch: 'Tap to play' }, d) })),
  ], { cls: 'pb-menu' });
  menu.root.hidden = true;
  const playing = () => !spectating && document.body.dataset.phase === 'match' && !!world;
  const input = new Input(canvas, zones, playing, () => cover(), signal);
  canvas.onclick = () => { if (playing() && !input.active) input.resume(); };
  /** Whether there is a gun to choose. */
  const pickable = () => !spectating && !!snap && snap.phase !== 'over' && (!!own.pick || own.back !== undefined);
  /** Taking a gun from the cards catches the mouse again, to aim with it. */
  const choose = (g: G.Gun) => { if (!pickable()) return; input.pick(g); if (input.picking) input.resume(); cover(); };
  /** Whether there was a choice last time, so the cards come up when one opens while out. Walking into their own base only says E puts them up, so as not to stop them. */
  let couldPick = false;
  input.night = night;
  let soundedSens = input.prefs.sens, shownView = input.prefs.view;
  function cover() {
    const on = playing() && !input.active && !input.picking, opened = on && menu.root.hidden, all = snap?.players ?? [], robots = all.filter(p => isRobot(p.id)).length;
    const mine = all.find(p => p.id === myId);
    menu.show(on ? { device: device(), waiting: input.waiting, people: all.length - robots, robots, prefs: input.prefs, pick: pickable() ? input.gun : null, c: colorOf(mine), team: mine?.team ?? G.SOLO } : null);
    if (opened) { input.stand(); if (device() !== 'touch') menu.root.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true }); }
    show(gear, !on && playing()); show(viewer, !on && playing());
    if (soundedSens !== input.prefs.sens && !on) hud.say(`Look speed ${input.prefs.sens.toFixed(1)}`, performance.now() / 1000);
    if (shownView !== input.prefs.view && !on) hud.say(VIEWS[input.prefs.view], performance.now() / 1000);
    soundedSens = input.prefs.sens; shownView = input.prefs.view;
  }

  // ---- state ----
  const ahead = new Predictor(), past = new Timeline<Seen>(), bodies = new Map<number, Body>();
  let world: World | null = null, wanted = -1, snap: K.View | null = null, own: K.Own = { ack: 0 }, arrived = 0, offset = Infinity, seen = 0, acc = 0, beeped = 9, dead = false;
  let balls: Ball[] = [], drops: Drop[] = [], queue: [K.View, K.Own][] = [];
  const painted = new Set<number>();
  const climb = new Climb(), tension = new Tension(settings, myId);
  signal.addEventListener('abort', () => setIntensity(0));
  /** Seconds left to stay in the scope after the shot that emptied the Sniper. */
  let linger = 0;
  let zoom = 0, eyeY = G.EYE, dip = 0, kick = 0, shake = 0, bob = 0, draw = 0, lagX = 0, lagY = 0, wasGround = true, fallV = 0, dry = 0, stepped = 0, boardOn = false;
  const cam = { x: 0, y: 12, z: 0, yaw: 0, pitch: -0.3 }, me = { x: 0, y: 0, z: 0 }, camLight = new Float32Array([0, 0, 0, 1]), v3 = { x: 0, y: 0, z: 0 };
  /** Your eye, wherever the camera is, and how far the camera is from it. */
  const eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  let back = 0;
  /** Whether you are seen from outside. */
  const outside = () => !!ahead.me && !spectating && back > INSIDE;
  let cameAt: K.Vec | null = null, camNext = 0, diedAt = 0, killer = 0, placed = false;
  /** Who is watched while out: their id, or 0. `fallen` is where they lie, or were last seen, and stays even if they come back first. */
  let chased = 0, fallen: { x: number; y: number; z: number; vy: number; floor: number; yaw: number; pitch: number; crouch: number; at: number; paint: string; c: string; team: number; outfit: number; body: boolean; from: number } | null = null;
  const clock = () => (snap ? snap.clock + performance.now() / 1000 - arrived : 0);
  const tickNow = () => (performance.now() / 1000 - offset) / TICK;
  /** The server tick that others are drawn at now, as `move` does it. */
  const shownTick = () => { const { a, b, f } = past.at(performance.now() / 1000, G.BEHIND, G.GUESS_AHEAD); return Math.round(mix(a.time, b.time, f) / TICK); };
  const player = (id: number) => snap?.players.find(p => p.id === id);
  const teams = () => isTeams(snap!.mode), isTeams = G.isTeams;
  const body = (id: number) => { let b = bodies.get(id); if (!b) bodies.set(id, b = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, shown: false, stride: 0, pace: 0, crouch: 0, kick: 0, load: -1, stow: 0, out: -1, paint: '#fff', light: new Float32Array([0, 0, 0, 1]), next: 0, f: 0, life: -1, fy: 0 }); return b; };
  const ballColor = (by: number) => { const p = player(by); return colorOf(p); };

  // ---- sound ----
  const CLOSE = 46;
  /** Heard at once, louder the nearer it is. */
  function sound(make: (vol: number) => (k: Kit) => void, x: number, y: number, z: number, loud = 1) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = Math.hypot(dx, dy, dz);
    if (d > CLOSE) return;
    const vol = loud * (1 - d / CLOSE) ** 1.6;
    if (vol < 0.03) return;
    effect(make(vol), clock() - 0.2, d < 1 ? 0 : (dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw)) / d);
  }
  const tell = (s: (k: Kit) => void) => effect(s, clock() - 0.2);

  // ---- from the server ----
  function view(v: K.View, o: K.Own) {
    if (wanted !== v.map) { wanted = v.map; ctx.place(G.MAP_NAMES[v.map] ?? ''); world = null; queue = []; void build(v.map); }
    if (!world) {
      queue.push([v, o]);
      // While a level that didn't arrive waits to be tried again. Only what happened lately matters, but a whole view must not be lost.
      if (queue.length > 900) queue = [...queue.filter(([w]) => w.full).slice(-1), ...queue.slice(-450)];
      return;
    }
    take(v, o);
  }
  /** Bakes the map a slice at a time, so the page stays alive. */
  async function build(map: number) {
    say('Mowing the grass…');
    let level: Level | null = null;
    if (!worlds.has(map)) {
      // Usually fetched already, when the room's settings named this map.
      try { level = await levelOf(map); } catch (e) {
        console.error(e); reportError(`paintball level ${map}`, e);
        if (signal.aborted || wanted !== map) return;
        if (e instanceof Outdated) say('The field didn’t load. Reload the page to try again.'); else say('The field didn’t load. Check your connection.', () => void build(map));
        return;
      }
      if (signal.aborted || wanted !== map) return;
    }
    try {
      let day = worlds.get(map);
      if (!day) worlds.set(map, day = buildLevel(level!));
      const key = map + (night ? G.MAP_NAMES.length : 0), w = fieldFor(night ? day : byDay(day), settings.mode);
      let b = baked.get(key);
      if (!b) {
        const it = bake(w);
        for (let t = performance.now(); ;) {
          const r = it.next();
          if (r.done) { b = r.value; break; }
          if (performance.now() - t > 40) { say(`Mowing the grass… ${Math.round(r.value * 100)}%`); await new Promise(f => setTimeout(f)); t = performance.now(); if (signal.aborted || wanted !== map) return; }
        }
        baked.set(key, b);
      }
      if (signal.aborted || wanted !== map) return;
      field.setWorld(w, b, night, spectating);
      world = w;
    } catch (e) { console.error(e); reportError(`paintball field ${map}${night ? ' night' : ''}`, e); if (!signal.aborted) say('The field couldn’t be drawn on this device.'); return; }
    say(null);
    const c = Math.max(w0().w, w0().d);
    cam.x = 0; cam.z = c * 0.6; cam.y = c * 0.5;
    const late = queue; queue = [];
    replay(late, ([v, o]) => take(v, o));
    cover();
  }
  const w0 = () => world!;
  function take(v: K.View, o: K.Own) {
    const now = performance.now() / 1000, was = snap, w = world!;
    snap = v; own = o; arrived = now; hud.know(v);
    if (!replaying()) setIntensity(tension.view(v, o, now, !!o.me && !!baseAt(w, o.me.x, o.me.y, o.me.z)));
    const first = !was;
    offset = Math.min(offset + 0.0002, now - v.tick * TICK);
    past.push({ time: v.tick * TICK, v }, now);
    earned(o, was !== null, now);
    const fresh = ahead.snap(w, o, v.phase === 'play');
    if (v.full && !K.keptUp(was, seen, v)) {
      seen = v.full.last; balls = []; painted.clear(); hud.clearFeed(); field.clearPaint();
      for (const p of v.full.paint) paint(p, true);
      for (const b of v.full.balls) launch(b);
      for (const s of v.full.feed) hud.splat(v, s, now);
    }
    for (const e of v.events) if (e.id > seen) { seen = e.id; event(e, v, now); }
    // Balls we fired but the server never did.
    for (const b of balls) if (!b.b && b.seq <= o.ack) b.spent = true;
    if (o.me) { if (held !== null && held !== o.me.gun) { draw = 1; kick = 0; tell(S.swap); } held = o.me.gun; } else held = null;
    input.choosing = pickable();
    if (!input.choosing) input.closePick(); else if (!couldPick && input.active && !o.me) input.openPick();
    couldPick = input.choosing; input.only = !o.me || o.me.fly || v.phase === 'ready';
    input.flying = !!o.me?.fly;
    if (input.flying && !P.isGun(input.item)) input.pick(input.gun);
    if (o.me && !o.pick) input.own(o.me.gun);
    else if (first && o.gun !== undefined) input.own(o.gun);
    if (fresh && o.me) arrive(v, first);
    if (!o.me && !dead && ahead.life < 0) { dead = true; diedAt = now; killer = o.by ?? 0; chased = 0; fallen = null; input.stand(); input.pick(input.gun); }
    if (o.me) { dead = false; chased = 0; fallen = null; looked.yaw = looked.pitch = 0; }
    if (v.phase === 'ready' && Math.ceil(v.left) < beeped) { beeped = Math.ceil(v.left); tell(S.tick); }
    if (was?.phase === 'ready' && v.phase === 'play') tell(S.go);
    if (was?.phase === 'play' && v.phase === 'over') tell(S.over);
    if (was && !was.overtime && v.overtime && !replaying()) { hud.say(`Overtime! ${v.hill ? 'The hill is still in play' : v.flags ? 'A flag is still out' : 'The next splat wins'}`, now); tell(S.overtime); }
    if (was?.hill && v.hill && me0(was)?.score !== me0(v)?.score && !spectating) tell(S.point);
    for (const id of bodies.keys()) if (!v.players.some(p => p.id === id)) bodies.delete(id);
    ctx.marks(new Map(v.players.map(p => [p.id, { out: !(p.f & K.ALIVE), note: String(p.score) }])));
  }
  let held: G.Gun | null = null;
  let kit = { streak: 0, grenades: 0, sentries: 0 };
  function earned(o: K.Own, tells: boolean, now: number) {
    if (!o.kit) return;
    const got = o.kit.sentries > kit.sentries ? 'Sentry' : o.kit.grenades > kit.grenades ? 'Grenade' : '';
    if (got && tells && !replaying()) { hud.say(`${o.kit.streak} in a row: ${got} earned!`, now); tell(S.earn); }
    kit = o.kit;
    input.carry(kit.grenades, kit.sentries);
  }
  const me0 = (v: K.View) => v.players.find(p => p.id === myId);
  /** Back in play, looking the way the spawn does. */
  function arrive(v: K.View, first: boolean) {
    const p = me0(v)?.p, m = ahead.me!;
    // Our own controls have already turned the server's idea of us, so the spawn itself says which way to face.
    if (cameAt) { let d = Infinity; for (const q of [...world!.spawns, ...world!.scattered, ...world!.forward]) { const l = Math.hypot(q.x - cameAt[0], q.y - cameAt[1], q.z - cameAt[2]); if (l < d) { d = l; input.yaw = q.yaw; } } input.pitch = 0; cameAt = null; }
    else if (p) { input.yaw = p[3]; input.pitch = p[4]; }
    if (first) input.own(m.gun);
    placed = true;
    zoom = 0; eyeY = m.crouch ? G.EYE_LOW : G.EYE; climb.reset(); dip = 0; draw = 1; kick = 0; wasGround = true; dead = false; input.stand();
    hud.wipe();
    if (!first) tell(S.back);
  }
  function paint(p: K.Paint, quiet = false) {
    if (painted.has(p.b)) return;
    painted.add(p.b);
    if (painted.size > 2000) painted.clear();
    const c = paintColor(snap!.mode, p.c);
    field.splat(p.b, p.at, p.n, c);
    if (!quiet) { sound(S.splat, p.at[0], p.at[1], p.at[2], 0.8); burst(p.at, p.n, c, 7); }
  }
  function event(e: K.GameEvent, v: K.View, now: number) {
    switch (e.e) {
      case 'shot': {
        const mine = e.by === myId && !e.sentry ? balls.find(b => !b.b && b.seq === e.seq) : undefined;
        if (mine) mine.b = e.b; else launch(e);
        if (e.sentry) sound(S.shot, e.at[0], e.at[1], e.at[2], 0.6);
        else if (e.by !== myId) { const b = body(e.by); b.kick = 1; sound(SOUND[e.gun], e.at[0], e.at[1], e.at[2], 0.7); }
        break;
      }
      case 'paint': {
        const i = balls.findIndex(b => b.b === e.b), b = balls[i];
        if (i >= 0) balls.splice(i, 1);
        // Already drawn when our own copy got there, unless that was somewhere else.
        if (b?.spent && Math.hypot(b.ball.x - e.at[0], b.ball.y - e.at[1], b.ball.z - e.at[2]) < 0.4) { painted.add(e.b); break; }
        paint(e, !!e.quiet);
        break;
      }
      case 'toss': sound(S.toss, e.at[0], e.at[1], e.at[2], 0.8); break;
      case 'placed': sound(S.placed, e.at[0], e.at[1], e.at[2], 0.8); break;
      case 'boom': sound(S.boom, e.at[0], e.at[1], e.at[2], 1.2); burst(e.at, [0, 1, 0], ballColor(e.by), 90, G.BLAST * 0.8); break;
      case 'gone': balls = balls.filter(b => b.b !== e.b); break;
      case 'hit': {
        balls = balls.filter(b => b.b !== e.b);
        const c = ballColor(e.by);
        if (e.on !== myId) burst(e.at, e.n, c, e.safe ? 5 : 14);
        if (e.by === myId && e.on !== myId) { hud.hit(e.safe ? 'safe' : 'out'); tell(e.safe ? S.safe : S.splatted); }
        else if (e.on === myId) { if (e.safe) tell(S.safe); }
        else sound(S.splat, e.at[0], e.at[1], e.at[2]);
        break;
      }
      case 'out': {
        if (!replaying()) hud.splat(v, e, now);
        const b = body(e.on), c = ballColor(e.by);
        b.out = 0; b.paint = c;
        if (e.on === myId) {
          hud.mask(c, e.id); tell(S.out);
          b.x = me.x; b.y = me.y; b.z = me.z; b.yaw = input.yaw; b.shown = true;
        }
        if (b.shown) { const n = [0, 1, 0] as const; burst([b.x, b.y + 1.1, b.z], n, c, 22); }
        watched = e.by; focusAt = now;
        break;
      }
      case 'back': { const b = body(e.on); b.out = -1; if (e.on === myId) cameAt = e.at; else sound(() => S.back, e.at[0], e.at[1], e.at[2], 0.4); break; }
      case 'center': {
        if (replaying()) break;
        const m = me0(v);
        hud.say(`${G.TEAM_NAMES[e.by]} took the center`, now); tell(S.hill(!m || m.team === e.by));
        break;
      }
      case 'hill': { const m = me0(v); tell(S.hill(m ? (teams() ? m.team === e.by : e.by === myId) : true)); break; }
      case 'flag': {
        if (replaying()) break;
        const m = me0(v), ours = m?.team === e.of, good = e.did === 'home' ? ours : e.did === 'drop' ? ours : !ours, name = `${G.TEAM_NAMES[e.of]} flag`, who = e.by === myId ? 'You' : hud.name(e.by);
        hud.say(e.did === 'home' ? e.by ? `${who} returned the ${name}` : `The ${name} is back home` : e.did === 'take' ? `${who} took the ${name}` : e.did === 'drop' ? `${who} dropped the ${name}` : `${who} captured the ${name}!`, now);
        tell(e.did === 'score' && good ? S.earn : S.hill(!m || good));
        if (e.did === 'take') { watched = e.by; focusAt = now; }
        break;
      }
      case 'clang': {
        balls = balls.filter(b => b.b !== e.b);
        burst(e.at, e.n, ballColor(e.by), 7); sound(S.clang, e.at[0], e.at[1], e.at[2]);
        if (e.by === myId && v.copter?.by) hud.hit('safe');
        break;
      }
      case 'copter': {
        if (replaying()) break;
        const m = me0(v), who = e.by === myId ? 'You' : hud.name(e.by), mine = !!m && e.by !== 0 && m.team === player(e.by)?.team;
        const words = { land: 'The helicopter has landed', take: `${who} took the helicopter`, empty: 'The helicopter is empty', wild: e.by === myId ? 'You’ve lost control!' : 'The helicopter is out of control!', broken: 'The helicopter was shot down', dry: 'The helicopter is out of fuel', gone: 'Another helicopter is coming' }[e.did];
        hud.say(words, now);
        if (e.did === 'land') tell(S.arrives); else if (e.did === 'take' || e.did === 'wild') tell(S.hill(!m || (e.did === 'take') === mine));
        if (e.did === 'take') { watched = e.by; focusAt = now; }
        break;
      }
      case 'reload': { const b = body(e.by); b.load = 0; if (e.by !== myId) sound(vol => S.reload(vol, reloadOf(player(e.by)?.f ?? 0)), b.x, b.y, b.z, 0.5); break; }
    }
  }

  const reloadOf = (f: number) => G.GUNS[K.gunOf(f)].reload * TICK;

  // ---- paint in the air ----
  function add(b: Ball) { balls.push(b); if (balls.length > 220) balls.shift(); return b; }
  function launch(e: K.BallView) {
    const b = add({ b: e.b, by: e.by, seq: e.seq, ball: { x: e.at[0], y: e.at[1], z: e.at[2], vx: e.v[0], vy: e.v[1], vz: e.v[2], t: G.GUNS[e.gun].life, g: G.GUNS[e.gun].gravity, ...(e.air !== undefined ? { air: e.air } : {}) }, c: ballColor(e.by), dx: 0, dy: 0, dz: 0, age: 0, px: 0, py: 0, pz: 0, spent: false, seed: e.b, gun: e.gun, mine: e.by === myId && !e.sentry });
    const from = e.sentry ? undefined : bodies.get(e.by);
    const x = from?.shown ? from.x - Math.sin(from.yaw) * 0.7 : e.at[0], y = from?.shown ? from.y + (from.crouch > 0.5 ? 0.85 : 1.25) : e.at[1] - 0.2, z = from?.shown ? from.z - Math.cos(from.yaw) * 0.7 : e.at[2];
    b.px = b.ball.x; b.py = b.ball.y; b.pz = b.ball.z;
    for (let n = Math.min(30, Math.floor(tickNow() - e.tick)); n > 0 && !b.spent; n--) fly(b);
    if (!e.sentry && Math.hypot(x - e.at[0], y - e.at[1], z - e.at[2]) < 4) { b.dx = x - b.ball.x; b.dy = y - b.ball.y; b.dz = z - b.ball.z; }
    return b;
  }
  /** One tick. A copy that lands waits out of sight for the server's word, except that our own paint shows at once. */
  function fly(b: Ball) {
    if (b.spent) { if (--b.ball.t < -60) b.b = -1; return; }
    b.px = b.ball.x; b.py = b.ball.y; b.pz = b.ball.z;
    const hit = P.stepBall(world!, b.ball, b.mine ? targets() : []);
    if (!hit) return;
    b.spent = true;
    if (hit === 'gone' && b.ball.t > 0) burst([b.ball.x, b.ball.y, b.ball.z], [0, 0, 0], b.c, 4);
    if (hit === 'gone' || hit.on !== null || !b.mine) return;
    const at = [hit.x, hit.y, hit.z] as const, n = [hit.nx, hit.ny, hit.nz] as const;
    field.splat(b.seq * 7 + 3, at, n, b.c);
    sound(S.splat, hit.x, hit.y, hit.z, 0.8); burst(at, n, b.c, 7);
  }
  const marks: P.Target[] = [];
  /** Where others are drawn. Only to guess whether our own ball hit the wall behind them. */
  function targets() {
    marks.length = 0;
    for (const p of snap!.players) { const b = bodies.get(p.id); if (p.id !== myId && p.f & K.ALIVE && b?.shown) marks.push(P.targetOf(p.id, { x: b.x, y: b.y, z: b.z, crouch: !!(p.f & K.CROUCHED), fly: !!(p.f & K.FLYING) })); }
    const q = snap!.copter;
    if (q && q.state !== 'coming' && q.by !== myId) marks.push(P.hullOf(whirly));
    return marks;
  }
  /** `wide` is how many times further than a ball's the drops fly out to the sides. */
  function burst(at: readonly number[], n: readonly number[], c: string, count: number, wide = 1) {
    if (replaying()) return;
    if (still()) count = Math.min(count, 4);
    for (let i = 0; i < count; i++) {
      const s = 0.04 + Math.random() * 0.07;
      drops.push({ x: at[0] + n[0] * 0.08, y: at[1] + n[1] * 0.08, z: at[2] + n[2] * 0.08, vx: n[0] * 2.2 + (Math.random() - 0.5) * 4.4 * wide, vy: n[1] * 2.2 + Math.random() * 3.4, vz: n[2] * 2.2 + (Math.random() - 0.5) * 4.4 * wide, s, at: 0, life: 0.35 + Math.random() * 0.4, c });
    }
    if (drops.length > 260) drops.splice(0, drops.length - 260);
  }

  // ---- every tick ----
  let watching = 0, auto = true, watched = 0, focusAt = 0, hopAt = 0;
  function tick() {
    if (!world || !snap) return;
    acc -= TICK;
    climb.tick(0);
    const lit = input.prefs.scopeLight, flashlight = input.light, k = input.tick(TICK);
    if (input.light !== flashlight || input.prefs.scopeLight !== lit) tell(S.click);
    if (input.menu && device() === 'pad') { if (k.go) input.resume(); else if (k.dx && !spectating) input.set({ outfit: (input.prefs.outfit + k.dx + G.OUTFIT_NAMES.length) % G.OUTFIT_NAMES.length }); }
    for (const b of balls) fly(b);
    if (balls.some(b => b.b < 0 || b.spent && !b.b && b.seq <= own.ack)) balls = balls.filter(b => b.b >= 0 && !(b.spent && !b.b && b.seq <= own.ack));
    if (spectating) { if (k.dx) cycle(k.dx); if (k.go) soar(); return; }
    // A hit helicopter won't hold still under you, and out of control it spins.
    const at = ahead.me;
    if (at?.fly && !at.ground && at.harm > 0 && input.active && snap.phase === 'play') {
      const wild = P.isWild(at), T = at.sway, calm = still() ? 0.35 : 1, h = at.harm * at.harm * calm;
      input.yaw += (wild ? 2.4 * calm : h * 0.55 * Math.sin(T / 21)) * TICK; input.pitch = clamp(input.pitch + h * 0.35 * Math.sin(T / 17) * TICK, -K.MAX_PITCH, K.MAX_PITCH);
      k.yaw = input.yaw; k.pitch = input.pitch;
    }
    const c = K.tidy(k), m = ahead.me, y = m?.y ?? 0, vy = m?.vy ?? 0, could = !!m && m.reload > 0, stowed = m?.stow ?? 0;
    const ball = ahead.tick(world, c, snap.phase === 'play', myId), i = ahead.take(shownTick());
    if (i) ctx.send(i);
    if (!m || snap.phase !== 'play') return;
    if (ball) {
      const b = add({ b: 0, by: myId, seq: ahead.seq, ball, c: ballColor(myId), dx: 0, dy: 0, dz: 0, age: 0, px: ball.x, py: ball.y, pz: ball.z, spent: false, seed: ahead.seq, gun: m.gun, mine: true });
      // From the marker's mouth, meeting the aim a few metres out.
      const s = Math.sin(input.yaw), q = Math.cos(input.yaw), low = Math.sin(input.pitch);
      b.dx = q * 0.2 - s * 0.6; b.dz = -s * 0.2 - q * 0.6; b.dy = -0.2 + low * 0.5;
      if (outside()) { b.dx = -s * 0.8; b.dz = -q * 0.8; b.dy = (m.crouch ? 0.85 : 1.25) - (m.crouch ? G.EYE_LOW : G.EYE) + low * 0.6; }
      kick = 1; if (!still()) shake = Math.max(shake, G.GUNS[m.gun].shake); sound(SOUND[m.gun], cam.x, cam.y, cam.z, 0.8);
      if (m.gun === G.SNIPER && m.reload > 0 && zoom > 0.6) linger = G.GUNS[G.SNIPER].life * TICK;
    }
    // Putting the gun away to sprint, and getting it out again.
    if (!stowed && m.stow || stowed === G.STOWED && m.stow < stowed) tell(S.swap);
    if (!could && m.reload > 0) tell(S.reload(0.9, G.GUNS[m.gun].reload * TICK));
    if (c.b & K.FIRE && m.reload > 0 && !dry) { tell(S.empty); dry = 1; } else if (!(c.b & K.FIRE) || !m.reload) dry = 0;
    if (c.b & K.USE && input.item === G.SENTRY) { const s = site(m, c.yaw); if (typeof s === 'string') { hud.say(s, performance.now() / 1000); tell(S.empty); } }
    // Steps are climbed smoothly.
    const rise = m.y - y;
    if (m.ground && wasGround && !m.fly && Math.abs(rise) > 0.12 && Math.abs(rise) < 0.7) climb.tick(rise);
    if (!wasGround && m.ground && !m.fly && fallV < -5) { tell(S.land); if (!still()) dip -= Math.min(0.16, -fallV * 0.012); }
    if (!m.ground) fallV = vy;
    wasGround = m.ground;
    const v = Math.hypot(m.vx, m.vz);
    if (!m.fly && (m.ground || m.climb)) { stepped += (m.climb ? Math.abs(m.vy) : v) * TICK; if (stepped > (m.crouch ? 1.6 : 2.3)) { stepped = 0; if (!m.crouch) tell(S.foot(0.8, m.wade)); } }
  }
  /** Where a sentry would stand, or why it can't. */
  function site(m: P.Body, yaw: number) {
    const at = placeFor(world!, m, yaw), side = player(myId)?.team ?? G.SOLO;
    if (!at) return 'No room for it here';
    const why = crowded(world!, side, at.x, at.z, (snap!.sentries ?? []).filter(s => s.by === myId || side >= 0 && player(s.by)?.team === side).map(s => ({ x: s.p[0], z: s.p[2] })));
    return why === 'sentry' ? 'Too close to another sentry' : why === 'base' ? teams() ? 'Too close to their base' : 'Too close to a base' : at;
  }
  function cycle(d: number) {
    const ids = [0, ...snap!.players.filter(p => !(p.f & K.AWAY)).map(p => p.id)], i = ids.indexOf(auto ? 0 : watching);
    auto = false; watching = ids[(Math.max(0, i) + d + ids.length) % ids.length];
  }
  /** Space: to fly over the field, or from there back to letting it choose. */
  function soar() {
    if (!auto && !watching) { auto = true; hopAt = 0; } else { auto = false; watching = 0; }
  }
  if (spectating) canvas.onclick = () => { if (drag.moved > 6) drag.moved = 0; else if (snap) cycle(1); };

  // ---- flying over the field, for a spectator ----
  /** On its own it circles the field, looking in. Steered, it goes where it's told, and a while after it is let go it circles again from there. */
  const flyer = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, steeredAt: -Infinity, on: false };
  const FLY: Record<string, true> = { KeyW: true, ArrowUp: true, KeyS: true, ArrowDown: true, KeyA: true, KeyD: true, KeyE: true, KeyQ: true, ShiftLeft: true, ShiftRight: true };
  const flyKeys = new Set<string>(), flyPad = padReader();
  /** A mouse or finger dragged over the field: how far, and the turning not yet taken up. */
  const drag = { id: -1, x: 0, y: 0, moved: 0, yaw: 0, pitch: 0 };
  if (spectating) {
    addEventListener('keydown', e => { if (FLY[e.code] && playable(e)) { flyKeys.add(e.code); if (!watching && e.code.startsWith('Arrow')) e.preventDefault(); } }, { signal });
    addEventListener('keyup', e => flyKeys.delete(e.code), { signal });
    onLeave(() => flyKeys.clear(), signal);
    canvas.addEventListener('pointerdown', e => { if (drag.id >= 0 || e.button) return; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; }, { signal });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, s = 0.005 * input.prefs.sens;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.hypot(dx, dy);
      if (!watching && drag.moved > 6) { drag.yaw -= dx * s; drag.pitch -= dy * s * (input.prefs.invert ? -1 : 1); }
    }, { signal });
    for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, e => { if (e.pointerId === drag.id) drag.id = -1; }, { signal });
  }
  /** Moves it, but not into anything. */
  function glide(dx: number, dy: number, dz: number) {
    const w = world!, f = flyer, far = Math.max(w.w, w.d) * 0.5 + 30, top = Math.max(w.w, w.d) * 0.8 + 20, R = 0.3;
    const free = (x: number, y: number, z: number) => !overlaps(w, x - R, y - R, z - R, x + R, y + R, z + R), stuck = !free(f.x, f.y, f.z);
    const x = clamp(f.x + dx, -far, far); if (stuck || free(x, f.y, f.z)) f.x = x;
    const y = clamp(f.y + dy, 0.6, top); if (stuck || free(f.x, y, f.z)) f.y = y;
    const z = clamp(f.z + dz, -far, far); if (stuck || free(f.x, f.y, z)) f.z = z;
  }
  function flyOver(now: number, dt: number) {
    const w = world!, f = flyer, c = cam, size = Math.max(w.w, w.d);
    // From wherever the camera was.
    if (!f.on) { f.on = true; f.x = c.x; f.y = c.y; f.z = c.z; f.yaw = c.yaw; f.pitch = c.pitch; }
    let side = 0, fwd = 0, lift = 0, fast = false, look = 0;
    if (spectating) {
      const held = (...k: string[]) => k.some(x => flyKeys.has(x)), p = flyPad();
      side = +held('KeyD') - +held('KeyA'); fwd = +held('KeyW', 'ArrowUp') - +held('KeyS', 'ArrowDown'); lift = +held('KeyE') - +held('KeyQ'); fast = held('ShiftLeft', 'ShiftRight');
      if (p) {
        if (p.left.x || p.left.y) { side = p.left.x; fwd = -p.left.y; }
        lift ||= +p.held('RT') - +p.held('LT');
        const s = 2.4 * input.prefs.sens * dt;
        drag.yaw -= p.right.x * s; drag.pitch -= p.right.y * s * 0.72 * (input.prefs.invert ? -1 : 1);
      }
      look = Math.abs(drag.yaw) + Math.abs(drag.pitch);
      f.yaw += drag.yaw; f.pitch = clamp(f.pitch + drag.pitch, -1.45, 1.45); drag.yaw = drag.pitch = 0;
    }
    if (side || fwd || lift || look) { f.steeredAt = now; auto = false; }
    if (now - f.steeredAt < 5) {
      const v = Math.max(9, size * 0.12) * (fast ? 3 : 1) * dt, s = Math.sin(f.yaw), q = Math.cos(f.yaw), cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
      glide((-s * cp * fwd + q * side) * v, (sp * fwd + lift) * v, (-q * cp * fwd - s * side) * v);
    } else {
      // Toward a spot a little further round the field, high enough to see across it, and looking at the middle.
      const a = Math.atan2(f.x, f.z) + (still() ? 0 : 0.3), r = size * 0.45, k = Math.min(1, dt * 0.4);
      glide((Math.sin(a) * r - f.x) * k, (size * 0.22 + 6 - f.y) * k, (Math.cos(a) * r - f.z) * k);
      const k2 = Math.min(1, dt * 0.8);
      f.yaw += turn(Math.atan2(f.x, f.z) - f.yaw) * k2; f.pitch += (-Math.atan2(f.y - 1, Math.hypot(f.x, f.z) + 1) - f.pitch) * k2;
    }
    c.x = f.x; c.y = f.y; c.z = f.z; c.yaw = f.yaw; c.pitch = f.pitch;
    field.cam.fov = 60;
  }

  // ---- drawing ----
  const pose: Pose = { ...POSE }, hold: Hold = { c: '#fff', outfit: 0, ammo: 20, reload: -1, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, tall: false, draw: 0, item: G.RIFLE, aim: 0 };
  let lastLabels = 0;
  const lookable = new Map<number, boolean>();
  function frame(now: number, dt: number) {
    if (document.body.dataset.phase !== 'match') { if (input.locked) input.unlock(); }
    if (!spectating) cover();
    if (!world || !snap) return;
    acc = Math.min(TICK, acc + dt); if (acc < -TICK) acc = 0;
    ahead.fade(dt);
    move(now, dt);
    camera(now, dt);
    paintThings(now, dt);
    const w = box.clientWidth, h = box.clientHeight;
    if (night) darkness();
    const ring = snap.ring;
    field.ring(ring && snap.phase !== 'over' ? { x: ring.x, z: ring.z, r: radiusOf(ring, ringLeft()), closing: ringLeft() < ring.s } : null);
    field.render(dt, !spectating && !!ahead.me && !outside(), w, h);
    if (field.lost) say('The graphics card stopped. Reload the page if this stays.'); else if (lostShown) say(null);
    lostShown = field.lost;
    overlay(now, w, h);
  }
  let lostShown = false;
  /** Seconds of the match left, for the ring, as smoothly as the clock goes. */
  const ringLeft = () => (snap!.phase === 'ready' ? Infinity : snap!.phase === 'over' ? 0 : snap!.left - (performance.now() / 1000 - arrived));
  /** Where everyone else is drawn, a moment ago. When the views are late, they carry on as they were going for a moment, rather than stop dead. */
  function move(now: number, dt: number) {
    const { a, b, f } = past.at(now, G.BEHIND, G.GUESS_AHEAD);
    for (const p of snap!.players) {
      const d = body(p.id);
      d.kick = Math.max(0, d.kick - dt * 7);
      if (d.load >= 0) { d.load += dt * 60 / G.GUNS[K.gunOf(p.f)].reload; if (d.load > 1) d.load = -1; }
      if (d.out >= 0) { d.out += dt; if (d.out > OUT_FOR) { d.out = -1; d.shown = false; } }
      if (p.id === myId && ahead.me) { ahead.at(clamp(acc / TICK, 0, 1), me); myself(d, p, ahead.me, dt); continue; }
      const pa = a.v.players.find(q => q.id === p.id), pb = b.v.players.find(q => q.id === p.id);
      const q = pb?.p && (!pa?.p || pa.life !== pb.life) ? (f >= 1 || a === b ? pb : undefined) : pa?.p ? pa : pb?.p ? pb : undefined;
      if (!(p.f & K.ALIVE) && p.id === myId) { if (d.out < 0) d.shown = false; continue; }
      if (!q?.p) { if (d.out < 0) d.shown = false; continue; }
      if (d.out >= 0 && q.life === d.life) continue;
      d.out = -1;
      const [x, y, z, yaw, pitch] = q.p, to = q === pa && pb?.p && pb.life === q.life ? pb.p : q.p, nx = mix(x, to[0], f), ny = mix(y, to[1], f), nz = mix(z, to[2], f);
      const jump = !d.shown || d.life !== q.life;
      if (jump) { d.stride = p.id; d.pace = 0; }
      const vx = jump || !dt ? 0 : (nx - d.x) / dt, vz = jump || !dt ? 0 : (nz - d.z) / dt, k = Math.min(1, dt * 14);
      d.vx += (vx - d.vx) * k; d.vz += (vz - d.vz) * k;
      const speed = Math.hypot(d.vx, d.vz), back = d.vx * -Math.sin(d.yaw) + d.vz * -Math.cos(d.yaw) < -0.5 ? -1 : 1;
      d.pace += (Math.min(1, speed / 5) - d.pace) * Math.min(1, dt * 12);
      const before = d.stride;
      d.stride += (q.f & K.CLIMBING ? 9 : Math.max(speed * 2.15, d.pace > 0.05 ? 2 : 0)) * dt * (q.f & K.CLIMBING ? 1 : back);
      if (speed > 4 && !(q.f & K.FLYING) && !(q.f & K.CROUCHED) && Math.floor(before / Math.PI) !== Math.floor(d.stride / Math.PI)) sound(v => S.foot(v, !!(q.f & K.WADING)), nx, ny, nz, 0.5);
      d.crouch += ((q.f & K.CROUCHED ? 1 : 0) - d.crouch) * Math.min(1, dt * 14);
      d.stow = q.f & K.STOWING ? Math.min(1, d.stow + dt * 60 / G.STOW) : Math.max(0, d.stow - dt * 60 / G.DRAW);
      d.yaw = jump ? yaw : yaw + turn(to[3] - yaw) * f; d.pitch = mix(pitch, to[4], f);
      d.x = nx; d.y = ny; d.z = nz; d.f = q.f; d.life = q.life; d.shown = true;
      if (!(q.f & K.RELOADING) && d.load > 0.3) d.load = -1;
    }
  }
  /** You, as others see you but without the wait. The camera says whether you are drawn. */
  function myself(d: Body, p: K.PlayerView, m: P.Body & P.Marker, dt: number) {
    const go = snap!.phase === 'play', speed = go ? Math.hypot(m.vx, m.vz) : 0, climbing = go && m.climb && Math.abs(m.vy) > 0.1;
    d.x = me.x; d.y = me.y + climb.at(clamp(acc / TICK, 0, 1)); d.z = me.z; d.yaw = input.yaw; d.pitch = input.pitch; d.out = -1; d.vx = m.vx; d.vz = m.vz;
    d.pace += (Math.min(1, speed / 5) - d.pace) * Math.min(1, dt * 12);
    d.stride += (m.climb ? climbing ? 9 : 0 : Math.max(speed * 2.15, d.pace > 0.05 ? 2 : 0) * (m.vx * -Math.sin(d.yaw) + m.vz * -Math.cos(d.yaw) < -0.5 ? -1 : 1)) * dt;
    d.crouch += (+m.crouch - d.crouch) * Math.min(1, dt * 14); d.stow = P.stowOf(m);
    d.kick = still() ? 0 : kick; d.load = m.reload ? 1 - m.reload / G.GUNS[m.gun].reload : -1;
    const mine = K.CROUCHED | K.GROUNDED | K.CLIMBING | K.GUN_BITS | K.LIT | K.GLARE | K.GUN_GLARE | K.FLYING;
    d.f = p.f & ~mine | (m.fly ? K.FLYING : 0) | (m.crouch ? K.CROUCHED : 0) | (m.ground || !go ? K.GROUNDED : 0) | (m.climb ? K.CLIMBING : 0) | K.gunBits(m.gun) | (night ? myShine() : 0);
  }
  let eyed: G.Item = G.RIFLE;
  const spot = { x: 0, y: 0, z: 0 };
  function camera(now: number, dt: number) {
    const m = ahead.me, w = world!, c = cam;
    // The last ball out of the Sniper is watched through the scope until it lands, and the reload is under way meanwhile.
    linger = !m || !input.zoom || input.item !== G.SNIPER ? 0 : Math.max(0, linger - dt);
    if (linger > 0 && linger < G.GUNS[G.SNIPER].life * TICK - 0.3 && !balls.some(b => b.mine && b.gun === G.SNIPER && !b.spent)) linger = 0;
    const up = !!m && !spectating && input.zoom && (input.item === G.THERMAL || (!m.reload || linger > 0) && !m.stow && m.gun === input.item) && snap!.phase !== 'over';
    zoom = still() ? +up : clamp(zoom + (up ? dt : -dt) * 7, 0, 1);
    if (input.item !== eyed) { eyed = input.item; if (!up) zoom = 0; }
    const near = 1 + ((input.item === G.THERMAL ? G.THERMAL_ZOOM : G.GUNS[m?.gun ?? G.RIFLE].zoom) - 1) * zoom;
    input.scale = 1 / near;
    field.cam.fov = Math.atan(Math.tan(input.prefs.fov * Math.PI / 360) / near) * 360 / Math.PI;
    climb.fade(dt); dip *= Math.exp(-dt * 13); kick = Math.max(0, kick - dt * 8); shake *= Math.exp(-dt * 14); draw = Math.max(0, draw - dt * 3.2);
    if (m && !spectating) {
      eyeY += ((m.crouch ? G.EYE_LOW : G.EYE) - eyeY) * Math.min(1, dt * 16);
      const v = m.ground && !m.fly && snap!.phase === 'play' ? Math.hypot(m.vx, m.vz) : 0;
      bob += v * dt * 1.55;
      eye.x = me.x; eye.y = me.y + eyeY + climb.at(clamp(acc / TICK, 0, 1)) + dip; eye.z = me.z; eye.yaw = input.yaw; eye.pitch = input.pitch;
      // Down the gun, or through the binoculars, it is always your own eye. Walls push the camera in at once, and it eases out again.
      const view = input.prefs.view, most = view === FIRST || view === FACING && zoom > 0 ? 0 : roomFor(w, eye, view, m.fly ? 6.5 : undefined), how = view === FACING && most <= INSIDE ? FIRST : view, room = how === FIRST ? 0 : most * (1 - zoom);
      back = room < back || still() || how === FACING ? room : Math.min(room, back + dt * 9);
      place(w, eye, how === FACING ? FACING : THIRD, back, c);
      body(myId).shown = outside();
    } else if (!spectating && dead && chase(now, dt)) {
      // Watching whoever did it.
    } else if (!spectating && dead && placed && bodies.get(myId)) {
      // Drawn back from where you fell, swinging round to face whoever did it, with you between.
      const b = bodies.get(myId)!, back = Math.min(2.6, (now - diedAt) * 6), up = 1.55;
      const k = killer !== myId && player(killer) && bodies.get(killer);
      if (k && k.shown) {
        const dx = k.x - b.x, dy = k.y + 1.2 - (b.y + up), dz = k.z - b.z, e = still() ? 1 : Math.min(1, dt * 10);
        input.yaw += turn(Math.atan2(-dx, -dz) - input.yaw) * e;
        input.pitch += (clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6) - input.pitch) * e;
      }
      const s = Math.sin(input.yaw), q = Math.cos(input.yaw);
      const h = cast(w, b.x, b.y + up, b.z, s, 0, q, back + 0.25), d = Math.max(0, (h ? h.dist : back + 0.25) - 0.25);
      c.x = b.x + s * d; c.y = b.y + up; c.z = b.z + q * d; c.yaw = input.yaw; c.pitch = input.pitch;
    } else watch(now, dt);
    // Firing jolts the view, harder the heavier the gun; mostly up, as the barrel climbs. Down a scope it is magnified, so it is cut back, though not all the way.
    const j = m && !spectating ? shake / Math.sqrt(near) : 0;
    field.cam.position.set(c.x, c.y, c.z); field.cam.rotation.set(c.pitch + j * (0.7 + 0.3 * Math.sin(now * 97)), c.yaw + j * 0.6 * Math.sin(now * 83 + 1), j * 0.8 * Math.sin(now * 71 + 2));
  }
  /** Once you have fallen, behind whoever splatted you, or over where they fell. False if it isn't time yet, or there is nobody to watch. */
  function chase(now: number, dt: number) {
    if (placed && now - diedAt < FALL_FOR) return false;
    const cut = !chased;
    if (cut) {
      const known = killer !== myId && player(killer) && bodies.get(killer);
      chased = known && (known.life >= 0 || known.shown) ? killer : placed ? myId : own.out ? nextUp() : 0;
      if (!chased) return false;
      hud.wipe();
      // From where you fell to over their shoulder, rather than a cut.
      const b = bodies.get(chased);
      swoop = chased === killer && placed && b && !still() ? { x: cam.x, y: cam.y, z: cam.z, yaw: cam.yaw, pitch: cam.pitch, at: now, for: SWOOP + Math.min(0.4, Math.hypot(b.x - cam.x, b.z - cam.z) / 150) } : null;
      // The mouse turns the camera around them from here.
      lookFrom = input.yaw; input.pitch = 0; looked.yaw = looked.pitch = 0;
    }
    // Out for the rest of Elimination: a moment after whoever is watched goes down, on to someone still in, a teammate first.
    if (own.out && fallen && now - Math.max(diedAt, fellAt) > NEXT_AFTER) {
      const next = nextUp();
      if (next) { chased = next; fallen = null; last = null; swoop = null; lookFrom = input.yaw; input.pitch = 0; looked.yaw = looked.pitch = 0; }
    }
    const p = player(chased), d = bodies.get(chased);
    if (!fallen && d && (!p || !(p.f & K.ALIVE) || d.out >= 0)) { fall(d, p, cut); fellAt = now; }
    const oy = input.yaw - lookFrom, op = input.pitch;
    if (fallen) { lie(fallen, dt, cut, oy, op); return true; }
    if (d) {
      last = d;
      const g = swoop && (now - swoop.at) / swoop.for;
      if (!swoop || g! >= 1) { swoop = null; follow(d, dt, cut, oy, op); return true; }
      // Where following them would put the camera, then only part of the way there from where it started.
      follow(d, dt, true, oy, op);
      const e = g! * g! * (3 - 2 * g!), c = cam;
      c.x = mix(swoop.x, c.x, e); c.y = mix(swoop.y, c.y, e); c.z = mix(swoop.z, c.z, e);
      c.yaw = swoop.yaw + turn(c.yaw - swoop.yaw) * e; c.pitch = mix(swoop.pitch, c.pitch, e);
      return true;
    }
    if (last) { fall(last, undefined, cut); lie(fallen!, dt, cut, oy, op); }
    return true;
  }
  /** Someone still in to watch, a teammate first, or 0. */
  function nextUp() {
    const mine = me0(snap!), up = snap!.players.filter(q => q.id !== myId && q.f & K.ALIVE && bodies.get(q.id)?.shown);
    return (up.find(q => !!mine && mine.team >= 0 && q.team === mine.team) ?? up[0])?.id ?? 0;
  }
  /** When whoever is watched went down. */
  let fellAt = 0;
  /** Seconds to see them lie there before watching someone else, once out of Elimination. */
  const NEXT_AFTER = 3;
  /** How far you have turned the camera yourself while watching who splatted you, measured from `lookFrom`, and how much of that the camera has taken up. */
  let lookFrom = 0;
  const looked = { yaw: 0, pitch: 0 };
  /** Eases the camera toward where it would look on its own, with your own turning on top at once. */
  function aim(yaw: number, pitch: number, k: number, kp: number, oy: number, op: number) {
    const c = cam;
    c.yaw -= looked.yaw; c.pitch -= looked.pitch;
    c.yaw += turn(yaw - c.yaw) * k; c.pitch += (pitch - c.pitch) * kp;
    c.yaw += oy; c.pitch += op; looked.yaw = oy; looked.pitch = op;
  }
  let last: Body | null = null;
  /** The camera's way from where you fell to behind whoever did it: where it set off, when, and over how many seconds. */
  let swoop: { x: number; y: number; z: number; yaw: number; pitch: number; at: number; for: number } | null = null;
  /** Seconds of that swoop, and a little more the further they are. */
  const SWOOP = 0.5;
  function fall(d: Body, p: K.PlayerView | undefined, cut: boolean) {
    const w = world!, floor = cast(w, d.x, d.y + 0.4, d.z, 0, -1, 0, 40);
    // From the side it is already seen from, unless a wall is in the way there.
    const yaw = cut ? d.yaw : cam.yaw;
    let from = yaw, room = 0;
    for (const turned of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const a = yaw + turned * Math.PI / 4, h = cast(w, d.x, d.y + 0.4, d.z, Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8, 3.4), far = h ? h.dist : 3.4;
      if (far > room + 0.2) { from = a; room = far; }
      if (room > 2.6) break;
    }
    // Someone who left, rather than being splatted, leaves nothing behind.
    const body = !!p && (d.out >= 0 || !(p.f & K.AWAY));
    fallen = { x: d.x, y: d.y, z: d.z, vy: 0, floor: floor ? d.y + 0.4 - floor.dist : d.y, yaw: d.yaw, pitch: d.pitch, crouch: d.crouch, at: d.out >= 0 ? d.out : LYING, paint: d.paint, c: colorOf(p), team: p?.team ?? G.SOLO, outfit: p?.outfit ?? 0, body, from };
  }
  function lie(d: NonNullable<typeof fallen>, dt: number, cut: boolean, oy = 0, op = 0) {
    // Nobody is left hanging in the air or on a ladder.
    d.at = Math.min(LYING, d.at + dt);
    if (d.y > d.floor) { d.vy += G.GRAVITY * dt; d.y = Math.max(d.floor, d.y - d.vy * dt); } else d.y = d.floor;
    const rise = Math.atan2(0.6, 0.8), up = clamp(rise - op, 0.05, 1.4), op2 = rise - up, a = d.from + oy;
    const c = cam, s = Math.sin(a) * Math.cos(up), q = Math.cos(a) * Math.cos(up), y = Math.sin(up), h = cast(world!, d.x, d.y + 0.4, d.z, s, y, q, 3.4), l = Math.max(0.3, (h ? h.dist : 3.4) - 0.3);
    const k = cut || still() ? 1 : Math.min(1, dt * 5), kc = cut || still() ? 1 : Math.min(1, dt * 14);
    c.x += (d.x + s * l - c.x) * kc; c.y += (d.y + 0.4 + y * l - c.y) * kc; c.z += (d.z + q * l - c.z) * kc;
    aim(d.from, -rise, k, k, oy, op2);
  }
  /** Over someone's shoulder. */
  function follow(b: Body, dt: number, cut = false, oy = 0, op = 0) {
    const w = world!, c = cam, yaw = b.yaw + oy, pitch = clamp(b.pitch + op, -K.MAX_PITCH, K.MAX_PITCH);
    const s = Math.sin(yaw), q = Math.cos(yaw), up = b.crouch > 0.5 ? 1.5 : 2, cp = Math.cos(pitch * 0.5), dx = s * cp * 0.97 + q * 0.2, dy = 0.14 - Math.sin(pitch * 0.5), dz = q * cp * 0.97 - s * 0.2, l = Math.hypot(dx, dy, dz);
    const h = cast(w, b.x, b.y + up, b.z, dx / l, dy / l, dz / l, 3.7), d = Math.max(0.3, (h ? h.dist : 3.7) - 0.3);
    spot.x = b.x + dx / l * d; spot.y = b.y + up + dy / l * d; spot.z = b.z + dz / l * d;
    const far = cut || Math.hypot(spot.x - c.x, spot.z - c.z) > 8, k = far ? 1 : Math.min(1, dt * 14);
    c.x += (spot.x - c.x) * k; c.y += (spot.y - c.y) * k; c.z += (spot.z - c.z) * k;
    const k2 = far ? 1 : Math.min(1, dt * 9), seen = clamp(b.pitch * 0.7 - 0.04 + op, -K.MAX_PITCH, K.MAX_PITCH) - b.pitch * 0.7 + 0.04;
    aim(b.yaw, b.pitch * 0.7 - 0.04, k2, k2, oy, seen);
  }
  /** Over the whole field, or behind one player. Left alone, it goes where things are happening. */
  function watch(now: number, dt: number) {
    const up = snap!.players.filter(p => bodies.get(p.id)?.shown && bodies.get(p.id)!.out < 0);
    if (auto && now > hopAt) {
      // A spell with whoever splatted last, then a look at everything.
      const next = watching === 0 && up.length ? (now - focusAt < 6 && up.some(p => p.id === watched) ? watched : up[Math.floor(Math.random() * up.length)].id) : 0;
      watching = next; hopAt = now + (next ? 11 : 9);
    }
    if (auto && watching && now - focusAt < 0.4 && now > hopAt - 8 && up.some(p => p.id === watched)) { watching = watched; hopAt = now + 9; }
    const b = watching ? bodies.get(watching) : undefined;
    if (b && (b.shown || b.out >= 0)) { flyer.on = false; follow(b, dt); }
    else flyOver(now, dt);
  }
  function paintThings(now: number, dt: number) {
    const t = field.things, r = t.rig, w = world!;
    const warm = night && peers();
    t.begin(); field.shades.begin(); field.ghosts.begin();
    let turnLight = 0;
    for (const p of snap!.players) {
      const d = body(p.id);
      if (!d.shown && d.out < 0 || fallen && p.id === chased && d.out >= 0) continue;
      if (now > d.next && turnLight < 3) { d.next = now + 0.12; turnLight++; field.light(d.x, d.y + 1, d.z, scratch); for (let i = 0; i < 4; i++) d.light[i] += (scratch[i] - d.light[i]) * 0.6; }
      t.light = d.light;
      const f = d.out >= 0 ? 0 : d.f;
      pose.c = colorOf(p); pose.team = p.team; pose.outfit = p.outfit; pose.stride = d.stride; pose.pace = d.pace; pose.crouch = d.crouch; pose.pitch = d.pitch; pose.climb = !!(f & K.CLIMBING); pose.air = !!f && !(f & (K.GROUNDED | K.CLIMBING | K.FLYING)); pose.reload = d.load; pose.kick = d.kick; pose.out = d.out; pose.paint = d.paint; pose.gun = K.gunOf(d.f); pose.peer = !!(f & K.PEERING); pose.stow = d.stow;
      if (warm) t.light = HOT;
      // Someone just back blinks until they can be hit.
      if (d.f & K.SHIELDED && d.out < 0 && Math.sin(now * 22) > 0.45) t.light = warm ? HOT : SHIELD;
      const sits = !!(f & K.FLYING), other = p.id !== myId && d.out < 0;
      if (sits) { pose.crouch = 1; pose.stride = pose.pace = 0; }
      // In the dark, without light enough to tell who they are, only a shape. The helicopter is lit.
      if (night && !warm && !spectating && other && !sits && !known(p, d)) { t.light = UNSEEN; t.shade = SHAPE; }
      fighter(r.reset().move(d.x, d.y + (sits ? 0.5 : 0), d.z).ry(d.yaw), pose);
      t.shade = null;
      // Their warmth shows through leaves, though not through anything solid.
      if (warm && other) { const y = d.y + (d.crouch > 0.5 ? 0.9 : 1.2); if (!sees(w, cam.x, cam.y, cam.z, d.x, y, d.z) && throughLeaves(w, cam.x, cam.y, cam.z, d.x, y, d.z)) fighter(field.ghosts.rig.reset().move(d.x, d.y + (sits ? 0.5 : 0), d.z).ry(d.yaw), pose); }
      // Under their gun, or on their chest while their hands are full.
      if (f & K.LIT) { r.m.set(LAMP); torch(r); t.light = LENS; r.box(0.09, 0.09, 0.02, '#fff6df', 0, 0, -0.16); }
      const g = sits ? null : cast(w, d.x, d.y + 0.4, d.z, 0, -1, 0, 3.4);
      if (g && d.out < 0) { const s = 1 - (g.dist - 0.4) / 3.4; field.shades.rig.reset().move(d.x, g.y + 0.012, d.z).ry(d.yaw).box(0.82 * s, 0.004, 0.62 * s, '#000'); }
    }
    if (fallen?.body) {
      const d = fallen;
      field.light(d.x, d.y + 1, d.z, scratch); t.light = warm ? HOT : scratch;
      pose.peer = false; pose.c = d.c; pose.team = d.team; pose.outfit = d.outfit; pose.stride = 0; pose.pace = 0; pose.crouch = d.crouch; pose.pitch = d.pitch; pose.climb = pose.air = false; pose.reload = -1; pose.kick = 0; pose.out = d.at; pose.paint = d.paint; pose.gun = G.RIFLE; pose.stow = 0;
      fighter(r.reset().move(d.x, d.y, d.z).ry(d.yaw), pose);
    }
    const k = clamp(acc / TICK, 0, 1);
    t.light = AIR;
    for (const b of balls) {
      if (b.spent) continue;
      b.age += dt;
      const u = Math.max(0, 1 - b.age / (b.by === myId ? 0.11 : 0.22)), x = mix(b.px, b.ball.x, k) + b.dx * u, y = mix(b.py, b.ball.y, k) + b.dy * u, z = mix(b.pz, b.ball.z, k) + b.dz * u;
      t.light = y < -0.4 ? DIM : AIR;
      // The sniper's is drawn out along its way, or it would be gone before it was seen.
      if (b.gun === G.SNIPER) { const { vx, vy, vz } = b.ball; r.reset().move(x, y, z).ry(Math.atan2(-vx, -vz)).rx(Math.atan2(vy, Math.hypot(vx, vz))).box(0.1, 0.1, 0.8, b.c); }
      else r.reset().move(x, y, z).ry(b.seed * 1.7 + b.age * 9).rx(b.age * 7).box(0.14, 0.14, 0.14, b.c);
    }
    t.light = AIR;
    steam(now);
    kits(now);
    chopper(now, dt);
    let n = 0;
    for (const d of drops) {
      d.at += dt;
      if (d.at > d.life) continue;
      if (!d.rise) d.vy -= 11 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      const s = d.s * Math.min(1, (d.life - d.at) / 0.15);
      r.reset().move(d.x, d.y, d.z).box(s, s, s, d.c);
      drops[n++] = d;
    }
    drops.length = n;
    t.light = AIR;
    for (const f of w.flags) {
      const by = f.hill && snap!.hill ? snap!.hill.by : null, team = f.hill ? (by !== null && teams() ? by : -1) : f.c === G.TEAM_COLORS[0] ? 0 : f.c === G.TEAM_COLORS[1] ? 1 : -1;
      const c = !f.hill ? f.c : by === null ? f.c : teams() ? G.TEAM_COLORS[by] : colorOf(player(by));
      cloth(r.reset().move(f.x, f.y, f.z), c, team, still() ? 0 : now + f.x);
    }
    // A flag goes about on its carrier's back, and leans where it was dropped.
    snap!.flags?.forEach((f, i) => {
      const d = f.by ? bodies.get(f.by) : undefined, [x, y, z] = f.p;
      if (f.by === myId && ahead.me && !outside()) return;
      field.light(d?.shown ? d.x : x, (d?.shown ? d.y : y) + 1.5, d?.shown ? d.z : z, scratch); t.light = scratch;
      if (d?.shown && d.out < 0) r.reset().move(d.x, d.y, d.z).ry(d.yaw).move(0, d.crouch > 0.5 ? 0.1 : 0.55, 0.36);
      else { r.reset().move(x, y, z).ry(i * Math.PI); if (f.state === 'dropped') r.rz(0.3); }
      banner(r, G.TEAM_COLORS[i], i, still() ? 0 : now + i);
    });
    t.light = AIR;
    const m = ahead.me, h = field.hands;
    h.begin();
    if (!m || spectating) return;
    if (now > camNext) { camNext = now + 0.1; field.light(cam.x, cam.y, cam.z, scratch); for (let i = 0; i < 4; i++) camLight[i] += (scratch[i] - camLight[i]) * 0.55; }
    h.light = camLight;
    const tx = input.turned.x, ty = input.turned.y, go = dt ? 1 - Math.exp(-dt * 12) : 0;
    input.turned.x = input.turned.y = 0;
    lagX += (clamp(tx * 0.5, -0.05, 0.05) - lagX) * go; lagY += (clamp(ty * 0.4, -0.04, 0.04) - lagY) * go;
    const speed = m.ground && !m.fly && snap!.phase === 'play' ? Math.min(1, Math.hypot(m.vx, m.vz) / 6) : 0;
    sway += (speed - sway) * go;
    const calm = still();
    hold.c = colorOf(player(myId)); hold.outfit = input.prefs.outfit; hold.ammo = m.ammo; hold.reload = m.reload ? 1 - m.reload / G.GUNS[m.gun].reload : -1; hold.item = P.isGun(input.item) ? m.gun : input.item; hold.aim = zoom; hold.kick = calm ? 0 : kick;
    hold.bobX = calm ? 0 : Math.sin(bob) * 0.014 * sway; hold.bobY = calm ? 0 : -Math.abs(Math.cos(bob)) * 0.014 * sway + 0.007 * sway; hold.lagX = calm ? 0 : lagX; hold.lagY = calm ? 0 : -lagY + clamp(m.vy * -0.005, -0.05, 0.05); hold.tall = field.cam.aspect < 1; hold.draw = Math.max(calm ? 0 : draw, P.stowOf(m));
    // Behind the scope there is only the scope.
    hold.torch = night && hold.item !== G.SNIPER;
    if (!scoped() && !peers() && !outside()) hands(h.rig.reset().ry(input.yaw).rx(input.pitch), hold);
  }
  let steamAt = 0;
  /** Off hot barrels. */
  function steam(now: number) {
    if (still() || now < steamAt) return;
    steamAt = now + 0.07;
    const puff = (x: number, y: number, z: number, yaw: number, s: number) => drops.push({ x, y, z, vx: -Math.sin(yaw) * 0.3 + (Math.random() - 0.5) * 0.3, vy: 0.6 + Math.random() * 0.4, vz: -Math.cos(yaw) * 0.3 + (Math.random() - 0.5) * 0.3, s: s * (0.7 + Math.random() * 0.6), at: 0, life: 0.5, c: '#f4f4f0', rise: true });
    for (const p of snap!.players) { const d = body(p.id); if (p.id !== myId && d.shown && d.out < 0 && d.f & K.STEAMING) puff(d.x - Math.sin(d.yaw) * 0.9, d.y + (d.crouch > 0.5 ? 0.85 : 1.3), d.z - Math.cos(d.yaw) * 0.9, d.yaw, 0.09); }
    const m = ahead.me, s = Math.sin(input.yaw), q = Math.cos(input.yaw), p = Math.cos(input.pitch), side = 0.26 * (1 - zoom);
    if (outside() && m!.heat > G.STEAM) puff(me.x - s * 0.9, me.y + (m!.crouch ? 0.85 : 1.3), me.z - q * 0.9, input.yaw, 0.09);
    else if (m && !spectating && m.heat > G.STEAM) puff(cam.x - s * p * 1.2 + q * side, cam.y + Math.sin(input.pitch) * 1.2 - 0.26, cam.z - q * p * 1.2 - s * side, input.yaw, 0.03);
  }
  /** Grenades and sentries, a moment ago like everyone else, and where a sentry of yours would go. */
  function kits(now: number) {
    const t = field.things, r = t.rig, { a, b, f } = past.at(now, G.BEHIND), lit = (x: number, y: number, z: number) => { field.light(x, y, z, scratch); t.light = scratch; };
    for (const p of b.v.nades ?? []) {
      const q = a.v.nades?.find(o => o.id === p.id) ?? p, x = mix(q.p[0], p.p[0], f), y = mix(q.p[1], p.p[1], f), z = mix(q.p[2], p.p[2], f);
      t.light = AIR;
      grenade(r.reset().move(x, y + 0.08, z).ry(now * 5 + p.id).rx(now * 7), ballColor(p.by));
    }
    for (const p of b.v.sentries ?? []) {
      const q = a.v.sentries?.find(o => o.id === p.id) ?? p, [x, y, z] = p.p;
      lit(x, y + 0.8, z);
      if (p.end && Math.sin(now * 14) > 0.3) t.light = GLOW;
      if (peers()) t.light = HOT;
      sentry(r.reset().move(x, y, z), ballColor(p.by), p.yaw, q.aim + turn(p.aim - q.aim) * f, mix(q.pitch, p.pitch, f));
    }
    const m = ahead.me;
    if (m && !spectating && input.item === G.SENTRY && input.stock[G.SENTRY] && snap!.phase === 'play') {
      const at = site(m, input.yaw);
      if (typeof at !== 'string') {
        t.light = GLOW;
        sentry(r.reset().move(at.x, at.y, at.z), colorOf(player(myId)), input.yaw, input.yaw, 0);
        for (const s of [-1, 1]) r.reset().move(at.x, at.y + 0.06, at.z).ry(input.yaw + s * G.SENTRY_ARC).box(0.06, 0.03, 5, '#ffcf3f', 0, 0, -2.9);
      }
    }
    t.light = AIR;
  }
  /** The helicopter, where it is drawn. */
  const whirly = { x: 0, y: 0, z: 0, yaw: 0, spin: 0, tiltX: 0, tiltZ: 0, beat: 0 };
  /** Seconds of its coming in that are seen. */
  const COMING = 5;
  function chopper(now: number, dt: number) {
    const q = snap!.copter, t = field.things, r = t.rig;
    if (!q || q.state === 'coming' && (q.left ?? 0) > COMING) return;
    const { a, b, f } = past.at(now, G.BEHIND), qa = a.v.copter ?? q, qb = b.v.copter ?? q, d = q.by ? bodies.get(q.by) : undefined, h = whirly;
    const mine = q.by === myId && !!ahead.me?.fly;
    if (mine) { h.x = me.x; h.y = me.y; h.z = me.z; h.yaw = input.yaw; }
    else if (qa.state === 'coming' || q.state === 'coming') { const l = clamp(q.state === 'coming' ? (q.left ?? 0) - (performance.now() / 1000 - arrived) : 0, 0, COMING); [h.x, h.y, h.z] = q.p; h.y += l * l * 0.8; h.yaw = q.yaw + l * 0.3; }
    else {
      // Seldom far from where it was, unless another has come.
      const far = Math.hypot(qa.p[0] - qb.p[0], qa.p[2] - qb.p[2]) > 4, g = far ? 1 : f;
      h.x = mix(qa.p[0], qb.p[0], g); h.y = mix(qa.p[1], qb.p[1], g); h.z = mix(qa.p[2], qb.p[2], g); h.yaw = qa.yaw + turn(qb.yaw - qa.yaw) * g;
      // Under whoever is drawn at the stick.
      if (d?.shown && d.out < 0 && d.f & K.FLYING) { h.x = d.x; h.y = d.y; h.z = d.z; h.yaw = d.yaw; }
    }
    const power = q.state === 'flown' ? q.fuel > 0 && q.hull > 0 : q.state === 'coming', vx = q.by && d ? d.vx : 0, vz = q.by && d ? d.vz : 0, s = Math.sin(h.yaw), c = Math.cos(h.yaw), k = Math.min(1, dt * 5);
    const calm = still();
    // It shudders more the more it has been hit.
    const shake = power && !calm && q.by ? G.harmOf(q.hull) ** 2 * 0.16 : 0;
    h.tiltX += ((calm ? 0 : -(-vx * s - vz * c) * 0.022) - h.tiltX) * k; h.tiltZ += ((calm ? 0 : -(vx * c - vz * s) * 0.022) - h.tiltZ) * k;
    const turns = power ? 21 : q.state === 'flown' || q.state === 'falling' ? 8 : 0;
    if (turns) h.spin += (calm ? 1 : turns) * dt;
    if (turns && now > h.beat) { h.beat = now + (power ? 0.11 : 0.2); sound(v => S.chop(v), h.x, h.y, h.z, mine ? 0.5 : 1); }
    if (q.hull > 0 && q.hull < G.HULL && q.state !== 'coming' && !calm && Math.random() < dt * 22 * G.harmOf(q.hull) || q.hull <= 0 && q.state !== 'coming' && !calm && Math.random() < dt * 24)
      drops.push({ x: h.x + s * 1.1, y: h.y + 1.4, z: h.z + c * 1.1, vx: (Math.random() - 0.5) * 0.5, vy: 1.2, vz: (Math.random() - 0.5) * 0.5, s: 0.16 + Math.random() * 0.16, at: 0, life: 0.9, c: '#4a4d58', rise: true });
    const p = q.by ? player(q.by) : undefined;
    field.light(h.x, h.y + 1.6, h.z, scratch); t.light = peers() ? HOT : scratch;
    if (!peers() && q.state === 'down' && (q.left ?? 99) < 5 && Math.sin(now * 14) > 0.3) t.light = GLOW;
    helicopter(r.reset().move(h.x, h.y, h.z).ry(h.yaw).rx(h.tiltX + shake * Math.sin(now * 11)).rz(h.tiltZ + shake * Math.sin(now * 8 + 1)), p ? colorOf(p) : '#f0a23c', h.spin, power);
    const g = cast(world!, h.x, h.y + 0.4, h.z, 0, -1, 0, 40);
    if (g) { const sh = field.shades.rig.reset().move(h.x, g.y + 0.012, h.z).ry(h.yaw); sh.box(1.7, 0.004, 2.6, '#000').box(0.4, 0.004, 2.2, '#000', 0, 0, 2.3); }
    t.light = AIR;
  }
  const scoped = () => ahead.me?.gun === G.SNIPER && input.item === G.SNIPER && zoom > 0.6;
  /** Looking through the binoculars. */
  const peers = () => !!ahead.me && !spectating && input.item === G.THERMAL && zoom > 0.6;
  /** Your lights that are on. */
  const myShine = () => ahead.me && !spectating ? shineOf(input.lamps | (input.zoom ? K.ZOOM : 0) | K.holding(input.item)) : 0;
  const litUp = () => !!myShine();
  const beams: Beam[] = [];
  /** Every light that is on, for a frame, and what it is all looked at with. */
  function darkness() {
    beams.length = 0;
    for (const p of snap!.players) {
      const d = bodies.get(p.id);
      if (p.id === myId && ahead.me && !spectating) { for (const l of lampsIn(myShine() | K.gunBits(ahead.me.gun))) beams.push({ ...eye, ...l, mine: !outside() }); }
      else if (d?.shown && d.out < 0) for (const l of lampsIn(d.f)) beams.push({ x: d.x, y: d.y + mix(G.EYE, G.EYE_LOW, d.crouch), z: d.z, yaw: d.yaw, pitch: d.pitch, ...l, mine: false });
    }
    field.look(peers() ? THERMAL : scoped() ? SCOPE : EYES);
    field.shine(beams);
  }
  /** Whether there is light enough to tell who somebody is. The binoculars only show that someone is there. */
  const known = (p: K.PlayerView, d: Body) => {
    if (!night) return true;
    if (peers()) return false;
    const y = d.y + (d.crouch > 0.5 ? 0.7 : 1.1);
    return scoped() || !!(p.f & K.LIT) || (ahead.me && !spectating ? Math.hypot(d.x - eye.x, y - eye.y, d.z - eye.z) : Math.hypot(d.x - cam.x, y - cam.y, d.z - cam.z)) < G.DARK_NEAR || glows(world!, d.x, y, d.z) || beams.some(b => falls(world!, b, d.x, y, d.z));
  };
  /** How warm it is just past each side of the binoculars' view, left then right: someone of the other side there, in sight or behind leaves, the nearer the warmer. */
  function heat(): [number, number] | null {
    if (!peers()) return null;
    const out: [number, number] = [0, 0], mine = me0(snap!), half = Math.atan(Math.tan(field.cam.fov * Math.PI / 360) * field.cam.aspect);
    for (const p of snap!.players) {
      const d = bodies.get(p.id);
      if (p.id === myId || !d?.shown || d.out >= 0 || !!mine && mine.team >= 0 && mine.team === p.team) continue;
      const dx = d.x - cam.x, dz = d.z - cam.z, far = Math.hypot(dx, dz), a = turn(Math.atan2(-dx, -dz) - cam.yaw), y = d.y + 1.1;
      if (far > HEAT_FAR || Math.abs(a) < half || Math.abs(a) > half + 1.2) continue;
      if (!sees(world!, cam.x, cam.y, cam.z, d.x, y, d.z) && !throughLeaves(world!, cam.x, cam.y, cam.z, d.x, y, d.z)) continue;
      const i = a > 0 ? 0 : 1;
      out[i] = Math.max(out[i], 1 - far / HEAT_FAR);
    }
    return out;
  }
  let sway = 0;
  const scratch = new Float32Array(4), AIR = night ? [0.07, 0.07, 0.07, 1] as const : [0, 0, 0, 1] as const, DIM = [0.25, 0.2, 0.12, 0.5] as const, GLOW = [0.5, 0.5, 0.5, 1] as const, /** Of someone who can't be hit, and of a light itself. */ SHIELD = night ? [0.08, 0.08, 0.08, 1] as const : GLOW, LENS = [0.8, 0.8, 0.8, 0] as const, /** Of someone in the dark. */ UNSEEN = [0, 0, 0, 0.25] as const, SHAPE = '#141820';

  /** Onto the screen, in pixels. False if it is behind. */
  function project(x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number; z: number }) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const rx = dx * cy - dz * sy, f0 = -dx * sy - dz * cy, f = f0 * cp + dy * sp, u = dy * cp - f0 * sp, k = h / 2 / Math.tan(field.cam.fov * Math.PI / 360);
    out.z = f; const q = k / Math.max(0.05, f);
    out.x = w / 2 + rx * q; out.y = h / 2 - u * q;
    return f > 0.1;
  }
  /** When each of the other side was last in plain sight. */
  const sighted = new Map<number, number>();
  function drawMap(now: number) {
    const v = snap!, p = input.prefs, m = ahead.me, mine = me0(v);
    if (spectating || !p.map || v.phase === 'over' || !input.active) { minimap.hide(); return; }
    const dots: Dot[] = [], pins: Pin[] = [];
    for (const q of v.players) {
      const d = bodies.get(q.id);
      if (q.id === myId || !d?.shown || d.out >= 0) continue;
      const mate = !!mine && mine.team >= 0 && mine.team === q.team, seen = sighted.get(q.id);
      if (mate) dots.push({ x: d.x, z: d.z, yaw: d.yaw, c: colorOf(q), kind: 'mate', name: hud.name(q.id) });
      else if (seen !== undefined && now - seen < 2.5) dots.push({ x: d.x, z: d.z, yaw: d.yaw, c: colorOf(q), kind: 'foe', a: Math.min(1, (2.5 - (now - seen)) / 1) });
    }
    if (m) dots.push({ x: m.x, z: m.z, yaw: cam.yaw, c: colorOf(mine), kind: 'me' });
    const hl = v.hill, z = world!.zone;
    if (hl) pins.push({ x: z.x, z: z.z, w: z.w, d: z.d, kind: 'hill', c: hl.state === 'contested' ? '#ffcf3f' : hl.by === null ? '#f4ecd6' : teams() ? G.TEAM_COLORS[hl.by] : colorOf(player(hl.by)) });
    const ce = v.center;
    if (ce) {
      const c = ce.hot ? '#ffcf3f' : ce.by === null ? '#f4ecd6' : G.TEAM_COLORS[ce.by];
      pins.push({ x: z.x, z: z.z, r: G.CENTER, kind: 'center', c });
      // Where its holders come in, while they can.
      if (ce.by !== null && !ce.hot) for (const s of world!.forward) if (s.side === ce.by) pins.push({ x: s.x, z: s.z, kind: 'forward', c });
    }
    if (v.flags) for (const t of world!.stands) pins.push({ x: t.x, z: t.z, kind: 'stand', c: G.TEAM_COLORS[t.side] });
    v.flags?.forEach((f, i) => { const d = f.by ? bodies.get(f.by) : undefined, [x, , fz] = d?.shown ? [d.x, d.y, d.z] : f.p; pins.push({ x, z: fz, kind: 'flag', c: G.TEAM_COLORS[i] }); });
    const q = v.copter;
    if (q && !(q.state === 'coming' && (q.left ?? 0) > 10)) pins.push(q.state === 'coming' ? { x: q.p[0], z: q.p[2], kind: 'heli', c: '#f0a23c' } : { x: whirly.x, z: whirly.z, kind: 'heli', c: q.by ? colorOf(player(q.by)) : '#f0a23c' });
    const ring = v.ring;
    minimap.draw(world!, { dots, pins, ...(ring ? { ring: { x: ring.x, z: ring.z, r: radiusOf(ring, ringLeft()) } } : {}) });
  }
  function overlay(now: number, w: number, h: number) {
    const m = ahead.me, mine = me0(snap!), alive = !!m;
    // From outside, the crosshair goes where a ball would. Facing yourself there is nothing to aim at.
    let aim: { x: number; y: number } | null = { x: 0, y: 0 };
    if (m && !spectating && back > 0) {
      const at = aimedAt(world!, eye, targets());
      aim = project(at.x, at.y, at.z, w, h, v3) ? { x: v3.x - w / 2, y: v3.y - h / 2 } : null;
      if (cam.yaw !== eye.yaw) aim = null;
    }
    hud.startTags();
    const check = now - lastLabels > 0.06;
    if (check) lastLabels = now;
    input.drag = 1;
    for (const p of snap!.players) {
      const d = bodies.get(p.id);
      if (!d?.shown || d.out >= 0 || p.id === myId || p.id === chased && !fallen || spectating && p.id === watching && watching) continue;
      const on = project(d.x, d.y + (d.f & K.FLYING ? 3.2 : d.crouch > 0.5 ? 1.45 : 2.02), d.z, w, h, v3), dist = v3.z;
      if (!on || v3.x < -60 || v3.x > w + 60 || v3.y < -20 || v3.y > h + 20) continue;
      const mate = spectating || !!mine && mine.team >= 0 && mine.team === p.team;
      // On the map for a moment after being in plain sight.
      if (!mate && check && sees(world!, cam.x, cam.y, cam.z, d.x, d.y + 1.2, d.z) && known(p, d)) sighted.set(p.id, now);
      const x = v3.x, y = v3.y, off = aim ? Math.hypot(x - w / 2 - aim.x, project(d.x, d.y + 1, d.z, w, h, v3) ? v3.y - h / 2 - aim.y : 0) : Infinity, near = off < Math.max(h * 0.09, h * 0.62 / Math.max(1, dist));
      if (!mate && !near) continue;
      // Looked up now and then: it is a ray to the head and one to the chest.
      if (check || !lookable.has(p.id)) lookable.set(p.id, sees(world!, cam.x, cam.y, cam.z, d.x, d.y + (d.crouch > 0.5 ? 1 : 1.6), d.z) || sees(world!, cam.x, cam.y, cam.z, d.x, d.y + 0.9, d.z));
      const clear = lookable.get(p.id)!;
      if (!mate && (!clear || !known(p, d))) continue;
      if (!mate && near) input.drag = 0.5;
      hud.tag(p, x, y - 4, !clear, mate);
    }
    hud.endTags();
    drawMap(now);
    const seen = snap!.phase !== 'over' && !(spectating && !watching);
    /** A marker over a place, kept on the screen. */
    const mark = (i: number, px: number, py: number, pz: number, c: string, label = '') => {
      const on = project(px, py, pz, w, h, v3), pad = 46, top = 120;
      let { x, y } = v3;
      if (!on) { const dx = px - cam.x, dz = pz - cam.z; x = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw) >= 0 ? w : 0; y = h * 0.55; }
      const cx = clamp(x, pad, w - pad), cy = clamp(y, Math.min(top, h * 0.25), h - pad * 2.4);
      hud.mark(i, true, cx, cy, cx !== x || cy !== y, c, `${label}${Math.round(Math.hypot(px - cam.x, py - 1.2 - cam.y, pz - cam.z))} m`);
    };
    const hl = snap!.hill, off = (i: number) => hud.mark(i, false, 0, 0, false, '', '');
    if (hl && seen) {
      const z = world!.zone;
      mark(0, z.x, z.y + 2.2, z.z, hl.state === 'contested' ? '#ffcf3f' : hl.by === null ? '#f4ecd6' : teams() ? G.TEAM_COLORS[hl.by] : colorOf(player(hl.by)));
    } else for (const i of [0, 1]) {
      const f = snap!.flags?.[i];
      // You know where the one on your own back is.
      if (!f || !seen || f.by === myId || spectating && f.by && f.by === watching) { off(i); continue; }
      const d = f.by ? bodies.get(f.by) : undefined, [x, y, z] = d?.shown ? [d.x, d.y, d.z] : f.p;
      mark(i, x, y + (f.by ? 3.2 : 2.9), z, G.TEAM_COLORS[i], f.state === 'carried' ? 'Taken ' : f.state === 'dropped' ? `${Math.ceil(f.left ?? 0)}s ` : '');
    }
    const q = snap!.copter;
    const near = !!m && !m.fly && !!q && (q.state === 'ready' || q.state === 'down') && q.hull > G.HULL_WILD && q.fuel > 0 && Math.hypot(m.x - q.p[0], m.z - q.p[2]) < G.COPTER_REACH && Math.abs(m.y - q.p[1]) < 2 && snap!.phase === 'play';
    if (q && seen && !near && q.by !== myId && !(spectating && q.by && q.by === watching) && !(q.state === 'coming' && (q.left ?? 0) > 10)) {
      const up = q.state === 'coming';
      mark(2, up ? q.p[0] : whirly.x, (up ? q.p[1] : whirly.y) + 3.6, up ? q.p[2] : whirly.z, q.by ? colorOf(player(q.by)) : q.state === 'down' && (q.hull <= G.HULL_WILD || q.fuel <= 0) ? '#8d97a8' : '#f0a23c', up || q.state === 'down' ? `Heli ${Math.ceil(q.left ?? 0)}s ` : 'Heli ');
    } else off(2);
    const key = forDevice({ keys: 'E', pad: 'Left', touch: 'Fly' }, device());
    show(zones.board, near || !!m?.fly);
    input.boarding = near || !!m?.fly;
    const boardWords = m?.fly ? 'Out' : 'Fly'; if (zones.board.textContent !== boardWords) zones.board.textContent = boardWords;
    const duckWords = m?.fly ? 'Down' : 'Crouch', jumpWords = m?.fly ? 'Up' : 'Jump';
    if (zones.duck.textContent !== duckWords) { zones.duck.textContent = zones.duck.ariaLabel = duckWords; zones.jump.textContent = zones.jump.ariaLabel = jumpWords; }
    const gap = m && P.isGun(input.item) ? P.spreadOf(m) * h / 2 / Math.tan(field.cam.fov * Math.PI / 360) : 0;
    hud.update({ v: snap!, gap, aim, own, now, myId, spectating, gun: m?.gun ?? G.RIFLE, item: input.item, scoped: alive && scoped(), thermal: alive && peers(), heat: alive ? heat() : null, light: night ? litUp() : null, ammo: m?.ammo ?? 0, reload: m?.reload ?? 0, alive, watching, auto, scores: input.scores || boardOn, cam: !!chased, change: alive && !near && device() === 'keys' && pickable() && !input.picking && !input.menu ? 'E' : null, safe: !!m && !!baseAt(world!, m.x, m.y, m.z), pick: pickable() && !input.menu && (input.picking || device() !== 'keys') ? { on: input.gun, keys: input.picking, c: colorOf(snap!.players.find(p => p.id === myId)) } : null, settings, board: near ? { key, done: own.board ?? 0 } : null, flying: m?.fly ? { fuel: Math.max(0, m.fuel) / 60, hull: (q?.hull ?? 0) / G.HULL, key: forDevice({ keys: 'E', pad: 'Left', touch: 'Out' }, device()), lift: forDevice({ keys: 'Space up, C down', pad: 'A up, B down', touch: 'Up and Down' }, device()) } : null });
    if (spectating) {
      const flying = !watching, choose = !auto && flying;
      ctx.hint(`${watching ? `Watching ${hud.name(watching)}` : 'Flying over the field'}. ${forDevice({
        keys: flying ? `WASD flies, E and Q up and down, drag to look. Left and right watch someone, Space ${choose ? 'lets it choose' : 'stays here'}. B shows the scores.` : 'Left and right change who you watch, Space flies over the field. B shows the scores.',
        pad: flying ? `The sticks fly, the triggers go up and down. Left and right watch someone, A ${choose ? 'lets it choose' : 'stays here'}. Y shows the scores.` : 'Left and right change who you watch, A flies over the field. Y shows the scores.',
        touch: `${flying ? 'Drag to look around. ' : ''}Tap to change who you watch, or tap the scores for the rest.`,
      })}`);
    }
    zones.duck.classList.toggle('on', input.ducking); zones.zoom.classList.toggle('on', input.zoom); zones.light.classList.toggle('on', input.light);
    const act = input.item === G.GRENADE ? 'Throw' : input.item === G.SENTRY ? 'Place' : 'Zoom'; if (zones.zoom.textContent !== act) { zones.zoom.textContent = act; zones.zoom.ariaLabel = act; }
  }
  // On touch there is no Tab, so the scores at the top open the rest.
  hud.scores.addEventListener('click', () => { boardOn = !boardOn; }, { signal });
  const turnTo = (d: number) => () => { if (snap) cycle(d); };
  if (spectating) onKey(signal, { ArrowRight: turnTo(1), KeyD() { if (watching) turnTo(1)(); }, ArrowLeft: turnTo(-1), KeyA() { if (watching) turnTo(-1)(); }, Space: soar, KeyB() { boardOn = !boardOn; } });
  signal.addEventListener('abort', () => field.dispose());
  if (signal.aborted) field.dispose();
  // ---- the voice call ----
  /** Where someone's head is, as last drawn: where they fell, for a while after. */
  function head(id: number): Head | null {
    const p = player(id), d = bodies.get(id);
    if (!p || !d || !(d.shown || d.out >= 0)) return null;
    return { x: d.x, y: d.y + mix(G.EYE, G.EYE_LOW, d.crouch), z: d.z, team: teams() ? p.team : G.SOLO, out: !(p.f & K.ALIVE) };
  }
  // Spectators hear everyone, as does everyone once the match is over.
  if (!spectating) ctx.hearing(id => {
    const mine = snap && player(myId), w = world;
    if (!snap || !mine || !w || snap.phase === 'over') return 1;
    const ear: Ear = { x: eye.x, y: eye.y, z: eye.z, yaw: cam.yaw, team: teams() ? mine.team : G.SOLO, out: !(mine.f & K.ALIVE) };
    return hear(settings, ear, head(id), (a, b) => walls(w, a, b));
  });
  /** The same match on a new connection. What was held for a field still being drawn is no base for the whole view to come. */
  function rejoined() {
    ahead.restart(); queue = [];
    // Our balls the server never said it fired are let go: the whole view brings those it did.
    for (const b of balls) if (!b.b) { b.spent = true; b.seq = 0; }
  }
  return { view, tick, frame, rejoined };
}
