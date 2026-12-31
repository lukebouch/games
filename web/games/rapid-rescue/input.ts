import { flag, message, seq, stick, type Parsed } from '../../kit/validate.ts';

export const read = message({ seq, dx: stick(16), dy: stick(16), cast: flag });
export type Input = Parsed<typeof read>;
