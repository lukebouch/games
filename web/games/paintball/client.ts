// The field itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import './arrival.css';
import './recordings.ts';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import { GAME, isNight, played, type Settings } from './rules.ts';
import { wire, type Own, type View } from './protocol.ts';
import type { Input } from './wire.ts';
import { tutorial } from './tutorial.ts';
import { prefetchLevel } from './maps/fetch.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

type Arena = typeof import('./arena.ts');

const field = part('games/paintball/arena.ts', (): Promise<Arena> => import('./arena.ts'));
field.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  // The map is the one the settings name, unless they leave it to the server, which then says in the first view.
  prefetchLevel(ctx.settings.map);
  const card = mount<{ words: string; retry?: () => void }>(ctx.stage, ctx.signal, m => [
    h('p', null, m.words), m.retry && h(Button, { act: m.retry, children: 'Try again' }),
  ], { cls: 'pb-load' });
  card.root.role = 'status';
  let screen: Screen<View, Own> | null = null, waiting: [View, Own][] = [], gone = false;
  ctx.signal.addEventListener('abort', () => { gone = true; waiting = []; });
  async function start() {
    card.show({ words: 'Getting the field ready…' });
    let arena: Arena;
    try { arena = await field(); } catch (e) {
      console.error(e); reportError('paintball load', e);
      if (!gone && e instanceof Outdated) card.show({ words: 'The field didn’t load. Reload the page to try again.' }); else if (!gone) card.show({ words: 'The field didn’t load. Check your connection.', retry: () => void start() });
      return;
    }
    if (gone) return;
    try {
      const s = arena.arena(ctx, (words, retry) => card.show(words === null ? null : { words, retry }));
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = []; screen = s;
    } catch (e) {
      console.error(e); reportError('paintball webgl', e);
      card.show({ words: 'This game needs WebGL, which your browser has turned off or doesn’t have. Try turning on hardware acceleration, or another browser.' });
    }
  }
  void start();
  return {
    view(v, o) {
      if (screen) return screen.view(v, o);
      waiting.push([v, o]);
      // Only what happened lately matters, but a whole view must not be lost.
      if (waiting.length > 900) waiting = [...waiting.filter(([w]) => w.full).slice(-1), ...waiting.slice(-450)];
    },
    tick() { screen?.tick?.(); },
    rejoined() { if (screen) screen.rejoined?.(); else waiting = []; },
    // Newer platforms also say how far into a tick this is. The field keeps its own count.
    frame(now: number, dt: number, part = 0) { (screen?.frame as ((now: number, dt: number, part: number) => void) | undefined)?.(now, dt, part); },
  };
}

// The lobby shows how to play for everyone, with the room's settings, from when the game is chosen and again whenever they change.
// So that is when the level of the map they name is fetched, along with the field, and pre-baked in tiny slices.
function prepare(s: Settings) {
  prefetchLevel(s.map);
  if (s.map >= 0) void field().then(a => a.prebake(s.map, isNight(played(s)))).catch(() => {});
  else if (field.now) void field.now.prebake(-1, false);
}
export const paintball = GAME.client({ art, tutorial: s => { prepare(s); return tutorial(s); }, open, wire });
