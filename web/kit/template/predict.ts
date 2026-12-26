import { IDLE, step, type Control } from './physics.ts';
import type { Squirrel } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { Ahead as RunAhead, pressing } from '../../kit/net/ahead.ts';

export type Ahead = ReturnType<typeof predict>;
/** Everybody, run ahead on our own controls and whatever the others were last seen doing. */
export const predict = (me: number) =>
  new RunAhead({
    step(all: Squirrel[], mine: Control) {
      return step(all, pressing(me, mine, IDLE, all), TICK);
    },
    smooth: { axes: ['x', 'y'], jump: 2.5, rate: 11 },
  });
