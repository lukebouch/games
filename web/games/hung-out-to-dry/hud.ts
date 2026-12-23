// What is written and drawn over the game. It only says what it is told, and keeps nothing about the match.
import * as G from './rules.ts';
import * as L from './land.ts';
import { board, result } from './board.ts';
import type { Drawn } from './drawn.ts';
import { gauges, lineBox } from './gauges.ts';
import { LEARNING, RULE, flown } from './lesson.ts';
import { SPAN, lean, type Body } from './physics.ts';
import type { Steer } from './steer.ts';
import { tagging, type Rect } from './tags.ts';
import type { PerspectiveCamera } from 'three';
import { COLORS } from '../../shared/protocol.ts';
import { replaying } from '../../shared/client/replay.ts';
import type { Context } from '../../kit/game.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { el, replay, show, text } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, Countdown, Intro, h } from '../../kit/ui/parts.ts';

/** This frame: what is known, who is watched, and your own plane as it is on this side, if you have one up. */
export type Now = { snap: G.View; all: ReadonlyMap<number, Drawn>; watched: number; me: Body | null; own: G.Own };
export type Hud = ReturnType<typeof panels>;
/** Others are named from this near, and a line this long is worth pointing out. */
const NEAR = 280, SEEN = 620, RICH = 8, /** And no more than this many at once, or one fewer on a phone. */ MOST = 3;
/** Someone out of sight and this near your line, coming for it, is pointed out. */
const HUNT = 95, CLOSE = 45;
/** What to keep clear of. */
const PANELS = '.hd-line,.hd-board .hd-cloth,.hd-rows em,.hd-fuel,.hd-keys p,.hd-more,.hd-pad,.stick,.hd-word.on:not(.quiet),.hd-back,#hint,#bar,#tools button';
type Keys = { on: ReturnType<typeof device>; mouse: boolean; steer: boolean; boost: boolean; fire: boolean; roll: boolean };

/** `cam` is what draws it, `eye` where that is, and `steer` how it is flown, which is only there once all of this is. `worn` is how piece `i` of a line is dyed. */
export function panels(ctx: Context<G.Settings, G.Input>, canvas: HTMLCanvasElement, cam: PerspectiveCamera, eye: { x: number; y: number; z: number }, steer: () => Steer, who: (id: number) => string, worn: (id: number, i: number, kind: number) => number) {
  const { myId, signal, spectating } = ctx, hud = el('div', 'hd-hud'), learning = flown.get() < LEARNING;
  ctx.stage.append(hud);
  const under = el('div', 'hd-tags'); hud.append(under);
  const tags = tagging(under, cam), line = lineBox(hud, signal), standing = board(hud, ctx, who), left = gauges(hud, signal), final = result(ctx, who);
  const word = el('div', 'hd-word'), back = el('div', 'hd-back', 'Back in ', el('i', 'hd-ring')), wait = back.lastElementChild as HTMLElement; word.role = 'status'; back.hidden = true; hud.append(word, back);
  const cross = el('div', 'hd-cross'), middle = el('div', 'hd-middle'), ask = el('div', 'hd-ask', 'Click to steer with the mouse'); cross.hidden = middle.hidden = ask.hidden = true; hud.append(middle, cross, ask);
  const keys = mount<Keys>(hud, signal, k => {
    const pad = k.on === 'pad', key = (name: string) => h('kbd', null, name), cap = (of: 'boost' | 'fire') => (pad ? key(steer().name(of, 'pad')) : k.mouse ? key(of === 'fire' ? 'Click' : 'Right click') : key(of === 'fire' ? 'Space' : 'Shift'));
    return [
      k.boost && h('p', { class: 'boost' }, cap('boost'), 'Boost'), k.fire && h('p', { class: 'fire' }, cap('fire'), 'Fire a pin'),
      (k.steer || k.roll) && h('p', { class: 'fly' }, k.steer && h('span', null, pad ? key('Left stick') : k.mouse ? key('Mouse') : ['W', 'A', 'S', 'D'].map(key), 'Steer'), k.roll && h('span', null, pad ? key('LB') : [key('Q'), key('E')], 'Roll')),
    ];
  }, { cls: 'hd-keys' });
  keys.root.hidden = true;
  const intro = mount<{ left: number; team: number }>(ctx.stage, signal, ({ left, team }) => [
    learning || spectating || team >= 0 ? Intro({ over: team >= 0 ? `You are on the ${G.TEAM_NAMES[team]} team` : undefined, name: learning || spectating ? RULE.name : '', tip: learning && !spectating ? RULE.tip : '' }) : null,
    Countdown({ left, from: 3 }),
  ], { cls: 'hd-intro' });
  // A phone held sideways has no room for the bar, so this brings it out (style.css).
  let open = false;
  const more = mount<{ open: boolean }>(ctx.stage, signal, m => h(Button, { cls: 'hd-more', label: 'Menu', pressed: m.open, act: () => { open = !open; more.show({ open }); }, children: h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: 'M4 7h16M4 12h16M4 17h16' })) }));
  more.show({ open });
  canvas.addEventListener('pointerdown', () => { if (open) more.show({ open: open = false }); }, { signal });

  let wordTill = 0, gained = 0, gainTill = 0;
  /** One thing at a time, over the middle: 'good' is yours, 'bad' is a loss, 'quiet' is only read aloud, and the rest is only worth knowing. */
  function say(words: string, tone: 'good' | 'bad' | 'quiet' | '' = '') {
    if (replaying()) return;
    word.className = `hd-word ${tone}`; word.textContent = words; replay(word, 'on'); looked = 0;
    wordTill = performance.now() + (tone ? 1900 : 2600);
  }

  // ---- every frame ----
  const obstacles: Rect[] = [], others: { p: G.Plane; d: Drawn; far: number; worth: number }[] = [], near = new Set<number>(), shown = new Set<number>(), done = { steer: 0, boost: false, fire: false, roll: false };
  let looked = 0, wide = 0, tall = 0, notch = 0, span = 21, on = 0, rows = 4, last = 0, hunted = 0, huntTill = 0, flownFor = 0, fuelWas = 1, brought = false, aimed = -1, aimedTill = 0;
  /** Where everything else is, looked at now and then, as asking makes the page lay itself out. */
  function look(now: number, w: number, ht: number) {
    if (w !== wide || ht !== tall) {
      wide = w; tall = ht; looked = 0;
      const em = parseFloat(getComputedStyle(hud).fontSize) || 16;
      notch = parseFloat(getComputedStyle(under).paddingLeft) || 0; on = w < 620 ? 11.6 : 0; span = on ? w / em - on : 21; rows = spectating ? (ht < 480 ? 4 : G.MOST) : ht < 480 ? 2 : w < 560 ? 3 : 4;
    }
    if (now < looked) return;
    looked = now + 500;
    const o = hud.getBoundingClientRect();
    obstacles.length = 0;
    for (const e of document.querySelectorAll(PANELS)) { const r = e.getBoundingClientRect(); if (r.width) obstacles.push({ l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }); }
  }
  const tint = (p: G.Plane) => (p.team < 0 ? COLORS[p.color] : G.TEAM_COLORS[p.team]);
  /** Whether someone is near your line and coming for it. */
  function hunting(d: Drawn, hang: readonly number[]) {
    let best = HUNT * HUNT, dx = 0, dz = 0;
    for (let i = 3; i + 2 < hang.length; i += 3) { const x = hang[i] - d.x, y = hang[i + 1] - d.y, z = hang[i + 2] - d.z, q = x * x + y * y + z * z; if (q < best) { best = q; dx = x; dz = z; } }
    const far = Math.sqrt(best);
    return far < HUNT && (far < CLOSE || (-Math.sin(d.yaw) * dx - Math.cos(d.yaw) * dz) / (Math.hypot(dx, dz) || 1) > 0.75) ? far : Infinity;
  }
  /** Whether the straight way there is through a mountain. */
  const hidden = (d: Drawn, x: number, y: number, z: number) => { for (let k = 1; k < 12; k++) { const f = k / 12; if (L.surface(d.x + (x - d.x) * f, d.z + (z - d.z) * f) > d.y + (y - d.y) * f - 2) return true; } return false; };
  /** The washing line that is quickest got to, for somebody new. It isn't left for one that is hardly better. */
  function washing(d: Drawn, pegs: string, now: number) {
    const lines = L.strung(), was = aimed, bare = (i: number) => !(parseInt(pegs[i] ?? '0', 32) & 14);
    if (now < aimedTill && aimed >= 0 && !bare(aimed)) return lines[aimed];
    let least = Infinity;
    aimedTill = now + 700;
    lines.forEach(({ a, b }, i) => {
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, x = mx - d.x, z = mz - d.z, ahead = (-Math.sin(d.yaw) * x - Math.cos(d.yaw) * z) / (Math.hypot(x, z) || 1), cost = Math.hypot(x, a[1] - d.y, z) * (1.7 - ahead) * (i === was ? 0.6 : 1) * (hidden(d, mx, a[1], mz) ? 4 : 1);
      if (!bare(i) && cost < least) { least = cost; aimed = i; }
    });
    return lines[aimed];
  }
  function frame(w: number, ht: number, { snap, all, watched, me, own }: Now) {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), going = snap.phase === 'play', flying = all.get(watched), mine = spectating ? undefined : snap.players.find(p => p.id === myId);
    last = now;
    look(now, w, ht);
    tags.begin(w, ht, notch, dt, obstacles);
    // Nothing is pointed out over the start, or while there is a crash to look at.
    const tagged = going && snap.left < ctx.settings.minutes * 60 - 1 && (spectating || !!flying?.on);
    if (tagged && flying?.on) {
      const a = lean(flying), up = Math.abs(Math.sin(a)); tags.keep(flying.x, flying.y, flying.z, SPAN / 2 * Math.abs(Math.cos(a)) + up, SPAN / 2 * up + 1.8);
      // And its line, as far as it is near enough to be looked at.
      for (let i = 6; i + 2 < flying.hang.length && i < 36; i += 6) tags.keep(flying.hang[i], flying.hang[i + 1] - 0.8, flying.hang[i + 2], 1.2, 1.2);
    }
    const { hoop } = snap, spots = L.spots(), at = spots[hoop.at], to = spots[hoop.next], metres = (s: { x: number; y: number; z: number }) => `${Math.round(Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z) / 10) * 10} m`;
    // Somebody new is only shown where there is washing to take, until they have some to bring home.
    const seeking = tagged && learning && !!me && !brought && !mine?.kinds;
    if (tagged) {
      const soon = hoop.left < G.WARN, full = !!mine?.kinds.length;
      tags.keep(at.x, at.y, at.z, L.HOOP + 1, L.HOOP + 1);
      // Not while you fly through it.
      if (!seeking && Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) > 32) tags.put('hoop', { cls: full || spectating ? 'sun' : '', words: spectating ? 'Hoop' : `${full ? 'Deliver' : 'Hoop'} ${metres(at)}`, ring: soon ? hoop.left / G.WARN : 1, inside: soon ? String(Math.ceil(hoop.left)) : '', edge: true }, at.x, at.y + L.HOOP + 3, at.z);
      if (soon && !seeking) { tags.put('next', { cls: '', words: spectating ? 'Next hoop' : `Next hoop ${metres(to)}`, edge: true }, to.x, to.y + L.HOOP + 3, to.z); tags.keep(to.x, to.y, to.z, L.HOOP + 1, L.HOOP + 1); }
    }
    if (seeking && flying) {
      const l = washing(flying, snap.pegs, now), [ax, y, az] = l?.a ?? [0, 0, 0], x = (ax + (l?.b[0] ?? 0)) / 2, z = (az + (l?.b[2] ?? 0)) / 2;
      if (l && Math.hypot(x - eye.x, y - eye.y, z - eye.z) > 32) tags.put('washing', { cls: 'sun', words: `Laundry ${metres({ x, y, z })}`, edge: true }, x, y + 2, z);
    }
    // Whoever is after your line, where you can't see them.
    const hang = tagged && me && mine?.kinds && !(mine.f & G.SAFE) ? all.get(myId)?.hang : undefined;
    let after: Drawn | undefined, how = HUNT;
    others.length = 0;
    for (const p of snap.players) {
      const d = all.get(p.id);
      if (!tagged || !d?.on || p.id === watched) continue;
      const far = Math.hypot(d.x - eye.x, d.y - eye.y, d.z - eye.z);
      // Whoever is near, and whoever has a lot, however far.
      if (far < SEEN) others.push({ p, d, far, worth: far - p.kinds.length * 14 - (shown.has(p.id) ? 40 : 0) });
      if (hang && p.id !== myId && (p.team < 0 || p.team !== mine!.team)) { const f = hunting(d, hang); if (f < how) { how = f; after = d; hunted = p.id; huntTill = now + 500; } }
    }
    if (hang && !after && now < huntTill) after = all.get(hunted);
    const h = after?.on ? snap.players.find(p => p.id === hunted) : undefined;
    if (after && h) tags.put('hunter', { cls: `ink name hunter${how < CLOSE ? ' close' : ''}${h.team < 0 ? '' : ` t${h.team}`}`, color: tint(h), words: who(h.id), edge: true, away: true }, after.x, after.y, after.z);
    // Those near are named, and those further off only counted.
    others.sort((a, b) => a.worth - b.worth);
    const most = Math.min(w, ht) < 480 ? MOST - 1 : MOST;
    shown.clear();
    for (const { p, d, far } of others) {
      const named = far < (near.has(p.id) ? NEAR + 40 : NEAR), n = p.kinds.length;
      if (named) near.add(p.id); else near.delete(p.id);
      if (shown.size < most && (named || n) && tags.put(`p${p.id}`, { cls: `${named ? 'name' : 'name far'}${p.team < 0 ? '' : ` t${p.team}`}`, color: tint(p), words: named ? who(p.id) : '', count: n ? String(n) : '', rich: n >= RICH, gives: true }, d.x, d.y + 3.2, d.z)) shown.add(p.id);
    }
    tags.end(key => key[0] !== 'p' || snap.players.some(p => `p${p.id}` === key));

    const up = !spectating && snap.phase !== 'over' ? me : null, boosting = !!up && up.fuel < fuelWas;
    left.show(up, own, boosting, now / 1000);
    if (up) {
      // The same on the buttons under a thumb.
      const s = steer();
      s.mark('boost', Math.round(up.fuel * 50) / 50, up.dry); s.mark('fire', own.pins + Math.round(own.pinIn * 10) / 10, !own.pins); s.mark('roll', Math.round((1 - up.roll / 1.5) * 25) / 25, up.roll > 0);
      if (going) { flownFor += dt; if (Math.abs(up.w) > 0.3 || Math.abs(up.pitch) > 0.2) done.steer += dt; done.boost ||= up.fuel < 0.88; done.fire ||= own.pins < G.PINS; done.roll ||= up.roll > 0; }
      fuelWas = up.fuel;
    }
    const teach = learning && !!up && flownFor < 60 && device() !== 'touch', k: Keys = { on: device(), mouse: steer().prefs.mouse, steer: done.steer < 1.2, boost: !done.boost, fire: !done.fire, roll: !done.roll };
    keys.show(teach && (k.steer || k.boost || k.fire || k.roll) ? k : null);
    const out = !spectating && snap.phase === 'play' && !me && own.out > 0;
    if (show(back, out), out) { text(wait, String(Math.ceil(own.out))); wait.style.setProperty('--f', (own.out / G.OUT).toFixed(2)); }
    if (now > wordTill) word.classList.remove('on');
    cross.hidden = middle.hidden = !steer().pointing() || !me && snap.phase === 'play'; ask.hidden = !steer().toTake();
    canvas.style.cursor = cross.hidden ? '' : 'none';
    const point = steer().at();
    if (!cross.hidden) cross.style.transform = `translate(${(w / 2 + point.x).toFixed(1)}px,${(ht / 2 + point.y).toFixed(1)}px)`;
  }
  let counted = spectating;
  const opened = performance.now();
  /** Whenever a view comes. `watching` is who someone looking on is shown, in words too, and `auto` whether that is chosen for them. */
  function view(v: G.View, watching: { id: number; what: string; auto: boolean }) {
    if (!counted && v.phase === 'play') { counted = true; flown.set(Math.min(99, flown.get() + 1)); }
    const id = spectating ? watching.id : myId, theirs = v.phase === 'over' ? undefined : v.players.find(p => p.id === id);
    standing.show(v, rows, performance.now() < gainTill ? gained : 0);
    line.show(theirs ?? null, i => worn(id, i, +theirs!.kinds[i]), span, on, v.events.some(e => e.e === 'bank' && e.id === id), !spectating);
    // How to change it is said for a while, and how to change it back for as long as that is so.
    if (spectating) ctx.hint(v.phase === 'over' ? '' : watching.what + (!watching.auto ? forDevice({ keys: '. Space goes back to choosing for you.', pad: '. A goes back to choosing for you.', touch: '. Tap for the next.' }) : performance.now() - opened < 30_000 ? forDevice({ keys: '. Left and right change who you watch.', touch: '. Tap to change.' }) : ''));
    ctx.marks(new Map(v.players.map(p => [p.id, { note: String(p.score) }])));
    intro.show(v.phase === 'ready' ? { left: Math.ceil(v.left), team: v.players.find(p => p.id === myId)?.team ?? -1 } : null);
    final.show(v);
  }
  return { view, frame, say, /** You delivered this many, which your score shows. */ gain(n: number) { brought = true; if (replaying()) return; gained = n; gainTill = performance.now() + 1900; say(`You delivered ${n}`, 'quiet'); } };
}
