// What is written over the field. What moves or changes every frame is plain elements; the rest only draws when it has
// changed.
import * as G from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import { maskSplash } from '../../../engine/splat.ts';
import { colorOf } from './look.ts';
import { POSE, fighter } from './models.ts';
import { WATER } from '../arms/soakers.ts';
import { NAME } from '../rules.ts';
import { Hotbar, type Slots } from './hotbar.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import { mmss } from '../../../kit/format.ts';
import { placeOf, ranked } from '../../../kit/match/standings.ts';
import { el, replay, show, text } from '../../../kit/ui/dom.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { Button, h, type ComponentChild } from '../../../kit/ui/parts.ts';
import type { Person } from '../../../shared/protocol.ts';

const css = (e: HTMLElement, k: string, v: string) => {
  if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v);
};
/** A team's badge, as on its clothes. */
const badge = (team: number) => el('i', `sd-badge t${team}`);
const Badge = ({ team }: { team: number }) => (team < 0 ? null : h('i', { class: `sd-badge t${team}` }));
/** Someone as they were written, so a line stays as it was when they change or go. */
type Who = { name: string; team: number; color: string };
const Who = ({ name, team, color }: Who) => h('b', { style: { color: tint(color) } }, h(Badge, { team }), name);

/**
 * How full a tank is, and how many more there are to spare, as `72% +2`. One with anything left in it is never at 0%.
 */
export const tank = (ammo: number, holds: number, spare = 0) =>
  `${ammo > 0 ? Math.max(1, Math.round((ammo / holds) * 100)) : 0}%${spare > 0 ? ` +${Math.ceil(spare / holds)}` : ''}`;

type Line = { key: number; me: boolean; by: Who; on: Who | null; ring: boolean; sea: boolean; x: number };
type Score = { score: number; team: number; color: string };
const Score = ({ cls, side: s }: { cls: string; side: Score | null }) =>
  s &&
  h(
    'span',
    {
      class: cls,
      style: { background: s.color, color: s.team < 0 ? (dark(s.color) ? '#fff' : '#20283a') : undefined },
      'aria-label': G.TEAM_NAMES[s.team],
    },
    h(Badge, { team: s.team }),
    s.team < 0 ? s.score : h('em', null, s.score),
  );
/** Something that runs down and fills up again, such as breath or fuel: `n` from 0 to 1, and `low` once it matters. */
export type Meter = { label: string; n: number; c: string; low?: boolean };
type Board = {
  groups: {
    label: string;
    color?: string;
    rows: (Who & { id: number; me: boolean; away: boolean; style?: string; nums: number[] })[];
  }[];
};
/** Both teams in one table, so that their columns line up. */
const Table = ({ groups }: Board) =>
  h(
    'table',
    null,
    groups.map((g, i) =>
      h(
        'tbody',
        { key: i },
        h(
          'tr',
          { class: 'head', style: { background: g.color } },
          h('th', null, g.label),
          ['Soaked', 'Out'].map(s => h('td', null, s)),
        ),
        g.rows.map(p =>
          h(
            'tr',
            { key: p.id, class: `${p.me ? 'me ' : ''}${p.away ? 'away' : ''}` },
            h(
              'th',
              null,
              p.team >= 0 ? h(Badge, { team: p.team }) : h('i', { class: 'dot', style: { background: p.color } }),
              p.name,
              p.style && h('small', null, p.style),
            ),
            p.nums.map(n => h('td', null, n)),
          ),
        ),
      ),
    ),
  );
export type State = {
  v: K.View;
  own: K.Own;
  now: number;
  myId: number;
  spectating: boolean;
  /** Seconds a match is played for, and whether its friends asked to be on one side. */
  total: number;
  together: boolean;
  /** How far from the middle of the screen the next ball may go, in pixels. */
  gap: number;
  /** Crosshair offset from the middle of the screen, in pixels. */
  aim: { x: number; y: number };
  gun: G.Gun;
  item: G.Item;
  scoped: boolean;
  /** The scope is the Soaker's, which shows more around it. */
  wide: boolean;
  /** What is in each slot, and what is left to refill the one in hand from. */
  carried: Slots | null;
  ammo: number;
  spare?: number;
  reload: number;
  /** What its tank holds and how many ticks a reload takes. */
  hopper: number;
  refill: number;
  meters: Meter[];
  alive: boolean;
  /** What there is to do here, and what a new player is to try next (lessons.ts). */
  ask: string | null;
  lesson: string | null;
  /** In an elevator. */
  lift: boolean;
  /** How the match is going, for the line at the top, and which way back inside the ring is. */
  status: string;
  way: string;
  /** Something other than a gun has their hands. */
  idle: boolean;
  scores: boolean;
  /** Out, and watching whoever did it. */
  cam: boolean;
  /**
   * Out for good: who they watch, or 0 for where they fell themselves, and whether there is anyone else to change to.
   */
  watch: { id: number; more: boolean; /** What Jump would turn them into. */ turns: string | null } | null;
  /** Whether they are something else by now, having gone out. */ soul: boolean;
  /** What is being said on the radio. */ radio: string | null;
};

/** Someone as they stand on the podium, drawn once. */
function portrait(e: HTMLCanvasElement | null, c: string, team: number) {
  const key = `${c}${team}`;
  const g = e?.getContext('2d');
  if (!e || !g || e.dataset.drawn === key) return;
  e.dataset.drawn = key;
  g.clearRect(0, 0, e.width, e.height);
  const s = new Sketch(g, e.width, e.height);
  s.look(1.3, 1.5, -2.6, 0, 0.95, 0, 34);
  fighter(s.rig.reset(), { ...POSE, c, team, pitch: -0.1 });
  s.paint();
}

/** Someone at the end, best first. `points` says how many they soaked, in words. */
type Finisher = {
  id: number;
  name: string;
  team: number;
  color: string;
  place: number;
  points: string;
  short: number;
  me: boolean;
  away: boolean;
};
type End = {
  headline: string;
  /** How it went for whoever is looking, unless they only watched. */
  you: 'won' | 'tied' | 'lost' | null;
  /** The winner's colour, which fills the screen. */
  color: string;
  /** Red's and blue's, with sides. */
  tally: [number, number] | null;
  players: Finisher[];
};
const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));
const Step = ({ p, rank }: { p: Finisher; rank: number }) =>
  h(
    'div',
    { class: `step s${rank}${p.me ? ' me' : ''}${p.away ? ' away' : ''}` },
    h('canvas', {
      width: 160,
      height: 200,
      'aria-hidden': 'true',
      ref: (e: HTMLCanvasElement | null) => portrait(e, p.color, p.team),
    }),
    h(
      'div',
      { style: { background: p.color, color: dark(p.color) ? '#fff' : '#20283a' } },
      h('b', null, ordinal(p.place)),
      h('span', null, h(Badge, { team: p.team }), p.name),
      h('small', null, p.points),
    ),
  );
/** The end of the match, over the whole screen: who won, the best three on a podium, and everyone else after them. */
const End = ({ m, keep }: { m: End; keep: (() => HTMLElement | null) | null }) => {
  const [first, second, third] = m.players;
  const rest = m.players.slice(3);
  return h(
    'section',
    { style: { '--w': m.color }, 'aria-label': 'Final scores' },
    h(
      'header',
      null,
      m.you && h('p', { class: `you ${m.you}` }, `You ${m.you}`),
      h('h2', null, m.headline),
      m.tally &&
        h(
          'p',
          { class: 'tally' },
          m.tally.map((n, t) => h('b', { key: t, style: { color: G.TEAM_COLORS[t] } }, n)),
        ),
      h('p', { class: 'about' }, NAME),
    ),
    h(
      'div',
      { class: 'steps' },
      second && h(Step, { p: second, rank: 2 }),
      first && h(Step, { p: first, rank: 1 }),
      third && h(Step, { p: third, rank: 3 }),
    ),
    keep &&
      h('div', {
        class: 'sd-memento',
        ref: (e: HTMLElement | null) => {
          const it = e && keep();
          if (it && it.parentNode !== e) e.replaceChildren(it);
        },
      }),
    rest.length > 0 &&
      h(
        'ol',
        null,
        rest.map(p =>
          h(
            'li',
            { key: p.id, class: `${p.me ? 'me ' : ''}${p.away ? 'away' : ''}`, style: { '--c': p.color } },
            h('i', null, p.place),
            h(Badge, { team: p.team }),
            p.name,
            h('b', null, p.short),
          ),
        ),
      ),
  );
};

export class Hud {
  readonly root = el('div', 'sd-hud');
  private cross = el('div', 'sd-cross', el('s', ''), el('s', ''), el('s', ''), el('s', ''), el('i', ''));
  private wide = 0;
  private cells = Array.from({ length: 20 }, () => el('i', ''));
  private count = el('span', '');
  private ammo = el('div', 'sd-ammo', el('div', '', ...this.cells), this.count);
  private scope = el('div', 'sd-scope');
  private tags = new Map<
    number,
    { el: HTMLElement; key: string; hidden: boolean; faint: boolean; tx: number; ty: number }
  >();
  private tagBox = el('div', 'sd-tags');
  private splash = document.createElement('canvas');
  private lines: Line[] = [];
  private feedDirty = true;
  private noteShown = false;
  private made = 0;
  private noteUntil = -9;
  private people: () => readonly Person[];
  private peopleRef: readonly Person[] | null = null;
  private peopleNames = new Map<number, string>();
  private lastV: K.View | null = null;
  private lastOwn: K.Own | null = null;
  private lastStateKey = '';
  private lastCross = '';
  private lastAmmoKey = '';

  /** Something of theirs to show with the final scores. */
  keep: (() => HTMLElement | null) | null = null;
  private hotbar: Hotbar | null = null;
  private readonly loadout: HTMLElement;
  /** Puts up the bar of slots. */
  sorts(b: Hotbar) {
    this.hotbar = b;
    this.loadout.prepend(b.root);
  }

  private signal: AbortSignal;
  private myId: number;
  /** In the order they are drawn over each other. */
  private top;
  private status;
  private feed;
  private meters;
  private radio;
  private big;
  private sub;
  private note;
  private board;
  private ask;
  private watch;
  private end;
  /** `turn` is told which way to change who is watched. */
  constructor(
    stage: HTMLElement,
    signal: AbortSignal,
    people: () => readonly Person[],
    myId: number,
    turn: (by: 1 | -1 | 0) => void,
  ) {
    this.people = people;
    this.myId = myId;
    this.signal = signal;
    this.splash.className = 'sd-splash';
    this.splash.hidden = true;
    for (const e of [this.scope, this.splash, this.cross, this.tagBox]) e.ariaHidden = 'true';
    stage.append(this.root);
    this.root.append(this.scope, this.tagBox, this.splash, this.cross);
    this.top = this.part<{ left: Score | null; right: Score | null; time: string; hurry: boolean }>('sd-top', m => [
      h(Score, { cls: 'l', side: m.left }),
      h('b', { class: m.hurry ? 'hurry' : '' }, m.time),
      h(Score, { cls: 'r', side: m.right }),
    ]);
    this.status = this.part<string>('sd-status', s => s);
    this.feed = this.part<Line[]>('sd-feed', lines =>
      lines.map(l =>
        h(
          'p',
          { key: l.key, class: l.me ? 'me' : '' },
          h(Who, l.by),
          l.ring
            ? ' was caught outside the ring'
            : l.sea
              ? ' ran out of breath'
              : l.on
                ? [' soaked ', h(Who, l.on)]
                : ' soaked themselves',
        ),
      ),
    );
    this.radio = this.part<string>('sd-radio', s => [h('i', null), h('span', { key: s }, s)]);
    this.meters = this.part<Meter[]>('sd-meters', l =>
      l.map(m =>
        h(
          'div',
          { key: m.label, class: m.low ? 'low' : '', style: { '--n': m.n, '--m': m.c } },
          h('span', null, m.label),
          h('i', {
            role: 'progressbar',
            'aria-label': m.label,
            'aria-valuemin': 0,
            'aria-valuemax': 100,
            'aria-valuenow': Math.round(m.n * 100),
          }),
        ),
      ),
    );
    this.loadout = el('div', 'sd-loadout', this.ammo);
    this.root.append(this.loadout);
    this.big = this.part<string>('sd-big', s => s);
    this.sub = this.part<{ words: string; by?: Who }>('sd-sub', m => [m.words, m.by && h(Who, m.by)]);
    this.note = this.part<string>('sd-note', s => s);
    this.board = this.part<Board>('sd-board', m => h(Table, m));
    this.ask = this.part<string>('sd-ask', m => h('p', null, m));
    this.watch = this.part<{ who: Who | null; more: boolean; how: string; turns: string | null }>(
      'sd-watch',
      ({ who, more, how, turns }) => [
        more && h(Button, { key: 'l', label: 'Watch the one before', act: () => turn(-1), children: '‹' }),
        h('p', { key: 'who' }, who ? ['Watching ', h(Who, who)] : 'You’re out', more && h('small', null, how)),
        more && h(Button, { key: 'r', label: 'Watch the next one', act: () => turn(1), children: '›' }),
        turns &&
          h(Button, {
            key: 't',
            label: turns,
            act: () => turn(0),
            children: h(
              'small',
              null,
              turns,
              device() !== 'touch' && h('br', null),
              forDevice({ keys: 'Space', pad: 'A', touch: '' }),
            ),
          }),
      ],
    );
    this.end = this.part<End>('sd-end', m => h(End, { m, keep: this.keep }));
    this.status.root.role = this.radio.root.role = 'status';
    this.feed.root.ariaLive = 'off';
    // A marker that has played, or was cut short by the crosshair hiding, must not play again when it shows.
    for (const t of ['animationend', 'animationcancel'])
      this.cross.addEventListener(t, () => this.cross.classList.remove('out', 'safe', 'wet'), { signal });
  }
  private part<D>(cls: string, draw: (data: D) => ComponentChild) {
    const m = mount<D>(this.root, this.signal, draw, { cls });
    m.root.hidden = true;
    return m;
  }
  /** What opens the scores when it is tapped. */
  get scores() {
    return this.top.root;
  }
  private robots = new Map<number, string>();
  private list: readonly K.PlayerView[] | null = null;
  /** Robots' names come with the view. */
  know(v: K.View) {
    if (this.list === v.players) return;
    this.list = v.players;
    for (const p of v.players) {
      if (p.bot) this.robots.set(p.id, p.bot);
    }
  }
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
  private who(v: K.View, id: number): Who {
    const p = v.players.find(q => q.id === id);
    return { name: this.name(id), team: p?.team ?? -1, color: colorOf(p) };
  }
  splat(v: K.View, s: K.Splat, now: number) {
    this.lines.push({
      key: this.made++,
      me: s.by === this.myId || s.on === this.myId,
      by: this.who(v, s.by),
      on: s.by === s.on ? null : this.who(v, s.on),
      ring: !!s.ring,
      sea: !!s.sea,
      x: now + 6,
    });
    if (this.lines.length > 5) this.lines.shift();
    this.feedDirty = true;
  }
  clearFeed() {
    this.lines = [];
    this.feedDirty = true;
  }
  /** `wet` is one hit of several, so it never cuts short the word that somebody is out. */
  hit(kind: 'out' | 'safe' | 'wet') {
    if (kind === 'wet' && this.cross.classList.contains('out')) return;
    this.cross.className = 'sd-cross';
    replay(this.cross, kind);
  }
  say(s: string, now: number, seconds = 1.6) {
    this.note.show(s);
    this.noteUntil = now + seconds;
    this.noteShown = true;
  }
  /** Something is being said in passing. */
  get saying() {
    return this.noteShown;
  }
  /** A translucent splash of water on the mask. */
  mask(seed: number) {
    const cv = this.splash;
    const W = 20;
    const H = Math.max(
      8,
      Math.min(20, Math.round((W * (this.root.clientHeight || 9)) / (this.root.clientWidth || 16))),
    );
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    const off = cv.hidden || cv.classList.contains('off') || cv.width !== W || cv.height !== H;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    // Another hit while the last is still on paints over it.
    const img = off ? g.createImageData(W, H) : g.getImageData(0, 0, W, H);
    const n = parseInt(WATER.slice(1), 16);
    const fill = maskSplash(seed, W, H);
    const shade = [0, 1, 0.64, 0];
    const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    for (let i = 0; i < W * H; i++) {
      const f = fill[i];
      if (!f) continue;
      for (let k = 0; k < 3; k++) img.data[i * 4 + k] = f === 3 ? rgb[k] + (255 - rgb[k]) * 0.9 : rgb[k] * shade[f];
      img.data[i * 4 + 3] = f !== 3 ? 150 : 255;
    }
    g.putImageData(img, 0, 0);
    cv.className = 'sd-splash';
    show(cv, true);
    void cv.offsetWidth;
    cv.classList.add('full');
  }
  wipe() {
    if (!this.splash.hidden) this.splash.classList.add('off');
  }

  update(s: State) {
    const { v, own, now } = s;
    while (this.lines.length && this.lines[0].x < now) {
      this.lines.shift();
      this.feedDirty = true;
    }
    if (this.feedDirty) {
      this.feedDirty = false;
      this.feed.show(this.lines);
    }
    if (this.noteShown && now > this.noteUntil) {
      this.noteShown = false;
      this.note.show(null);
    }
    // Your own per-frame elements.
    const mine = !s.spectating && s.alive && v.phase !== 'over';
    // It stays with them whatever has their hands, and as whatever else they come back as.
    show(this.cross, mine || (s.soul && v.phase !== 'over'));
    const tr = s.aim.x || s.aim.y ? `translate(${s.aim.x.toFixed(1)}px,${s.aim.y.toFixed(1)}px)` : '';
    if (tr !== this.lastCross) {
      this.lastCross = tr;
      this.cross.style.transform = tr;
    }
    const dWide = s.gap - this.wide;
    this.wide = Math.abs(dWide) < 0.05 ? s.gap : this.wide + dWide * 0.4;
    css(this.cross, '--g', `${Math.max(2, this.wide).toFixed(1)}px`);
    this.root.classList.toggle('idle', s.idle);
    show(this.ammo, mine);
    show(this.scope, mine && s.scoped);
    this.scope.classList.toggle('wide', s.wide);
    this.root.classList.toggle('scoped', mine && s.scoped);
    this.root.classList.toggle('cam', s.cam);
    const me = v.players.find(p => p.id === s.myId);
    if (mine) {
      const ak = `${s.gun}|${s.ammo}|${s.spare}|${s.reload}|${s.hopper}`;
      if (ak !== this.lastAmmoKey) {
        this.lastAmmoKey = ak;
        css(this.ammo, '--c', WATER);
        // A large tank uses the full row of cells.
        const k = Math.min(s.hopper, this.cells.length);
        const n = s.reload > 0 ? Math.floor((1 - s.reload / s.refill) * k) : Math.ceil((s.ammo / s.hopper) * k);
        this.cells.forEach((e, i) => {
          show(e, i < k);
          const on = i < n;
          if ((e.className === 'e') === on) e.className = on ? '' : 'e';
        });
        text(this.count, s.reload > 0 ? '…' : tank(s.ammo, s.hopper, s.spare));
        this.ammo.classList.toggle('low', s.ammo <= s.hopper / 5 || s.reload > 0);
      }
    }
    this.hotbar?.update((mine && s.carried) || null);
    // Preact panels only need to refresh when the view, own state, or discrete HUD state changes.
    const stateKey = `${s.meters.map(m => `${m.label}${m.n}${+!!m.low}`).join()}|${s.gun}|${s.item}|${+s.alive}|${+s.scores}|${+s.lift}|${s.ask ?? ''}|${s.lesson ?? ''}|${s.status}|${s.way}|${s.watch ? `${s.watch.id},${+s.watch.more},${s.watch.turns},${device()}` : ''}|${+s.soul}|${s.radio ?? ''}`;
    if (v === this.lastV && own === this.lastOwn && stateKey === this.lastStateKey) return;
    this.lastV = v;
    this.lastOwn = own;
    this.lastStateKey = stateKey;
    const teams = !!v.teams;
    // Scores, yours on the left.
    const mineFirst = me?.team === G.BLUE ? [G.BLUE, G.RED] : [G.RED, G.BLUE];
    const solo = teams ? [] : ranked(v.players, p => p.splats);
    const first = me ?? solo[0];
    const [left, right] = teams
      ? mineFirst.map((t): Score => ({ score: v.teams![t], team: t, color: G.TEAM_COLORS[t] }))
      : [first, solo.find(p => p !== first)].map((p): Score | null =>
          p ? { score: p.splats, team: -1, color: colorOf(p) } : null,
        );
    this.top.show({
      left,
      right,
      time: v.phase === 'ready' ? mmss(s.total) : v.phase === 'over' ? '0:00' : v.left === 0 ? 'OT' : mmss(v.left),
      hurry: v.phase === 'play' && v.left <= 30,
    });
    this.status.show(s.status || null);
    this.ask.show(
      (mine || (s.soul && v.phase === 'play')) && s.ask
        ? s.ask
        : mine && s.lesson
          ? s.lesson
          : mine && s.lift
            ? 'Elevator: jump to go up, crouch to go down'
            : null,
    );
    this.meters.show(mine && s.meters.length ? s.meters : null);
    this.radio.show((v.phase === 'play' && s.radio) || null);
    // The middle of the screen.
    let big = '';
    let sub: { words: string; by?: Who } = { words: '' };
    const gone = !s.spectating ? own.out : undefined;
    if (v.phase === 'ready') {
      big = String(Math.max(1, Math.ceil(v.left)));
      sub.words = me && teams ? `You’re on ${G.TEAM_NAMES[me.team]}` : 'One life: stay inside the ring';
      // The host chose one side for all of them, and there were too many.
      if (me && teams && s.together && v.players.some(p => !p.bot && p.team !== me.team))
        sub.words += '. Too many for one team, so you’re split in two';
    } else if (gone) {
      big = gone === 'late' ? 'Watching' : 'Out';
      sub =
        gone === 'late'
          ? { words: 'This match had begun. You’ll play in the next one' }
          : gone === 'ring'
            ? { words: 'Caught outside the ring' }
            : gone === 'sea'
              ? { words: 'You ran out of breath' }
              : gone === 'away'
                ? { words: 'You were away too long' }
                : own.by === s.myId
                  ? { words: 'Your own water!' }
                  : { words: 'Soaked by ', by: this.who(v, own.by!) };
    } else if (own.outside && s.alive) {
      big = `Get inside the ring! ${Math.max(1, Math.ceil(own.outside / 60))}`;
      sub.words = s.way;
    } else if (v.left > s.total - 0.9) big = 'Go!';
    // Whoever is something else by now has long since heard.
    if (s.soul && v.phase === 'play') {
      big = '';
      sub.words = '';
    }
    this.big.show(big || null);
    this.big.root.className = `sd-big ${v.phase}${!s.alive && v.phase === 'play' ? ' back' : own.outside && s.alive ? ' warn' : ''}`;
    this.sub.show(sub.words ? sub : null);
    this.watch.show(
      s.watch
        ? {
            who: s.watch.id ? this.who(v, s.watch.id) : null,
            more: s.watch.more,
            turns: s.watch.turns,
            how: forDevice({
              keys: 'A and D, or click, to change',
              pad: 'Left and right to change',
              touch: 'Tap the arrows to change',
            }),
          }
        : null,
    );
    this.board.show(s.scores && v.phase !== 'over' ? this.rows(s) : null);
    this.end.show(v.phase === 'over' ? this.ending(s, me) : null);
  }
  private rows({ v, myId }: State): Board {
    const group = (label: string, list: K.PlayerView[], color?: string) => ({
      label,
      color,
      rows: ranked(
        list,
        p => p.splats,
        p => -outs(p),
      ).map(p => ({
        id: p.id,
        name: this.name(p.id),
        style: p.style,
        team: p.team,
        color: colorOf(p),
        me: p.id === myId,
        away: !!(p.f & K.AWAY),
        nums: [p.splats, outs(p)],
      })),
    });
    return {
      groups: v.teams
        ? [G.RED, G.BLUE].map(t =>
            group(
              `${G.TEAM_NAMES[t]} ${v.teams![t]}`,
              v.players.filter(p => p.team === t),
              G.TEAM_COLORS[t],
            ),
          )
        : [group('Last One Standing', v.players)],
    };
  }
  private ending({ v, myId, spectating }: State, me: K.PlayerView | undefined): End {
    const won = v.won ?? [];
    const teams = !!v.teams;
    // On their own it is won by lasting, however many they soaked, so whoever did comes first.
    const lasted = (p: K.PlayerView) => (!teams && won.includes(this.name(p.id)) ? 1 : 0);
    const keys = [lasted, (p: K.PlayerView) => p.splats, (p: K.PlayerView) => -outs(p)];
    const order = ranked(v.players, ...keys);
    const mine = me && !spectating ? (teams ? G.TEAM_NAMES[me.team] : this.name(me.id)) : null;
    const winner = won.length === 1 ? (teams ? G.TEAM_NAMES.indexOf(won[0]) : -1) : -1;
    const color =
      won.length !== 1
        ? '#3b4660'
        : teams
          ? (G.TEAM_COLORS[winner] ?? '#3b4660')
          : colorOf(order.find(p => this.name(p.id) === won[0]));
    return {
      headline: verdict(won),
      color,
      tally: v.teams ?? null,
      you: mine === null ? null : !won.includes(mine) ? 'lost' : won.length > 1 ? 'tied' : 'won',
      players: order.map(p => ({
        id: p.id,
        name: this.name(p.id),
        team: p.team,
        color: colorOf(p),
        place: placeOf(order, p, ...keys),
        points: `${p.splats} soaked`,
        short: p.splats,
        me: p.id === myId,
        away: !!(p.f & K.AWAY),
      })),
    };
  }
  private used = new Set<number>();
  startTags() {
    this.used.clear();
  }
  tag(p: K.PlayerView, x: number, y: number, faint: boolean, mate: boolean) {
    let t = this.tags.get(p.id);
    if (!t) {
      const node = el('span', '');
      this.tagBox.append(node);
      this.tags.set(p.id, (t = { el: node, key: '', hidden: false, faint: false, tx: NaN, ty: NaN }));
    }
    this.used.add(p.id);
    const nm = this.name(p.id);
    const key = `${nm}|${p.team}|${p.color}|${mate}`;
    if (t.key !== key) {
      t.key = key;
      t.el.replaceChildren(...(p.team >= 0 ? [badge(p.team)] : []), nm);
      t.el.style.setProperty('--c', colorOf(p));
      t.el.style.color = tint(colorOf(p));
      t.el.className = mate ? 'mate' : '';
    }
    if (t.hidden) {
      t.hidden = false;
      t.el.hidden = false;
    }
    if (t.faint !== faint) {
      t.faint = faint;
      t.el.style.opacity = faint ? '0.45' : '1';
    }
    const tx = Math.round(x * 10);
    const ty = Math.round(y * 10);
    if (tx !== t.tx || ty !== t.ty) {
      t.tx = tx;
      t.ty = ty;
      t.el.style.transform = `translate(${(tx / 10).toFixed(1)}px,${(ty / 10).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  endTags() {
    for (const [id, t] of this.tags) {
      if (!this.used.has(id) && !t.hidden) {
        t.hidden = true;
        t.el.hidden = true;
      }
    }
  }
}
/** How many times they have been out. */
const outs = (p: K.PlayerView) => p.out ?? 0;
const dark = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 165;
};
/** Light enough to read on the dark panels. */
const tint = (c: string) => `color-mix(in srgb, ${c} 62%, #fff)`;
export const verdict = (won: string[]) =>
  won.length === 1 ? `${won[0]} wins!` : won.length ? 'It’s a tie!' : 'Nobody is left.';
