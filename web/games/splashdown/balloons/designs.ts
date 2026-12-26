// What a balloon can look like, as far as the match has to know: which there are and how each is shaped. What is on
// the cloth of each is in looks.ts.
import { ROUND, type Fat } from './told.ts';

/** In the order the view numbers them, so add to the end. */
export const DESIGNS = [
  'sunrise',
  'harlequin',
  'ranger',
  'swirl',
  'patchwork',
  'starry',
  'bee',
  'chequers',
  'pineapple',
  'whale',
  'owl',
  'teapot',
  'trout',
  'strawberry',
  'toadstool',
  'bear',
] as const;
export type Design = (typeof DESIGNS)[number];
/** The cloth of those that aren't round. */
const FATS: Partial<Record<Design, Fat>> = {
  pineapple: [4.3, 5.4, 4.3],
  whale: [4.4, 4.2, 6.6],
  owl: [4.8, 5.6, 4.4],
  trout: [3.4, 4.6, 6.8],
  teapot: [5, 4.4, 5],
  toadstool: [5.2, 5, 5.2],
};
export const fatOf = (n: number): Fat => FATS[DESIGNS[n]] ?? ROUND;
/** Who may be along for the ride, 0 being nobody. They have never explained how they got there. */
export const GUESTS = ['', 'sheep', 'gnome', 'goose', 'scarecrow', 'raccoon'] as const;
