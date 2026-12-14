// The prison itself, with three.js, is fetched once this has loaded, so that the tutorial doesn't wait for it.
import './style.css';
import { part } from '../../shared/client/load.ts';
import * as G from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { later } from '../../kit/three/later.ts';

type Prison = typeof import('./prison.ts');
const prison = part('games/jailbreak/prison.ts', (): Promise<Prison> => import('./prison.ts'));
prison.prefetch(); // this game has been picked, so it will be wanted soon

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  return later(ctx, prison, it => it.prison(ctx), { loading: 'Locking the doors…', name: 'JailBreak', cls: 'ld-load' });
}

export const jailbreak = G.GAME.client({ art, tutorial, open });
