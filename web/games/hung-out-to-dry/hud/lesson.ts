// What somebody new is told, while the island is made and until the start, and for how many matches. It must load
// without three.js.
import { numberIn, preference } from '../../../kit/input/store.ts';

/**
 * How many matches someone has flown. The first few say the rule, which keys do what, and where the washing is, until
 * they have done it.
 */
export const flown = preference('hung-out-to-dry:flown', 0, numberIn(0, 99));
export const LEARNING = 3;
export const RACE = {
  name: 'Fly through the gates in order.',
  tip: 'Follow the gold marker. Most gates wins.',
};
/** The second sentence is held together, so that a narrow phone breaks between the two. */
export const RULE = {
  name: 'Fill your clothesline. ' + 'Fly it through the hoop.'.replaceAll(' ', '\xa0'),
  tip: 'Cut the other lines with your wing.',
};
