import * as validate from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
/** `at` is when others were as they are drawn on that screen, by the match's clock, in hundredths. */
export const read = validate.message({
  seq: validate.seq,
  x: validate.stick(64),
  y: validate.stick(64),
  boost: validate.flag,
  fire: validate.flag,
  roll: validate.flag,
  at: validate.raw,
});
export type Input = validate.Parsed<typeof read>;
