// The game on screen: a page of its own, in a frame that fills the stage, as it brings its own fonts, page parts and
// version of three.js. This starts it, feeds it the match, and passes on what its player does.
import page from './play/page.html?raw';
import { coverageOf, type People, type Seen } from './coverage.ts';
import { feed, opening } from './feed.ts';
import type { Ahead, Input, MapId, Own, Settings, View } from './rules.ts';
import { reportError } from '../../shared/client/report.ts';
import { gainOf, onVolume, volume } from '../../shared/client/volume.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

const CODE = import.meta.glob<string>('./play/code/*.js', { eager: true, import: 'default', query: '?url' });
const DATA = import.meta.glob<string>('./play/{light,tunes,fonts}/*', {
  eager: true,
  import: 'default',
  query: '?url',
});
/** In the order they build on each other. */
const ORDER = (
  'three.min sim maps bots wire mirror view lightdata lightmap pack weather folk mapart mapart2 mapart3 mapart4 ' +
  'music minimap main'
).split(' ');

const address = (path: string) => new URL(path, document.baseURI).href;
const code = (name: string) => address(CODE[`./play/code/${name}.js`]);
/** Where one of the game's own files is now, by the name it knows it by, such as light/mine.webp. */
const asset = (name: string) => address(DATA[`./play/${name}`] ?? name);
const bring = (url: string) => void fetch(url).catch(() => {});

/** Brings the next match's map closer. The game's code comes along with this part of the page. */
export function fetchAhead(ahead: Ahead | null) {
  if (ahead) for (const url of mapFiles(ahead.map)) bring(url);
}
const mapFiles = (map: MapId) => [`light/${map}.webp`, `light/${map}.json`, `tunes/${map}.mp3`].map(asset);

const html = () =>
  page
    .replace(/url\("(fonts\/[^"]+)"\)/g, (_, name: string) => `url("${asset(name)}")`)
    .replace('</head>', '<script>frameElement.begin(window)</script></head>')
    .replace('</body>', ORDER.map(name => `<script src="${code(name)}"></script>`).join('\n') + '</body>');

/** What play/code/main.js gives us. */
type Game = {
  begin(): void;
  enter(match: Mirror, info: { phase: string }): void;
  volumes(music: number, effects: number): void;
  say(text: string): void;
  prepare(map: MapId): void;
  readonly mode: string;
};
/** play/code/mirror.js */
type Mirror = {
  live: boolean;
  fresh: boolean;
  waiting: unknown[];
  /** The fighters as last heard of, by seat. */
  readonly P: ReadonlyMap<number, Seen>;
  update(m: object): void;
  go(tick: number): void;
};
type GameWindow = Window & {
  Mirror: (new (m: object, send: (packed: string) => void) => Mirror) & { seq: number };
  ASSETS: (name: string) => string;
  Online: object;
  TEAM: People[];
};

/** Keys that the page around the game listens for, and the game doesn't. */
const PAGE_KEYS = ['KeyM', 'KeyN', 'KeyJ', 'KeyL', 'Backquote'];
/** Milliseconds between saying that someone is still there. */
const STIR = 5000;
/** Milliseconds from when all of it is there until it should have started. */
const PATIENCE = 8000;
const TOUCH_ONLY = '(hover: none) and (pointer: coarse)';

export function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const { signal, stage } = ctx;
  /** It is played with a mouse and keys. Without them a robot fights, and they watch. */
  const handless = !ctx.spectating && matchMedia(TOUCH_ONLY).matches;
  const watching = ctx.spectating || handless;
  const card = mount<{ words: string; retry?: boolean }>(
    stage,
    signal,
    m => [h('p', null, m.words), m.retry && h(Button, { act: start, children: 'Try again' })],
    { cls: 'last-wizard-load' },
  );
  card.root.role = 'status';

  const feeder = feed();
  let frame: HTMLIFrameElement | null = null;
  let win: GameWindow | null = null;
  let game: Game | null = null;
  let match: Mirror | null = null;
  let latest: { view: View; own: Own } | null = null;
  let stirred = 0;

  const online = {
    get match() {
      return match;
    },
    ready: () => ctx.send({ a: 'ready' }),
    choose: (role: 'warrior' | 'hunter' | 'assassin') => ctx.send({ a: 'role', role }),
    vote() {},
    leave() {},
    named() {},
    nextIn: () => Infinity,
    attach(api: Game) {
      game = api;
      loud();
      enter();
    },
  };
  const loud = () => game?.volumes(volume('music') / 100, gainOf(volume('effects')) * 1.2);
  onVolume(loud, signal);

  function start() {
    card.show({ words: 'Summoning the wizards…' });
    frame?.remove();
    game = match = null;
    frame = el('iframe', 'last-wizard-frame') as HTMLIFrameElement;
    frame.title = 'Last Wizard Standing';
    frame.allow = 'autoplay; fullscreen';
    Object.assign(frame, { begin });
    const mine = frame;
    const late = () => {
      if (game || signal.aborted || frame !== mine) return;
      reportError('Last Wizard Standing load', new Error('The game did not start'));
      card.show({
        words: 'The game didn’t load. Check your connection, and that your browser can draw 3D.',
        retry: true,
      });
    };
    frame.addEventListener('load', () => void setTimeout(late, PATIENCE));
    frame.srcdoc = html();
    stage.append(frame);
  }
  /** The frame calls this before any of the game's own code. */
  function begin(w: GameWindow) {
    win = w;
    w.ASSETS = asset;
    w.Online = online;
    w.addEventListener('error', e => reportError('Last Wizard Standing', e.error ?? e.message));
    w.addEventListener('keydown', e => {
      stir();
      if (PAGE_KEYS.includes(e.code) && !e.repeat)
        dispatchEvent(new KeyboardEvent('keydown', { code: e.code, key: e.key, bubbles: true, cancelable: true }));
    });
    for (const kind of ['pointerdown', 'pointermove', 'wheel']) w.addEventListener(kind, stir, { passive: true });
    w.addEventListener('blur', e => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      setTimeout(() => keep(w));
    });
  }
  /**
   * The page takes the focus off whatever has it each time it shows the game, such as after a dropped connection. The
   * game pauses when it loses the keys, so it is only told if something else really has them.
   */
  function keep(w: GameWindow) {
    if (w !== win || signal.aborted || w.document.hasFocus()) return;
    const free = document.hasFocus() && document.activeElement === document.body;
    if (free && !document.querySelector('dialog:modal')) w.focus();
    else w.dispatchEvent(new Event('blur'));
  }
  /** The page lets go of anyone who does nothing for long, and doesn't hear what is done in a frame. */
  function stir() {
    if (performance.now() - stirred < STIR) return;
    stirred = performance.now();
    dispatchEvent(new Event('wheel'));
  }

  function send(packed: string) {
    const [, seq, keys, yaw, pitch, seen] = JSON.parse(packed) as [string, number, number, number, number, number];
    ctx.send({ a: 'run', seq, keys, yaw, pitch, seen });
  }
  /** Into the match, once there are both a game and a view. */
  function enter() {
    if (!game || !win || !latest || match || signal.aborted) return;
    const { view, own } = latest;
    win.Mirror.seq = 0;
    const info = opening(view, own, watching);
    match = new win.Mirror(info, send);
    feeder.from(view);
    win.document.body.classList.add('room');
    game.enter(match, info);
    game.begin();
    if (handless) ctx.send({ a: 'rest' });
    card.show(null);
    frame!.classList.add('on');
    if (!document.querySelector('dialog:modal')) win.focus();
  }

  start();
  return {
    view(view, own) {
      latest = { view, own };
      if (!match) return enter();
      match.update(feeder.next(view, own, watching));
      ctx.broadcast?.(coverageOf(view, [...match.P.values()], win!.TEAM));
      if (view.phase !== 'opening' && !match.live) {
        match.go(view.tick);
        if (game!.mode === 'play' || game!.mode === 'watch') game!.say('Fight!');
      }
      ctx.hint(
        handless && view.phase === 'play'
          ? 'This game needs a mouse and keyboard, so a robot is fighting for you.'
          : '',
      );
    },
    /** The server counts our controls from the start again. */
    rejoined() {
      if (!match || !win) return;
      win.Mirror.seq = 0;
      match.waiting = [];
      match.fresh = true;
      if (handless) ctx.send({ a: 'rest' });
      else if (match.live || game!.mode !== 'intro') online.ready();
    },
    frame() {
      // How much of its top is under the page's bar.
      const top = `${ctx.covered(stage).top}px`;
      const style = win?.document.documentElement?.style;
      if (style && style.getPropertyValue('--over-top') !== top) style.setProperty('--over-top', top);
    },
    loading: () => !match,
  };
}
