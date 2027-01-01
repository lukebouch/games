// The island itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import './sound/recordings.ts';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import * as rules from './rules.ts';
import { getReady } from './ahead.ts';
import { Piece, Rope } from './hud/ink.ts';
import { LEARNING, RACE, RULE, flown } from './hud/lesson.ts';
import { tutorial } from './tutorial/tutorial.ts';
import { wire } from './wire.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, Intro, h } from '../../kit/ui/parts.ts';

type Flight = typeof import('./flight.ts');
const flight = part('games/hung-out-to-dry/flight.ts', (): Promise<Flight> => import('./flight.ts'));
flight.prefetch(); // this game has been picked, so it will be wanted soon

type Card = {
  words: string;
  /** How many pieces hang on the line: one for each part of it that is ready. */
  hung: number;
  /** Whether it says how to play. */
  rule: boolean;
  /** There is a button to try again. */
  retry?: boolean;
};
const PIECES = 8;
/** The line hangs from one edge of the screen to the other, however wide. */
const LINE = 'M-1200-737Q200 831 1600-737';
function hung(kind: number) {
  const x = 53 + kind * 42;
  const y = 47 - (x - 200) ** 2 / 2500;
  return h(
    'g',
    { key: kind, transform: `translate(${x} ${y.toFixed(1)})` },
    h('g', { class: 'hd-hung' }, h(Piece, { kind, seed: 0 })),
  );
}
/** What is shown until the game is up. */
function loadingCard({ stage, signal, spectating, settings }: Context<rules.Settings, rules.Input>, again: () => void) {
  const lesson = settings.mode === rules.RALLY ? RACE : RULE;
  const card = mount<Card>(
    stage,
    signal,
    ({ words, hung: many, rule, retry }) => [
      // Where it stays until the start (hud/hud.ts), so that there is time to read it.
      rule && Intro({ name: lesson.name, tip: spectating ? '' : lesson.tip }),
      h(
        'svg',
        { viewBox: '0 0 400 84', 'aria-hidden': 'true' },
        h(Rope, { d: LINE }),
        Array.from({ length: many }, (_, i) => hung(i)),
      ),
      h('p', null, words),
      retry && h(Button, { cls: 'go', act: again, children: 'Try again' }),
    ],
    { cls: 'hd-load' },
  );
  card.root.role = 'status';
  return card;
}
/** Why it couldn't be fetched, and why it couldn't start once it was. */
const notLoaded = (e: unknown): Card =>
  e instanceof Outdated
    ? { words: 'The game didn’t load. Reload the page to try again.', hung: 0, rule: false }
    : { words: 'The game didn’t load. Check your connection.', hung: 0, rule: false, retry: true };
function notStarted(): Card {
  const able = !!document.createElement('canvas').getContext('webgl2');
  const words = able
    ? 'The game didn’t start. Reload the page to try again.'
    : 'This game needs WebGL 2, which your browser has turned off or doesn’t have. ' +
      'Try turning on hardware acceleration, or another browser.';
  return { words, hung: 0, rule: false };
}
function failed(what: 'load' | 'start', e: unknown) {
  console.error(e);
  reportError(`Hung Out to Dry ${what}`, e);
}
/** What comes from the server before there is a screen to show it. */
class Waiting {
  private views: [rules.View, rules.Own][] = [];
  add(view: rules.View, own: rules.Own) {
    this.views.push([view, own]);
    if (this.views.length <= 600) return;
    // Only the newest matter, but what is falling is only sent when it changes.
    const old = this.views.splice(0, 300);
    const loose = old.findLast(([v]) => v.loose)?.[0].loose;
    const [first] = this.views;
    if (loose) first[0] = { ...first[0], loose: first[0].loose ?? loose };
  }
  clear() {
    this.views = [];
  }
  show(screen: Screen<rules.View, rules.Own>) {
    replay(this.views, ([view, own]) => screen.view(view, own));
    this.clear();
  }
}

function open(ctx: Context<rules.Settings, rules.Input>): Screen<rules.View, rules.Own> {
  const card = loadingCard(ctx, () => void start());
  const waiting = new Waiting();
  let screen: Screen<rules.View, rules.Own> | null = null;
  let gone = false;
  ctx.signal.addEventListener('abort', () => {
    gone = true;
    waiting.clear();
  });
  /** `part` is how much of it is ready, from 0 to 1. */
  const show = (words: string | null, part = 0) => {
    const rule = ctx.settings.mode === rules.RALLY || ctx.spectating || flown.get() < LEARNING;
    card.show(words === null ? null : { words, hung: Math.floor(part * PIECES), rule });
  };
  async function start() {
    show('Warming the engines…');
    let it: Flight;
    try {
      it = await flight();
    } catch (e) {
      failed('load', e);
      if (!gone) card.show(notLoaded(e));
      return;
    }
    if (gone) return;
    try {
      const ready = await it.flight(ctx, show);
      if (gone || !ready) return;
      waiting.show(ready);
      screen = ready;
    } catch (e) {
      failed('start', e);
      if (!gone) card.show(notStarted());
    }
  }
  void start();
  return {
    view(view, own) {
      if (screen) return screen.view(view, own);
      waiting.add(view, own);
    },
    tick() {
      screen?.tick?.();
    },
    // Before the island is up there is nothing to keep: what was waiting is stale, and the next view is whole.
    rejoined() {
      if (screen) screen.rejoined?.();
      else waiting.clear();
    },
    frame(now, dt, part) {
      screen?.frame?.(now, dt, part);
    },
  };
}

export const hungOutToDry = rules.GAME.client({
  art,
  // The lobby shows how to play from when the game is chosen, and again whenever its settings change.
  tutorial: s => {
    void getReady(flight);
    return tutorial(s);
  },
  open,
  wire,
});
