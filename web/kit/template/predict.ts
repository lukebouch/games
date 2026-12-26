import * as P from './physics.ts';
import type { Squirrel } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { Ahead, pressing } from '../../kit/net/ahead.ts';

/** Everybody, run ahead on our own controls and whatever the others were last seen doing. */
export const predict = (me: number) =>
  new Ahead({
    step(all: Squirrel[], mine: P.Control) {
      return P.step(all, pressing(me, mine, P.IDLE, all), TICK);
    },
    smooth: { axes: ['x', 'y'], jump: 2.5, rate: 11 },
  });
