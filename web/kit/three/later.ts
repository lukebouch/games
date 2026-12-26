// A screen whose 3D half is fetched once the game is open, so that the lobby and how to play don't wait for three.js.
import { replay } from '../../shared/client/replay.ts';
import { Outdated, type Part } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import type { Screen } from '../game.ts';
import { mount } from '../ui/mount.ts';
import { Button, h } from '../ui/parts.ts';

export type Words = {
  /** While it loads, such as 'Locking the doors…'. */
  loading: string;
  /** Without WebGL, what the game is called: '___ needs WebGL…'. */
  name: string;
  /** The class of the card that says so. */
  cls: string;
};
/**
 * Shows a card until `part` has loaded, then hands over to the screen `start` makes from it, with every view that came
 * in the meantime.
 * `start` may throw when there is no WebGL. `ctx` is the game's own Context.
 */
export function later<T, V, O>(
  ctx: { stage: HTMLElement; signal: AbortSignal },
  part: Part<T>,
  start: (it: T) => Screen<V, O>,
  words: Words,
): Screen<V, O> {
  const card = mount<{ words: string; retry?: boolean }>(
    ctx.stage,
    ctx.signal,
    m => [h('p', null, m.words), m.retry && h(Button, { act: () => void open(), children: 'Try again' })],
    { cls: words.cls },
  );
  card.root.role = 'status';
  let screen: Screen<V, O> | null = null;
  let waiting: [V, O][] = [];
  let gone = false;
  ctx.signal.addEventListener('abort', () => {
    gone = true;
    waiting = [];
  });
  async function open() {
    card.show({ words: words.loading });
    let it: T;
    try {
      it = await part();
    } catch (e) {
      console.error(e);
      reportError(`${words.name} load`, e);
      if (!gone)
        card.show(
          e instanceof Outdated
            ? { words: 'The game didn’t load. Reload the page to try again.' }
            : { words: 'The game didn’t load. Check your connection.', retry: true },
        );
      return;
    }
    if (gone) return;
    try {
      const s = start(it);
      card.show(null);
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = [];
      screen = s;
    } catch (e) {
      console.error(e);
      reportError(`${words.name} webgl`, e);
      card.show({
        words:
          `${words.name} needs WebGL, which your browser has turned off or doesn’t have. ` +
          'Try turning on hardware acceleration, or another browser.',
      });
    }
  }
  void open();
  return {
    view(v, o) {
      if (screen) return screen.view(v, o);
      waiting.push([v, o]);
      if (waiting.length > 600) waiting = waiting.slice(-300);
    },
    tick() {
      screen?.tick?.();
    },
    // Before the screen is up there is nothing to keep: what was waiting is stale, and the next view is whole.
    rejoined() {
      if (screen) screen.rejoined?.();
      else waiting = [];
    },
    frame(now, dt, part) {
      screen?.frame?.(now, dt, part);
    },
  };
}
