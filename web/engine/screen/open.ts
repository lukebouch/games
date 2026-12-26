// Shows how the field is coming while the part of the game that draws it, with three.js, is fetched and started, and
// keeps what the match says meanwhile.
import { replay } from '../../shared/client/replay.ts';
import { Outdated } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Button, h } from '../../kit/ui/parts.ts';

/** Changes what the card says, with a button to try again if there is something to run, or takes it down. */
export type Say = (words: string | null, retry?: () => void) => void;

const NO_CONTEXT =
  'Your browser isn’t letting this game draw in 3D. If the graphics card just stopped, wait a minute or two and try again. If not, turn on hardware acceleration or try another browser.';
const NO_WEBGL =
  'This game needs WebGL, which your browser has turned off or doesn’t have. Try turning on hardware acceleration, or another browser.';

/** Views kept while there is nothing to show them, and how many are left once there are more. */
const MOST_WAITING = 900;
const KEPT_WAITING = 450;

/** Newer platforms also say how far into a tick a frame is, from 0 to 1. */
type Frame = (now: number, dt: number, part: number) => void;

/** `name` is what faults are reported under, and `cls` is the card's class. */
export function openField<Settings, Input, View extends { full?: unknown }, Own>(
  ctx: Context<Settings, Input>,
  load: () => Promise<(ctx: Context<Settings, Input>, say: Say) => Screen<View, Own>>,
  { name, cls }: { name: string; cls: string },
): Screen<View, Own> {
  const card = mount<{ words: string; retry?: () => void }>(
    ctx.stage,
    ctx.signal,
    m => [h('p', null, m.words), m.retry && h(Button, { act: m.retry, children: 'Try again' })],
    { cls },
  );
  card.root.role = 'status';
  card.root.dataset.loading = '';
  let screen: Screen<View, Own> | null = null;
  let waiting: [View, Own][] = [];
  let gone = false;
  ctx.signal.addEventListener('abort', () => {
    gone = true;
    waiting = [];
  });
  const retry = () => void start();

  async function start() {
    card.show({ words: 'Getting the field ready…' });
    let begin: Awaited<ReturnType<typeof load>>;
    try {
      begin = await load();
    } catch (e) {
      console.error(e);
      reportError(`${name} load`, e);
      if (gone) return;
      if (e instanceof Outdated) card.show({ words: 'The field didn’t load. Reload the page to try again.' });
      else card.show({ words: 'The field didn’t load. Check your connection.', retry });
      return;
    }
    if (gone) return;
    try {
      const s = begin(ctx, (words, again) => card.show(words === null ? null : { words, retry: again }));
      replay(waiting, ([v, o]) => s.view(v, o));
      waiting = [];
      screen = s;
    } catch (e) {
      console.error(e);
      reportError(`${name} webgl`, e);
      // Chrome gives a site no WebGL for a minute or two after the graphics card stops, even once reloaded, so it is
      // worth another try. Nothing was begun, as this is the first thing the field asks for.
      if (e instanceof Error && e.message.includes('creating WebGL context')) card.show({ words: NO_CONTEXT, retry });
      else card.show({ words: NO_WEBGL });
    }
  }
  void start();
  return {
    view(v, o) {
      if (screen) return screen.view(v, o);
      waiting.push([v, o]);
      waiting = lately(waiting);
    },
    tick() {
      screen?.tick?.();
    },
    loading: () => !screen || !!screen.loading?.(),
    rejoined() {
      if (screen) screen.rejoined?.();
      else waiting = [];
    },
    frame(now: number, dt: number, part = 0) {
      (screen?.frame as Frame | undefined)?.(now, dt, part);
    },
  };
}

/** Only what happened lately matters, but a whole view must not be lost. */
export const lately = <View extends { full?: unknown }, Own>(waiting: [View, Own][]) =>
  waiting.length > MOST_WAITING
    ? [...waiting.filter(([v]) => v.full).slice(-1), ...waiting.slice(-KEPT_WAITING)]
    : waiting;
