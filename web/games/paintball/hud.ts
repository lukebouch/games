// What is written over the field. What moves or changes every frame is plain elements; the rest only draws when it has
// changed.
import { AmmoCells } from '../../engine/screen/hud/ammo.ts';
import { Crosshair } from '../../engine/screen/hud/crosshair.ts';
import { Feed, type Line } from '../../engine/screen/hud/feed.ts';
import { Mask } from '../../engine/screen/hud/mask.ts';
import { Note } from '../../engine/screen/hud/note.ts';
import { scoreParts, type Board, type End, type Finisher } from '../../engine/screen/hud/scores.ts';
import { setVar } from '../../engine/screen/hud/style.ts';
import { Tags } from '../../engine/screen/hud/tags.ts';
import { watchParts, type Watched } from '../../engine/screen/hud/watcher.ts';
import { Names, whoParts, type Who } from '../../engine/screen/hud/who.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { device } from '../../kit/input/device.ts';
import { el, show, text } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { h, type ComponentChild } from '../../kit/ui/parts.ts';
import type { Person } from '../../shared/protocol.ts';
import { Guns } from './guns-menu.ts';
import { drawBar, slotsOf, type Bar } from './hud-bar.ts';
import { captureScene } from './capture-scene.ts';
import { Recap, recapOf } from './hud-rounds.ts';
import { boardOf, endOf, topScores, type Top } from './hud-scores.ts';
import { middleWords, statusLine, type Looking } from './hud-words.ts';
import { colorOf } from './look.ts';
import { POSE, fighter } from './models.ts';
import { EXPLORE, GUNS, rankStart, type Gun, type HotbarSlot, type Item, type Settings } from './rules.ts';
import type { Own, PlayerView, Splat, View } from './protocol.ts';

export { ROLE, drawGun } from './guns-menu.ts';

export type State = {
  v: View;
  own: Own;
  now: number;
  myId: number;
  spectating: boolean;
  /** How far from the middle of the screen the next ball may go, in pixels. */
  gap: number;
  /** Where that is from the middle, in pixels, or null if it can't be seen. */
  aim: { x: number; y: number } | null;
  gun: Gun;
  item: HotbarSlot;
  scoped: boolean;
  /** The scope is the Rifle's, which shows more around it. */
  wide: boolean;
  /** Extra drop in pixels per 100 yards for a level sniper shot. */
  yardStep: number;
  /** Looking through the binoculars. */
  thermal: boolean;
  /** How warm it is just past each side of the binoculars' view, left then right, from 0 to 1. */
  heat: readonly [number, number] | null;
  /** Whether a light of theirs is on, or null by day. */
  light: boolean | null;
  /** Their bucket is full. */
  bucket: boolean;
  ammo: number;
  reload: number;
  alive: boolean;
  /** What their hopper holds and how many ticks a reload takes. */
  hopper: number;
  refill: number;
  /** Who is being watched, by a spectator. 0 is the whole field. */
  watching: number;
  auto: boolean;
  scores: boolean;
  /** In a base. */
  safe: boolean;
  /** In an elevator. */
  lift: boolean;
  coaster: string | null;
  /** Out, and watching whoever did it. */
  cam: boolean;
  /**
   * Out for good: who they watch, or 0 for where they fell themselves, and whether there is anyone else to change to.
   */
  watch: { id: number; more: boolean } | null;
  /** How to change guns, while there is a choice and the cards aren't up. */
  change: string | null;
  /** Their gun lies where they put it down, and what to tell them about getting it back. */
  bare: string | null;
  /** What a new player is to try next (lessons.ts). */
  lesson: string | null;
  /** The gun chosen so far, while there is a choice, and whether 1 to 5 take them. */
  pick: { on: Gun; keys: boolean; /** Their colour, which the guns are painted in. */ c: string } | null;
  settings: Settings;
};

/** One outfit, worn in their colour, on a canvas that is only drawn again when that changes. */
function portrait(e: HTMLCanvasElement | null, { outfit = 0, color: c, team }: Finisher) {
  const key = `${outfit}${c}${team}`;
  const g = e?.getContext('2d');
  if (!e || !g || e.dataset.drawn === key) return;
  e.dataset.drawn = key;
  g.clearRect(0, 0, e.width, e.height);
  const s = new Sketch(g, e.width, e.height);
  s.sticker(4).look(1.3, 1.5, -2.6, 0, 0.95, 0, 34);
  fighter(s.rig.reset(), { ...POSE, c, team, outfit, pitch: -0.1 });
  s.paint();
}
const { Name } = whoParts('pb');
const { ScoreAt, Table, EndOf } = scoreParts('pb', portrait);

const drawTop = (m: Top) => {
  const hurry = m.extra ? 'hurry extra' : m.hurry ? 'hurry' : '';
  return [
    h(ScoreAt, { at: 'l', side: m.left }),
    h('b', { class: hurry }, m.time),
    h(ScoreAt, { at: 'r', side: m.right }),
  ];
};
/** Whether the ring did it, or a brush, and that from behind. */
type How = { ring: boolean; brush: boolean; behind: boolean };
const drawLine = ({ key, me, by, on, kind }: Line<How>) => {
  const did = kind.brush ? ' brushed ' : ' splatted ';
  const others = on ? [did, h(Name, on), kind.behind && ' from behind. Painted!'] : ' splatted themselves';
  return h('p', { key, class: me ? 'me' : '' }, h(Name, by), kind.ring ? ' was caught outside the ring' : others);
};

/** What is tapped or clicked. */
type Acts = {
  choose: (g: Gun) => void;
  /** Told which item, or the light, was tapped in the bar. */
  use: (i: Item | 'light') => void;
  /** Told which way to change who is watched. */
  turn: (by: 1 | -1) => void;
};

export class Hud {
  readonly root = el('div', 'pb-hud');
  readonly tags: Tags;
  private readonly names: Names;
  private readonly signal: AbortSignal;
  private readonly myId: number;
  private readonly cross: Crosshair;
  private readonly ammo = new AmmoCells('pb-ammo');
  private readonly visor = new Mask('pb-splash');
  private readonly yards = [100, 200, 300, 400, 500].map(d => {
    const label = el('b', '', d + ' yd');
    return { label, line: el('span', 'pb-yard', label) };
  });
  private readonly scope = el('div', 'pb-scope', ...this.yards.map(y => y.line));
  /** The dark around the two views, and the warmth just past each side, shown inside their rims. */
  private readonly lenses = el('div', 'pb-lenses', el('b', ''), el('i', ''));
  /** The hill's marker, or one for each flag, and where each was put last. */
  private readonly marks = [0, 1].map(() => el('div', 'pb-mark', el('i', ''), el('span', '')));
  private readonly marked = ['', ''];
  private readonly feed: Feed<How>;
  private readonly note: Note;
  private readonly panels: ReturnType<Hud['makePanels']>;
  private lastV: View | null = null;
  private lastOwn: Own | null = null;
  private lastKey = '';

  constructor(stage: HTMLElement, signal: AbortSignal, people: () => readonly Person[], myId: number, acts: Acts) {
    this.signal = signal;
    this.myId = myId;
    this.names = new Names(people);
    this.tags = new Tags('pb', id => this.name(id), colorOf);
    this.cross = new Crosshair('pb-cross', signal);
    const over = [this.scope, this.lenses, this.tags.root, ...this.marks, this.visor.root, this.cross.root];
    for (const e of over) e.ariaHidden = 'true';
    stage.append(this.root);
    this.root.append(...over);
    this.panels = this.makePanels(acts);
    const { feed, note } = this.panels;
    this.feed = new Feed(lines => feed.show(lines));
    this.note = new Note(words => note.show(words));
  }
  /** In the order they are drawn over each other. */
  private makePanels({ choose, use, turn }: Acts) {
    const top = this.panel<Top>('pb-top', drawTop);
    const status = this.panel<string>('pb-status', s => s);
    const feed = this.panel<Line<How>[]>('pb-feed', lines => lines.map(drawLine));
    const bar = this.panel<Bar>('pb-bar', drawBar(use));
    this.root.append(el('div', 'pb-loadout', bar.root, this.ammo.root));
    const watched = watchParts('pb', turn);
    const made = {
      top,
      status,
      feed,
      bar,
      big: this.panel<string>('pb-big', s => s),
      sub: this.panel<{ words: string; by?: Who }>('pb-sub', m => [m.words, m.by && h(Name, m.by)]),
      picks: this.panel<NonNullable<State['pick']>>('pb-pick', ({ on, keys, c }) => [
        keys && h('p', null, `Click one or press 1 to ${GUNS.length} · Space keeps it`),
        h(Guns, { on, c, choose, keys }),
      ]),
      note: this.panel<string>('pb-note', s => s),
      board: this.panel<Board>('pb-board', m => h(Table, m)),
      ask: this.panel<string>('pb-ask', m => h('p', null, m)),
      watch: this.panel<Watched>('pb-watch', m => watched(m)),
      recap: this.panel<Recap>('pb-recap', m => h(Recap, m)),
      end: this.panel<End>('pb-end hud-podium', m => h(EndOf, { m })),
    };
    status.root.role = made.recap.root.role = 'status';
    feed.root.ariaLive = 'off';
    return made;
  }
  private panel<D>(cls: string, draw: (data: D) => ComponentChild) {
    const m = mount<D>(this.root, this.signal, draw, { cls });
    m.root.hidden = true;
    return m;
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
    return { name: this.name(id), team: p?.team ?? -1, color: colorOf(p) };
  }

  // ---- what happens ----

  splat(v: View, s: Splat, now: number) {
    this.feed.add(
      {
        me: s.by === this.myId || s.on === this.myId,
        by: this.who(v, s.by),
        on: s.by === s.on ? null : this.who(v, s.on),
        kind: { ring: !!s.ring, brush: !!s.brush, behind: !!s.behind },
      },
      now,
    );
  }
  clearFeed() {
    this.feed.clear();
  }
  hit(kind: 'out' | 'safe') {
    this.cross.mark(kind);
  }
  say(words: string, now: number, seconds?: number) {
    this.note.say(words, now, seconds);
  }
  /** Something is being said in passing. */
  get saying() {
    return this.note.saying;
  }
  /** Paint all over your mask. */
  mask(c: string, seed: number) {
    this.visor.splash(c, seed, this.root);
  }
  wipe() {
    this.visor.wipe();
  }

  // ---- every frame ----

  update(s: State) {
    this.feed.update(s.now);
    this.note.update(s.now);
    const mine = !s.spectating && s.alive && s.v.phase !== 'over';
    const me = s.v.players.find(p => p.id === s.myId);
    this.sights(s, mine);
    show(this.ammo.root, mine && !s.bare);
    if (mine) this.ammo.update(s, `${s.ammo}`, colorOf(me), s.gun);
    // The panels only need to refresh when the view, own state, or discrete state changes.
    const key = keyOf(s);
    if (s.v === this.lastV && s.own === this.lastOwn && key === this.lastKey) return;
    this.lastV = s.v;
    this.lastOwn = s.own;
    this.lastKey = key;
    this.refresh(s, mine, me);
  }
  private sights(s: State, mine: boolean) {
    show(this.cross.root, mine && !s.thermal && !!s.aim);
    this.cross.update(s.aim, s.gap);
    // Through the scope, its own lines are enough while the aim is true.
    this.cross.root.classList.toggle('true', this.cross.tight);
    show(this.lenses, mine && s.thermal);
    if (s.heat) {
      setVar(this.lenses, '--hl', s.heat[0].toFixed(2));
      setVar(this.lenses, '--hr', s.heat[1].toFixed(2));
    }
    show(this.scope, mine && s.scoped);
    this.scope.classList.toggle('wide', s.wide);
    if (mine && s.scoped && !s.wide) {
      // Alternate sides and thin the labels when the lines are close together.
      this.yards.forEach(({ line, label }, i) => {
        const y = (i + 1) * s.yardStep;
        setVar(line, '--drop', y.toFixed(2) + 'px');
        show(line, s.yardStep >= 2 || i % 2 === 1);
        show(label, s.yardStep >= 7 || (s.yardStep >= 4 ? i === 1 || i === 4 : i === 3));
      });
    }
    this.root.classList.toggle('scoped', mine && s.scoped);
    this.root.classList.toggle('cam', s.cam);
  }
  private refresh(s: State, mine: boolean, me: PlayerView | undefined) {
    const { v, own } = s;
    const { panels } = this;
    const over = v.phase === 'over';
    const explore = v.mode === EXPLORE;
    const looking: Looking = {
      v,
      own,
      myId: s.myId,
      spectating: s.spectating,
      alive: s.alive,
      safe: s.safe,
      settings: s.settings,
      me,
      name: id => this.name(id),
      who: id => this.who(v, id),
    };
    this.root.classList.toggle('capture-scene', !!captureScene(v));
    panels.recap.show(recapOf(v, s.spectating ? undefined : me?.team));
    panels.top.show(explore ? null : topScores(looking));
    panels.status.show(statusLine(looking) || null);
    panels.ask.show(mine ? askOf(s) : null);
    const rank = own.rank ?? { n: 1, points: 0 };
    panels.bar.show(
      mine
        ? {
            color: colorOf(me),
            ammo: s.ammo,
            reloading: s.reload > 0,
            hopper: s.hopper,
            slots: slotsOf(own.kit ?? { grenades: 0, sentries: 0 }, s.gun, s.light !== null),
            selected: s.item,
            bucket: { brush: s.settings.melee === 1, full: s.bucket, key: device() === 'pad' ? 'RS' : 'X' },
            light: s.light,
            rank: explore ? null : { n: rank.n, points: rank.points - rankStart(rank.n) },
          }
        : null,
    );
    const { big, sub, by } = middleWords(looking);
    panels.big.show(big || null);
    panels.big.root.className = `pb-big ${v.phase}${moodOf(s)}`;
    panels.sub.show(sub ? { words: sub, by } : null);
    panels.picks.show(!s.spectating && !over ? s.pick : null);
    panels.watch.show(s.watch && { who: s.watch.id ? this.who(v, s.watch.id) : null, more: s.watch.more });
    panels.board.show(!explore && s.scores && !over ? boardOf(looking) : null);
    panels.end.show(!explore && over ? endOf(looking) : null);
  }
  /** The hill's marker or a flag's, always in reach of the eye: `edge` is that it was brought back onto the screen, `alarm` that it is being lost. */
  mark(i: number, at: { x: number; y: number; edge: boolean; c: string; label: string; alarm: boolean } | null) {
    const m = this.marks[i];
    show(m, !!at);
    if (!at) return;
    const moved = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
    if (this.marked[i] !== moved) {
      this.marked[i] = moved;
      m.style.transform = moved;
    }
    setVar(m, '--c', at.c);
    m.classList.toggle('edge', at.edge);
    m.classList.toggle('alarm', at.alarm);
    text(m.lastElementChild as HTMLElement, at.label);
  }
}

/** Everything the panels show that isn't in the view or their own state. */
function keyOf(s: State) {
  const watch = s.watch ? `${s.watch.id},${+s.watch.more},${device()}` : '';
  const pick = s.pick ? `${s.pick.on},${+s.pick.keys},${s.pick.c}` : '';
  const flags = [s.alive, s.bucket, device() === 'pad', s.scores, s.safe, s.lift, s.auto].map(Number);
  return [
    s.gun,
    s.item,
    s.ammo,
    s.reload > 0,
    flags,
    s.coaster,
    s.light,
    s.change,
    s.bare,
    s.lesson,
    s.watching,
    watch,
    pick,
  ].join('|');
}
/** What to tell them to press, the most pressing first. */
const askOf = (s: State) =>
  s.coaster || s.bare || s.lesson || s.change || (s.lift ? 'Elevator: jump to go up, crouch to go down' : null);
/** How the words in the middle look: waiting to come back, or a warning. */
function moodOf(s: State) {
  if (!s.alive && s.v.phase === 'play') return ' back';
  return s.own.outside && s.alive ? ' warn' : '';
}
