// The game on screen, in three dimensions. Fetched with three.js once the game is open (client.ts), so nothing else may import it.
// Everyone playing sees through their own eyes: the guard along the flashlight, a raccoon from down low. Those watching follow the guard.
import * as G from './rules.ts';
import * as S3 from './space.ts';
import * as S from './sounds.ts';
import { Hall } from './scene.ts';
import { Minimap } from './minimap.ts';
import { badger, loot, raccoon } from './models.ts';
import { maps } from './maps/index.ts';
import type { Vec } from './map.ts';
import icon from './icon.svg';
import { TICK } from '../../shared/protocol.ts';
import * as A from '../../shared/client/audio.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { still } from '../../kit/canvas/motion.ts';
import { mixPoint } from '../../kit/canvas/smooth.ts';
import { mmss } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { capture } from '../../kit/input/capture.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { onLeave } from '../../kit/input/guard.ts';
import { clamp } from '../../kit/math.ts';
import { ranked } from '../../kit/match/standings.ts';
import { Predictor } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';
import { BEHIND, FIRST, INSIDE, place, roomFor, type Spot } from '../../kit/three/camera.ts';
import { spatialAudio } from '../../kit/three/sound.ts';
import { el, show, text } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Icon, Scores, h } from '../../kit/ui/parts.ts';

type Snap = { time: number; v: G.View; own: G.Own };
/** How long others keep walking past the newest view, when the next is late. */
const AHEAD = 0.1;
/** Radians the view turns for each pixel the mouse moves, a dragged mouse, and a finger. */
const MOUSE = 0.0024, DRAG = 0.005, FINGER = 0.007;
type Gait = { x: number; y: number; stride: number; pace: number; yaw: number };
type Tag = { el: HTMLElement; used: boolean };
type Float = { el: HTMLElement; x: number; y: number; z: number; t: number };

export function floor(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const { myId, signal, settings, spectating } = ctx;
  const room = el('div', 'ns-room'), canvas = document.createElement('canvas'), over = el('div', 'ns-over'), lit = el('div', 'ns-lit');
  canvas.tabIndex = -1; canvas.setAttribute('aria-label', 'The museum');
  room.append(canvas, lit, over);
  const map = new Minimap(room);
  ctx.stage.append(room);
  let hall: Hall;
  try { hall = new Hall(canvas); } catch (e) { room.remove(); throw e; }
  signal.addEventListener('abort', () => hall.dispose());
  const timeline = new Timeline<Snap>(), keys = new Predictor<{ dx: number; dy: number }>(120), off = new Smooth<'x' | 'y'>({ axes: ['x', 'y'], jump: 1.2, rate: 14 });

  let snap: Snap | null = null, role = '', built = -1;
  let body: Vec | null = null;
  let lastSeen = new Set<number>(), beat = 0, rattled = 0, said = '', saidUntil = 0, started = 0;
  /** Walking, and which way each faces, by id; the guard is -1, and the camera that follows them -2. Emptied of anyone who can't be seen, so it never outlives them. */
  const gaits = new Map<number, Gait>();

  // ---- input ----
  const act = (label: string, text: string) => ({ label, text, cls: 'ns-act', in: 'ns-acts' });
  const input = actions(ctx, {
    move: stick({ keys: 'wasd', touch: { label: 'Move', cls: 'ns-thumb ns-move' } }),
    turn: stick({ keys: 'arrows', pad: 'right' }),
    c: button({ keys: ['KeyQ'], pad: ['Y'], touch: act('Hop down and leave a decoy', 'Decoy') }),
    b: button({ keys: ['KeyE'], pad: ['X', 'LT'], mouse: 2, touch: act('Pose, or room lights', 'Pose') }),
    a: button({ keys: ['Space'], pad: ['A', 'RT'], mouse: 0, touch: act('Grab, steal or rescue', 'Steal') }),
  }, { surface: canvas });

  // ---- looking round: the mouse held where the browser allows it, else dragging, the arrow keys, the right stick or a finger ----
  let yaw = 0, pitch = -0.15, aimed = '', dragging = false;
  const limits = () => (role === 'guard' ? S3.GUARD_PITCH : S3.RACCOON_PITCH);
  const turnBy = (x: number, y: number, k: number) => { yaw -= x * k; pitch = clamp(pitch - y * k, ...limits()); };
  const playing = () => !spectating && role !== 'spectator' && snap?.v.phase === 'play';
  const mouse = capture(canvas, {
    moved: (x, y) => turnBy(x, y, MOUSE),
    changed: () => { if (!mouse.locked) return; if (playing()) canvas.focus({ preventScroll: true }); else mouse.free(); },
  }, signal);
  const toTake = () => playing() && device() === 'keys' && !mouse.locked && !mouse.loose;
  const take = () => { if (toTake()) { canvas.focus({ preventScroll: true }); mouse.take(); } };
  const click = el('div', 'ns-click', 'Click to look around with the mouse');
  room.append(click);
  // The click that takes the mouse isn't one to grab with.
  canvas.addEventListener('mousedown', e => { dragging = true; if (e.button === 0 && toTake()) { e.stopImmediatePropagation(); e.preventDefault(); } }, { signal, capture: true });
  canvas.addEventListener('click', take, { signal });
  canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
  addEventListener('mouseup', () => { dragging = false; }, { signal });
  document.addEventListener('mousemove', e => { if (!mouse.locked && dragging && e.buttons && device() === 'keys') turnBy(e.movementX, e.movementY, DRAG); }, { signal });
  // On touch, the space for the guard's aiming thumb is for dragging the view round, for either side.
  const look = el('div', 'ns-thumb ns-aim ns-look');
  look.setAttribute('aria-label', 'Drag to look around');
  if (!spectating) ctx.stage.append(look);
  let finger = -1, fx = 0, fy = 0;
  look.addEventListener('touchstart', e => e.preventDefault(), { signal, passive: false });
  look.addEventListener('pointerdown', e => { if (finger >= 0 || e.pointerType === 'mouse') return; finger = e.pointerId; fx = e.clientX; fy = e.clientY; try { look.setPointerCapture(finger); } catch { /* already lifted */ } }, { signal });
  look.addEventListener('pointermove', e => { if (e.pointerId !== finger) return; turnBy(e.clientX - fx, e.clientY - fy, FINGER); fx = e.clientX; fy = e.clientY; }, { signal });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) look.addEventListener(t, e => { if (e.pointerId === finger) finger = -1; }, { signal });
  onLeave(() => { finger = -1; dragging = false; }, signal);

  let armed = '';
  /** Only the touch controls there is a use for, under the names that use has. */
  function arm(v: G.View, own: G.Own) {
    const guard = role === 'guard', on = v.phase === 'play' && role !== 'spectator', steal = own.me?.status === 'jailed' ? 'Rattle' : 'Steal', key = `${on},${role},${steal}`;
    if (key === armed || spectating) return;
    armed = key;
    input.show(on); show(look, on);
    if (!on) return;
    show(input.zone('b')!, !guard || !!settings.lights); show(input.zone('c')!, !guard && !!settings.decoys);
    text(input.zone('a')!, guard ? 'Grab' : steal); text(input.zone('b')!, guard ? 'Lights' : 'Pose');
  }

  // ---- views ----
  const nameOf = (id: number) => ctx.players().find(p => p.id === id)?.name ?? 'Someone';
  const guardName = (v: G.View) => (v.guard.id && !v.guard.bot ? nameOf(v.guard.id) : 'The night manager');
  const lootName = (v: G.View, i: number) => G.LOOT[(i + v.loot) % G.LOOT.length];

  function view(v: G.View, own: G.Own) {
    const now = performance.now() / 1000, first = !snap;
    if (snap && snap.v.phase === 'intro' && v.phase === 'play') { started = now; A.effect(S.bell, v.clock); }
    snap = { time: v.time, v, own }; role = own.role;
    if (built !== v.map) { built = v.map; hall.setMuseum(maps[v.map]); aimed = ''; }
    timeline.push(snap, now);
    reconcile(v, own);
    for (const e of own.events) onEvent(e, v, own, now);
    if (role === 'guard' && v.phase === 'play') {
      const seen = new Set(own.seen.map(t => t.id));
      if ([...seen].some(id => !lastSeen.has(id))) A.effect(S.spotted, v.clock);
      lastSeen = seen;
    }
    for (const id of gaits.keys()) if (id > 0 && !own.seen.some(t => t.id === id)) gaits.delete(id);
    hud(v, own, now, first);
  }
  const mine = (v: G.View, own: G.Own): Vec | null =>
    role === 'guard' ? (v.guard.bot ? null : v.guard) : role === 'thief' ? own.seen.find(t => t.id === myId) ?? null : null;
  function reconcile(v: G.View, own: G.Own) {
    const me = mine(v, own), before = body;
    if (!me) { body = null; keys.clear(); off.clear(); return; }
    const b = body = { x: me.x, y: me.y };
    keys.snap(own.ack, v.phase === 'play' ? i => move(b, i.dx, i.dy) : null);
    if (v.phase !== 'play') keys.clear();
    if (before) off.shift(myId, before, b);
  }
  function move(b: Vec, dx: number, dy: number) {
    const { v, own } = snap!;
    if (role === 'guard' && v.guard.stun > 0) return;
    maps[v.map].walk(b, dx, dy, (role === 'guard' ? G.GUARD_SPEED : own.me && own.me.carry >= 0 ? G.carrySpeed(v.thieves.length) : G.THIEF_SPEED) * TICK);
  }
  /** Facing the way a raccoon would look in from where it starts, or the way the guard does. */
  function face(v: G.View, own: G.Own) {
    const key = `${v.map},${role}`;
    if (aimed === key) return;
    aimed = key;
    const m = maps[v.map], me = role === 'guard' ? v.guard : own.seen.find(t => t.id === myId);
    if (role === 'guard') yaw = S3.yawOf(v.guard.aim);
    else if (me) yaw = S3.yawOf(Math.atan2(m.H / 2 - me.y, m.W / 2 - me.x));
    pitch = role === 'guard' ? 0 : -0.2;
  }
  function tick() {
    const { move: way, turn, a, b, c } = input.read();
    if (!snap) return;
    face(snap.v, snap.own);
    yaw -= turn.x * 2.6 * TICK; pitch = clamp(pitch - turn.y * 1.6 * TICK, ...limits());
    if (snap.v.phase !== 'play' || role === 'spectator') return;
    const { dx, dy } = S3.stepOn(yaw, -way.y, way.x);
    ctx.send({ ...keys.send({ dx, dy }, !!body), a: a.on, b: b.on, c: c.on, aim: role === 'guard' ? S3.aimOf(yaw) : null });
    if (body) move(body, dx, dy);
  }

  // ---- sound, from where it happens ----
  const ear: Spot = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, audio = spatialAudio(ear);
  const clearOf = (v: G.View) => (a: { x: number; z: number }, b: { x: number; z: number }) => maps[v.map].clear({ x: a.x / S3.S, y: a.z / S3.S }, { x: b.x / S3.S, y: b.z / S3.S });
  /** Heard from a spot on the plan, or from nowhere in particular when that is too far to hear. */
  const from = (v: G.View, p: Vec, loud = 1.4) => audio.source(clearOf(v), S3.at(p, 1), loud) ?? 0;

  function onEvent(e: G.GameEvent, v: G.View, own: G.Own, now: number) {
    const m = maps[v.map];
    const say = (text: string) => { said = text; saidUntil = now + 2.2; };
    if (e.e === 'grab') A.effect(S.grab, v.clock, from(v, e));
    else if (e.e === 'caught') {
      A.effect(S.caught, v.clock, from(v, m.cell, 3));
      ctx.feed(`${guardName(v)} caught ${nameOf(e.id)}${e.posed ? ' posing' : ''}`);
      if (e.id === myId) say('Caught!'); else if (role === 'guard') say(`Got ${nameOf(e.id)}!`);
    } else if (e.e === 'fooled') {
      A.effect(S.fooled, v.clock, from(v, m.plinths[e.plinth]));
      puff(m.plinths[e.plinth], S3.PLINTH + 1.2, e.decoy ? 'Cardboard!' : 'Real art!', '#ff9a8a');
      ctx.feed(`${guardName(v)} grabbed ${e.decoy ? 'a decoy' : 'a real statue'}`);
      if (role === 'guard') say(e.decoy ? 'Cardboard!' : 'That one is real!');
    } else if (e.e === 'lights') A.effect(S.lights, v.clock);
    else if (e.e === 'freed') {
      A.effect(S.freed, v.clock, from(v, m.door, 3)); ctx.feed(`${nameOf(e.by)} freed ${e.ids.length === 1 ? nameOf(e.ids[0]) : e.ids.length + ' raccoons'}`);
      if (e.ids.includes(myId)) say('You are free!');
    } else if (e.e === 'bail') { A.effect(S.freed, v.clock); ctx.feed(`${nameOf(e.id)} picked the lock`); if (e.id === myId) say('You picked the lock!'); }
    else if (e.e === 'rattle') { rattled = now; A.effect(S.rattle, v.clock, from(v, m.cell)); }
    else if (e.e === 'alarm') { A.effect(S.alarm, v.clock); ctx.feed(`Alarm: ${m.galleries[e.gallery]?.[0] ?? 'somewhere'}`); }
    else if (e.e === 'ledger') { if (role !== 'thief') ctx.feed(`Treasures out of the building: ${e.total}`); }
    else if (e.e === 'manager') ctx.feed(e.on ? 'The night manager takes over' : 'The guard is back');
    else if (e.e === 'stole') { A.effect(S.stole, v.clock); ctx.feed(`${nameOf(e.id)} has the ${lootName(v, e.loot)}`); if (e.id === myId) puff(m.cases[e.loot], 1.8, lootName(v, e.loot), '#f5c65a'); }
    else if (e.e === 'delivered') { A.effect(S.delivered, v.clock); ctx.feed(`${nameOf(e.id)} got the ${lootName(v, e.loot)} out`); if (e.id === myId) say('Got away with it!'); }
    else if (e.e === 'pose') { if (own.me?.posed) A.effect(S.pose, v.clock, from(v, m.plinths[e.plinth])); }
    else if (e.decoy) puff(m.plinths[e.plinth], S3.PLINTH + 1.3, 'Decoy', '#8fe3ff'); else A.effect(S.hop, v.clock, from(v, m.plinths[e.plinth], 0.8));
  }

  // ---- words ----
  function hud(v: G.View, own: G.Own, now: number, first: boolean) {
    const m = maps[v.map];
    ctx.clock(v.phase === 'play' ? `${mmss(v.left)} · ${own.delivered} of ${v.target} stolen` : '');
    const note = (id: number) => (id === v.guard.id ? 'guard' : { free: '', jailed: 'caught' }[v.thieves.find(t => t.id === id)?.status ?? 'free']);
    ctx.marks(new Map(ctx.players().map(p => [p.id, { note: note(p.id) || (v.guard.id === p.id || v.thieves.some(t => t.id === p.id) ? '' : 'watching'), out: v.thieves.find(t => t.id === p.id)?.status === 'jailed' }])));
    arm(v, own);
    // Once the night is over the mouse is for the buttons.
    if (mouse.locked && !playing()) mouse.free();
    intro.show(v.phase === 'intro' ? { role, map: m.name, target: v.target, many: v.thieves.length > 1, with: device() } : null);
    report.show(v.report && { ...v.report, rows: v.report.rows.map(r => ({ ...r, who: r.id ? nameOf(r.id) : 'Night manager', color: ctx.players().find(p => p.id === r.id)?.color ?? 6 })), next: v.report.next ? nameOf(v.report.next) : '' });
    ctx.banner(v.phase !== 'play' ? '' : now < saidUntil ? said : started && now - started < 1.2 ? 'Lights out!' : '');
    ctx.hint(v.phase !== 'play' ? '' : hint(v, own));
    if (first && !spectating && role === 'spectator' && v.phase === 'play') ctx.feed('You will play in the next match');
  }
  const intro = mount<{ role: string; map: string; target: number; many: boolean; with: string }>(room, signal, ({ role, map, target, many }) => {
    const [a, b, c] = [input.name('a'), input.name('b'), input.name('c')];
    const list = (title: string, words: string, ...items: string[]) => [h('b', null, title), h('small', null, words), items.length ? h('ul', null, items.map(t => h('li', null, t))) : null];
    const looking = forDevice({ keys: 'Look round with the mouse, walk with WASD.', pad: 'Look round with the right stick, walk with the left.', touch: 'Drag on the right to look round, and walk with your left thumb.' });
    return [Icon({ svg: icon, cls: 'ns-icon' }), ...(role === 'guard' ? list('You are the guard', `${map}. Keep the raccoons from stealing ${target} treasures before dawn.`,
      `Only your flashlight shows what is there, and it points where you look. ${looking}`,
      `${forDevice({ keys: 'Click or Space', pad: a, touch: 'Grab' })} grabs whatever is in front of you.`, 'Raccoons pose on empty plinths. Remember which were empty: grabbing real art stuns you.',
      ...(settings.lights ? [`${forDevice({ keys: 'E or right click', pad: b, touch: 'Lights' })} turns on the lights in your gallery.`] : []))
      : role === 'thief' ? list('You are a raccoon', `${map}. Steal ${target} treasures between you.`, looking,
        `Hold ${a} beside a case to steal, then carry it to a green exit. A used exit jams for a while.`, `${b} beside an empty plinth turns you into a statue. ${b} again to hop down.`,
        ...(settings.decoys ? [`${c} while posing hops down and leaves a decoy behind.`] : []), !settings.rescue ? 'Getting caught is for good.' : many ? `Hold ${a} at the cell door to free everyone in it.` : 'You can pick the cell’s lock once.')
      : list(map, spectating ? 'You see what the guard sees. The rest stays in the dark until it is over.' : 'You are watching tonight. You will play in the next match.'))];
  }, { cls: 'ns-card' });
  type Row = G.Report['rows'][number] & { who: string; color: number };
  const report = mount<Omit<G.Report, 'rows' | 'next'> & { rows: Row[]; next: string }>(room, signal, r => [
    h('b', null, r.title),
    Scores({ rows: r.rows, id: p => p.id, color: p => p.color, columns: [{ name: true, cell: p => p.who }, { cell: p => p.text }] }),
    r.awards.map(a => h('p', null, a)), h('p', null, r.tally), r.next ? h('p', { class: 'next' }, `Next on guard: ${r.next}`) : null,
  ], { cls: 'ns-card ns-report' });
  intro.show(null); report.show(null);
  function hint(v: G.View, own: G.Own) {
    const m = maps[v.map], alarm = own.alarm >= 0 ? `Alarm in the ${m.galleries[own.alarm][0].replace(/^The /, '')}! ` : '';
    const [a, b, c] = [own.me?.status === 'jailed' ? forDevice({ keys: 'Space', pad: 'A', touch: 'Rattle' }) : input.name('a'), input.name('b'), input.name('c')];
    if (role === 'spectator') return alarm + 'You see what the guard sees.' + (spectating ? '' : ' You will play in the next match.');
    if (role === 'guard') return v.guard.stun > 0 ? 'Embarrassing. You grabbed real art.' : `${alarm}${forDevice({ keys: 'Click or Space to grab.', pad: `${a} to grab.`, touch: 'Light them up, then Grab.' })}${!settings.lights ? '' : v.guard.lightsIn > 0 ? ` Room lights in ${Math.ceil(v.guard.lightsIn)}.` : forDevice({ keys: ' E for room lights.', pad: ` ${b} for room lights.`, touch: ' Room lights are ready.' })}`;
    const me = own.me!;
    if (me.status === 'jailed') return `You are in the cell ${settings.rescue ? 'until someone frees you' : 'for the night'}. ${a} rattles the bars.`;
    if (me.posed) return `You are art. Hold still. ${b} to hop down${me.decoys ? `, ${c} to leave a decoy (${me.decoys} left)` : ''}.`;
    if (!body) return '';
    if (me.goal) return me.goal === 'steal' ? 'Keep holding…' : 'Picking the lock…';
    const job = jobHere(v, own);
    if (job === 'rescue') return `Hold ${a} to free everyone in the cell.`;
    if (job) return `Hold ${a} to steal the ${lootName(v, job.case)}.`;
    const pose = plinthHere(v, own) >= 0 ? ` ${b} to pose here.` : '';
    return (me.carry >= 0 ? `Carry the ${lootName(v, me.carry)} to an exit that isn’t jammed.` : `${forDevice({ keys: 'WASD', pad: 'Left stick', touch: 'Left thumb' })} to sneak. Find a treasure.`) + pose;
  }
  const near = (p: Vec, reach: number) => !!body && Math.hypot(p.x - body.x, p.y - body.y) <= reach;
  const away = (p: Vec) => Math.hypot(p.x - body!.x, p.y - body!.y);
  function jobHere(v: G.View, own: G.Own) {
    const m = maps[v.map];
    if (!body) return null;
    if (settings.rescue && v.thieves.some(t => t.status === 'jailed') && near(m.door, G.RESCUE_REACH)) return 'rescue' as const;
    if (own.me!.carry >= 0) return null;
    const i = ranked(own.cases.filter(([i, full]) => full && near(m.cases[i], G.STEAL_REACH) && m.clear(body!, m.cases[i])), ([i]) => -away(m.cases[i]))[0];
    return i ? { case: i[0] } : null;
  }
  function plinthHere(v: G.View, own: G.Own) {
    const m = maps[v.map], taken = new Set(own.statues.map(s => s[0]));
    return !body ? -1 : ranked([...m.plinths.keys()].filter(i => !taken.has(i) && near(m.plinths[i], G.POSE_REACH) && m.clear(body!, m.plinths[i])), i => -away(m.plinths[i]))[0] ?? -1;
  }

  // ---- names and words over the museum ----
  const tags: Tag[] = [], floats: Float[] = [];
  const work = el('div', 'ns-work'), fill = el('div');
  work.append(fill); over.append(work);
  function tag(x: number, y: number, z: number, words: string, color = '#fff') {
    const p = hall.screen(x, y, z), c = hall.cam.position, d = Math.hypot(x - c.x, y - c.y, z - c.z);
    // Not through walls.
    if (!p || d > 0.3 && solid().cast(c.x, c.y, c.z, (x - c.x) / d, (y - c.y) / d, (z - c.z) / d, d - 0.3)) return;
    let t = tags.find(t => !t.used);
    if (!t) { t = { el: el('div', 'ns-tag'), used: false }; tags.push(t); over.append(t.el); }
    t.used = true; t.el.hidden = false;
    if (t.el.textContent !== words) t.el.textContent = words;
    t.el.style.color = color;
    t.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  }
  function puff(p: Vec, y: number, words: string, color: string) {
    const f = { el: el('div', 'ns-float', words), ...S3.at(p, y), t: 0 };
    f.el.style.color = color; over.append(f.el); floats.push(f);
  }

  // ---- drawing ----
  const solid = () => S3.solidOf(maps[snap!.v.map]);
  /** Puts the camera at an eye, through it or behind it, as far back as there is room. Gives how far back that was. */
  function camera(eye: Spot, behind: boolean) {
    const back = behind ? roomFor(solid(), eye, BEHIND) : 0, c = { ...eye };
    place(solid(), eye, behind ? BEHIND : FIRST, back, c);
    hall.cam.position.set(c.x, c.y, c.z); hall.cam.rotation.set(c.pitch, c.yaw, 0);
    Object.assign(ear, c);
    return back;
  }
  /** Walking, worked out from how far someone moved since the last frame. */
  function gait(id: number, p: Vec, yaw?: number): Gait {
    const was = gaits.get(id) ?? { x: p.x, y: p.y, stride: 0, pace: 0, yaw: yaw ?? 0 }, dx = p.x - was.x, dy = p.y - was.y, d = Math.hypot(dx, dy);
    const moving = d > 0.002 && d < 0.5, to = yaw ?? (moving ? S3.yawOf(Math.atan2(dy, dx)) : was.yaw);
    const g = { x: p.x, y: p.y, stride: moving ? was.stride + d * S3.S * 4.2 : was.stride, pace: was.pace + ((moving ? 1 : 0) - was.pace) * 0.2, yaw: was.yaw + G.turn(was.yaw, to) * 0.25 };
    gaits.set(id, g);
    return g;
  }

  function draw(now: number, dt: number) {
    if (!snap) return;
    const { v, own } = snap, m = maps[v.map], { a: before, b: after, f } = timeline.at(now, 0.1, AHEAD), reduced = still();
    const all = role === 'thief' || v.phase === 'over';
    off.fade(dt);
    const o = off.get(myId), me = body && { x: body.x + o.x, y: body.y + o.y };
    const mix = (a: Vec, b: Vec): Vec => mixPoint(a, b, f, 1.5);
    const iGuard = role === 'guard' && !v.guard.bot, gp = iGuard && me ? me : mix(before.v.guard, after.v.guard);
    const guardAim = iGuard && v.phase === 'play' && v.guard.stun === 0 ? S3.aimOf(yaw) : before.v.guard.aim + G.turn(before.v.guard.aim, after.v.guard.aim) * f;
    const things = hall.things, glows = hall.glows, r = things.rig;
    things.begin(); glows.begin();
    for (const t of tags) t.used = false;

    // The camera: the guard's eyes or a raccoon's, from wherever it is in the cell for someone in it, and behind the guard for everyone else.
    const self = own.posed?.find(p => p.id === myId), jailed = own.me?.status === 'jailed', cell = hall.cell;
    const inside = v.thieves.filter(t => t.status === 'jailed'), mySlot = inside.findIndex(t => t.id === myId);
    /** Where each raccoon in the cell stands, in metres. */
    const slot = (i: number) => !cell ? S3.at(m.cell) : { x: cell.x0 + (cell.x1 - cell.x0) * (inside.length > 1 ? 0.25 + (0.5 * i) / (inside.length - 1) : 0.5), y: 0, z: (cell.z0 + cell.z1) / 2 + (i % 2) * 0.4 };
    let back = 0;
    if (iGuard) back = camera({ ...S3.at(gp, S3.GUARD_EYE), yaw, pitch }, false);
    else if (role === 'thief' && (me || self || jailed)) {
      const at = me ? S3.at(me) : self ? S3.at(m.plinths[self.plinth]) : slot(Math.max(0, mySlot)), lift = self ? S3.PLINTH : 0;
      back = camera({ x: at.x, y: S3.RACCOON_EYE + lift, z: at.z, yaw, pitch }, false);
    } else {
      const g = gait(-2, gp, S3.yawOf(guardAim));
      camera({ ...S3.at(gp, S3.GUARD_EYE + 0.5), yaw: g.yaw, pitch: -0.32 }, true);
    }

    // Light: the flashlight from the guard's hand, the room lights and the alarm.
    const gyaw = S3.yawOf(guardAim), beamPitch = iGuard ? clamp(pitch * 0.6, -0.3, 0.15) - 0.04 : -0.06;
    const hand = S3.at(gp, 1.25);
    hall.dark(all ? 0.85 : spectating || role === 'spectator' ? 0.12 : 0.05);
    hall.flashlight(hand.x - Math.sin(gyaw) * 0.35 + Math.cos(gyaw) * 0.25, hand.y, hand.z - Math.cos(gyaw) * 0.35 - Math.sin(gyaw) * 0.25, gyaw, beamPitch, settings.beam, v.guard.stun === 0);
    hall.lights(v.guard.lit);
    hall.alarm(own.alarm, reduced ? 0.5 : 0.5 + 0.5 * Math.sin(now * 9));

    // Treasure in the cases it is still in, turning slowly.
    for (const [i, full] of own.cases) if (full) { const c = S3.at(m.cases[i], 0.96); r.reset().move(c.x, c.y, c.z).ry(reduced ? 0.4 : now * 0.6 + i); loot(r, i + v.loot, 1.4); }
    // Statues, real or not, all looking into the room.
    for (const [i, pose] of own.statues) {
      const p = m.plinths[i], who = own.posed?.find(q => q.plinth === i), q = S3.at(p, S3.PLINTH), yawTo = S3.yawOf(Math.atan2(m.H / 2 - p.y, m.W / 2 - p.x));
      r.reset().move(q.x, q.y, q.z).ry(Math.round(yawTo / (Math.PI / 2)) * (Math.PI / 2));
      if (!(who?.id === myId && back < INSIDE)) raccoon(r, { pose, color: who?.color });
      if (who) tag(q.x, q.y + 1.3, q.z, who.id === myId ? 'You' : nameOf(who.id));
      else if (own.decoys?.includes(i)) tag(q.x, q.y + 1.25, q.z, 'decoy', '#8fe3ff');
    }
    // Only those in the newest view, so nobody lingers once they are out of the light.
    for (const t of own.seen) {
      const a = before.own.seen.find(q => q.id === t.id), b = after.own.seen.find(q => q.id === t.id);
      const p = t.id === myId && me ? me : a && b ? mix(a, b) : t, g = gait(t.id, p), q = S3.at(p);
      if (t.id === myId && back < INSIDE) continue;
      if (t.safe && !reduced && Math.floor(now * 10) % 2) continue;
      r.reset().move(q.x, 0, q.z).ry(g.yaw);
      raccoon(r, { color: t.color, stride: g.stride, pace: g.pace, carry: t.carry >= 0 ? t.carry + v.loot : undefined });
      if (t.id !== myId) tag(q.x, t.carry >= 0 ? 1.75 : 1.25, q.z, nameOf(t.id));
    }
    // The cell, and whoever is in it.
    if (cell) {
      const shake = now - rattled < 0.4 && !reduced ? Math.sin(now * 70) * 0.04 : 0;
      inside.forEach((t, i) => {
        if (t.id === myId && back < INSIDE) return;
        const { x, z } = slot(i);
        r.reset().move(x, 0, z).ry(S3.yawOf(Math.atan2(m.door.y - z / S3.S, m.door.x - x / S3.S)));
        raccoon(r, { color: t.color, rattle: now - rattled < 0.4 ? now : undefined });
      });
      const bar = (x0: number, z0: number, x1: number, z1: number) => {
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.28));
        for (let i = 0; i <= n; i++) r.reset().move(x0 + ((x1 - x0) * i) / n + shake, 0, z0 + ((z1 - z0) * i) / n).up(0.06, 2.6, 0.06, '#23202c');
        r.reset().move((x0 + x1) / 2 + shake, 0, (z0 + z1) / 2).ry(Math.atan2(x1 - x0, z1 - z0)).up(0.1, 0.12, Math.hypot(x1 - x0, z1 - z0) + 0.1, '#35313f', 0, 2.55, 0).up(0.1, 0.12, Math.hypot(x1 - x0, z1 - z0) + 0.1, '#35313f', 0, 0.05, 0);
      };
      bar(cell.x0, cell.z0, cell.x1, cell.z0); bar(cell.x1, cell.z0, cell.x1, cell.z1); bar(cell.x1, cell.z1, cell.x0, cell.z1); bar(cell.x0, cell.z1, cell.x0, cell.z0);
    }
    // The guard, unless it is you looking out of their eyes.
    const gg = gait(-1, gp, S3.yawOf(guardAim)), gq = S3.at(gp);
    if (!(iGuard && back < INSIDE)) {
      r.reset().move(gq.x, 0, gq.z).ry(gg.yaw);
      badger(r, { color: ctx.players().find(p => p.id === v.guard.id)?.color ?? 6, stride: gg.stride, pace: gg.pace, stunned: v.guard.stun > 0, now, pitch: beamPitch });
      if (!iGuard) tag(gq.x, 2.05, gq.z, guardName(v), '#ffe9a8');
    }
    // Exits: jammed ones, for those who know, and open ones to make for with treasure.
    const marks: { x: number; z: number; r: number; c: string }[] = [];
    own.jams?.forEach((s, i) => {
      const e = S3.at(m.exits[i]);
      if (s) { glows.rig.reset().move(e.x, 0, e.z).up(S3.S * 0.9, 2.5, S3.S * 0.9, '#5a1424'); tag(e.x, 2.9, e.z, String(s), '#ff9a8a'); }
      else if (own.me && own.me.carry >= 0 && me) marks.push({ x: e.x, z: e.z, r: 0.9 + (reduced ? 0 : Math.sin(now * 5) * 0.1), c: '#5ad08f' });
    });
    // Things that can be used from here.
    if (role === 'thief' && v.phase === 'play' && me) {
      const job = jobHere(v, own), spot = plinthHere(v, own), use = job === 'rescue' ? m.door : job ? m.cases[job.case] : null;
      if (use) marks.push({ ...xz(use), r: 0.95, c: '#f5c65a' });
      if (spot >= 0) marks.push({ ...xz(m.plinths[spot]), r: 0.85, c: '#8fe3ff' });
    }
    hall.marks(marks);
    if (own.alarm >= 0 && m.galleries[own.alarm]) { const [name, x, y, w, hh] = m.galleries[own.alarm]; tag((x + w / 2) * S3.S, S3.WALL - 0.6, (y + hh / 2) * S3.S, name, '#ffb3a6'); }

    // Words floating up from where things happened.
    for (let i = floats.length - 1; i >= 0; i--) {
      const fl = floats[i];
      fl.t += dt; fl.y += dt * 0.6;
      const p = hall.screen(fl.x, fl.y, fl.z);
      if (fl.t > 1.4 || !p) { fl.el.remove(); floats.splice(i, 1); continue; }
      fl.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      fl.el.style.opacity = String(Math.min(1, (1.4 - fl.t) * 3));
    }
    for (const t of tags) if (!t.used) t.el.hidden = true;
    const progress = own.me?.work ?? 0;
    work.hidden = !(progress > 0 && v.phase === 'play');
    fill.style.width = `${Math.round(progress * 100)}%`;

    // A thief hears their own heart when the light is on them, or close, and the edges of the screen go gold in it.
    const spotOf = self ? m.plinths[self.plinth] : me;
    let inBeam = false;
    if (role === 'thief' && spotOf && v.phase === 'play' && own.me?.status === 'free') {
      inBeam = G.inLight(m, v.guard, spotOf, settings.beam);
      const d = Math.hypot(spotOf.x - v.guard.x, spotOf.y - v.guard.y), gap = inBeam ? 0.55 : d < 5 ? 0.95 : 0;
      if (gap && now > beat + gap) { beat = now; A.effect(S.heartbeat, v.clock); }
    }
    lit.classList.toggle('on', inBeam);
    room.classList.toggle('aiming', playing());
    click.hidden = !playing() || mouse.locked || device() !== 'keys';
    text(click, mouse.loose ? 'Hold a mouse button and drag to look around' : 'Click to look around with the mouse');
    // The map in the corner.
    if (v.phase !== 'play') map.hide();
    else {
      const where = iGuard ? gp : role === 'thief' ? me ?? (self ? m.plinths[self.plinth] : jailed ? m.cell : null) : null;
      map.draw(m, {
        me: where && { ...where, yaw, carry: (own.me?.carry ?? -1) >= 0 },
        guard: { ...gp, aim: guardAim, color: ctx.players().find(p => p.id === v.guard.id)?.color ?? 6, on: v.guard.stun === 0, beam: settings.beam, range: G.RANGE },
        others: own.seen.filter(t => t.id !== myId).map(t => { const a = before.own.seen.find(q => q.id === t.id), b = after.own.seen.find(q => q.id === t.id); return { ...(a && b ? mix(a, b) : t), color: t.color, carry: t.carry >= 0 }; }),
        full: own.cases.filter(([, full]) => full).map(([i]) => i), jams: own.jams, alarm: own.alarm, lit: v.guard.lit, out: role === 'thief' && !!me && (own.me?.carry ?? -1) >= 0,
      }, reduced ? 0 : now);
    }
    audio.follow();
    hall.render(dt, room.clientWidth, room.clientHeight);
  }
  const xz = (p: Vec) => { const q = S3.at(p); return { x: q.x, z: q.z }; };

  /** The same match on a new connection, which counts our steps from 1 again. */
  function rejoined() { keys.restart(); }

  return { view, tick, frame: draw, rejoined };
}
