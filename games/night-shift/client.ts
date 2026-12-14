// The museum itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import * as G from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import { part } from '../../shared/client/load.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { later } from '../../kit/three/later.ts';

type Floor = typeof import('./floor.ts');
const museum = part('games/night-shift/floor.ts', (): Promise<Floor> => import('./floor.ts'));
museum.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  return later(ctx, museum, it => it.floor(ctx), { loading: 'Turning out the lights…', name: 'Night Shift', cls: 'ns-load' });
}

export const nightShift = G.GAME.client({ art, tutorial, open });
