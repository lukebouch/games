// Who a robot is, which stays with it all match, and how it feels just now, which passes. Two robots in one match
// should play like two different people.
import { clamp } from '../../../kit/math.ts';

export type Skill = {
  /** Seconds before they react to someone, radians a second they can turn, and how far off they aim at worst. */
  notice: number;
  turn: number;
  wild: number;
  /** Balls in a row, and seconds between bursts. */
  burst: [number, number];
  rest: [number, number];
  /** How much they dodge, 0 to 1, how far they look, in metres, and how much of a runner's way they allow for. */
  dodge: number;
  far: number;
  lead: number;
};
/** Easy, Normal and Hard, before each robot's own temper makes them its own. */
export const SKILLS: Skill[] = [
  { notice: 1.27, turn: 1.94, wild: 0.207, burst: [1, 3], rest: [1.2, 2.24], dodge: 0.15, far: 45, lead: 0.42 },
  { notice: 0.73, turn: 3, wild: 0.124, burst: [2, 4], rest: [0.6, 1.2], dodge: 0.36, far: 70, lead: 0.57 },
  { notice: 0.45, turn: 4.2, wild: 0.07, burst: [4, 7], rest: [0.22, 0.52], dodge: 0.57, far: 95, lead: 0.67 },
];

/** Each is 0 to 1, a half being usual, except `knack`. */
export type Temper = {
  /** The sort of player they are, which most of the rest leans towards. */
  style: Style;
  /** Pushes, stays out in the open, takes a hit as a reason to fight. */
  bold: number;
  /** Waits, holds a spot, takes the careful shot. */
  patient: number;
  /** A still hand, that settles rather than wobbles. */
  steady: number;
  /** Quick to see, and to react. */
  quick: number;
  /** Startles: flinches, spins round, runs from surprises. */
  jumpy: number;
  /** Keeps moving in a fight. */
  restless: number;
  /** 0 taps one ball at a time, 1 holds the trigger down. */
  spray: number;
  /** Fires a hair before the aim is on. */
  eager: number;
  /** 1 tops the hopper up at every pause, 0 runs it dry. */
  tidy: number;
  /** How good they are whatever their style, from -1 to 1. Most are near 0. */
  knack: number;
  // What they like, for choosing where to go and what to carry.
  /** Fighting from far off, and the Sniper. */
  range: number;
  /** Rooftops and towers, and tunnels and cellars. */
  high: number;
  under: number;
  /** Teammates nearby. */
  company: number;
  /** The long way round, to come at people from the side. */
  sly: number;
  /** Throwing grenades, and placing sentries. */
  grenades: number;
  sentries: number;
};
const KEYS = [
  'bold',
  'patient',
  'steady',
  'quick',
  'jumpy',
  'restless',
  'spray',
  'eager',
  'tidy',
  'range',
  'high',
  'under',
  'company',
  'sly',
  'grenades',
  'sentries',
] as const;
type Key = (typeof KEYS)[number];

/**
 * Sorts of player. Leaning each trait the same way, rather than each by chance, is what makes one robot play visibly
 * unlike another. A Wildcard is anyone.
 */
export const STYLES = ['Rusher', 'Anchor', 'Lurker', 'Support', 'Marksman', 'Wildcard'] as const;
export type Style = (typeof STYLES)[number];
const LEANS: Record<Style, Partial<Record<Key, number>>> = {
  /** Straight at people, on the move, trigger held down. */
  Rusher: {
    bold: 0.88,
    patient: 0.12,
    restless: 0.85,
    spray: 0.8,
    eager: 0.75,
    range: 0.15,
    jumpy: 0.2,
    sly: 0.3,
    company: 0.3,
    tidy: 0.3,
    grenades: 0.65,
  },
  /** Picks a spot and holds it. */
  Anchor: {
    patient: 0.88,
    bold: 0.3,
    steady: 0.75,
    restless: 0.15,
    spray: 0.3,
    range: 0.6,
    high: 0.65,
    sentries: 0.85,
    tidy: 0.8,
    sly: 0.2,
  },
  /** The long way round, to come at people from the side. */
  Lurker: {
    sly: 0.92,
    patient: 0.55,
    bold: 0.45,
    restless: 0.35,
    spray: 0.35,
    quick: 0.65,
    under: 0.65,
    company: 0.08,
    grenades: 0.55,
  },
  /** Sticks with a teammate and backs them up. */
  Support: {
    company: 0.92,
    tidy: 0.75,
    patient: 0.5,
    bold: 0.45,
    steady: 0.55,
    grenades: 0.75,
    sentries: 0.65,
    sly: 0.2,
  },
  /** Far off and careful. */
  Marksman: {
    range: 0.92,
    steady: 0.85,
    patient: 0.75,
    spray: 0.1,
    high: 0.7,
    restless: 0.2,
    eager: 0.3,
    bold: 0.35,
    company: 0.25,
  },
  Wildcard: {},
};
/** How far a trait strays from its style's lean. */
const STRAY = 0.5;

/** A new robot's temper, of a style chosen by chance unless given. Jumpy ones are seldom also bold. */
export function temperOf(rnd: () => number, style: Style = STYLES[Math.floor(rnd() * STYLES.length)]): Temper {
  const lean = LEANS[style];
  const t = { style, knack: rnd() + rnd() - 1 } as Temper;
  for (const k of KEYS) {
    const u = rnd();
    const l = lean[k];
    t[k] = l === undefined ? u : clamp(l + (u - 0.5) * STRAY, 0, 1);
  }
  t.jumpy = clamp(t.jumpy - (t.bold - 0.5) * 0.4, 0, 1);
  return t;
}

/** From -1 to 1. */
const off = (v: number) => v * 2 - 1;
/**
 * The match's skill as this one plays it: some robots are better and some worse, but Easy, Normal and Hard keep their
 * order on the whole. Changes are even either way in proportion, so the middle stays put.
 */
export function skillOf(s: Skill, t: Temper): Skill {
  const x = (base: number, by: number) => base * Math.exp(by);
  return {
    notice: x(s.notice, -0.35 * off(t.quick) - 0.25 * t.knack),
    turn: x(s.turn, 0.2 * off(t.quick) + 0.12 * t.knack),
    wild: x(s.wild, -0.4 * off(t.steady) - 0.3 * t.knack),
    burst: [
      Math.max(1, Math.round(x(s.burst[0], 0.6 * off(t.spray)))),
      Math.max(1, Math.round(x(s.burst[1], 0.6 * off(t.spray)))),
    ],
    rest: [x(s.rest[0], -0.7 * off(t.spray)), x(s.rest[1], -0.7 * off(t.spray))],
    dodge: clamp(x(s.dodge, 0.5 * off(t.restless)), 0, 1),
    far: x(s.far, 0.15 * off(t.range) + 0.1 * t.knack),
    lead: clamp(x(s.lead, 0.15 * t.knack), 0, 1),
  };
}

/** How a robot feels, which passes. Each is 0 to 1. */
export class Mood {
  /** Just hit or surprised. Fades in a couple of seconds. */
  shaken = 0;
  /** Just splatted, and fading over a dozen seconds. */
  sore = 0;
  /** Splats this life, as confidence. */
  hot = 0;
  /** Who splatted them last, or 0. */
  by = 0;
  /**
   * Splatted again and again without splatting anyone, and playing recklessly for it. Fades over a minute or so, and a
   * splat of their own soon mends it.
   */
  tilt = 0;
  tick() {
    this.shaken *= 0.994;
    this.sore *= 0.9985;
    this.tilt *= 0.9998;
  }
  /** Out, having splatted `got` this life. The jumpy tilt quicker and the steady slower. */
  out(t: Temper, got: number) {
    this.tilt = got ? this.tilt * 0.4 : Math.min(1, this.tilt + 0.25 + 0.2 * t.jumpy - 0.15 * t.steady);
  }
}

/** How ready they are to push and stand in the open just now: who they are and what they feel. */
export const daring = (t: Temper, m: Mood) =>
  clamp(t.bold + 0.25 * m.hot - 0.3 * m.shaken * t.jumpy + 0.5 * m.sore * off(t.bold) + 0.35 * m.tilt, 0, 1);
