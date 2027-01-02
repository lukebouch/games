// The settings, the words as players may see them, and what goes between browsers and the server.
import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';

export const SETTINGS = {
  rounds: {
    label: 'Rounds',
    value: 3,
    options: [
      [2, '2 rounds'],
      [3, '3 rounds'],
      [5, '5 rounds'],
    ],
  },
  time: {
    label: 'Draw time',
    value: 80,
    options: [
      [45, '45 seconds'],
      [60, '60 seconds'],
      [80, '80 seconds'],
      [100, '100 seconds'],
      [120, '120 seconds'],
    ],
  },
  hints: {
    label: 'Hints',
    value: 2,
    options: [
      [0, 'None'],
      [1, '1 letter'],
      [2, '2 letters'],
      [3, '3 letters'],
    ],
  },
  robots: {
    label: 'Robots',
    value: 2,
    options: [
      [0, 'None'],
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [5, '5'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;

/** The lobby is sent this. It must load without a page: the build runs this file. */
export const INFO: GameInfo = {
  id: 'doodle-dash',
  name: 'Doodle Dash',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Draw fast. Guess faster.',
  about:
    'Take turns drawing a secret word while everyone else races to guess it in chat. Faster guesses score bigger points, and the drawer earns points for every correct guess.',
};

/** Logical canvas size (4:3, like Skribbl.io). */
export const CANVAS_W = 800;
export const CANVAS_H = 600;

/** Classic 22-color palette (2 rows of 11), plus eraser (index 0 is white). */
export const PALETTE = [
  '#ffffff',
  '#c1c1c1',
  '#ef130b',
  '#ff7100',
  '#ffe400',
  '#00cc00',
  '#00b2ff',
  '#231fd3',
  '#a300ba',
  '#d37caa',
  '#a0522d',
  '#000000',
  '#4c4c4c',
  '#740b07',
  '#c23800',
  '#e8a200',
  '#005510',
  '#00569e',
  '#0e0865',
  '#550069',
  '#a75574',
  '#63300d',
] as const;

/** Brush widths in logical canvas pixels. */
export const WIDTHS = [4, 10, 20, 36] as const;

/** Seconds for each non-drawing phase. */
export const CHOOSE_TIME = 12;
export const REVEAL_TIME = 5;
export const HURRY = 15;
export const OVER = 5;

/** Limits to keep views compact and safe. */
export const MAX_OPS = 250;
export const MAX_POINTS_PER_OP = 600;
export const MAX_CHAT = 60;

/** Robot names, by their ids. */
export const NAMES = ['Doodle', 'Sketch', 'Inky', 'Chalk', 'Smudge', 'Pip', 'Scrawl'];

export type Phase = 'choose' | 'play' | 'reveal' | 'over';

export type DrawOp =
  | { id: number; t: 's'; c: number; w: number; p: number[] }
  | { id: number; t: 'f'; c: number; x: number; y: number };

export type ChatMsg = {
  id: number;
  who: number;
  name: string;
  color: number;
  text: string;
  kind: 'chat' | 'hit' | 'sys';
};

export type PlayerView = {
  id: number;
  color: number;
  score: number;
  turnScore: number;
  guessed: boolean;
  drawing: boolean;
  liked?: number; // 1 = like, -1 = dislike, 0 = none
};

export type Event =
  | { e: 'turn'; id: number }
  | { e: 'start' }
  | { e: 'hit'; id: number; pts: number }
  | { e: 'hint' }
  | { e: 'reveal'; word: string }
  | { e: 'react'; id: number; up: boolean };

/** Sent to everybody 30 times a second, spectators included. Never contains the secret word during choose/play. */
export type View = {
  time: number;
  clock: number;
  phase: Phase;
  left: number;
  round: number;
  rounds: number;
  drawer: number;
  drawerName: string;
  mask: string;
  lengths: number[];
  players: PlayerView[];
  draw: DrawOp[];
  drawRev: number;
  chat: ChatMsg[];
  events: Event[];
};

/** Per-player secret state. Spectators get null word/choices. */
export type Own = {
  /** Only while drawing. Omitted by servers without redo. */
  history?: { undo: boolean; redo: boolean };
  ack: number;
  word: string | null;
  choices: string[] | null;
  close: number;
  closeWord: string;
};

export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

/** Normalizes a word or guess for comparison. */
export function normalizeGuess(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Word lengths for each space-separated part, e.g. "ice cream" -> [3, 5]. */
export function wordLengths(word: string): number[] {
  return word
    .split(' ')
    .filter(Boolean)
    .map(w => w.length);
}

/** Builds the masked display string, revealing indices in `revealed`. Spaces stay spaces, hyphens stay hyphens. */
export function buildMask(word: string, revealed: ReadonlySet<number>): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (ch === ' ' || ch === '-') out += ch;
    else out += revealed.has(i) ? ch : '_';
  }
  return out;
}

/** Levenshtein edit distance between two short strings. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Int32Array(b.length + 1);
  const curr = new Int32Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev.set(curr);
  }
  return prev[b.length];
}

/** True when a guess is close enough to nudge the player without giving it away. */
export function isCloseGuess(guess: string, word: string): boolean {
  const g = normalizeGuess(guess);
  const w = normalizeGuess(word);
  if (!g || g === w) return false;
  const maxDist = w.length >= 7 ? 2 : 1;
  if (Math.abs(g.length - w.length) > maxDist) return false;
  return editDistance(g, w) <= maxDist;
}
