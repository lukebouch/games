// How somebody holds themselves at each instrument, and in each sort of seat, and what is in their hands as they do.
// The arena draws them so (screen/given.ts Hang).
import type { Rig } from '../../../kit/three/rig.ts';
import type { Hang } from '../screen/given.ts';
import { CREAM, RED, TAU, both, clamp } from '../toys/craft.ts';
import type { PoseName } from './company.ts';
import type { Kind } from './kinds.ts';
import {
  ROUND,
  accordion,
  alphorn,
  bass,
  bow,
  conch,
  fiddle,
  guitar,
  lap,
  mallet,
  stroke,
  washboard,
  type Drawn,
} from './models.ts';

type Three = [number, number, number];
/** A Hang that is written over each frame, with how far from where they sit they are drawn: ahead, and up. */
export type Posed = Hang & {
  hands: [Three, Three];
  legs: [[number, number], [number, number]];
  up: number;
  nod: number;
  turn: number;
  ahead: number;
  rise: number;
};
export const newPosed = (): Posed => ({
  yaw: 0,
  pitch: 0,
  roll: 0,
  up: CHEST,
  hands: [
    [0, 0, 0],
    [0, 0, 0],
  ],
  legs: [
    [0, 0],
    [0, 0],
  ],
  nod: 0,
  turn: 0,
  ahead: 0,
  rise: 0,
});
/**
 * From their feet to where they turn about when they lean (arena.ts), and to the joint of their hips, at the size they
 * are drawn.
 */
const CHEST = 1.25;
const HIP = 0.677;
/** The size they are drawn at, and how high the middle of their hips is before that (screen/models.ts). */
const SIZE = 0.94;
const MIDDLE = 0.67;
/** How far their hips are over what they sit on, and how long a shin is with the foot on it, and a thigh. */
export const OVER = 0.1;
const SHIN = 0.376;
const THIGH = 0.3;
const hand = (p: Posed, s: number, x: number, y: number, z: number) => {
  const h = p.hands[s < 0 ? 0 : 1];
  h[0] = x;
  h[1] = y;
  h[2] = z;
};
/**
 * Puts a hand on something that stands by itself, that far from where their feet are, however they lean. Only once the
 * rest of them is where it should be.
 */
function onto(p: Posed, s: number, x: number, y: number, z: number) {
  const c = Math.cos(p.pitch);
  const n = Math.sin(p.pitch);
  const C = Math.cos(p.roll);
  const N = Math.sin(p.roll);
  const over = CHEST - HIP;
  const up = y - (HIP + p.rise + over * c);
  const back = z - (over * n - p.ahead);
  const high = up * c + back * n;
  hand(p, s, (x * C - high * N) / SIZE, (x * N + high * C + CHEST) / SIZE - MIDDLE, (back * c - up * n) / SIZE);
}
const leg = (p: Posed, s: number, thigh: number, knee: number) => {
  const l = p.legs[s < 0 ? 0 : 1];
  l[0] = thigh;
  l[1] = knee;
};
/** Sat with their hips that far over the floor, and their feet on it if they reach. */
const seated = (p: Posed, hip: number) => {
  const bend = Math.acos(clamp((hip - SHIN) / THIGH, 0.25, 0.8));
  for (const s of both) leg(p, s, bend, -bend);
  p.rise = hip - HIP;
};
/** Which way round their left hand is on the neck of whatever has one, by the bar. */
const FRETS = [-0.46, -0.58, -0.4, -0.52] as const;
/** How far out an accordion is. */
const drawn = (o: Drawn) =>
  clamp(0.5 + 0.42 * Math.sin((o.beat * Math.PI) / (o.busy > 1 ? 1 : 2)) + o.flash * 0.25, 0.05, 1);
/** How far down a hand that hits things is, 1 as it lands, and which way round a thing they have got to. */
const blow = (beat: number, each: number, on: number) => {
  const f = (((beat * each - on) % 1) + 1) % 1;
  return f < 0.25 ? 1 - f * 4 : f < 0.6 ? 0 : (f - 0.6) / 0.4;
};

/** What the beat has them do: how often their hand comes round, a foot tapping, and how lively they may be. */
const moves = { each: 1, on: 0, tap: 0, lively: 1 };
/** How they hold themselves at each, once `playing` has them on their feet and going with the beat. */
const HOLDS: Record<Kind, (p: Posed, o: Drawn, m: typeof moves) => void> = {
  guitar(p, o, m) {
    const { beat, busy, flash } = o;
    const { each, tap } = m;
    seated(p, 0.44 + OVER);
    p.legs[1][0] += 0.12 * tap;
    const at = FRETS[Math.floor(beat / 4) & 3];
    const s = stroke(beat, each) * (0.05 + 0.03 * busy) + flash * 0.05;
    hand(p, -1, 0.06 + at * 0.95, 0.32 - at * 0.29, -0.4);
    hand(p, 1, 0.13, 0.3 + s, -0.43);
    p.turn = 0.28;
    p.nod += 0.1;
  },
  bass(p, o, m) {
    const { beat } = o;
    const { each } = m;
    const at = [1.32, 1.18, 1.4, 1.24][Math.floor(beat / 2) & 3];
    hand(p, -1, -0.17, at / 0.94 - 0.67, -0.46);
    hand(p, 1, 0.06 + 0.05 * stroke(beat, Math.min(2, each)), 0.3, -0.5);
    p.turn = -0.22;
  },
  washboard(p, o, m) {
    const { beat, flash } = o;
    const { each } = m;
    for (const s of both) hand(p, s, s * 0.11, 0.27 + s * 0.13 * stroke(beat, each) + flash * 0.04, -0.41);
    p.nod += 0.08;
  },
  pan: (p, o, m) => strikes(p, o, m, false),
  drums: (p, o, m) => strikes(p, o, m, true),
  fiddle(p, o, m) {
    const { on } = m;
    const [x, y, z] = bowing(o);
    hand(p, -1, -0.42, 0.61, -0.56);
    hand(p, 1, x, y, z);
    p.turn = 0.32;
    p.nod = 0.06 + 0.05 * on;
    p.roll -= 0.04;
  },
  accordion(p, o) {
    const out = 0.08 + drawn(o) * 0.15 + 0.13;
    for (const s of both) hand(p, s, s * out, 0.31, -0.33);
    p.pitch += 0.05;
  },
  alphorn(p, o, m) {
    if (o.look < 0) {
      behindIt(p, m);
      return;
    }
    hand(p, -1, -0.07, 0.62, -0.52);
    hand(p, 1, 0.07, 0.66, -0.44);
    p.nod = -0.02;
    p.roll *= 0.4;
    p.pitch *= 0.4;
    leg(p, -1, 0.1, 0);
    leg(p, 1, -0.12, 0);
  },
  conch(p, o) {
    const { flash } = o;
    for (const s of both) hand(p, s, s * (s > 0 ? 0.13 : 0.16), 0.68 + flash * 0.05, s > 0 ? -0.42 : -0.55);
    p.nod = -0.12 - 0.12 * flash;
    p.pitch += 0.06;
  },
  organ(p, o, m) {
    const { beat, busy, flash } = o;
    const { lively } = m;
    seated(p, 0.52 + OVER);
    for (const s of both) {
      const n = Math.floor((beat * (busy + 1)) / 2 + (s > 0 ? 0 : 0.5));
      hand(
        p,
        s,
        s * 0.2 + 0.09 * Math.sin(n * 2.1 + s),
        0.36 + 0.03 * Math.abs(Math.sin((beat * (busy + 1) * Math.PI) / 2)) + flash * 0.12,
        s > 0 ? -0.56 : -0.46,
      );
    }
    p.pitch = -0.08 + 0.2 * flash * lively;
    p.nod += 0.06;
  },
};
/** With a mallet in either hand, over one drum or `wide` over three. */
function strikes(p: Posed, { beat, flash }: Drawn, { each }: typeof moves, wide: boolean) {
  for (const s of both) {
    const n = Math.floor((beat * each) / 2 + (s > 0 ? 0.5 : 0));
    const down = beat ? blow(beat, each / 2, s > 0 ? 0.5 : 0) : 0.4;
    const mid = wide && n % 3 === 0;
    const low = 0.12 * down;
    if (wide) hand(p, s, s * (mid ? 0.2 : 0.46), 0.56 - low + 0.12 * flash * (1 - down), mid ? -0.5 : -0.36);
    else {
      const x = s * 0.17 + 0.05 * Math.sin(n * 2.4);
      hand(p, s, x, 0.52 - low + 0.05 * flash * (1 - down), -0.38 - 0.05 * Math.cos(n * 1.7));
    }
  }
  p.nod += 0.12;
  p.pitch -= 0.04;
}
/** The island's own alphorn lies low, so they sit down behind it with a leg to either side and bend to it. */
function behindIt(p: Posed, m: typeof moves) {
  p.pitch = -0.72;
  p.roll = 0;
  p.nod = -0.3;
  p.rise = 0.13 - HIP;
  p.ahead = -0.4;
  for (const s of both) leg(p, s, 2.33, -0.1);
  p.legs[1][1] += 0.1 * m.tap;
  onto(p, -1, -0.09, 0.53, -0.54);
  onto(p, 1, 0.09, 0.5, -0.45);
}

/** At an instrument. `lively` is 0 for those who asked for less motion, and otherwise 1. */
export function playing(p: Posed, kind: Kind, o: Drawn, lively: number) {
  const { beat, busy, flash } = o;
  const on = Math.max(0, stroke(beat, 1)) ** 2 * lively;
  const tap = Math.max(0, stroke(beat, 1)) * lively;
  const sway = Math.sin((beat * Math.PI) / 2) * lively;
  p.pitch = 0.1 * flash * lively;
  p.roll = 0.035 * sway * (1 + busy * 0.4);
  p.nod = 0.1 + 0.1 * on * (1 + busy * 0.3);
  p.turn = 0;
  p.ahead = 0;
  p.rise = 0;
  leg(p, -1, 0, 0);
  leg(p, 1, 0.16 * tap, -0.3 * tap);
  moves.each = [1, 2, 4][busy];
  moves.on = on;
  moves.tap = tap;
  moves.lively = lively;
  HOLDS[kind](p, o, moves);
}
/** Where the hand with the bow in it is. */
function bowing(o: Drawn): Three {
  const s = 0.5 + 0.5 * Math.sin(o.beat * Math.PI * [0.5, 1, 2][o.busy]);
  return [-0.06 + 0.26 * s, 0.66 - 0.05 * s, -0.5 - 0.04 * s];
}
/** What they hold as they play, or as much of it as goes with them, drawn from where their feet are. */
export function held(r: Rig, kind: Kind, o: Drawn, p: Posed) {
  r.push();
  HELD[kind]?.(r, o, p);
  r.pop();
}
const HELD: Partial<Record<Kind, (r: Rig, o: Drawn, p: Posed) => void>> = {
  guitar(r, o) {
    lap(r).move(0.06, 0.32, -0.32).rz(-0.3).rx(0.08);
    guitar(r, o);
  },
  bass(r, o) {
    r.move(0.11, 0, -0.4).rz(0.17).ry(-0.35).rx(0.04);
    bass(r, o);
  },
  washboard(r, o) {
    lap(r).move(0, 0.3, -0.3).rx(0.06);
    washboard(r, o);
  },
  fiddle(r, o) {
    lap(r);
    const [x, y, z] = bowing(o);
    r.push().move(-0.14, 0.66, -0.2).ry(0.62).rx(-0.02).rz(-0.24);
    fiddle(r, o);
    r.pop();
    r.move(x, y + 0.03, z)
      .ry(0.24)
      .rz(-0.1);
    bow(r);
  },
  accordion(r, o) {
    lap(r).move(0, 0.31, -0.34);
    accordion(r, o, drawn(o));
  },
  conch(r, o) {
    lap(r)
      .move(0, 0.79, -0.31)
      .rx(0.12 + o.flash * 0.15);
    conch(r, o);
  },
  pan: (r, _, p) => mallets(r, p, false),
  drums: (r, _, p) => mallets(r, p, true),
};
/** One in either hand, over three drums or a pan. */
function mallets(r: Rig, p: Posed, drums: boolean) {
  lap(r);
  for (const s of both) {
    const [x, y, z] = p.hands[s < 0 ? 0 : 1];
    r.push()
      .move(x, y + 0.02, z - 0.03)
      .ry(drums ? -s * (Math.abs(x) > 0.3 ? 0.35 : -0.1) : s * 0.2)
      .rx(-0.2 - (0.55 - y) * 2.2);
    mallet(r, drums ? CREAM : RED);
    r.pop();
  }
}
/** What of it isn't in their hands and doesn't go with them, for as long as they play. */
export function planted(r: Rig, kind: Kind, o: Drawn) {
  if (kind !== 'alphorn') return;
  if (o.look < 0) r.limb(0, 0.585, -0.29, 0, 0.51, -0.36, 0.055, '#3a2417');
  else alphorn(r, o, 1.36, -0.3);
}

/** How they sit in each. `t`, `n`, `tip` and `far` are as `sitting` has them, and `kick` swings from -1 to 1. */
const SITS: Record<PoseName, (p: Posed, t: number, n: number, kick: number, tip: number, far: number) => void> = {
  bench(p, _t, n, kick) {
    hand(p, -1, -0.2, 0.17, -0.3);
    hand(p, 1, 0.2, 0.17, -0.3);
    p.ahead = 0.05;
    leg(p, n & 1 ? 1 : -1, 1.12, -0.95 + 0.12 * kick);
    p.pitch = 0.05;
  },
  pew(p) {
    hand(p, -1, -0.05, 0.18, -0.33);
    hand(p, 1, 0.05, 0.18, -0.34);
    p.nod += 0.12;
    p.ahead = 0.03;
  },
  table(p) {
    hand(p, -1, -0.14, 0.52, -0.5);
    hand(p, 1, 0.17, 0.52, -0.46);
    p.pitch = -0.1;
    p.nod += 0.04;
  },
  lounge(p, t, n) {
    p.pitch = 0.62;
    p.ahead = -0.1;
    for (const s of both) {
      hand(p, s, s * 0.15, 0.86, 0.2);
      leg(p, s, 0.95, -0.06);
    }
    if (Math.floor(t / 9 + n) & 1) leg(p, 1, 1.5, -1.25);
    else leg(p, -1, 1, 0);
    p.nod = 0.16;
  },
  edge(p, t, n) {
    for (const s of both) {
      hand(p, s, s * 0.47, 0.05, 0.05);
      leg(p, s, 1.3, -1.15 + 0.3 * Math.sin(t * 2.4 + n + (s > 0 ? 0 : 2.4)));
    }
    p.pitch = 0.1;
    p.ahead = 0.06;
  },
  log(p, _t, _n, kick) {
    for (const s of both) {
      hand(p, s, s * 0.13, 0.24, -0.36);
      leg(p, s, 1.36, -1.2 + s * 0.05 + 0.08 * kick * s);
    }
    p.pitch = -0.14;
    p.nod += 0.02;
    p.ahead = 0.17;
  },
  throne(p, _t, _n, kick) {
    for (const s of both) hand(p, s, s * 0.5, 0.35, -0.26);
    leg(p, -1, 1.2, -1.1);
    leg(p, 1, 1.5, -0.75 + 0.08 * kick);
    p.pitch = 0.08;
    p.nod -= 0.08;
    p.ahead = 0.02;
  },
  rocker(p, _t, _n, _kick, tip) {
    for (const s of both) {
      hand(p, s, s * 0.32, 0.27, -0.24);
      leg(p, s, 1.15 - tip * 1.2, -1.02 + tip * 1.5);
    }
    p.pitch = 0.14 + tip;
  },
  swing(p, _t, _n, _kick, tip) {
    for (const s of both) {
      hand(p, s, s * 0.375, 1.02, -0.03);
      leg(p, s, 1.25 - tip * 0.9, -0.95 + tip * 2.6);
    }
    p.pitch = tip * 1.35;
    p.nod += tip * 0.3;
  },
  seesaw(p, _t, _n, _kick, tip, far) {
    for (const s of both) {
      hand(p, s, s * 0.15, 0.27, -0.35);
      leg(p, s, 1.05 + 0.4 * Math.max(0, far), -0.75 - 0.65 * Math.max(0, far));
    }
    p.pitch = tip * 0.7;
    p.nod -= 0.05 * far;
  },
};
/**
 * In a seat. `t` is seconds, `n` a number that is theirs, `turn` how far to the left of the way they face they look,
 * and `tip` how far whatever they are on leans back with them: a swing, a rocking chair or a seesaw. `far` is how far
 * down their end of a seesaw is, from -1 to 1.
 */
export function sitting(p: Posed, pose: PoseName, t: number, n: number, turn: number, tip = 0, far = 0) {
  const idle = Math.sin(t * 1.3 + n);
  const kick = Math.sin(t * 2.1 + n * 1.7);
  p.pitch = 0;
  p.roll = 0;
  p.nod = 0.02 * idle;
  p.turn = clamp(turn, -1.25, 1.25);
  p.ahead = 0;
  p.rise = OVER - HIP;
  for (const s of both) leg(p, s, 1.12, -1.02);
  SITS[pose](p, t, n, kick, tip, far);
}
/**
 * Where they are drawn so that their hips are at a place and they lean about them, written into `out`. `yaw` is the way
 * they face.
 */
export function rest(p: Posed, out: { x: number; y: number; z: number }, x: number, y: number, z: number, yaw: number) {
  const over = CHEST - HIP;
  const back = over * Math.sin(p.pitch) - p.ahead;
  out.x = x + Math.sin(yaw) * back;
  out.z = z + Math.cos(yaw) * back;
  out.y = y;
  p.yaw = yaw;
  p.up = HIP + p.rise + over * Math.cos(p.pitch);
}
/**
 * Where the hips of somebody in a rocking chair have got to that leans back by `tilt`: ahead of where they are when it
 * is still, and up.
 */
export const rocked = (tilt: number, high: number): readonly [ahead: number, up: number] => [
  ROUND * -tilt + (ROUND - high) * Math.sin(tilt),
  (ROUND - high) * (1 - Math.cos(tilt)),
];
/** One end of a seesaw goes up as the other comes down, and somebody on their own at one end is down for good. */
export const teeter = (t: number, near: boolean, out: boolean) =>
  near && out ? Math.sin((t * TAU) / 2.6) : near ? 1 : -1;
