import * as V from '../../kit/validate.ts';

export const read = V.message({ point: V.index(8), serial: V.seq });
export type Input = V.Parsed<typeof read>;
