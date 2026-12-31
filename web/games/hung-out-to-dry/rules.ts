import { COLORS, defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import { leaders, outcome } from '../../kit/match/standings.ts';
import type { Input } from './input.ts';
import type { Body } from './physics.ts';

export const SETTINGS = {
  mode: {
    label: 'Mode',
    value: 0,
    options: [
      [0, 'Free for all'],
      [1, 'Two teams'],
      [2, 'Fjord Rally'],
    ],
  },
  minutes: {
    label: 'Match length',
    value: 3,
    options: [
      [2, '2 min'],
      [3, '3 min'],
      [5, '5 min'],
    ],
  },
  robots: {
    label: 'Robots',
    value: -1,
    options: [
      [-1, '3 if alone'],
      [0, 'None'],
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [5, '5'],
      [7, 'Every seat'],
    ],
  },
  skill: {
    label: 'Robots are',
    value: 1,
    options: [
      [0, 'Easy'],
      [1, 'Normal'],
      [2, 'Hard'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'hung-out-to-dry',
  name: 'Hung Out to Dry',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Biplanes fight over the laundry.',
  about:
    'Your biplane trails a clothesline. Fill it with laundry and fly it through the hoop. ' +
    'Cut other people’s lines with your wing, and catch what falls. Whoever delivers the most wins. Or race through the gates in Fjord Rally.',
};
export const RALLY = 2;
export const MOST = 8;
export const SOLO = -1;
export const RED = 0;
export const BLUE = 1;
export const TEAM_NAMES = ['Red', 'Blue'];
export const TEAM_COLORS = ['#e2533f', '#4f9be0'];
/** What somebody is known by over the game: their team's color, or their own. */
export const colorOf = (p: { color: number; team: number }) =>
  p.team === SOLO ? COLORS[p.color] : TEAM_COLORS[p.team];
/** Whether they could cut each other's lines. */
export const rivals = (a: Side, b: Side) => a.id !== b.id && (a.team === SOLO || a.team !== b.team);
type Side = { id: number; team: number };
/** Race times are seconds on the same clock as View.time. */
export type Rally = { since: number; last: number; best: number };
type Score = { id: number; score: number; rally?: Rally };
/** Ties on points in a rally go to the first across that gate. Other matches share the place. */
export const earlier = (p: Score) => -(p.rally?.last ?? 0);

/** Who won, in words, by what each team has delivered, if there are any, and each player. */
export function headline(teams: readonly number[], players: readonly Score[], name: (id: number) => string) {
  if (players[0]?.rally) {
    if (players.length === 1) return players[0].score + (players[0].score === 1 ? ' gate' : ' gates');
    if (!players.some(p => p.score)) return 'No gates passed!';
  } else if (![...teams, ...players.map(p => p.score)].some(n => n)) return 'Nobody delivered anything!';
  if (teams.length)
    return teams[0] === teams[1] ? 'Red and Blue tie!' : `${TEAM_NAMES[+(teams[1] > teams[0])]} team wins!`;
  if (players.length === 1) return `${players[0].score} delivered`;
  return outcome(
    leaders(players, p => p.score, earlier).map(p => name(p.id)),
    { win: a => (a === 'You' ? 'You win!' : `${a} wins!`) },
  );
}
/**
 * How many robots play with this many people. Two teams get one more if they would be uneven, unless someone has asked
 * to be alone.
 */
export function robotsFor(s: Settings, people: number) {
  const n = Math.min(Math.max(0, MOST - people), s.robots < 0 ? (people === 1 ? 3 : 0) : s.robots);
  return s.mode === 1 && people + n > 1 ? n + ((people + n) % 2) : n;
}
export const NAMES = ['Starch', 'Bobbin', 'Suds', 'Pegs', 'Lint', 'Hanger', 'Bleach', 'Fringe'];

// ---- tuning, in seconds and metres. How planes fly is in physics.ts. ----
export const READY = 3;
export const HURRY = 20;
export const OVER = 6;
/** Out after a crash, then safe for a while. */
export const OUT = 2;
export const SHIELD = 3;
/** The hoop stays this long, and says where it goes next WARN before it does. */
export const STAY = 35;
export const WARN = 8;
/** Near enough to take something off a line, to catch it falling, or to cut with a wing. */
export const REACH = 7;
export const CATCH = 8;
export const CUT = 1.9;
/** How long a line can't be cut again, and before whoever lost something can catch it back. */
export const CUT_REST = 2;
export const VICTIM = 0.8;
/** Laundry falls this fast, and lies this long. A peg is filled again after REHANG. */
export const FALL = 5;
export const LIE = 4;
export const REHANG = 14;
/** The most a line holds. */
export const FULL = 30;
export const PINS = 4;
export const REPIN = 3.5;
export const PIN_REST = 0.4;
export const PIN_SPEED = 150;
export const PIN_LIFE = 0.55;
export const PIN_REACH = 1.9;
export const PIN_CONE = 0.16;

// ---- messages ----
export type Phase = 'ready' | 'play' | 'over';
export type Vec = [x: number, y: number, z: number];
/**
 * `p` is x, y, z, yaw, pitch, w, and how much of a roll is left. `f` is a set of flags below. `kinds` is their line,
 * front first, a digit each.
 */
export type Plane = {
  id: number;
  color: number;
  team: number;
  score: number;
  rally?: Rally;
  kinds: string;
  f: number;
  life: number;
  p: [...Vec, number, number, number, number];
};
export const IS_OUT = 1;
export const SAFE = 2;
export const BOOSTING = 4;
export const LEFT = 8;
/** Something falling. Where it is at a time is in line/line.ts. `t` is when it came loose. */
export type Loose = { id: number; kind: number; x: number; y: number; z: number; vx: number; vz: number; t: number };
export type Hoop = { at: number; next: number; left: number };
export type Event =
  | { e: 'take' | 'catch'; id: number; p: Vec }
  | { e: 'cut'; by: number; on: number; n: number; p: Vec; pin: boolean }
  | { e: 'crash'; id: number; n: number; p: Vec }
  | { e: 'gate'; id: number; score: number; lap: number; p: Vec }
  | { e: 'bank'; id: number; n: number; p: Vec }
  | { e: 'pin'; id: number; p: Vec; v: Vec }
  | { e: 'scrape' | 'splash'; id: number; p: Vec }
  | { e: 'warn' | 'move' };
export type View = {
  rally?: true;
  time: number;
  clock: number;
  phase: Phase;
  left: number;
  players: Plane[];
  hoop: Hoop;
  /** What each team has delivered, which outlasts whoever did. Nothing without teams. */
  teams: number[];
  /** A bit for each peg that has something on it, as digits of 5 bits. */
  pegs: string;
  /** Only when it has changed or somebody is new. */
  loose: Loose[] | null;
  /** The way each has come, for somebody new. */
  trails: { id: number; pts: number[] }[] | null;
  events: Event[];
  /**
   * What else everyone did, once it is over: the most they brought in at once, and how often they cut a line. And what
   * they are called, as they may leave.
   */
  deeds: { id: number; name: string; best: number; cuts: number }[] | null;
};
/** Which pegs have something on them, as a View has it, and whether one of them does. */
export function packed(pegs: readonly boolean[]) {
  let s = '';
  for (let i = 0; i < pegs.length; i += 5) {
    let n = 0;
    for (let k = 0; k < 5; k++) {
      if (pegs[i + k]) n |= 1 << k;
    }
    s += n.toString(32);
  }
  return s;
}
export const hung = (pegs: string, i: number) => ((parseInt(pegs[Math.floor(i / 5)], 32) >> (i % 5)) & 1) === 1;
/** For one player: the last of their controls that has been used, and exactly how they are. */
export type Own = {
  /** Last lap on which a robot flew any of this pilot's approaches, numbered from one. */
  assisted?: number;
  ack: number;
  me: Body | null;
  pins: number;
  pinIn: number;
  out: number;
  life: number;
};
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);
