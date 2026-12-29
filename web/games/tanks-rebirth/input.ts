import * as V from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
export const read = V.message({
  seq: V.seq,
  dx: V.stick(16),
  dy: V.stick(16),
  aim: V.aim,
  fire: V.flag,
  mine: V.flag,
});
export type Input = V.Parsed<typeof read>;
