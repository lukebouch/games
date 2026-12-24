// What is written over the field. What moves or changes every frame is plain elements; the rest only draws when it has changed.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { defenseAt } from './maps/defense.ts';
import { maskSplash } from './splat.ts';
import { colorOf } from './look.ts';
import { POSE, fighter } from './models.ts';
import { HELD, WOODS, gunModel } from './guns.ts';
import { Hotbar, type Slots } from './hotbar.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { mmss } from '../../kit/format.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';
import { el, replay, show, text } from '../../kit/ui/dom.ts';
import { device, forDevice } from '../../kit/input/device.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h, type ComponentChild } from '../../kit/ui/parts.ts';
import type { Person } from '../../shared/protocol.ts';

const css = (e: HTMLElement, k: string, v: string) => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); };
/** A team's badge, as on its vests: a square for red, two bars for blue. */
const badge = (team: number) => el('i', `pb-badge t${team}`);
const Badge = ({ team }: { team: number }) => (team < 0 ? null : h('i', { class: `pb-badge t${team}` }));
/** Someone as they were written, so a line stays as it was when they change or go. */
type Who = { name: string; team: number; color: string };
const Who = ({ name, team, color }: Who) => h('b', { style: { color: tint(color) } }, h(Badge, { team }), name);

/** What it says of what is fired, and of being hit by it. */
const PAINT = { did: 'splatted', by: 'Splatted by ', own: 'Your own paint!', heads: 'Splats', count: (n: number) => `${n} splat${n === 1 ? '' : 's'}`, none: 'Paint can’t splat anyone', safe: 'Safe: no paint gets in or out', next: 'Overtime: the next splat wins', all: 'splat' };
const WET: typeof PAINT = { did: 'soaked', by: 'Soaked by ', own: 'Your own water!', heads: 'Soaked', count: n => `${n} soaked`, none: 'Water can’t soak anyone', safe: 'Safe: no water gets in or out', next: 'Overtime: the next one soaked through settles it', all: 'soak' };
/** What water is drawn in, whoever fired it. */
const WATER = '#38b6f2';
/** How full a tank is, and how many more there are to spare, as `72% +2`. One with anything left in it is never at 0%. */
export const tank = (ammo: number, holds: number, spare = 0) => `${ammo > 0 ? Math.max(1, Math.round(ammo / holds * 100)) : 0}%${spare > 0 ? ` +${Math.ceil(spare / holds)}` : ''}`;

type Line = { key: number; me: boolean; by: Who; on: Who | null; ring: boolean; sea: boolean; x: number };
type Score = { score: number; team: number; color: string };
const Score = ({ cls, side: s }: { cls: string; side: Score | null }) =>
  s && h('span', { class: cls, style: { background: s.color, color: s.team < 0 ? (dark(s.color) ? '#fff' : '#20283a') : undefined }, 'aria-label': G.TEAM_NAMES[s.team] }, h(Badge, { team: s.team }), s.team < 0 ? s.score : h('em', null, s.score));
type Round = NonNullable<K.View['round']>;
type Recap = { number: number; result: NonNullable<Round['result']>; scores: [number, number]; next: string; site: string };
const siteOf = (map: number) => defenseAt(G.MAP_NAMES[map])?.site ?? 'point';
const orderFor = (attack: number, team: number | undefined, site: string) => team === undefined
  ? `${G.TEAM_NAMES[attack]} attacks the ${site}`
  : `${team === attack ? 'Attack' : 'Defend'} the ${site}`;
const reasonFor = ({ reason }: Recap['result'], site: string) => reason === 'time' ? 'Time ran out' : reason === 'wipe' ? 'All defenders splatted' : `The ${site} was captured`;
const Recap = ({ number, result, scores, next, site }: Recap) =>
  h('section', { style: { '--winner': G.TEAM_COLORS[result.winner] } },
    h('small', null, `Round ${number} complete`),
    h('h2', null, `${G.TEAM_NAMES[result.winner]} wins`),
    h('p', null, reasonFor(result, site)),
    h('div', { class: 'tally' }, scores.map((score, team) =>
      h('span', { key: team, style: { background: G.TEAM_COLORS[team] } }, h(Badge, { team }), G.TEAM_NAMES[team], h('b', null, score)))),
    h('footer', null, h('small', null, `Round ${number + 1} · Switch sides`), next));

type Slot = { item: G.Item; key: number; name: string; n: number | null; on: boolean };
/** Their match rank, and the match points they have toward the one after. */
type Rank = { n: number; points: number };
/** Something that runs down and fills up again, such as breath or fuel: `n` from 0 to 1, and `low` once it matters. */
export type Meter = { label: string; n: number; c: string; low?: boolean };
type Bar = { slots: Slot[]; light: boolean | null; rank: Rank | null };
const icon = (d: string) => h('svg', { viewBox: '0 0 10 10' }, h('path', { d }));
const NADE = 'M4 0h4v1H6v1h1v1h1v1h1v4H8v1H7v1H3V9H2V8H1V4h1V3h1V2h1z', TURRET = 'M0 2h5V1h4v4H7v1l3 4H8L6 7l-2 3H2l3-4V4H0z';
/** The stretch from their rank to the next: a small mark for each grenade on the way, and the next rank and its sentry at the end. */
const Progress = ({ n, points }: Rank) => {
  const small = G.RANK_POINTS / G.REWARD_POINTS - 1, passed = Math.floor(points / G.REWARD_POINTS), left = (passed + 1) * G.REWARD_POINTS - points;
  return h('p', { class: 'rank', role: 'progressbar', 'aria-label': `Rank ${n}`, 'aria-valuemin': 0, 'aria-valuemax': G.RANK_POINTS, 'aria-valuenow': points, 'aria-valuetext': `${points} of ${G.RANK_POINTS} points. ${passed < small ? 'A grenade' : `Rank ${n + 1} and a sentry`} in ${left} more` },
    `Rank ${n}`,
    h('span', { class: 'track', style: { '--n': (points / G.RANK_POINTS).toFixed(3) } }, Array.from({ length: small }, (_, i) => h('i', { key: i, class: i < passed ? 'got' : '', style: { '--at': (i + 1) / (small + 1) } }, icon(NADE)))),
    h('span', { class: 'end' }, icon(TURRET), `Rank ${n + 1}`));
};
type Board = { groups: { label: string; color?: string; rows: (Who & { id: number; me: boolean; away: boolean; style?: string; nums: (string | number)[] })[] }[]; /** What heads the points, where they aren't splats. */ points: string | null; /** What heads the splats. */ splats: string };
/** Both teams in one table, so that their columns line up. */
const Table = ({ groups, points, splats }: Board) => h('table', null, groups.map((g, i) => h('tbody', { key: i },
  h('tr', { class: 'head', style: { background: g.color } }, h('th', null, g.label), [...(points ? [points] : []), splats, 'Out'].map(s => h('td', null, s))),
  g.rows.map(p => h('tr', { key: p.id, class: `${p.me ? 'me ' : ''}${p.away ? 'away' : ''}` },
    h('th', null, p.team >= 0 ? h(Badge, { team: p.team }) : h('i', { class: 'dot', style: { background: p.color } }), p.name, p.style && h('small', null, p.style)),
    p.nums.map(n => h('td', null, n)))))));
/** The tank of the gun in hand as a drop of water, as full as it is, with what is left in it and what it is called: in place of a row of cells where they fire water. */
class Drop {
  readonly body = el('div', 'pb-tank');
  private n = el('b', ''); private name = el('span', '');
  constructor() { this.body.innerHTML = '<svg viewBox="0 0 58 74" aria-hidden="true"><clipPath id="pb-drop"><path d="M29 6C40 22 50 32 50 46a21 21 0 0 1-42 0C8 32 18 22 29 6z"/></clipPath><path class="in" d="M29 6C40 22 50 32 50 46a21 21 0 0 1-42 0C8 32 18 22 29 6z"/><g clip-path="url(#pb-drop)"><path d="M0 11q14.5-7 29 0t29 0v80H0z"/><path class="top" d="M0 11q14.5-7 29 0t29 0v5q-14.5 7-29 0t-29 0z"/></g><path class="rim" d="M29 6C40 22 50 32 50 46a21 21 0 0 1-42 0C8 32 18 22 29 6z"/></svg>'; this.body.append(el('p', '', this.n, this.name)); }
  show(full: number, words: string, name: string) { css(this.body, '--n', Math.max(0, Math.min(1, full)).toFixed(2)); text(this.n, words); text(this.name, name); }
}
export type State = {
  v: K.View; own: K.Own; now: number; myId: number; spectating: boolean;
  /** How far from the middle of the screen the next ball may go, in pixels. */
  gap: number;
  /** Where that is from the middle, in pixels, or null if it can't be seen. */
  aim: { x: number; y: number } | null;
  gun: G.Gun; item: G.Item; scoped: boolean;
  /** Where they carry several guns, and put them and all else in order themselves: what is in each slot, which takes the place of the bar, and balls left to refill the one in hand from. */
  carried?: Slots | null; spare?: number; meters?: Meter[];
  /** The scope is the Rifle's, which shows more around it. */
  wide: boolean;
  /** Looking through the binoculars. */
  thermal: boolean;
  /** How warm it is just past each side of the binoculars' view, left then right, from 0 to 1. */
  heat: readonly [number, number] | null;
  /** Whether a light of theirs is on, or null by day. */
  light: boolean | null; ammo: number; reload: number; alive: boolean;
  /** What their hopper holds and how many ticks a reload takes. */
  hopper: number; refill: number;
  /** Who is being watched, by a spectator. 0 is the whole field. */
  watching: number; auto: boolean;
  scores: boolean;
  /** In a base. */
  safe: boolean;
  /** In an elevator. */
  lift: boolean;
  coaster: string | null;
  /** Out, and watching whoever did it. */
  cam: boolean;
  /** Out for good: who they watch, or 0 for where they fell themselves, and whether there is anyone else to change to. */
  watch: { id: number; more: boolean; /** What Jump would turn them into. */ turns: string | null } | null;
  /** Whether they are something else by now, having gone out. */ soul: boolean;
  /** What is being said on the radio, where there is one. */ radio?: string | null;
  /** How to change guns, while there is a choice and the cards aren't up. */
  change: string | null;
  /** Their gun lies where they put it down, and what to tell them about getting it back. */
  bare: string | null;
  /** What a new player is to try next (lessons.ts). */
  lesson: string | null;
  /** What another game on this engine says at the top, in place of the mode's own line, and is called at the end. */
  status?: string; title?: string; idle?: boolean; /** Which way back inside the ring is. */ way?: string;
  /** No ranks here, nor what only they earn. */
  unranked?: boolean;
  /** The gun chosen so far, while there is a choice, and whether 1 to 4 take them. */
  pick: { on: G.Gun; keys: boolean; /** Their colour, which the guns are painted in. */ c: string } | null;
  settings: G.Settings;
};

/** A gun as it is on the field, from above its left side, filling the canvas whatever its length. Only drawn again when that changes. */
function gunPicture(e: HTMLCanvasElement | null, gun: G.Gun, c: string) {
  const key = `${gun}${c}`, g = e?.getContext('2d');
  if (!e || !g || e.dataset.drawn === key) return;
  e.dataset.drawn = key;
  g.clearRect(0, 0, e.width, e.height);
  drawGun(g, e.width, e.height, gun, c);
}
/** A gun from above its left side, filling `w` by `h` from the canvas's origin. */
export function drawGun(g: CanvasRenderingContext2D, w: number, h: number, gun: G.Gun, c: string) {
  const { barrel, stock: z1, top: y1 } = HELD[gun], z0 = -barrel, y0 = -.36;
  const mid = (z0 + z1) / 2, fov = 6, t = Math.tan(fov * Math.PI / 360), d = Math.max((z1 - z0) * 0.56 / (t * w / h), (y1 - y0) * 0.61 / t);
  const s = new Sketch(g, w, h);
  s.woods = WOODS;
  s.look(-d * 0.9, (y0 + y1) / 2 + d * 0.43, mid + d * 0.055, 0, (y0 + y1) / 2, mid, fov);
  gunModel(s.rig.reset(), gun, c, G.specOf(gun).hopper);
  s.paint();
}
type Names = Partial<Record<G.Gun, string>>;
export const ROLE = ['All-rounder', 'Long scope, sees in dark', 'Run faster', 'Fastest, but slows you', 'Rockets, aimed on the map'] as const;
/** The guns, to choose one of for this life. `keys` shows which number takes each. */
export const Guns = ({ on, c, choose, keys = false, names = {} }: { on: G.Gun; c: string; choose: (g: G.Gun) => void; keys?: boolean; /** What they go by here, where that isn't as in Paintball. */ names?: Names }) => h('div', { class: 'pb-guns', role: 'group', 'aria-label': 'Your gun for this life' }, G.GUNS.map((g, i) =>
  h('button', { type: 'button', class: i === on ? 'on' : '', 'aria-pressed': i === on, 'aria-label': `${names[i as G.Gun] ?? g.name}${i === G.RPG ? ', advanced' : ''}: ${ROLE[i]}, holds ${g.hopper}`, onClick: () => choose(i as G.Gun) },
    keys && h('kbd', null, i + 1),
    h('b', null, names[i as G.Gun] ?? g.name, i === G.RPG && h('em', null, 'Advanced')),
    h('canvas', { width: 480, height: 200, 'aria-hidden': 'true', ref: (e: HTMLCanvasElement | null) => gunPicture(e, i as G.Gun, c) }),
    h('small', null, ROLE[i], h('span', null, `Holds ${g.hopper}`)))));

/** One outfit, worn in their colour, on a canvas that is only drawn again when that changes. */
function portrait(e: HTMLCanvasElement | null, outfit: number, c: string, team: number) {
  const key = `${outfit}${c}${team}`, g = e?.getContext('2d');
  if (!e || !g || e.dataset.drawn === key) return;
  e.dataset.drawn = key;
  g.clearRect(0, 0, e.width, e.height);
  const s = new Sketch(g, e.width, e.height);
  s.sticker(4).look(1.3, 1.5, -2.6, 0, 0.95, 0, 34);
  fighter(s.rig.reset(), { ...POSE, c, team, outfit, pitch: -0.1 });
  s.paint();
}

/** Someone at the end, best first. `points` says what they scored, in words. */
type Finisher = { id: number; name: string; team: number; color: string; outfit: number; place: number; points: string; short: string; me: boolean; away: boolean };
type End = {
  headline: string;
  /** How it went for whoever is looking, unless they only watched. */
  you: 'won' | 'tied' | 'lost' | null;
  /** The winner's colour, which fills the screen. */
  color: string;
  /** Red's and blue's, on teams. */
  tally: [number, number] | null;
  about: string;
  players: Finisher[];
};
const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
const Step = ({ p, rank }: { p: Finisher; rank: number }) => h('div', { class: `step s${rank}${p.me ? ' me' : ''}${p.away ? ' away' : ''}` },
  h('canvas', { width: 160, height: 200, 'aria-hidden': 'true', ref: (e: HTMLCanvasElement | null) => portrait(e, p.outfit, p.color, p.team) }),
  h('div', { style: { background: p.color, color: dark(p.color) ? '#fff' : '#20283a' } }, h('b', null, ordinal(p.place)), h('span', null, h(Badge, { team: p.team }), p.name), h('small', null, p.points)));
/** The end of the match, over the whole screen: who won, the best three on a podium, and everyone else after them. */
const End = ({ m, keep }: { m: End; keep: (() => HTMLElement | null) | null }) => {
  const [first, second, third] = m.players, rest = m.players.slice(3);
  return h('section', { style: { '--w': m.color }, 'aria-label': 'Final scores' },
    h('header', null,
      m.you && h('p', { class: `you ${m.you}` }, `You ${m.you}`),
      h('h2', null, m.headline),
      m.tally && h('p', { class: 'tally' }, m.tally.map((n, t) => h('b', { key: t, style: { color: G.TEAM_COLORS[t] } }, n))),
      h('p', { class: 'about' }, m.about)),
    h('div', { class: 'steps' }, second && h(Step, { p: second, rank: 2 }), first && h(Step, { p: first, rank: 1 }), third && h(Step, { p: third, rank: 3 })),
    keep && h('div', { class: 'pb-keep', ref: (e: HTMLElement | null) => { const it = e && keep(); if (it && it.parentNode !== e) e.replaceChildren(it); } }),
    rest.length > 0 && h('ol', null, rest.map(p => h('li', { key: p.id, class: `${p.me ? 'me ' : ''}${p.away ? 'away' : ''}`, style: { '--c': p.color } }, h('i', null, p.place), h(Badge, { team: p.team }), p.name, h('b', null, p.short)))));
};

export class Hud {
  readonly root = el('div', 'pb-hud');
  private cross = el('div', 'pb-cross', el('s', ''), el('s', ''), el('s', ''), el('s', ''), el('i', ''));
  private wide = 0;
  private cells = Array.from({ length: 20 }, () => el('i', ''));
  private count = el('span', '');
  private ammo = el('div', 'pb-ammo', el('div', '', ...this.cells), this.count);
  private scope = el('div', 'pb-scope');
  /** The dark around the two views, and the warmth just past each side, shown inside their rims. */
  private lenses = el('div', 'pb-lenses', el('b', ''), el('i', ''));
  /** The hill's marker, or one for each flag. */
  private marks = [0, 1].map(() => el('div', 'pb-mark', el('i', ''), el('span', '')));
  private tags = new Map<number, { el: HTMLElement; key: string; hidden: boolean; faint: boolean; tx: number; ty: number }>();
  private tagBox = el('div', 'pb-tags');
  private splash = document.createElement('canvas');
  private lines: Line[] = [];
  private feedDirty = true; private noteShown = false;
  private made = 0; private noteUntil = -9;
  private people: () => readonly Person[];
  private peopleRef: readonly Person[] | null = null;
  private peopleNames = new Map<number, string>();
  private lastV: K.View | null = null; private lastOwn: K.Own | null = null; private lastStateKey = '';
  private lastCross = ''; private lastAmmoKey = ''; private lastMarks = ['', ''];

  /** Something of theirs to show with the final scores, from a game that has it. */
  keep: (() => HTMLElement | null) | null = null;
  /** The bar of slots they put in order themselves, for a game with one. */
  hotbar: Hotbar | null = null;
  /** What the guns are called where they fire water, and null where it is paint. It is all worded and drawn to match. */
  get water() { return this.wet; }
  set water(names: Names | null) { this.wet = names; if (names) { this.drop = new Drop(); this.ammo.replaceChildren(this.drop.body); } }
  private wet: Names | null = null; private drop: Drop | null = null;
  private readonly loadout: HTMLElement;
  /** Puts up a bar of slots in place of the usual one. */
  sorts(b: Hotbar) { this.hotbar = b; this.loadout.prepend(b.root); }
  private get said() { return this.water ? WET : PAINT; }

  private signal: AbortSignal;
  private myId: number;
  /** In the order they are drawn over each other. */
  private picks; private top; private status; private feed; private bar; private meters; private radio; private big; private sub; private note; private board; private ask; private watch; private recap; private end;
  /** `use` is told which item, or the light, was tapped in the bar, and `turn` which way to change who is watched. */
  constructor(stage: HTMLElement, signal: AbortSignal, people: () => readonly Person[], myId: number, choose: (g: G.Gun) => void, use: (i: G.Item | 'light') => void, turn: (by: 1 | -1 | 0) => void) {
    this.people = people; this.myId = myId; this.signal = signal;
    this.splash.className = 'pb-splash'; this.splash.hidden = true;
    for (const e of [this.scope, this.lenses, this.splash, this.cross, this.tagBox, ...this.marks]) e.ariaHidden = 'true';
    stage.append(this.root);
    this.root.append(this.scope, this.lenses, this.tagBox, ...this.marks, this.splash, this.cross);
    this.top = this.part<{ left: Score | null; right: Score | null; time: string; hurry: boolean; extra: boolean }>('pb-top', m => [
      h(Score, { cls: 'l', side: m.left }), h('b', { class: m.extra ? 'hurry extra' : m.hurry ? 'hurry' : '' }, m.time), h(Score, { cls: 'r', side: m.right }),
    ]);
    this.status = this.part<string>('pb-status', s => this.water ? s.split(/(\d+:\d\d)/).map((t, i) => i & 1 ? h('em', null, t) : t) : s);
    this.feed = this.part<Line[]>('pb-feed', lines => lines.map(l => h('p', { key: l.key, class: l.me ? 'me' : '' }, h(Who, l.by), l.ring ? ' was caught outside the ring' : l.sea ? ' ran out of breath' : l.on ? [` ${this.said.did} `, h(Who, l.on)] : ` ${this.said.did} themselves`)));
    this.bar = this.part<Bar>('pb-bar', m => [
      m.slots.map((s, i) => h('div', { key: i, class: `${s.on ? 'on ' : ''}${s.n === 0 ? 'none' : ''}`, onPointerDown: () => use(s.item) }, h('kbd', null, s.key), s.name, s.n ? h('b', null, `×${s.n}`) : null)),
      m.light !== null && h('div', { key: 'light', class: m.light ? 'on' : '', onPointerDown: () => use('light') }, h('kbd', null, 'T'), m.light ? 'Light on' : 'Light off'),
      m.rank && h(Progress, { key: 'rank', ...m.rank }),
    ]);
    this.radio = this.part<string>('pb-radio', s => [h('i', null), h('span', { key: s }, s)]);
    this.meters = this.part<Meter[]>('pb-meters', l => l.map(m => h('div', { key: m.label, class: m.low ? 'low' : '', style: { '--n': m.n, '--m': m.c } }, h('span', null, m.label), h('i', { role: 'progressbar', 'aria-label': m.label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(m.n * 100) }))));
    this.loadout = el('div', 'pb-loadout', this.bar.root, this.ammo);
    this.root.append(this.loadout);
    this.big = this.part<string>('pb-big', s => s);
    this.sub = this.part<{ words: string; by?: Who }>('pb-sub', m => [m.words, m.by && h(Who, m.by)]);
    this.picks = this.part<{ on: G.Gun; keys: boolean; c: string }>('pb-pick', ({ on, keys, c }) => [keys && h('p', null, `Click one or press 1 to ${G.GUNS.length} · Space keeps it`), h(Guns, { on, c, choose, keys, names: this.water ?? {} })]);
    this.note = this.part<string>('pb-note', s => s);
    this.board = this.part<Board>('pb-board', m => h(Table, m));
    this.ask = this.part<string>('pb-ask', m => h('p', null, m));
    this.watch = this.part<{ who: Who | null; more: boolean; how: string; turns: string | null }>('pb-watch', ({ who, more, how, turns }) => [
      more && h(Button, { key: 'l', label: 'Watch the one before', act: () => turn(-1), children: '‹' }),
      h('p', { key: 'who' }, who ? ['Watching ', h(Who, who)] : 'You’re out', more && h('small', null, how)),
      more && h(Button, { key: 'r', label: 'Watch the next one', act: () => turn(1), children: '›' }),
      turns && h(Button, { key: 't', label: turns, act: () => turn(0), children: h('small', null, turns, device() !== 'touch' && h('br', null), forDevice({ keys: 'Space', pad: 'A', touch: '' })) }),
    ]);
    this.recap = this.part<Recap>('pb-recap', m => h(Recap, m));
    this.recap.root.role = 'status';
    this.end = this.part<End>('pb-end', m => h(End, { m, keep: this.keep }));
    this.status.root.role = this.radio.root.role = 'status'; this.feed.root.ariaLive = 'off';
    // A marker that has played, or was cut short by the crosshair hiding, must not play again when it shows.
    for (const t of ['animationend', 'animationcancel']) this.cross.addEventListener(t, () => this.cross.classList.remove('out', 'safe', 'wet'), { signal });
  }
  private part<D>(cls: string, draw: (data: D) => ComponentChild) { const m = mount<D>(this.root, this.signal, draw, { cls }); m.root.hidden = true; return m; }
  /** What opens the scores when it is tapped. */
  get scores() { return this.top.root; }
  private robots = new Map<number, string>();
  private list: readonly K.PlayerView[] | null = null;
  /** Robots' names come with the view. */
  know(v: K.View) { if (this.list === v.players) return; this.list = v.players; for (const p of v.players) if (p.bot) this.robots.set(p.id, p.bot); }
  name(id: number) {
    const r = this.robots.get(id);
    if (r !== undefined) return r;
    const p = this.people();
    if (p !== this.peopleRef) {
      this.peopleRef = p;
      this.peopleNames.clear();
      for (const q of p) this.peopleNames.set(q.id, q.name);
    }
    return this.peopleNames.get(id) ?? 'Someone';
  }
  private who(v: K.View, id: number): Who { const p = v.players.find(q => q.id === id); return { name: this.name(id), team: p?.team ?? -1, color: colorOf(p) }; }
  splat(v: K.View, s: K.Splat, now: number) {
    this.lines.push({ key: this.made++, me: s.by === this.myId || s.on === this.myId, by: this.who(v, s.by), on: s.by === s.on ? null : this.who(v, s.on), ring: !!s.ring, sea: !!s.sea, x: now + 6 });
    if (this.lines.length > 5) this.lines.shift();
    this.feedDirty = true;
  }
  clearFeed() { this.lines = []; this.feedDirty = true; }
  /** `wet` is one hit of several, so it never cuts short the word that somebody is out. */
  hit(kind: 'out' | 'safe' | 'wet') { if (kind === 'wet' && this.cross.classList.contains('out')) return; this.cross.className = 'pb-cross'; replay(this.cross, kind); }
  say(s: string, now: number, seconds = 1.6) { this.note.show(s); this.noteUntil = now + seconds; this.noteShown = true; }
  /** Something is being said in passing. */
  get saying() { return this.noteShown; }
  /** Paint all over your mask, or water, which is seen through. */
  mask(c: string, seed: number) {
    if (this.water) { this.drench(seed); return; }
    const cv = this.splash, W = 20, H = Math.max(8, Math.min(20, Math.round(W * (this.root.clientHeight || 9) / (this.root.clientWidth || 16))));
    const g = cv.getContext('2d', { willReadFrequently: true })!, off = cv.hidden || cv.classList.contains('off') || cv.width !== W || cv.height !== H;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    // Another hit while the last is still on paints over it.
    const img = off ? g.createImageData(W, H) : g.getImageData(0, 0, W, H), n = parseInt(c.slice(1), 16), fill = maskSplash(seed, W, H);
    const shade = [0, 1, 0.64, 0], rgb = [n >> 16 & 255, n >> 8 & 255, n & 255];
    for (let i = 0; i < W * H; i++) {
      const f = fill[i];
      if (!f) continue;
      for (let k = 0; k < 3; k++) img.data[i * 4 + k] = f === 3 ? rgb[k] + (255 - rgb[k]) * 0.9 : rgb[k] * shade[f];
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    cv.className = 'pb-splash'; show(cv, true); void cv.offsetWidth;
    cv.classList.add('full');
  }
  /** The same in round drops of flat colour that run together, with a pale edge and a glint on some. */
  private drench(seed: number) {
    const cv = this.splash, W = 20, H = Math.max(8, Math.min(40, Math.round(W * (this.root.clientHeight || 9) / (this.root.clientWidth || 16)))), k = 32, g = cv.getContext('2d')!, fill = maskSplash(seed, W, H);
    if (cv.width !== W * k || cv.height !== H * k) { cv.width = W * k; cv.height = H * k; }
    g.clearRect(0, 0, cv.width, cv.height);
    const blobs = (c: string, size: number, kind: (f: number) => boolean, dx = 0, dy = 0) => {
      g.fillStyle = c; g.beginPath();
      fill.forEach((f, i) => { if (!kind(f)) return; const x = (i % W + 0.5 + dx) * k, y = (Math.floor(i / W) + 0.5 + dy) * k, r = size * k * (0.86 + (i * 7919 % 13) / 46); g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); });
      g.fill();
    };
    blobs('#eafaf4', 0.9, f => f > 0); blobs('#2f97a2', 0.78, f => f > 0); blobs('#5cc4cf', 0.74, f => f === 1 || f === 3, -0.08, -0.08); blobs('#eafaf4', 0.24, f => f === 3, -0.15, -0.2);
    cv.className = 'pb-splash'; show(cv, true); void cv.offsetWidth;
    cv.classList.add('full');
  }
  wipe() { if (!this.splash.hidden) this.splash.classList.add('off'); }

  update(s: State) {
    const { v, own, now } = s;
    while (this.lines.length && this.lines[0].x < now) { this.lines.shift(); this.feedDirty = true; }
    if (this.feedDirty) { this.feedDirty = false; this.feed.show(this.lines); }
    if (this.noteShown && now > this.noteUntil) { this.noteShown = false; this.note.show(null); }
    // Your own per-frame elements.
    const explore = v.mode === G.EXPLORE, mine = !s.spectating && s.alive && v.phase !== 'over';
    // It stays with them whatever has their hands, and as whatever else they come back as.
    show(this.cross, (mine || s.soul && v.phase !== 'over') && !s.thermal && !!s.aim);
    if (s.aim) {
      const tr = s.aim.x || s.aim.y ? `translate(${s.aim.x.toFixed(1)}px,${s.aim.y.toFixed(1)}px)` : '';
      if (tr !== this.lastCross) { this.lastCross = tr; this.cross.style.transform = tr; }
    }
    show(this.lenses, mine && s.thermal);
    if (s.heat) { css(this.lenses, '--hl', s.heat[0].toFixed(2)); css(this.lenses, '--hr', s.heat[1].toFixed(2)); }
    const dWide = s.gap - this.wide;
    this.wide = Math.abs(dWide) < 0.05 ? s.gap : this.wide + dWide * 0.4;
    // Through the scope, its own lines are enough while the aim is true.
    css(this.cross, '--g', `${Math.max(2, this.wide).toFixed(1)}px`); this.cross.classList.toggle('true', this.wide < 3);
    this.root.classList.toggle('idle', !!s.idle);
    show(this.ammo, mine && !s.bare);
    show(this.scope, mine && s.scoped); this.scope.classList.toggle('wide', s.wide); this.root.classList.toggle('scoped', mine && s.scoped);
    this.root.classList.toggle('cam', s.cam);
    const me = v.players.find(p => p.id === s.myId);
    if (mine) {
      const ak = `${s.gun}|${s.ammo}|${s.spare}|${s.reload}|${s.hopper}|${colorOf(me)}`;
      if (ak !== this.lastAmmoKey) {
        this.lastAmmoKey = ak;
        css(this.ammo, '--c', this.water ? WATER : colorOf(me));
        this.drop?.show(s.reload > 0 ? 1 - s.reload / s.refill : s.ammo / s.hopper, s.reload > 0 ? '…' : tank(s.ammo, s.hopper), `${this.water?.[s.gun] ?? G.specOf(s.gun).name}${s.spare ? ` · +${Math.ceil(s.spare / s.hopper)}` : ''}`);
        // A hopper bigger than the row of cells fills them by its share, so every cell stands for several balls.
        const k = Math.min(s.hopper, this.cells.length);
        const n = s.reload > 0 ? Math.floor((1 - s.reload / s.refill) * k) : Math.ceil(s.ammo / s.hopper * k);
        this.cells.forEach((e, i) => { show(e, i < k); const on = i < n; if ((e.className === 'e') === on) e.className = on ? '' : 'e'; });
        text(this.count, this.water ? s.reload > 0 ? '…' : tank(s.ammo, s.hopper, s.spare) : `${s.reload > 0 ? '…' : s.ammo}${s.spare === undefined ? '' : ` / ${s.spare}`}`);
        this.ammo.classList.toggle('low', s.ammo <= s.hopper / 5 || s.reload > 0);
      }
    }
    this.hotbar?.update(mine && s.carried || null);
    // Preact panels only need to refresh when the view, own state, or discrete HUD state changes.
    const stateKey = `${s.meters?.map(m => `${m.label}${m.n}${+!!m.low}`).join() ?? ''}|${s.gun}|${s.item}|${+s.alive}|${+s.scores}|${+s.safe}|${+s.lift}|${s.coaster}|${s.light}|${s.change ?? ''}|${s.bare ?? ''}|${s.lesson ?? ''}|${s.status ?? ''}|${s.way ?? ''}|${s.watching}|${s.watch ? `${s.watch.id},${+s.watch.more},${device()}` : ''}|${+s.auto}|${+s.soul}|${s.radio ?? ''}|${s.pick ? `${s.pick.on},${+s.pick.keys},${s.pick.c}` : ''}`;
    if (v === this.lastV && own === this.lastOwn && stateKey === this.lastStateKey) return;
    this.lastV = v; this.lastOwn = own; this.lastStateKey = stateKey;
    const teams = G.isTeams(v.mode), hill = G.isHill(v.mode);
    const round = v.round, site = siteOf(v.map);
    this.recap.show(v.phase === 'switch' && round?.result && v.teams ? {
      number: round.number, result: round.result, scores: v.teams, site,
      next: orderFor(1 - round.attack, s.spectating ? undefined : me?.team, site),
    } : null);
    // Scores, yours on the left.
    const mineFirst = me?.team === G.BLUE ? [G.BLUE, G.RED] : [G.RED, G.BLUE], solo = teams ? [] : ranked(v.players, p => p.score), first = me ?? solo[0];
    const [left, right] = teams ? mineFirst.map((t): Score => ({ score: v.teams?.[t] ?? 0, team: t, color: G.TEAM_COLORS[t] }))
      : [first, solo.find(p => p !== first)].map((p): Score | null => p ? { score: p.score, team: -1, color: colorOf(p) } : null);
    this.top.show(explore ? null : { left, right, time: v.phase === 'ready' ? mmss(G.playSeconds(s.settings, v.map)) : v.phase === 'over' ? '0:00' : mmss(v.left), hurry: v.phase === 'play' && v.left <= (v.round ? 10 : 30), extra: v.phase === 'play' && !!v.overtime });
    this.status.show((s.status ?? this.line(s, me)) || null);
    this.ask.show((mine || s.soul && v.phase === 'play') && s.coaster ? s.coaster : mine && s.bare ? s.bare : mine && s.lesson ? s.lesson : mine && s.change ? s.change : mine && s.lift ? 'Elevator: jump to go up, crouch to go down' : null);
    const kit = own.kit ?? { grenades: 0, sentries: 0 }, rank = own.rank ?? { n: 1, points: 0 }, count: (number | null)[] = G.ITEMS.map((_, i) => i === G.GRENADE ? kit.grenades : i === G.SENTRY ? kit.sentries : null);
    const rest = G.ITEMS.map((name, i): Slot => ({ item: i as G.Item, name, n: count[i], on: i === s.item, key: G.slotOf(i as G.Item) })).filter((_, i) => i === G.THERMAL ? s.light !== null : i >= G.GRENADE || i === s.gun);
    this.bar.show(mine && !this.hotbar ? { slots: rest, light: s.light, rank: explore || s.unranked ? null : { n: rank.n, points: rank.points - G.rankStart(rank.n) } } : null);
    this.meters.show(mine && s.meters?.length ? s.meters : null);
    this.radio.show(v.phase === 'play' && s.radio || null);
    // The middle of the screen.
    let big = '', sub: { words: string; by?: Who } = { words: '' };
    const out = !s.spectating && own.back !== undefined, gone = !s.spectating ? own.out : undefined;
    if (v.phase === 'ready') {
      big = String(Math.max(1, Math.ceil(v.left)));
      if (round) sub.words = orderFor(round.attack, s.spectating ? undefined : me?.team, site);
      else sub.words = explore ? this.said.none : me && teams ? `You’re on ${G.TEAM_NAMES[me.team]}` : hill ? 'Hold the hill' : v.ring ? 'One life: stay inside the ring' : 'Everyone for themselves';
      // The host chose one team for all of them, and there were too many (rules.ts `crowded`).
      if (me && teams && s.settings.together === 1 && (!round || round.number === 1) && v.players.some(p => !p.bot && p.team !== me.team)) sub.words += '. Too many for one team, so you’re split in two';
    } else if (gone && v.round) {
      big = gone === 'late' ? 'Watching' : 'Out';
      sub.words = 'You’re back next round';
    } else if (gone) {
      big = gone === 'late' ? 'Watching' : 'Out';
      sub = gone === 'late' ? { words: 'This match had begun. You’ll play in the next one' } : gone === 'ring' ? { words: 'Caught outside the ring' } : gone === 'sea' ? { words: 'You ran out of breath' } : gone === 'away' ? { words: 'You were away too long' } : own.by === s.myId ? { words: this.said.own } : { words: this.said.by, by: this.who(v, own.by!) };
    } else if (own.outside && s.alive) { big = `Get inside the ring! ${Math.max(1, Math.ceil(own.outside / 60))}`; sub.words = s.way ?? 'Head for the middle of the map'; }
    else if (out) {
      big = `Back in ${Math.max(1, Math.ceil(own.back! / 60))}`;
      sub = !own.by ? { words: 'You were away too long' } : own.by === s.myId ? { words: this.said.own } : { words: this.said.by, by: this.who(v, own.by!) };
    } else if (v.left > G.playSeconds(s.settings, v.map) - 0.9) big = 'Go!';
    // Whoever is something else by now has long since heard.
    if (s.soul && v.phase === 'play') { big = ''; sub.words = ''; }
    this.big.show(big || null);
    this.big.root.className = `pb-big ${v.phase}${!s.alive && v.phase === 'play' ? ' back' : own.outside && s.alive ? ' warn' : ''}`;
    this.sub.show(sub.words ? sub : null);
    this.picks.show(!s.spectating && v.phase !== 'over' ? s.pick : null);
    this.watch.show(s.watch ? { who: s.watch.id ? this.who(v, s.watch.id) : null, more: s.watch.more, turns: s.watch.turns, how: forDevice({ keys: 'A and D, or click, to change', pad: 'Left and right to change', touch: 'Tap the arrows to change' }) } : null);
    this.board.show(!explore && s.scores && v.phase !== 'over' ? this.rows(s) : null);
    this.end.show(!explore && v.phase === 'over' ? this.ending(s, me) : null);
  }
  private line(s: State, me: K.PlayerView | undefined): string {
    const { v } = s;
    if (v.round && v.phase !== 'over') {
      const { number, attack, capture } = v.round;
      if (v.phase === 'switch') return '';
      if (v.phase === 'ready') {
        const rule = !me ? `First to ${G.ROUNDS_TO_WIN}` : me.team === attack ? `Hold for ${G.CAPTURE_SECONDS}s or splat all defenders` : 'One life · Run out the clock';
        return `Round ${number} · ${rule}`;
      }
      const role = !me ? `${G.TEAM_NAMES[attack]} attacks` : me.team === attack ? 'Attack' : 'Defend';
      const left = v.players.filter(p => p.team !== attack && p.f & K.ALIVE).length;
      const status = capture ? `Capture in ${Math.ceil(G.CAPTURE_SECONDS - capture)}s` : v.hill?.state === 'contested' ? 'Contested' : `${left} defender${left === 1 ? '' : 's'} left`;
      return `Round ${number} · ${role} · ${status}`;
    }
    if (v.phase === 'ready') return G.MODE_NAMES[v.mode];
    if (v.phase === 'over') return '';
    if (v.overtime && !v.hill && !v.flags) return this.said.next;
    if (v.hill) {
      const h = v.hill, team = G.isTeams(v.mode), who = h.by === null ? '' : team ? G.TEAM_NAMES[h.by] : h.by === s.myId ? 'You' : this.name(h.by);
      if (h.state === 'contested') return 'The hill is contested';
      if (h.by === null) return 'Nobody holds the hill';
      return h.state === 'held' ? `${who} ${who === 'You' ? 'hold' : 'holds'} the hill` : `${who} held the hill`;
    }
    if (v.ring) {
      const n = G.isTeams(v.mode) ? null : v.players.filter(p => p.f & K.ALIVE).length, closing = v.left <= v.ring.s;
      return `${n === null ? '' : `${n} left · `}${closing ? 'The ring is closing' : `The ring closes in ${mmss(v.left - v.ring.s)}`}`;
    }
    const said = this.flagLine(s, me);
    if (said) return said;
    if (s.safe) return this.said.safe;
    if (s.own.shield && me && s.alive) return 'Protected until you shoot';
    return '';
  }
  /** What there is to do about the flags, or nothing while both are home. */
  private flagLine({ v, myId, spectating }: State, me: K.PlayerView | undefined): string {
    if (!v.flags) return '';
    const name = (t: number) => (spectating || !me ? `the ${G.TEAM_NAMES[t]} flag` : t === me.team ? 'your flag' : 'their flag');
    const t = me?.team === G.BLUE ? 1 : 0, own = v.flags[t], theirs = v.flags[1 - t];
    if (!spectating && theirs.by === myId) return own.state === 'home' ? 'Take their flag to your stand' : own.state === 'dropped' ? `Your flag goes home in ${Math.ceil(own.left ?? 0)} s, then you can score` : 'You can’t score while they have your flag';
    for (const i of [t, 1 - t]) {
      const f = v.flags[i], n = name(i);
      if (f.state === 'carried') return `${this.name(f.by!)} has ${n}`;
      if (f.state === 'dropped') return `${n[0].toUpperCase()}${n.slice(1)} is on the ground, home in ${Math.ceil(f.left ?? 0)} s`;
    }
    return '';
  }
  private rows({ v, myId }: State): Board {
    const hill = G.isHill(v.mode), flag = G.isFlag(v.mode), group = (label: string, list: K.PlayerView[], color?: string) => ({ label, color, rows: ranked(list, p => p.score, p => p.splats, p => -p.outs).map(p =>
      ({ id: p.id, name: this.name(p.id), style: p.style, team: p.team, color: colorOf(p), me: p.id === myId, away: !!(p.f & K.AWAY), nums: [...(hill ? [`${p.score}s`] : flag ? [p.score] : []), p.splats, p.outs] })) });
    return { points: hill ? 'Hill' : flag ? 'Flags' : null, splats: this.said.heads, groups: G.isTeams(v.mode) ? [G.RED, G.BLUE].map(t => group(`${G.TEAM_NAMES[t]} ${v.teams?.[t] ?? 0}`, v.players.filter(p => p.team === t), G.TEAM_COLORS[t])) : [group(G.MODE_NAMES[v.mode], v.players)] };
  }
  private ending({ v, myId, spectating, settings, title }: State, me: K.PlayerView | undefined): End {
    const won = v.won ?? [], teams = G.isTeams(v.mode);
    // Last One Standing is won by lasting, not splats, so whoever did comes first.
    const lasted = (p: K.PlayerView) => (!teams && G.isElimination(v.mode) && won.includes(this.name(p.id)) ? 1 : 0);
    const keys = [lasted, (p: K.PlayerView) => p.score, (p: K.PlayerView) => p.splats, (p: K.PlayerView) => -p.outs];
    const order = ranked(v.players, ...keys), mine = me && !spectating ? (teams ? G.TEAM_NAMES[me.team] : this.name(me.id)) : null;
    const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
    const points = (p: K.PlayerView) => (G.isHill(v.mode) ? `${p.score}s on the hill` : G.isFlag(v.mode) ? plural(p.score, 'flag') : this.said.count(p.splats));
    const winner = won.length === 1 ? (teams ? G.TEAM_NAMES.indexOf(won[0]) : -1) : -1;
    const color = won.length !== 1 ? '#3b4660' : teams ? G.TEAM_COLORS[winner] ?? '#3b4660' : colorOf(order.find(p => this.name(p.id) === won[0]));
    return {
      headline: verdict(won), color, tally: teams ? v.teams ?? [0, 0] : null,
      you: mine === null ? null : !won.includes(mine) ? 'lost' : won.length > 1 ? 'tied' : 'won',
      about: v.round?.result ? `Round ${v.round.number} · ${reasonFor(v.round.result, siteOf(v.map))}` : title ?? `${G.MODE_NAMES[v.mode]} · ${G.MAP_NAMES[v.map] ?? ''}${G.isNight(settings) ? ' by night' : ''}`,
      players: order.map(p => ({ id: p.id, name: this.name(p.id), team: p.team, color: colorOf(p), outfit: G.outfitOf(p.rank ?? 1), place: placeOf(order, p, ...keys), points: points(p), short: G.isHill(v.mode) ? `${p.score}s` : String(G.isFlag(v.mode) ? p.score : p.splats), me: p.id === myId, away: !!(p.f & K.AWAY) })),
    };
  }
  /** The hill's marker or a flag's, always in reach of the eye. */
  mark(i: number, on: boolean, x: number, y: number, edge: boolean, c: string, label: string) {
    const m = this.marks[i];
    show(m, on);
    if (!on) return;
    const tr = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if (this.lastMarks[i] !== tr) { this.lastMarks[i] = tr; m.style.transform = tr; }
    css(m, '--c', c); m.classList.toggle('edge', edge);
    text(m.lastElementChild as HTMLElement, label);
  }
  private used = new Set<number>();
  startTags() { this.used.clear(); }
  tag(p: K.PlayerView, x: number, y: number, faint: boolean, mate: boolean) {
    let t = this.tags.get(p.id);
    if (!t) { const node = el('span', ''); this.tagBox.append(node); this.tags.set(p.id, t = { el: node, key: '', hidden: false, faint: false, tx: NaN, ty: NaN }); }
    this.used.add(p.id);
    const nm = this.name(p.id), key = `${nm}|${p.team}|${p.color}|${mate}`;
    if (t.key !== key) { t.key = key; t.el.replaceChildren(...(p.team >= 0 ? [badge(p.team)] : []), nm); t.el.style.setProperty('--c', colorOf(p)); t.el.style.color = tint(colorOf(p)); t.el.className = mate ? 'mate' : ''; }
    if (t.hidden) { t.hidden = false; t.el.hidden = false; }
    if (t.faint !== faint) { t.faint = faint; t.el.style.opacity = faint ? '0.45' : '1'; }
    const tx = Math.round(x * 10), ty = Math.round(y * 10);
    if (tx !== t.tx || ty !== t.ty) { t.tx = tx; t.ty = ty; t.el.style.transform = `translate(${(tx / 10).toFixed(1)}px,${(ty / 10).toFixed(1)}px) translate(-50%,-100%)`; }
  }
  endTags() { for (const [id, t] of this.tags) if (!this.used.has(id) && !t.hidden) { t.hidden = true; t.el.hidden = true; } }
}
const dark = (c: string) => { const n = parseInt(c.slice(1), 16); return (n >> 16 & 255) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 < 165; };
/** Light enough to read on the dark panels. */
const tint = (c: string) => `color-mix(in srgb, ${c} 62%, #fff)`;
export const verdict = (won: string[]) => (won.length === 1 ? `${won[0]} wins!` : won.length ? 'It’s a tie!' : 'Nobody is left.');
