import * as V from '../../kit/validate.ts';

/** a: grab, or hold to steal. b: room lights, or pose. c: leave a decoy, swap an exhibit or use CCTV. */
export const read = V.message({ seq: V.seq, dx: V.step, dy: V.step, a: V.flag, b: V.flag, c: V.flag, aim: V.aim });
export type Input = V.Parsed<typeof read>;
