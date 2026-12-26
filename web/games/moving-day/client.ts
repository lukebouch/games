import './style.css';
import { part } from '../../shared/client/load.ts';
import { later } from '../../kit/three/later.ts';
import * as G from './rules.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';

const street = part('games/moving-day/street.ts', () => import('./street.ts'));
street.prefetch();
export const movingDay = G.GAME.client({
  art, tutorial,
  open: ctx => later(ctx, street, it => it.street(ctx), { loading: 'Packing the truck…', name: 'Moving Day', cls: 'md-load' }),
});
