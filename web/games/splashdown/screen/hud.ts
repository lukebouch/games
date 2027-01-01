// What is written over the field. What moves or changes every frame is plain elements; the rest only draws when it has
// changed.
import { AmmoCells } from '../../../engine/screen/hud/ammo.ts';
import { Crosshair } from '../../../engine/screen/hud/crosshair.ts';
import { Feed, type Line } from '../../../engine/screen/hud/feed.ts';
import { Mask } from '../../../engine/screen/hud/mask.ts';
import { Note } from '../../../engine/screen/hud/note.ts';
import { scoreParts, type Board, type End, type Finisher } from '../../../engine/screen/hud/scores.ts';
import { Tags } from '../../../engine/screen/hud/tags.ts';
import { watchParts, type Watched } from '../../../engine/screen/hud/watcher.ts';
import { Names, whoParts, type Who } from '../../../engine/screen/hud/who.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import { el, show } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { Button, h, type ComponentChild } from '../../../kit/ui/parts.ts';
import type { Person } from '../../../shared/protocol.ts';
import { WATER } from '../arms/soakers.ts';
import type { Own, PlayerView, Splat, View } from '../fight/messages.ts';
import type { Gun, Item } from '../fight/numbers.ts';
import { Hotbar, type Slots } from './hotbar.ts';
import { boardOf, endOf, topScores, type Top } from './hud-scores.ts';
import { middleWords, type Looking } from './hud-words.ts';
import { badgeOf, colorOf } from './look.ts';
import { POSE, fighter } from './models.ts';

/**
 * How full a tank is, and how many more there are to spare, as `72% +2`. One with anything left in it is never at 0%.
 */
export function tank(ammo: number, holds: number, spare = 0) {
  const full = ammo > 0 ? Math.max(1, Math.round((ammo / holds) * 100)) : 0;
  return `${full}%${spare > 0 ? ` +${Math.ceil(spare / holds)}` : ''}`;
}

/** Something that runs down and fills up again, such as breath or fuel: `n` from 0 to 1, and `low` once it matters. */
export type Meter = { label: string; n: number; c: string; low?: boolean };
export type State = {
  map?: string;
  v: View;
  own: Own;
  now: number;
  myId: number;
  spectating: boolean;
  /** Seconds a match is played for, and whether its friends asked to be on one side. */
  total: number;
  together: boolean;
  infests: boolean;
  /** How far from the middle of the screen the next ball may go, in pixels. */
  gap: number;
  /** Crosshair offset from the middle of the screen, in pixels. */
  aim: { x: number; y: number };
  gun: Gun;
  item: Item;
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
  /** Whether they are something else by now, having gone out. */
  soul: boolean;
  /** What is being said on the radio. */
  radio: string | null;
};

/** How much of what is behind it water on the mask hides, 0 to 255. */
const SEE_THROUGH = 150;

/** Someone as they stand on the podium, drawn once. */
function portrait(e: HTMLCanvasElement | null, { color: c, team }: Finisher) {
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
const { Name } = whoParts('sd');
const { ScoreAt, Table, EndOf } = scoreParts('sd', portrait);

const drawTop = (m: Top) => [
  h(ScoreAt, { at: 'l', side: m.left }),
  h('b', { class: m.hurry ? 'hurry' : '' }, m.time),
  h(ScoreAt, { at: 'r', side: m.right }),
];
/** What else than somebody's water did it. */
type How = 'ring' | 'sea' | 'slow' | 'down' | 'up' | null;
/** What became of someone by themselves, and what someone did to another besides soaking them. */
const ALONE: Partial<Record<string, string>> = {
  ring: ' was caught outside the ring',
  sea: ' ran out of breath',
  slow: ' wasn’t dried off in time',
};
const DID: Partial<Record<string, string>> = { down: 'knocked down', up: 'dried off' };
const drawLine = ({ key, me, by, on, kind }: Line<How>) => {
  const how = () => {
    const alone = ALONE[kind ?? ''];
    if (alone) return alone;
    if (!on) return kind === 'down' ? ' knocked themselves down' : ' soaked themselves';
    return [` ${DID[kind ?? ''] ?? 'soaked'} `, h(Name, on)];
  };
  return h('p', { key, class: me ? 'me' : '' }, h(Name, by), how());
};
const drawMeter = (m: Meter) =>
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
  );
/** The button for turning into something else. */
const drawTurns = (turns: string, act: () => void) =>
  h(Button, {
    key: 't',
    label: turns,
    act,
    children: h(
      'small',
      null,
      turns,
      device() !== 'touch' && h('br', null),
      forDevice({ keys: 'Space', pad: 'A', touch: '' }),
    ),
  });

export class Hud {
  readonly root = el('div', 'sd-hud');
  readonly tags: Tags;
  /** Something of theirs to show with the final scores. */
  keep: (() => HTMLElement | null) | null = null;
  private readonly names: Names;
  private readonly signal: AbortSignal;
  private readonly myId: number;
  private readonly cross: Crosshair;
  private readonly ammo = new AmmoCells('sd-ammo');
  private readonly visor = new Mask('sd-splash', SEE_THROUGH);
  private readonly scope = el('div', 'sd-scope');
  private readonly loadout = el('div', 'sd-loadout', this.ammo.root);
  private readonly feed: Feed<How>;
  private readonly note: Note;
  private readonly panels: ReturnType<Hud['makePanels']>;
  private hotbar: Hotbar | null = null;
  private lastV: View | null = null;
  private lastOwn: Own | null = null;
  private lastKey = '';

  /** `turn` is told which way to change who is watched, or 0 to be something else. */
  constructor(
    stage: HTMLElement,
    signal: AbortSignal,
    people: () => readonly Person[],
    myId: number,
    turn: (by: 1 | -1 | 0) => void,
  ) {
    this.signal = signal;
    this.myId = myId;
    this.names = new Names(people);
    this.tags = new Tags('sd', id => this.name(id), colorOf);
    this.cross = new Crosshair('sd-cross', signal);
    const over = [this.scope, this.tags.root, this.visor.root, this.cross.root];
    for (const e of over) e.ariaHidden = 'true';
    stage.append(this.root);
    this.root.append(...over);
    this.panels = this.makePanels(turn);
    const { feed, note } = this.panels;
    this.feed = new Feed(lines => feed.show(lines));
    this.note = new Note(words => note.show(words));
  }
  /** In the order they are drawn over each other. */
  private makePanels(turn: (by: 1 | -1 | 0) => void) {
    const top = this.panel<Top>('sd-top', drawTop);
    const status = this.panel<string>('sd-status', s => s);
    const feed = this.panel<Line<How>[]>('sd-feed', lines => lines.map(drawLine));
    const radio = this.panel<string>('sd-radio', s => [h('i', null), h('span', { key: s }, s)]);
    const meters = this.panel<Meter[]>('sd-meters', list => list.map(drawMeter));
    this.root.append(this.loadout);
    const watched = watchParts('sd', turn);
    const made = {
      top,
      status,
      feed,
      radio,
      meters,
      big: this.panel<string>('sd-big', s => s),
      sub: this.panel<{ words: string; by?: Who }>('sd-sub', m => [m.words, m.by && h(Name, m.by)]),
      note: this.panel<string>('sd-note', s => s),
      board: this.panel<Board>('sd-board', m => h(Table, m)),
      ask: this.panel<string>('sd-ask', m => h('p', null, m)),
      watch: this.panel<Watched & { turns: string | null }>('sd-watch', m =>
        watched(m, m.turns && drawTurns(m.turns, () => turn(0))),
      ),
      end: this.panel<End>('sd-end hud-podium', m => h(EndOf, { m, more: this.memento() })),
    };
    status.root.role = radio.root.role = 'status';
    feed.root.ariaLive = 'off';
    return made;
  }
  private panel<D>(cls: string, draw: (data: D) => ComponentChild) {
    const m = mount<D>(this.root, this.signal, draw, { cls });
    m.root.hidden = true;
    return m;
  }
  private memento() {
    const { keep } = this;
    if (!keep) return null;
    const put = (e: HTMLElement | null) => {
      const it = e && keep();
      if (it && it.parentNode !== e) e.replaceChildren(it);
    };
    return h('div', { class: 'sd-memento', ref: put });
  }
  /** Puts up the bar of slots. */
  sorts(b: Hotbar) {
    this.hotbar = b;
    this.loadout.prepend(b.root);
  }
  /** What opens the scores when it is tapped. */
  get scores() {
    return this.panels.top.root;
  }

  // ---- who is who ----

  /** Robots' names come with the view. */
  know(v: View) {
    this.names.know(v.players);
  }
  name(id: number) {
    return this.names.of(id);
  }
  private who(v: View, id: number): Who {
    const p = v.players.find(q => q.id === id);
    return { name: this.name(id), team: badgeOf(p), color: colorOf(p) };
  }

  // ---- the names over their heads, as hud-page.ts puts them up ----

  startTags() {
    this.tags.start();
  }
  tag(p: PlayerView, x: number, y: number, faint: boolean, mate: boolean) {
    this.tags.put(p, x, y, faint, mate);
  }
  endTags() {
    this.tags.end();
  }

  // ---- what happens ----

  splat(v: View, s: Splat, now: number) {
    this.feed.add(
      {
        me: s.by === this.myId || s.on === this.myId,
        by: this.who(v, s.by),
        on: s.by === s.on ? null : this.who(v, s.on),
        kind: howOf(s),
      },
      now,
    );
  }
  clearFeed() {
    this.feed.clear();
  }
  hit(kind: 'out' | 'safe' | 'wet') {
    this.cross.mark(kind);
  }
  say(words: string, now: number, seconds?: number) {
    this.note.say(words, now, seconds);
  }
  /** Something is being said in passing. */
  get saying() {
    return this.note.saying;
  }
  /** A translucent splash of water on the mask. */
  mask(seed: number) {
    this.visor.splash(WATER, seed, this.root);
  }
  wipe() {
    this.visor.wipe();
  }

  // ---- every frame ----

  update(s: State) {
    this.feed.update(s.now);
    this.note.update(s.now);
    const mine = !s.spectating && s.alive && s.v.phase !== 'over';
    this.sights(s, mine);
    show(this.ammo.root, mine);
    if (mine) this.ammo.update(s, tank(s.ammo, s.hopper, s.spare), WATER, s.gun);
    this.hotbar?.update((mine && s.carried) || null);
    // The panels only need to refresh when the view, own state, or discrete state changes.
    const key = keyOf(s);
    if (s.v === this.lastV && s.own === this.lastOwn && key === this.lastKey) return;
    this.lastV = s.v;
    this.lastOwn = s.own;
    this.lastKey = key;
    this.refresh(s, mine);
  }
  private sights(s: State, mine: boolean) {
    // The crosshair stays with them whatever has their hands, and as whatever else they come back as.
    show(this.cross.root, mine || (s.soul && s.v.phase !== 'over'));
    this.cross.update(s.aim, s.gap);
    this.root.classList.toggle('idle', s.idle);
    show(this.scope, mine && s.scoped);
    this.scope.classList.toggle('wide', s.wide);
    this.root.classList.toggle('scoped', mine && s.scoped);
    this.root.classList.toggle('cam', s.cam);
  }
  private refresh(s: State, mine: boolean) {
    const { v } = s;
    const { panels } = this;
    const over = v.phase === 'over';
    const looking: Looking = {
      ...s,
      me: v.players.find(p => p.id === s.myId),
      name: id => this.name(id),
      who: id => this.who(v, id),
    };
    panels.top.show(topScores(looking));
    panels.status.show(s.status || null);
    panels.ask.show(askOf(s, mine));
    panels.meters.show(mine && s.meters.length ? s.meters : null);
    panels.radio.show((v.phase === 'play' && s.radio) || null);
    const { big, sub, by } = middleWords(looking);
    panels.big.show(big || null);
    panels.big.root.className = `sd-big ${v.phase}${moodOf(s)}`;
    panels.sub.show(sub ? { words: sub, by } : null);
    panels.watch.show(
      s.watch && { who: s.watch.id ? this.who(v, s.watch.id) : null, more: s.watch.more, turns: s.watch.turns },
    );
    panels.board.show(s.scores && !over ? boardOf(looking) : null);
    panels.end.show(over ? endOf(looking) : null);
  }
}

function howOf(s: Splat): How {
  if (s.ring) return 'ring';
  if (s.sea) return 'sea';
  if (s.slow) return 'slow';
  if (s.down) return 'down';
  return s.up ? 'up' : null;
}
/** Everything the panels show that isn't in the view or their own state. */
function keyOf(s: State) {
  const meters = s.meters.map(m => `${m.label}${m.n}${+!!m.low}`);
  const watch = s.watch ? `${s.watch.id},${+s.watch.more},${s.watch.turns},${device()}` : '';
  const flags = [s.alive, s.scores, s.lift, s.soul].map(Number);
  return [meters, s.gun, s.item, flags, s.ask, s.lesson, s.status, s.way, watch, s.radio].join('|');
}
/** What to tell them to press, the most pressing first. */
function askOf(s: State, mine: boolean) {
  if (s.ask && (mine || (s.soul && s.v.phase === 'play'))) return s.ask;
  if (!mine) return null;
  return s.lesson || (s.lift ? 'Elevator: jump to go up, crouch to go down' : null);
}
/** How the words in the middle look: waiting to come back, or a warning. */
function moodOf(s: State) {
  if (!s.alive && s.v.phase === 'play') return ' back';
  return (s.own.outside || s.own.felled) && s.alive ? ' warn' : '';
}
