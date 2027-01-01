import { number9 } from './number-9.ts';
import { longThin } from './long-thin.ts';
import { houseboat } from './houseboat.ts';
import { orangery } from './orangery.ts';
import { PAIR_NAMES } from './names.ts';
import { pair } from './pair.ts';

const singles = [number9, longThin, houseboat, orangery];
/** In the order of JOB_NAMES. */
export const HOUSES = [...singles, ...singles.map((h, i) => pair(h, PAIR_NAMES[i]))];
