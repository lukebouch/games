// Runs the race ahead of the server, so your own chicken answers at once and everyone is drawn in the same moment as you.
import * as P from './physics.ts';
import type * as C from './course.ts';
import { TICK } from '../../shared/protocol.ts';
import { Ahead, pressing } from '../../kit/net/ahead.ts';

export type Ran = P.Bird & P.Control;
/** `course` and `rules` say how they are at the moment. */
export const predict = (me: number, course: () => C.Course, rules: () => P.Rules) => new Ahead({
  step(birds: Ran[], mine: P.Control, t) { return P.step(course(), birds, pressing(me, mine, P.IDLE, birds), t, TICK, rules()); },
  smooth: { axes: ['x', 'y', 'z'], jump: 4, rate: 11 },
  shown: b => b.life !== 'out',
});
