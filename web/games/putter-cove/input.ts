import { finite, index, message, type Parsed } from '../../kit/validate.ts';
import { HOLES, LIMIT } from './course.ts';

// A putt belongs to one ball at rest on one hole. Delayed duplicates cannot play the next shot.
export const read = message({
  hole: index(HOLES.length),
  stroke: index(LIMIT),
  angle: finite,
  power: finite.min(0.04).max(1),
});
export type Input = Parsed<typeof read>;
