// Opens the field, which, with three.js and all that is drawn into it, is fetched on its own.
import './layout.css';
import { part } from '../../../shared/client/load.ts';
import type { Context, Screen } from '../../../kit/game.ts';
import { openField as open } from '../../../engine/screen/open.ts';
import type { Settings } from '../rules.ts';
import type { Own, View } from '../protocol.ts';
import type { Input } from '../wardrobe/wish.ts';

export const field = part('games/splashdown/screen/arena.ts', () => import('./arena.ts'));

/** The field, or word of how it is coming. */
export const openField = (ctx: Context<Settings, Input>): Screen<View, Own> =>
  open(ctx, async () => (await field()).arena, { name: 'splashdown', cls: 'sd-load' });
