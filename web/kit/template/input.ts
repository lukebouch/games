import { flag, message, seq, stick, type Parsed } from '../../kit/validate.ts';

// Only match.ts may import this, as it brings Zod along. Everything else gets the type from rules.ts.
export const read = message({ seq, dx: stick(16), dy: stick(16), dash: flag });
export type Input = Parsed<typeof read>;
