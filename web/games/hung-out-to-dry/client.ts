// The island itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import * as G from './rules.ts';
import { Piece, Rope } from './ink.ts';
import { CLOTH } from './look.ts';
import { tutorial } from './tutorial.ts';
import { wire } from './wire.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

type Flight = typeof import('./flight.ts');
const flight = part('games/hung-out-to-dry/flight.ts', (): Promise<Flight> => import('./flight.ts'));
flight.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  // A piece is hung on the line for each part of it that is ready.
  const ROPE = 'M-20 20Q200 74 420 20', at = (x: number) => 20 + 108 * (x / 440) * (1 - x / 440);
  const card = mount<{ words: string; hung: number; retry?: boolean }>(ctx.stage, ctx.signal, m => [
    h('svg', { viewBox: '0 0 400 84', 'aria-hidden': 'true' }, h(Rope, { d: ROPE }), Array.from({ length: m.hung }, (_, i) => h('g', { key: i, transform: `translate(${53 + i * 42} ${at(73 + i * 42).toFixed(1)})` }, h('g', { class: 'hd-hung' }, h(Piece, { kind: i, color: CLOTH[(i * 3 + 1) % CLOTH.length] }), h('path', { class: 'hd-peg', d: 'M0-3V4' }))))),
    h('p', null, m.words), m.retry && h(Button, { cls: 'go', act: () => void start(), children: 'Try again' }),
  ], { cls: 'hd-load' });
  card.root.role = 'status';
  let screen: Screen<G.View, G.Own> | null = null, waiting: [G.View, G.Own][] = [], gone = false;
  ctx.signal.addEventListener('abort', () => { gone = true; waiting = []; });
  const show = (words: string | null, part = 0) => card.show(words === null ? null : { words, hung: Math.floor(part * 8) });
  async function start() {
    show('Warming the engines…');
    let it: Flight;
    try { it = await flight(); } catch (e) {
      console.error(e);
      if (!gone) card.show(e instanceof Outdated ? { words: 'The game didn’t load. Reload the page to try again.', hung: 0 } : { words: 'The game didn’t load. Check your connection.', hung: 0, retry: true });
      return;
    }
    if (gone) return;
    try {
      const s = await it.flight(ctx, show);
      if (gone || !s) return;
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = []; screen = s;
    } catch (e) {
      console.error(e);
      if (!gone) show('This game needs WebGL 2, which your browser has turned off or doesn’t have. Try turning on hardware acceleration, or another browser.');
    }
  }
  void start();
  return {
    view(v, o) {
      if (screen) return screen.view(v, o);
      waiting.push([v, o]);
      // Only the newest matter, but what is falling is only sent when it changes.
      if (waiting.length > 600) { const keep = waiting.splice(0, 300), l = keep.findLast(([v]) => v.loose)?.[0].loose; if (l) waiting[0][0] = { ...waiting[0][0], loose: waiting[0][0].loose ?? l }; }
    },
    tick() { screen?.tick?.(); },
    // Before the island is up there is nothing to keep: what was waiting is stale, and the next view is whole.
    rejoined() { if (screen) screen.rejoined?.(); else waiting = []; },
    frame(now, dt, part) { screen?.frame?.(now, dt, part); },
  };
}

export const hungOutToDry = G.GAME.client({ art, tutorial, open, wire });
