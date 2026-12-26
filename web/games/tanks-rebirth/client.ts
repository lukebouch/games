// The 3D arena with three.js is fetched once this game is opened, so the lobby stays light.
import './style.css';
import { part } from '../../shared/client/load.ts';
import * as G from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import type { Context, Screen } from '../../kit/game.ts';
import { later } from '../../kit/three/later.ts';

type Arena = typeof import('./arena.ts');
const arenaPart = part('games/tanks-rebirth/arena.ts', (): Promise<Arena> => import('./arena.ts'));
arenaPart.prefetch();

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  return later(ctx, arenaPart, it => it.arena(ctx), {
    loading: 'Rolling out the tanks…',
    name: 'Tanks Rebirth',
    cls: 'tr-load',
  });
}

export const tanksRebirth = G.GAME.client({ art, tutorial, open });
