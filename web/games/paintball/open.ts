// Opens the field, for Paintball and for any game played on its engine. The field itself, with three.js, is fetched on its own.
import './style.css';
import './arrival.css';
import './recordings.ts';
import { replay } from '../../shared/client/replay.ts';
import { Outdated, part } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import type { Settings } from './rules.ts';
import type { Own, View } from './protocol.ts';
import type { Input } from './wire.ts';
import type { Extra } from './arena.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

type Arena = typeof import('./arena.ts');

export const field = part('games/paintball/arena.ts', (): Promise<Arena> => import('./arena.ts'));

/** The field, or word of how it is coming. `extra` is what another game on this engine brings, or gets it, to be fetched along with the field. */
export function openField(ctx: Context<Settings, Input>, extra?: Extra | (() => Promise<Extra>)): Screen<View, Own> {
  const card = mount<{ words: string; retry?: () => void }>(ctx.stage, ctx.signal, m => [
    h('p', null, m.words), m.retry && h(Button, { act: m.retry, children: 'Try again' }),
  ], { cls: 'pb-load' });
  card.root.role = 'status';
  let screen: Screen<View, Own> | null = null, waiting: [View, Own][] = [], gone = false;
  ctx.signal.addEventListener('abort', () => { gone = true; waiting = []; });
  async function start() {
    card.show({ words: 'Getting the field ready…' });
    let arena: Arena, more: Extra | undefined;
    try { [arena, more] = await Promise.all([field(), typeof extra === 'function' ? extra() : extra]); } catch (e) {
      console.error(e); reportError('paintball load', e);
      if (!gone && e instanceof Outdated) card.show({ words: 'The field didn’t load. Reload the page to try again.' }); else if (!gone) card.show({ words: 'The field didn’t load. Check your connection.', retry: () => void start() });
      return;
    }
    if (gone) return;
    try {
      const s = arena.arena(ctx, (words, retry) => card.show(words === null ? null : { words, retry }), more);
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = []; screen = s;
    } catch (e) {
      console.error(e); reportError('paintball webgl', e);
      // Chrome gives a site no WebGL for a minute or two after the graphics card stops, even once reloaded, so it is worth another try. Nothing was begun, as this is the first thing the field asks for.
      if (e instanceof Error && e.message.includes('creating WebGL context')) card.show({ words: 'Your browser isn’t letting this game draw in 3D. If the graphics card just stopped, wait a minute or two and try again. If not, turn on hardware acceleration or try another browser.', retry: () => void start() });
      else card.show({ words: 'This game needs WebGL, which your browser has turned off or doesn’t have. Try turning on hardware acceleration, or another browser.' });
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
    loading: () => !screen || !!screen.loading?.(),
    rejoined() { if (screen) screen.rejoined?.(); else waiting = []; },
    // Newer platforms also say how far into a tick this is. The field keeps its own count.
    frame(now: number, dt: number, part = 0) { (screen?.frame as ((now: number, dt: number, part: number) => void) | undefined)?.(now, dt, part); },
  };
}
