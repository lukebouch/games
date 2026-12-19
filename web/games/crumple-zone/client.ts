// The arena itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import './recordings.ts';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import * as G from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

type Derby = typeof import('./derby.ts');
const derby = part('games/crumple-zone/derby.ts', (): Promise<Derby> => import('./derby.ts'));
derby.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const card = mount<{ words: string; retry?: boolean }>(ctx.stage, ctx.signal, m => [h('p', null, m.words), m.retry && h(Button, { act: () => void start(), children: 'Try again' })], { cls: 'cz-load' });
  card.root.role = 'status';
  let screen: Screen<G.View, G.Own> | null = null, waiting: [G.View, G.Own][] = [], gone = false;
  ctx.signal.addEventListener('abort', () => { gone = true; waiting = []; });
  const show = (words: string | null) => card.show(words === null ? null : { words });
  async function start() {
    show('Towing in the cars…');
    let it: Derby;
    try { it = await derby(); } catch (e) {
      console.error(e);
      if (!gone) card.show(e instanceof Outdated ? { words: 'The game didn’t load. Reload the page to try again.' } : { words: 'The game didn’t load. Check your connection.', retry: true });
      return;
    }
    if (gone) return;
    try {
      const s = await it.derby(ctx, show, waiting.at(-1)?.[0] ?? null);
      if (gone || !s) return;
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = []; screen = s;
      show(null);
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
      // Only the newest matter, but events are kept so nothing that came off is missed.
      if (waiting.length > 600) waiting.splice(0, 300);
    },
    tick() { screen?.tick?.(); },
    // Before the arena is up there is nothing to keep: what was waiting is stale, and the next view is whole.
    rejoined() { if (screen) screen.rejoined?.(); else waiting = []; },
    frame(now, dt, part) { screen?.frame?.(now, dt, part); },
  };
}

export const crumpleZone = G.GAME.client({ art, tutorial, open });
