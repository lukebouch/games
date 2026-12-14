import * as V from '../../kit/validate.ts';

/** dx, dy: which way to walk on the floor plan, as far as a stick is pushed. a: grab, or hold to steal. b: room lights, or pose. c: hop down leaving a decoy. aim: where the guard faces. */
export const read = V.message({ seq: V.seq, dx: V.axis(100), dy: V.axis(100), a: V.flag, b: V.flag, c: V.flag, aim: V.aim });
export type Input = V.Parsed<typeof read>;
