// The island itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import './sound/recordings.ts';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import * as rules from './rules.ts';
import { Piece, Rope } from './hud/ink.ts';
import { LEARNING, RULE, flown } from './hud/lesson.ts';
import { tutorial } from './tutorial/tutorial.ts';
import { wire } from './wire.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, Intro, h } from '../../kit/ui/parts.ts';

type Flight = typeof import('./flight.ts');
const flight = part('games/hung-out-to-dry/flight.ts', (): Promise<Flight> => import('./flight.ts'));
flight.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<rules.Settings, rules.Input>): Screen<rules.View, rules.Own> {
  // A piece is hung on the line for each part of it that is ready.
  // It hangs from one edge of the screen to the other, however wide.
  const ROPE = 'M-1200-737Q200 831 1600-737';
  const at = (x: number) => 47 - (x - 200) ** 2 / 2500;
  const card = mount<{ words: string; hung: number; rule: boolean; retry?: boolean }>(
    ctx.stage,
    ctx.signal,
    m => [
      // Where it stays until the start (hud.ts), so that there is time to read it.
      m.rule && Intro({ name: RULE.name, tip: ctx.spectating ? '' : RULE.tip }),
      h(
        'svg',
        { viewBox: '0 0 400 84', 'aria-hidden': 'true' },
        h(Rope, { d: ROPE }),
        Array.from({ length: m.hung }, (_, i) =>
          h(
            'g',
            { key: i, transform: `translate(${53 + i * 42} ${at(53 + i * 42).toFixed(1)})` },
            h('g', { class: 'hd-hung' }, h(Piece, { kind: i, seed: 0 })),
          ),
        ),
      ),
      h('p', null, m.words),
      m.retry && h(Button, { cls: 'go', act: () => void start(), children: 'Try again' }),
    ],
    { cls: 'hd-load' },
  );
  card.root.role = 'status';
  let screen: Screen<rules.View, rules.Own> | null = null;
  let waiting: [rules.View, rules.Own][] = [];
  let gone = false;
  ctx.signal.addEventListener('abort', () => {
    gone = true;
    waiting = [];
  });
  const show = (words: string | null, part = 0) =>
    card.show(
      words === null ? null : { words, hung: Math.floor(part * 8), rule: ctx.spectating || flown.get() < LEARNING },
    );
  async function start() {
    show('Warming the engines…');
    let it: Flight;
    try {
      it = await flight();
    } catch (e) {
      console.error(e);
      reportError('Hung Out to Dry load', e);
      if (!gone)
        card.show(
          e instanceof Outdated
            ? { words: 'The game didn’t load. Reload the page to try again.', hung: 0, rule: false }
            : { words: 'The game didn’t load. Check your connection.', hung: 0, rule: false, retry: true },
        );
      return;
    }
    if (gone) return;
    try {
      const s = await it.flight(ctx, show);
      if (gone || !s) return;
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = [];
      screen = s;
    } catch (e) {
      console.error(e);
      reportError('Hung Out to Dry start', e);
      const able = !!document.createElement('canvas').getContext('webgl2');
      if (!gone)
        card.show({
          words: able
            ? 'The game didn’t start. Reload the page to try again.'
            : 'This game needs WebGL 2, which your browser has turned off or doesn’t have. Try turning on hardware acceleration, or another browser.',
          hung: 0,
          rule: false,
        });
    }
  }
  void start();
  return {
    view(v, o) {
      if (screen) return screen.view(v, o);
      waiting.push([v, o]);
      // Only the newest matter, but what is falling is only sent when it changes.
      if (waiting.length > 600) {
        const keep = waiting.splice(0, 300);
        const l = keep.findLast(([v]) => v.loose)?.[0].loose;
        if (l) waiting[0][0] = { ...waiting[0][0], loose: waiting[0][0].loose ?? l };
      }
    },
    tick() {
      screen?.tick?.();
    },
    // Before the island is up there is nothing to keep: what was waiting is stale, and the next view is whole.
    rejoined() {
      if (screen) screen.rejoined?.();
      else waiting = [];
    },
    frame(now, dt, part) {
      screen?.frame?.(now, dt, part);
    },
  };
}

export const hungOutToDry = rules.GAME.client({ art, tutorial, open, wire });
