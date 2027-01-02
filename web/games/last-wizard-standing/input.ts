import * as V from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
export const read = V.messages({
  /** One tick of controls, packed by play/code/wire.js. `seen` is the tick that was on their screen. */
  run: { seq: V.seq, keys: V.index(2 ** 13), yaw: V.finite, pitch: V.within(-1.5, 1.5), seen: V.finite },
  /** Which soldier to come back as. */
  role: { role: V.oneOf(['warrior', 'hunter', 'assassin']) },
  /** They have seen the opening, or skipped it. */
  ready: {},
  /** They can't play on what they have, so a robot is to fight for them. */
  rest: {},
});
export type Input = V.Parsed<typeof read>;
