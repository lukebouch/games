import { index, message, type Parsed } from '../../kit/validate.ts';
import { FRUIT, PURSE } from './auction.ts';

export const read = message({
  round: index(10).min(1),
  fruit: index(FRUIT.length),
  coins: index(PURSE + 1).min(1),
});
export type Input = Parsed<typeof read>;
