// An animal as it is drawn: how it stands and holds its head, eased from one thing it does to the next. way.ts says
// where it is, and this makes a pose of that for the models.
import { angle } from '../../../kit/math.ts';
import { clamp01, nowAndThen, type Pose } from './bones.ts';
import { SMALL, YOUNG, type Kind } from './kinds.ts';
import { cellAt, depthAt, restAt, type Land } from './land.ts';
import {
  BALL,
  BOLT,
  CALM,
  CHARGE,
  DRINK,
  FLY,
  GO,
  HIDE,
  LEAP,
  LOOK,
  PERCH,
  SLEEP,
  WARN,
  paceOf,
  type Act,
  type At,
} from './way.ts';

/** Which kinds have their heads down most of the time that nothing is happening. */
const GRAZES = ['bison', 'elk', 'deer', 'goat', 'cow', 'rabbit', 'marmot', 'hen', 'goose', 'crow', 'armadillo'];
const SNIFFS = ['bear', 'fox', 'moose', 'raccoon', 'duck', 'crab', 'roadrunner', 'beaver'];

/** One of these for each animal, for as long as it is about. */
export type Drawn = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  down: number;
  lie: number;
  alert: number;
  warn: number;
  spread: number;
  turn: number;
  lean: number;
  climb: number;
  go: number;
  gait: number;
  seen: boolean;
};
export const newDrawn = (): Drawn => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  down: 0,
  lie: 0,
  alert: 0,
  warn: 0,
  spread: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  go: 0,
  gait: 0,
  seen: false,
});
/** The one pose there is, filled in for each animal as it is drawn, and the ground it stands on. */
let ground: Land | null = null;
let under: Drawn;
let kind: Kind;
let size = 1;
let sin = 0;
let cos = 1;
export const pose: Pose = {
  n: 0,
  look: 0,
  act: 0,
  rest: 0,
  v: 0,
  s: 0,
  off: 0,
  t: 0,
  gait: 0,
  go: 0,
  down: 0,
  lie: 0,
  alert: 0,
  warn: 0,
  spread: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  wet: 0,
  coat: [],
  paint: () => '#fff',
  load: null,
  far: 0,
  floor(x, z) {
    if (!ground) return 0;
    // Turned as it is, z being behind it.
    const y =
      restAt(ground, kind.needs, under.x + (x * cos + z * sin) * size, under.z + (z * cos - x * sin) * size) - under.y;
    return Math.abs(y) > 1.3 ? 0 : y / size;
  },
};
/** One to draw: what it is at and where that has it, and how it was drawn last. */
type Doer = { readonly k: Kind; readonly look: number; readonly act: Act; readonly at: At; readonly d: Drawn };
/** How much of the way each goes toward what it is to be in one go, by how fast it does, at first all of it. */
let fresh = false;
let step = 0;
const ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-step * rate));
const toward = (from: number, to: number, rate: number) => from + (to - from) * ease(rate);
/** What it did this frame: how fast it turned, in radians a second, and how fast it rose, in metres a second. */
const did = { spin: 0, rise: 0 };

/**
 * Eases it toward what it is doing now, `dt` seconds on, and fills in `pose`. `n` is which of them it is, and `t` is as
 * in Stage.now.
 */
export function settle(b: Doer, l: Land | null, n: number, t: number, dt: number) {
  const { d } = b;
  const { off, rest } = b.at;
  const aloft = (b.act[0] === FLY ? off > 0.25 : off > 0) && b.act[0] !== LEAP;
  fresh = !d.seen;
  step = dt;
  ground = l;
  under = d;
  kind = b.k;
  size = b.look === YOUNG ? SMALL : 1;
  describe(b, n, t);
  follow(b, aloft);
  hold(b, rest > 0.5);
  if (rest < 0) d.gait = gaitOf(b.act[0]);
  tilt(b, aloft);
  d.seen = true;
  copy(d);
  const c = l ? cellAt(l, d.x, d.z) : -1;
  pose.wet = l && !off && depthAt(l, c) > 0.1 ? Math.max(0, l.water[c] - d.y) : 0;
  sin = Math.sin(d.yaw);
  cos = Math.cos(d.yaw);
}
/** What is so whatever it was at before. */
function describe({ look, act, at }: Doer, n: number, t: number) {
  const p = pose;
  p.n = n;
  p.look = look;
  p.act = act[0];
  p.rest = at.rest;
  p.t = t;
  p.off = at.off;
  p.v = at.v / size;
  p.s = at.s / size;
}
/** Where it is it is, but for a step up or down, or a change of mind, which it is a moment about. */
function follow({ d, at }: Doer, aloft: boolean) {
  const yaw0 = d.yaw;
  const y0 = d.y;
  const jump = Math.hypot(at.x - d.x, at.z - d.z);
  const leaps = jump > 6;
  const slide = leaps ? 1 : ease(jump > 0.8 ? 14 : 30);
  d.x += (at.x - d.x) * slide;
  d.z += (at.z - d.z) * slide;
  d.y += (at.y - d.y) * (leaps ? 1 : ease(at.off ? 30 : 13));
  const turns = at.v > 5 ? 9 : 5.5;
  d.yaw = angle(d.yaw + angle(Math.atan2(-at.dx, -at.dz) - d.yaw) * ease(aloft ? 6 : turns));
  const moves = step > 0 && !fresh;
  did.spin = moves ? angle(d.yaw - yaw0) / step : 0;
  did.rise = moves ? (d.y - y0) / step : 0;
}
/** Those acts it eats at, if its kind does, once it is `there`. */
const EATS: ReadonlySet<number> = new Set([CALM, GO]);
const ALERT: Readonly<Record<number, number>> = { [LOOK]: 1, [BOLT]: 0.6, [BALL]: 0.6 };
const WARNS: Readonly<Record<number, number>> = { [WARN]: 1, [CHARGE]: 0.75 };
/** How it holds its head and its body. */
function hold({ d, at, act, k }: Doer, there: boolean) {
  const [what] = act;
  const lifts = nowAndThen(pose, 6.7, 1.8, 1) > 0;
  const down = there && ((EATS.has(what) && eats(k, lifts)) || (what === DRINK && at.rest % 6.5 < 4.6));
  const perks = what === PERCH && k.name === 'macaw' && lifts;
  const paws = what !== WARN || at.rest > 0;
  d.down = toward(d.down, down ? 1 : 0, 3.2);
  d.lie = toward(d.lie, what === SLEEP && there ? 1 : 0, 2.4);
  d.alert = toward(d.alert, perks ? 1 : (ALERT[what] ?? 0), 7);
  d.warn = toward(d.warn, paws ? (WARNS[what] ?? 0) : 0, 6);
  const goes = at.rest < 0 && what !== FLY;
  d.go = toward(d.go, goes ? clamp01(at.v / (paceOf(k.pace, what) * 0.55)) : 0, 14);
}
/** Whether its kind has its head down now, those that graze but for `lifts`. */
function eats(k: Kind, lifts: boolean): boolean {
  if (GRAZES.includes(k.name)) return !lifts;
  return SNIFFS.includes(k.name) && nowAndThen(pose, 7.9, 2.6, 1) > 0;
}
/** Which of its gaits goes with an act, as gaits.ts counts them. */
function gaitOf(what: number): number {
  if (what === GO) return 1;
  return what === BOLT || what === CHARGE || what === HIDE ? 2 : 0;
}
const within = (most: number, v: number) => Math.max(-most, Math.min(most, v));
/** How it spreads its wings, leans into a turn, and looks about with its head while the rest of it stands. */
function tilt({ d, at }: Doer, aloft: boolean) {
  d.spread = toward(d.spread, aloft ? 1 : 0, 9);
  d.turn = toward(d.turn, glance(d, at), 4);
  const lean = at.v > 5 ? within(0.18, did.spin * 0.07) : 0;
  d.lean = toward(d.lean, aloft ? within(0.75, did.spin * 0.45) : lean, 5);
  d.climb = toward(d.climb, at.off ? within(0.7, Math.atan2(did.rise, Math.max(3, at.v))) : 0, 7);
}
function glance(d: Drawn, at: At): number {
  const { act: what, t, n } = pose;
  if (what === LOOK) return angle(Math.atan2(-at.dx, -at.dz) - d.yaw);
  if (at.rest <= 0.5 || d.down >= 0.5 || what === SLEEP) return 0;
  const far = what === CALM || what === PERCH || what === GO ? 1 : 0.2;
  return Math.sin(t * 0.7 + n * 2.3) * 0.6 * far;
}
function copy(d: Drawn) {
  const p = pose;
  p.down = d.down;
  p.lie = d.lie;
  p.alert = d.alert;
  p.warn = d.warn;
  p.spread = d.spread;
  p.go = d.go;
  p.gait = d.gait;
  p.turn = d.turn;
  p.lean = d.lean;
  p.climb = d.climb;
}
