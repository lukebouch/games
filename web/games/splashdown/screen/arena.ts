// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import type { Say } from '../../../engine/screen/open.ts';
import type { Context, Screen } from '../../../kit/game.ts';
import type { Own, View } from '../protocol.ts';
import type { Settings } from '../rules.ts';
import type { Input } from '../wardrobe/wish.ts';
import { Play } from './play.ts';

export { prepare } from './loading.ts';
export { forget } from './preparing.ts';

/** Throws if there is no WebGL. `say` shows a message in place of the game, or null to show the game. */
export function arena(ctx: Context<Settings, Input>, say: Say): Screen<View, Own> {
  const play = new Play(ctx, say);
  return {
    view: (v, own) => play.view(v, own),
    tick: () => play.tick(),
    frame: (now, dt, part) => play.frame(now, dt, part),
    rejoined: () => play.rejoined(),
    loading: () => play.loading,
  };
}
