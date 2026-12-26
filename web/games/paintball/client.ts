// The field itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import { field, openField } from './open.ts';
import { GAME, isNight, played, type Settings } from './rules.ts';
import { wire, type Own, type View } from './protocol.ts';
import type { Input } from './wire.ts';
import { tutorial } from './tutorial.ts';
import { prefetchLevel } from './maps/fetch.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';

field.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  // The map is the one the settings name, unless they leave it to the server, which then says in the first view.
  prefetchLevel(ctx.settings.map);
  return openField(ctx);
}

// The lobby shows how to play for everyone, with the room's settings, from when the game is chosen and again whenever
// they change.
// So that is when the level of the map they name is fetched, along with the field, and pre-baked in tiny slices.
function prepare(s: Settings) {
  prefetchLevel(s.map);
  if (s.map >= 0)
    void field()
      .then(a => a.prebake(s.map, isNight(played(s)), s.mode))
      .catch(() => {});
  else if (field.now) void field.now.prebake(-1, false);
}
export const paintball = GAME.client({
  art,
  tutorial: s => {
    prepare(s);
    return tutorial(s);
  },
  open,
  wire,
});
