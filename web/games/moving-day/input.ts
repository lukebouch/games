import * as V from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
export const read = V.message({ seq: V.seq, dx: V.stick(16), dy: V.stick(16), grab: V.flag, heave: V.flag, turn: V.step });
export type Input = V.Parsed<typeof read>;
