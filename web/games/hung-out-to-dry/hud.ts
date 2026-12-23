// The panels, words and tags over the game. It only says what it is told, and keeps nothing about the match.
import * as G from './rules.ts';
import * as L from './land.ts';
import type { Drawn } from './drawn.ts';
import type { Body } from './physics.ts';
import type { Steer } from './steer.ts';
import { Vector3, type PerspectiveCamera } from 'three';
import { COLORS } from '../../shared/protocol.ts';
import { replaying } from '../../shared/client/replay.ts';
import { mmss, nth, plural } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';
import { clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, Card, Countdown, Intro, Scores, h } from '../../kit/ui/parts.ts';

const HINT = { keys: 'WASD or arrows steer, Shift boosts, Space fires, Q or E rolls. I swaps up and down, T steers with the mouse, and Esc lets go of it.', pad: 'Left stick steers, A or RT boosts, X fires, LB or RB rolls. Menu inverts up and down.', touch: '' };
/** This frame: what is known, who is watched, and your own plane as it is on this side, if you have one up. */
export type Now = { snap: G.View; all: ReadonlyMap<number, Drawn>; watched: number; me: Body | null; own: G.Own };
export type Hud = ReturnType<typeof panels>;
/** `cam` is what draws it, `eye` where that is, and `steer` how it is flown, which is only there once all of this is. */
export function panels(ctx: Context<G.Settings, G.Input>, canvas: HTMLCanvasElement, cam: PerspectiveCamera, eye: { x: number; y: number; z: number }, steer: () => Steer, who: (id: number) => string) {
  const { myId, signal, spectating } = ctx, hud = el('div', 'hd-hud'), spot3 = new Vector3();
  ctx.stage.append(hud);
  const tags = el('div', 'hd-tags'); hud.append(tags);
  const lineBox = mount<{ n: number }>(hud, signal, m => [h('b', null, m.n), ' on your line'], { cls: 'hd-line' });
  const board = mount<{ clock: string; hurry: boolean; teams: number[]; mine: number; rows: { id: number; name: string; score: number; color: number; team: number }[] }>(hud, signal, m => [h('b', { class: m.hurry ? 'hurry' : '' }, m.clock), m.teams.map((n, i) => h('div', { key: `t${i}`, class: i === m.mine ? 'hd-team mine' : 'hd-team', style: { '--t': G.TEAM_COLORS[i] } }, G.TEAM_NAMES[i], h('b', null, n))), m.rows.map(r => h('p', { key: r.id, class: r.id === myId ? 'me' : '' }, h('i', { style: { background: COLORS[r.color] } }), h('span', null, r.name), ` ${r.score}`))], { cls: 'hd-board' });
  const fuel = mount<{ fuel: number; dry: boolean; pins: number; next: number }>(hud, signal, m => [
    h('div', { class: m.dry ? 'dry' : '' }, 'Boost', h('s', null, h('u', { style: { width: `${m.fuel}%` } }))),
    h('div', null, 'Pins', h('em', { role: 'img', 'aria-label': plural(m.pins, 'clothespin') }, Array.from({ length: G.PINS }, (_, i) => h('i', { key: i, style: { '--f': i < m.pins ? 1 : i === m.pins ? m.next : 0 } })))),
  ], { cls: 'hd-fuel' });
  const word = el('div', 'hd-word'), small = el('div', 'hd-toast'); hud.append(word, small);
  const cross = el('div', 'hd-cross'), middle = el('div', 'hd-middle'), ask = el('div', 'hd-ask', 'Click to steer with the mouse'); cross.hidden = middle.hidden = ask.hidden = true; hud.append(middle, cross, ask);
  type Opts = { invert: boolean; mouse: boolean; pull: boolean; open: boolean };
  let opened = false;
  const opts = (): Opts => ({ ...steer().prefs, open: opened });
  const gear = mount<Opts>(ctx.stage, signal, o => [
    h(Button, { cls: 'hd-gear', label: 'Options', pressed: o.open, act: () => { opened = !opened; gear.show(opts()); }, children: '⚙︎' }),
    o.open && h('div', { class: 'hd-opts' }, device() === 'keys' && h(Button, { act: steer().pull, pressed: o.pull, children: `S goes up, W goes down: ${o.pull ? 'on' : 'off'}` }), (device() !== 'keys' || o.mouse) && h(Button, { act: steer().invert, pressed: o.invert, children: `Invert ${device() === 'keys' ? 'the mouse' : 'up and down'}: ${o.invert ? 'on' : 'off'}` }), device() !== 'touch' && h(Button, { act: steer().mouse, pressed: o.mouse, children: `Mouse steers: ${o.mouse ? 'on' : 'off'}` })),
  ], { cls: 'hd-menu' });
  const intro = mount<{ left: number; team: number }>(ctx.stage, signal, ({ left, team }) => [left > 1 ? Intro({ over: team >= 0 ? `You are on the ${G.TEAM_NAMES[team]} team` : undefined, name: 'Fill your line. Fly it through the hoop.', tip: spectating ? '' : forDevice({ keys: 'Cut other lines with your wing, or fire pins with Space.', pad: 'Cut other lines with your wing, or fire pins with X.', touch: 'Cut other lines with your wing, or tap Pin.' }) }) : null, Countdown({ left, from: 3 })], { cls: 'hd-intro' });
  type Row = { id: number; place: number; name: string; color: number; score: number; team: number };
  const card = mount<{ rows: Row[]; teams: number[] }>(ctx.stage, signal, ({ rows, teams }) => Card({ title: 'Delivered', children: [
    teams.length > 0 && h('div', { class: 'hd-result' }, teams.map((n, i) => h('span', { key: i, style: { '--t': G.TEAM_COLORS[i] } }, G.TEAM_NAMES[i], h('b', null, n)))),
    Scores({ rows, id: r => r.id, me: r => r.id === myId, color: r => r.color, columns: [{ cell: r => (teams.length ? h('i', { class: 'hd-dot', style: { '--t': G.TEAM_COLORS[r.team] } }) : nth(r.place)) }, { name: true, cell: r => r.name }, { cell: r => r.score }] }),
  ] }));
  let wordTill = 0, toastTill = 0;
  const shout = (s: string, bad = false) => { if (replaying()) return; word.textContent = s; word.classList.toggle('bad', bad); word.classList.remove('on'); void word.offsetWidth; word.classList.add('on'); wordTill = performance.now() + 1700; };
  const toast = (s: string) => { if (replaying()) return; small.textContent = s; small.classList.add('on'); toastTill = performance.now() + 2600; };

  const labels = new Map<string, HTMLElement>(), used = new Set<string>();
  type Rect = { l: number; r: number; t: number; b: number };
  /** Where the panels and buttons are, looked at now and then, and the hoop's tag. The hoops' tags keep clear of them. */
  let panels: Rect[] = [], panelsAt = 0, hoopAt: Rect | null = null;
  function measure() {
    const now = performance.now();
    hoopAt = null;
    if (now < panelsAt) return;
    panelsAt = now + 500;
    const o = hud.getBoundingClientRect();
    panels = [...ctx.stage.querySelectorAll('.hd-line,.hd-board,.hd-fuel,.hd-gear,.hd-opts,.hd-pad'), ...document.querySelectorAll('#tools button')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0).map(r => ({ l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }));
  }
  function tag(key: string, words: string, x: number, y: number, z: number, cls: string, w: number, ht: number, edge = false) {
    spot3.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    const behind = spot3.z > -0.5;
    spot3.applyMatrix4(cam.projectionMatrix);
    let sx = (spot3.x * (behind ? -1 : 1) + 1) * w / 2, sy = (1 - spot3.y * (behind ? -1 : 1)) * ht / 2;
    const off = behind || sx < 80 || sx > w - 80 || sy < 60 || sy > ht - 60;
    if (off && !edge) return;
    let way = '';
    if (off) {
      const cx = w / 2, cy = ht / 2, dx = sx - cx, dy = behind ? Math.abs(sy - cy) + 1 : sy - cy, k = Math.min((cx - 90 - notch) / Math.max(1, Math.abs(dx)), (cy - 74) / Math.max(1, Math.abs(dy)));
      sx = cx + dx * k; sy = cy + dy * k;
      // Clear of the panels in the corners.
      if (Math.abs(sx - cx) > cx - 250) sy = clamp(sy, Math.min(ht * 0.5, 230), Math.max(ht * 0.5, ht - 260));
      way = Math.abs(dx) / cx > Math.abs(dy) / cy ? (dx < 0 ? '◀ ' : '▶ ') : dy < 0 ? '▲ ' : '▼ ';
    }
    let e = labels.get(key);
    if (!e) { e = el('span', cls); labels.set(key, e); tags.append(e); }
    used.add(key);
    if (e.className !== cls) e.className = cls;
    const text = way + words; if (e.textContent !== text) e.textContent = text;
    e.hidden = false;
    if (cls.startsWith('hd-hoop')) {
      const tw = e.offsetWidth, th = e.offsetHeight;
      // Whole, though it is held by its middle.
      sx = clamp(sx, Math.min(w / 2, tw / 2 + 12 + notch), Math.max(w / 2, w - tw / 2 - 12 - notch));
      // Up or down to the nearest room there is, clear of the panels and of the other hoop's. Where there is none, further in.
      const others = [...panels, ...(hoopAt && key !== 'hoop' ? [hoopAt] : [])], from = sx;
      for (let i = 0; i < 12; i++) {
        const x = from + Math.sign(w / 2 - from) * Math.min(i * 40, Math.abs(w / 2 - from)), hits = others.filter(p => x - tw / 2 < p.r + 6 && x + tw / 2 > p.l - 6);
        const free = (y: number) => y - th >= 4 && y <= ht - 4 && hits.every(p => y - th >= p.b + 5 || y <= p.t - 5), ys = [sy, ...hits.flatMap(p => [p.b + th + 6, p.t - 6])].filter(free);
        if (ys.length) { sx = x; sy = ys.reduce((a, b) => (Math.abs(b - sy) < Math.abs(a - sy) ? b : a)); break; }
      }
      const l = sx - tw / 2;
      if (key === 'hoop') hoopAt = { l, r: l + tw, t: sy - th, b: sy };
    }
    e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`;
  }
  let notch = 0, notchAt = 0;
  function frame(w: number, ht: number, { snap, all, watched, me, own }: Now) {
    if (w !== notchAt) { notchAt = w; notch = parseFloat(getComputedStyle(tags).paddingLeft) || 0; }
    used.clear(); measure();
    const { hoop } = snap, at = L.spots()[hoop.at], to = L.spots()[hoop.next], far = (s: { x: number; y: number; z: number }) => Math.round(Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z) / 10) * 10, going = snap.phase !== 'over';
    for (const p of snap.players) {
      const d = all.get(p.id);
      if (!d?.on || p.id === watched || Math.hypot(d.x - eye.x, d.z - eye.z) > 620) continue;
      tag('p' + p.id, p.kinds.length ? `${who(p.id)} · ${p.kinds.length}` : who(p.id), d.x, d.y + 3.2, d.z, p.team < 0 ? 'hd-name' : `hd-name t${p.team}`, w, ht);
    }
    if (going) {
      tag('hoop', `${hoop.left < G.WARN ? `Moves in ${Math.ceil(hoop.left)} · ` : 'Deliver · '}${far(at)} m`, at.x, at.y + L.HOOP + 3, at.z, 'hd-hoop', w, ht, true);
      if (hoop.left < G.WARN) tag('next', `Next · ${far(to)} m`, to.x, to.y + L.HOOP + 3, to.z, 'hd-hoop next', w, ht, true);
    }
    for (const [k, e] of labels) if (!used.has(k)) { e.hidden = true; if (k[0] === 'p' && !snap.players.some(p => p.id === +k.slice(1))) { e.remove(); labels.delete(k); } }
    const show = !spectating && going && !!me;
    fuel.show(show ? { fuel: Math.round(me!.fuel * 50) * 2, dry: me!.dry, pins: own.pins, next: Math.round(own.pinIn * 10) / 10 } : null);
    const t = performance.now();
    if (t > wordTill) word.classList.remove('on');
    if (t > toastTill) small.classList.remove('on');
    cross.hidden = middle.hidden = !steer().pointing() || !me && snap.phase === 'play'; ask.hidden = !steer().toTake();
    canvas.style.cursor = cross.hidden ? '' : 'none';
    const at2 = steer().at();
    if (!cross.hidden) cross.style.transform = `translate(${(w / 2 + at2.x).toFixed(1)}px,${(ht / 2 + at2.y).toFixed(1)}px)`;
  }
  /** Whenever a view comes. `watching` is what someone looking on is shown, in words, and `auto` whether that is chosen for them. */
  function view(v: G.View, watching: { what: string; auto: boolean }) {
    const going = v.phase === 'play', left = Math.ceil(v.left), mine = v.players.find(p => p.id === myId);
    const table = ranked(v.players, p => p.score);
    board.show({ clock: mmss(going ? v.left : v.phase === 'ready' ? ctx.settings.minutes * 60 : 0), hurry: going && v.left <= G.HURRY, teams: v.teams, mine: mine?.team ?? -1, rows: table.slice(0, v.teams.length ? 0 : 8).map(p => ({ id: p.id, name: p.id === myId ? 'You' : who(p.id), score: p.score, color: p.color, team: p.team })) });
    lineBox.show(mine ? { n: mine.kinds.length } : null);
    ctx.hint(spectating ? `${watching.what}. ${forDevice({ keys: `Left and right change who you watch.${watching.auto ? '' : ' Space goes back to choosing for you.'}`, pad: `Left and right change who you watch.${watching.auto ? '' : ' A goes back to choosing for you.'}`, touch: 'Tap to change who you watch.' })}` : going ? forDevice(HINT) : '');
    ctx.marks(new Map(v.players.map(p => [p.id, { note: String(p.score) }])));
    intro.show(v.phase === 'ready' ? { left, team: mine?.team ?? -1 } : null);
    card.show(v.phase === 'over' ? { teams: v.teams, rows: (v.teams.length ? ranked(v.players, p => v.teams[p.team], p => -p.team, p => p.score) : table).map(p => ({ id: p.id, color: p.color, score: p.score, team: p.team, name: who(p.id), place: placeOf(v.players, p, q => q.score) })) } : null);
  }
  return { view, frame, shout, toast, /** The menu, to be drawn again. */ menu() { if (!spectating) gear.show(opts()); } };
}
