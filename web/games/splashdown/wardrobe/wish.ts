// All that a browser may send, and with it what someone asks to wear. Read by the server alone.
import * as V from '../../../kit/validate.ts';
import { RUN, type Run } from '../fight/wire.ts';
import { CLOTHS } from './canopies.ts';
import { HATS, hatOf } from './hats.ts';

/** The rare ones can't be asked for, only found. */
const hat = V.index(HATS.length).refine(n => !hatOf(n).rare);
export const read = V.messages({ ...RUN, wear: { hat: hat.optional(), canopy: V.index(CLOTHS.length).optional() } });
export type Input = Run | { a: 'wear'; hat?: number; canopy?: number };
