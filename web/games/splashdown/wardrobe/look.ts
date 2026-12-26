// How someone looks, in numbers and colours: which of everything they wear, and what it is made of.
import { C } from '../../../engine/look.ts';

/** Someone's whole look. Each number is a place in the list of its name below. */
export type Look = {
  hat: number;
  top: number;
  legs: number;
  back: number;
  front: number;
  face: number;
  hair: number;
  skin: string;
  mane: string;
  /** Their shorts or trousers, or empty for a dark shade of their own colour. */ cloth: string;
  /** What their bag is made of. */ bag: string;
};
/** What changes about it from one frame to the next. */
export type State = {
  /** A time in seconds, for whatever turns. */ t: number;
  /** Their hat has come off. */ bare: boolean;
  /** Something else has the place on their back, or covers their front. */ laden: boolean;
  covered: boolean;
};

export const SKINS = ['#eab98d', '#f3cda6', '#d79c6c', '#b57a4c', '#8d5a38', '#6b432b'];
export const MANES = ['#5a3b28', '#2b2430', '#b5803f', '#e2b659', '#b4502a', '#9a94a0'];
export const CLOTHS = ['#3b465c', '#b99a63', '#55698c', '#74543a', '#7d8496', '#8a4f4a'];
export const BAGS = [C.ink, '#8a5a34', '#46586f', '#b0803f', '#6b6f7d', '#a08d6b'];
