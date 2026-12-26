import { IDLE, step, type Control } from './physics.ts';
import type { Inmate } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { Ahead, pressing } from '../../kit/net/ahead.ts';

/** Every inmate, run ahead on our own controls and whatever the others were last seen doing. */
export const predict = (me: number) =>
  new Ahead({
    step(all: Inmate[], mine: Control) {
      return step(all, pressing(me, mine, IDLE, all), TICK);
    },
    smooth: { axes: ['x', 'y'], jump: 2.5, rate: 11 },
  });
