import { finite, index, message, type Parsed } from '../../kit/validate.ts';

export const read = message({ round: index(8), angle: finite.min(-Math.PI).max(Math.PI), power: finite.gt(0).max(1) });
export type Input = Parsed<typeof read>;
