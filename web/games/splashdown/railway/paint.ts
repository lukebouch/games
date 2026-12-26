// What the train is painted, by the day.
import type { Light } from '../../../kit/three/boxes.ts';

export const INK = '#2a2d38';
export const SOOT = '#383c48';
export const STEEL = '#aeb6c2';
export const DARK_STEEL = '#6e7684';
export const BRASS = '#e3ae45';
export const DARK_BRASS = '#b98429';
export const RED = '#d8402f';
export const CREAM = '#fbf0d8';
export const WOOD = '#a86f41';
export const DARK_WOOD = '#8f5b34';
export const PLANK = '#c08a55';
export const DARK_PLANK = '#b37d4a';
export const ROPE = '#d9bd84';
/** What gives its own light: a lamp, and a lamp far brighter than what it lights. */
export const GLOW: Light = [0.55, 0.5, 0.4, 0];
export const BRIGHT: Light = [0.95, 0.9, 0.72, 0];
export const PANE = '#a9dcec';
/**
 * What each livery is painted: the engine, its darker parts, its lining and wheels, then the coach and its roof, the
 * freight car and the caboose.
 */
export type Livery = {
  body: string;
  dark: string;
  line: string;
  wheel: string;
  coach: string;
  coachDark: string;
  roof: string;
  freight: string;
  freightDark: string;
  caboose: string;
  cabooseDark: string;
};
export const LIVERY: readonly Livery[] = [
  {
    body: '#2f7a55',
    dark: '#235c41',
    line: '#f0c04a',
    wheel: '#d8402f',
    coach: '#a83a34',
    coachDark: '#84292a',
    roof: '#5a6472',
    freight: '#b5583a',
    freightDark: '#94432c',
    caboose: '#e04a35',
    cabooseDark: '#b03526',
  },
  {
    body: '#d5402f',
    dark: '#a52c22',
    line: '#ffd35c',
    wheel: '#f2c14b',
    coach: '#2f7a55',
    coachDark: '#235c41',
    roof: '#f0e4c6',
    freight: '#e0a13c',
    freightDark: '#bd7f27',
    caboose: '#2f6fc0',
    cabooseDark: '#235394',
  },
  {
    body: '#2f6fc4',
    dark: '#23539a',
    line: '#ff6a4a',
    wheel: '#e04a35',
    coach: '#f0b83e',
    coachDark: '#d09425',
    roof: '#4c6b8f',
    freight: '#6d8f55',
    freightDark: '#54733f',
    caboose: '#e8573a',
    cabooseDark: '#b83f28',
  },
  {
    body: '#3a3e4c',
    dark: '#2a2d38',
    line: '#f0c04a',
    wheel: '#e04a35',
    coach: '#6a3f7d',
    coachDark: '#51305f',
    roof: '#e8d8b4',
    freight: '#4b8f8c',
    freightDark: '#38716f',
    caboose: '#f0b83e',
    cabooseDark: '#d09425',
  },
  {
    body: '#17a096',
    dark: '#107a73',
    line: '#fff0c9',
    wheel: '#ff8a3c',
    coach: '#ff8a3c',
    coachDark: '#d96a22',
    roof: '#f6ecd4',
    freight: '#cf5a86',
    freightDark: '#a8416a',
    caboose: '#17a096',
    cabooseDark: '#107a73',
  },
  {
    body: '#7a4a9c',
    dark: '#5d3679',
    line: '#ffcf4a',
    wheel: '#ffcf4a',
    coach: '#fbf0d8',
    coachDark: '#d94e3c',
    roof: '#7a4a9c',
    freight: '#3f86c9',
    freightDark: '#2f689e',
    caboose: '#4fa05a',
    cabooseDark: '#3b7d45',
  },
];
