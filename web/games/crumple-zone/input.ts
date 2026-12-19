import * as V from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
// dx steers right, -1 to 1. dy is -1 for full gas and 1 for brake, then reverse. hb is the handbrake, horn the horn.
export const read = V.message({ seq: V.seq, dx: V.stick(100), dy: V.stick(100), hb: V.flag, horn: V.flag });
export type Input = V.Parsed<typeof read>;
