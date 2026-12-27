// Puts a game on screen.
import { broadcast } from './broadcast.tsx';
import { el, text } from '../../kit/ui/dom.ts';
import { hear } from '../../kit/proximity.ts';
import { contain } from './contain.ts';
import type { ClientGame, GameScreen, Manifest, Option } from './game.ts';
import type { RoomView, Settings, Tune, Wire } from '../protocol.ts';
import type { Hearing } from './game.ts';
import { partOf } from './games.ts';
import { showLoading, trouble } from './load.ts';
import type { Marks } from './match.tsx';
import { covered } from './overlays.ts';
import { $ } from './page.ts';
import { replay, replaying } from './replay.ts';
import type { Session } from './session.ts';
import { benched } from './facts.ts';
import { reportError } from './report.ts';

const HOLD = 300;
const LINES = 6;
/** How many times in a row a piece of a game may fail before the game is given up on. */
const FAILS = 30;
export class Play {
  screen: GameScreen | null = null;
  /** The game's on screen, if its views travel in another shape: each is unpacked once, as the screen is handed it. */
  private wire: Wire | undefined;
  marks: Marks = new Map();
  /** What the game says goes after its name in the top bar. */
  place = '';
  private closing: AbortController | null = null;
  /** Where what the screen says goes: over the connection it was opened on, or the one it carried on over. */
  private out: (data: unknown) => void = () => {};
  /** The match it was opened for, and whether only to watch it. */
  private opened = { matches: -1, benched: false };
  /** Views that came before the game was ready for them. It may need them all, as each can carry events of its own. */
  private held: [view: unknown, own: unknown][] | null = [];
  private pieces = { view: contain(), tick: contain(), frame: contain() };
  private name = '';
  private s: Session;
  /** Runs when a game marks players. */
  private marked: () => void;
  private placed: () => void;
  private hear: (of: ((id: number) => Hearing) | null) => void;
  /** The settings the screen was given, kept up to date. */
  private settings: Settings = {};
  /** Where a game's own settings go, and how it opens them. */
  private options: { give: (name: string, list: readonly Option[], signal: AbortSignal) => void; open: () => void };
  constructor(
    s: Session,
    marked: () => void,
    placed: () => void,
    hear: (of: ((id: number) => Hearing) | null) => void,
    options: Play['options'],
  ) {
    this.s = s;
    this.marked = marked;
    this.placed = placed;
    this.hear = hear;
    this.options = options;
  }
  /** Whether a game is on screen, or on its way there. */
  get on() {
    return !!this.closing;
  }
  /** Whether what is on screen is a game that can carry on through a reconnect, rather than one loading or broken. */
  get lasting() {
    return !!this.closing && !!this.screen?.rejoined;
  }
  /** Whether there is a game to be played on screen yet. */
  get loading() {
    return !this.screen || !!this.screen.loading?.();
  }
  close() {
    if (this.closing) this.hear(null);
    this.closing?.abort();
    this.closing = null;
    this.screen = null;
    this.wire = undefined;
    this.held = [];
    this.marks = new Map();
    this.out = () => {};
    $('stage').replaceChildren();
    $('feed').replaceChildren();
    for (const id of ['clock', 'hint', 'banner']) text($(id), '');
    if (this.place) {
      this.place = '';
      this.placed();
    }
  }
  /** The room's settings, which the host may have changed partway through. */
  saw(room: RoomView) {
    const { screen, settings } = this;
    if (!this.closing || Object.entries(room.settings).every(([k, v]) => settings[k] === v)) return;
    Object.assign(settings, room.settings);
    if (screen?.settings) this.run('view', () => screen.settings!(settings));
  }
  feed(s: string) {
    if (replaying()) return;
    $('feed').prepend(el('p', '', s));
    while ($('feed').children.length > LINES) $('feed').lastChild!.remove();
  }
  banner(s: string) {
    text($('banner'), s);
  }
  seen(view: unknown, own: unknown) {
    const { screen, wire } = this;
    if (screen) this.run('view', () => screen.view(wire ? wire.unpack(view) : view, own));
    else if (this.closing && this.held && this.held.push([view, own]) > HOLD) this.held = null;
  }
  tick() {
    const { screen } = this;
    if (screen?.tick) this.run('tick', () => screen.tick!());
  }
  frame(now: number, dt: number, part: number) {
    const { screen } = this;
    if (screen?.frame) this.run('frame', () => screen.frame!(now, dt, part));
  }
  private run(piece: keyof Play['pieces'], what: () => void) {
    if (this.pieces[piece](what) < FAILS) return;
    const c = this.closing;
    this.close();
    this.marked();
    this.closing = c;
    this.held = null; // still on, or the next word of the room would open it again
    const e = el('div', 'loading', ...trouble(`${this.name} stopped working.`, () => this.s.reconnect()));
    e.role = 'status';
    $('stage').replaceChildren(e);
  }
  /**
   * Back in the same room on a new connection: the screen carries on, if it is on screen for the match that is on now
   * and knows how. False if it has to be opened afresh.
   */
  resume(room: RoomView): boolean {
    const { screen } = this;
    if (!this.lasting || this.opened.matches !== room.matches || this.opened.benched !== benched(room, this.s.id))
      return false;
    this.out = this.s.sender();
    this.banner('');
    this.run('view', () => screen!.rejoined!());
    return !!this.screen; // unless that broke it
  }
  open(g: Manifest) {
    this.close();
    const c = (this.closing = new AbortController());
    const it = partOf(g);
    const room = this.s.room!;
    this.out = this.s.sender();
    this.opened = { matches: room.matches, benched: benched(room, this.s.id) };
    const send = (data: unknown) => {
      if (!c.signal.aborted) this.out(data);
    };
    if (it.now) return this.show(g, it.now, c.signal, send);
    showLoading(
      $('stage'),
      g.info.name,
      it,
      () => this.closing === c,
      game => {
        // Too late to catch up from what was held, and old ones can't just be left out: some games' views say only what
        // has changed, and nothing here knows which. Coming back in gets everything afresh.
        if (!this.held) return this.s.reconnect();
        const early = this.held;
        $('stage').replaceChildren();
        this.show(g, game, c.signal, send);
        replay(early, ([v, o]) => this.seen(v, o));
      },
    );
  }
  private show(g: Manifest, game: ClientGame, signal: AbortSignal, send: (data: unknown) => void) {
    const { s } = this;
    const spectating = s.spectating || benched(s.room!, s.id);
    this.name = g.info.name;
    this.wire = game.wire;
    this.pieces = { view: contain(), tick: contain(), frame: contain() };
    try {
      this.screen = game.open({
        broadcast: s.isTv && spectating ? broadcast(g.info.id, signal) : undefined,
        stage: $('stage'),
        covered,
        myId: s.id,
        spectating,
        quick: s.quick,
        admin: !spectating && s.admin,
        settings: (this.settings = { ...s.room!.settings }),
        signal,
        players: () => s.room?.players ?? [],
        send: data => {
          if (!spectating) send(data);
        },
        clock: t => text($('clock'), t),
        hint: t => text($('hint'), t),
        place: t => {
          if (signal.aborted || t === this.place) return;
          this.place = t;
          this.placed();
        },
        banner: t => this.banner(t),
        feed: t => this.feed(t),
        marks: m => {
          this.marks = m;
          this.marked();
        },
        ...(!spectating && s.admin && { tune: (id: number, o: Tune) => s.send({ t: 'tune', id, o }) }),
        bench: (map, parts) => {
          if (!spectating && !signal.aborted) s.send({ t: 'bench', match: s.room!.matches, map, parts });
        },
        hearing: ears => {
          if (signal.aborted) return;
          this.hear(ears && (id => (s.room ? hear(s.room.roomSettings, ears.ear(), ears.mouth(id), ears.walls) : 1)));
        },
        options: list => this.options.give(g.info.name, list, signal),
        openOptions: () => {
          if (!signal.aborted) this.options.open();
        },
      });
    } catch (e) {
      console.error(e);
      reportError(`open ${g.info.id}`, e);
      $('stage').replaceChildren(
        el('div', 'loading', ...trouble(`${g.info.name} couldn’t start in this browser.`, null)),
      );
    }
  }
}
