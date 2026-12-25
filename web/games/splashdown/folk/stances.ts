// How the island's people hold themselves for whatever they are doing: where each of their joints ought to be. They ease
// there (doll.ts settle).
import { clamp } from '../../../kit/math.ts';
import {
  CROSS,
  DANCE,
  DOWN,
  DUCK,
  GIVE,
  HABIT,
  HAIL,
  HOVER,
  OFF,
  PACK,
  POINT,
  RISE,
  SAIL,
  SULK,
  WATCH,
  WORK,
} from './act.ts';
import {
  HEAD,
  LB,
  LEAN,
  LIFT,
  LL,
  LO,
  NOD,
  RB,
  RL,
  RO,
  SIT,
  SWAY,
  TIP,
  TURN,
  type Joints,
  type Look,
  type Pose,
} from './doll.ts';

/** Seconds from one hop of somebody who dances to the next, when there is no tune to go by. */
export const HOP = 0.85;

/** From 0 to 1 and back, `each` seconds for all of it. */
export const beat = (t: number, each: number) => 0.5 - 0.5 * Math.cos((t / each) * Math.PI * 2);
/** Quick at first and then held, `f` being how far through they are. */
export const swing = (f: number) => 1 - (1 - clamp(f, 0, 1)) ** 3;

/** Where their joints ought to be for what they are doing. */
export function strike(k: Look, p: Pose, j: Joints) {
  const { act } = p;
  j.fill(0);
  j[LO] = j[RO] = 0.12;
  j[LB] = j[RB] = 0.22;
  j[LEAN] = Math.sin(p.t * 1.7 + p.n * 2) * 0.02;
  // Arms go with the legs, or are flung up by whoever is running.
  const go = Math.sin(p.step) * p.pace;
  j[LL] = -go * 0.55;
  j[RL] = go * 0.55;
  if (p.rest < 0) walks(j, p, go);
  else if (act === WORK) k.work(j, p);
  else if (act === HABIT) k.habit(j, p);
  else STANCES[act]?.(j, p);
}
function walks(j: Joints, { act, pace, step }: Pose, go: number) {
  j[LEAN] += 0.06 + pace * 0.07;
  j[SWAY] = Math.cos(step) * 0.035 * pace;
  if (act === DUCK || act === WATCH) {
    j[LL] = 2.7 + go * 0.3;
    j[RL] = 2.7 - go * 0.3;
    j[LO] = j[RO] = 0.35;
    j[LB] = j[RB] = 0.5;
    j[LEAN] = 0.24;
  }
  // One arm down to a suitcase.
  if (act === OFF) {
    j[RL] = 0.05;
    j[RO] = 0.3;
    j[RB] = 0;
    j[SWAY] -= 0.05;
  }
}
/** Holding on with one hand, on the way up. */
function waves(j: Joints, { t }: Pose) {
  j[RL] = 2.7;
  j[RO] = 0.3 + Math.sin(t * 5) * 0.3;
  j[RB] = 0.2;
  j[LL] = 0.7;
  j[LB] = 0.5;
}
/** What each does once they are where they are going. Whoever isn't in this only stands there. */
const STANCES: Readonly<Record<number, (j: Joints, p: Pose) => void>> = {
  [DUCK](j, { t }) {
    j[SIT] = 0.85;
    j[LEAN] = 0.5;
    j[LL] = j[RL] = 2.75;
    j[LO] = j[RO] = 0.5;
    j[LB] = j[RB] = 0.95;
    j[NOD] = -0.3 + Math.max(0, Math.sin(t * 1.1)) * 0.3;
    j[SWAY] = Math.sin(t * 22) * 0.012;
  },
  [CROSS](j, { t }) {
    j[RL] = 2.35 + Math.sin(t * 17) * 0.3;
    j[RO] = 0.25;
    j[RB] = 0.7;
    j[LO] = 0.62;
    j[LB] = 1.7;
    j[LL] = -0.3;
    j[LEAN] = 0.14;
    j[LIFT] = Math.max(0, Math.sin(t * 8.5)) * 0.04;
  },
  [SULK](j) {
    j[LL] = j[RL] = 0.75;
    j[LO] = j[RO] = -0.18;
    j[LB] = j[RB] = 1.75;
    j[NOD] = 0.3;
    j[LEAN] = -0.1;
  },
  [DANCE](j, { t }) {
    const b = (t * Math.PI * 2) / HOP;
    j[LIFT] = Math.abs(Math.sin(b / 2)) * 0.13;
    j[SWAY] = Math.sin(b / 2) * 0.15;
    j[TURN] = Math.sin(b / 4) * 0.7;
    j[LL] = 1.9 + Math.sin(b / 2) * 0.9;
    j[RL] = 1.9 - Math.sin(b / 2) * 0.9;
    j[LO] = j[RO] = 0.45;
    j[LB] = j[RB] = 0.6;
    j[TIP] = Math.sin(b / 2) * 0.2;
  },
  [HAIL](j, { t }) {
    j[RL] = 2.75;
    j[RO] = 0.35 + Math.sin(t * 11) * 0.32;
    j[RB] = 0.25;
    j[TIP] = 0.1;
  },
  [GIVE](j, { rest }) {
    const u = swing(rest / 0.6);
    j[LL] = j[RL] = 1.35 * u;
    j[LO] = j[RO] = -0.08;
    j[LB] = j[RB] = 0.3;
    j[LEAN] = 0.14 * u;
    j[NOD] = 0.1;
  },
  [POINT](j, { t }) {
    j[RL] = 1.6 + Math.sin(t * 6) * 0.05;
    j[RO] = 0;
    j[RB] = 0;
    j[LO] = 0.6;
    j[LB] = 1.7;
    j[LL] = -0.3;
  },
  [WATCH](j, { t }) {
    j[RL] = 2.2;
    j[RO] = 0.1;
    j[RB] = 1.45;
    j[NOD] = 0.06;
    j[HEAD] = Math.sin(t * 0.5) * 0.6;
  },
  [PACK](j, { t }) {
    const u = beat(t, 0.55);
    j[SIT] = 0.6;
    j[LEAN] = 0.55;
    j[LL] = 0.9 + u * 0.8;
    j[RL] = 0.9 + (1 - u) * 0.8;
    j[NOD] = -0.2;
  },
  [HOVER]: waves,
  [RISE]: waves,
  [SAIL](j, { t }) {
    const u = Math.sin(t * 2.3);
    j[SIT] = 0.9;
    j[LEAN] = -u * 0.32;
    j[LL] = j[RL] = 1.15 + u * 0.35;
    j[LO] = j[RO] = 0.1;
    j[LB] = j[RB] = 0.35 - u * 0.3;
  },
  [DOWN](j, { t }) {
    j[LL] = j[RL] = 1.2 + Math.sin(t * 5) * 0.2;
    j[LB] = j[RB] = 0.4;
  },
};
