// What a browser may ask to wear, read by the server alone.
import * as V from '../../../kit/validate.ts';
import { MESSAGES, type Input as Play } from '../../paintball/wire.ts';
import { CLOTHS } from './canopies.ts';
import { HATS, hatOf } from './hats.ts';

/** The rare ones can't be asked for, only found. */
const hat = V.index(HATS.length).refine(n => !hatOf(n).rare);
export const read = V.messages({ ...MESSAGES, wear: { hat: hat.optional(), canopy: V.index(CLOTHS.length).optional() } });
export type Input = Play | { a: 'wear'; hat?: number; canopy?: number };
