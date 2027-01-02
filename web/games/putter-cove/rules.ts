import { defineGame } from '../../kit/game.ts';
import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import type { Input } from './input.ts';
import type { Ball } from './roll.ts';
import { COURSES } from './courses.ts';

const startAt = (course: number): Setting => ({
  label: 'Start at',
  value: 0,
  when: { course: [course] },
  options: COURSES[course].holes.map((h, i) => [i, `${i + 1} · ${h.name}`]),
});

export const SETTINGS = {
  course: {
    label: 'Course',
    value: 0,
    options: COURSES.map((c, i) => [i, c.name] as const),
  },
  holes: {
    label: 'Holes',
    value: 6,
    options: [
      [1, '1 · Single hole'],
      [3, '3 · Quick round'],
      [6, '6 · Coastal walk'],
      [9, '9 · Full course'],
    ],
  },
  sunnyStart: startAt(0),
  bayStart: startAt(1),
  seconds: {
    label: 'Time per hole',
    value: 45,
    options: [
      [30, '30 seconds'],
      [45, '45 seconds'],
      [75, '75 seconds'],
    ],
  },
  guide: {
    label: 'Aim guide',
    value: 1,
    options: [
      [0, 'Direction'],
      [1, 'First bounce'],
      [2, 'Whole putt'],
    ],
  },
  robots: {
    label: 'Robots',
    value: 0,
    options: [
      [0, 'None'],
      [1, '1'],
      [3, '3'],
      [7, '7'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'putter-cove',
  name: 'Putter Cove',
  settings: SETTINGS,
  players: [1, 8],
  tagline: 'Mini golf by the sea. Everyone putts at once.',
  about:
    'Play Sunny Shoals by day or Lantern Bay after dark. Tap a spot or drag back and release. Bank off the edges, skip through the blue tunnels and watch for sand. Balls pass through each other. Six shots per hole. An unfinished hole scores seven. Fewest strokes wins.',
};
export const NAMES = ['Skipper', 'Coral', 'Sailor', 'Shelly', 'Sprat', 'Pearl', 'Sunny', 'Diver'];
export type Player = {
  id: number;
  color: number;
  ball: Ball;
  strokes: number;
  card: number[];
  score: number;
};
export type Phase = 'ready' | 'play' | 'card' | 'over';
export type View = {
  phase: Phase;
  clock: number;
  left: number;
  tick: number;
  hole: number;
  players: Player[];
};
export type Own = { ack: number } | null;
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);
