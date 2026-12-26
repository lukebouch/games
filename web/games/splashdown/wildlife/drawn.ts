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
/** Eases it toward what it is doing now, `dt` seconds on, and fills in `pose`. `t` is as in Stage.now. */
export function settle(
  d: Drawn,
  l: Land | null,
  k: Kind,
  a: At,
  act: Act,
  n: number,
  look: number,
  t: number,
  dt: number,
) {
  const p = pose;
  const what = act[0];
  const still = a.rest >= 0;
  const there = still && a.rest > 0.5;
  const fresh = !d.seen;
  const ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-dt * rate));
  ground = l;
  under = d;
  kind = k;
  size = look === YOUNG ? SMALL : 1;
  p.n = n;
  p.look = look;
  p.act = what;
  p.rest = a.rest;
  p.t = t;
  p.off = a.off;
  p.v = a.v / size;
  p.s = a.s / size;
  const air = what === FLY ? a.off > 0.25 : a.off > 0;
  const aloft = air && what !== 10;
  const yaw = Math.atan2(-a.dx, -a.dz);
  const was = d.yaw;
  const y0 = d.y;
  // Where it is it is, but for a step up or down, or a change of mind, which it is a moment about.
  const jump = Math.hypot(a.x - d.x, a.z - d.z);
  const slide = jump > 6 ? 1 : ease(jump > 0.8 ? 14 : 30);
  d.x += (a.x - d.x) * slide;
  d.z += (a.z - d.z) * slide;
  d.y += (a.y - d.y) * (jump > 6 ? 1 : ease(a.off ? 30 : 13));
  d.yaw = angle(d.yaw + angle(yaw - d.yaw) * ease(aloft ? 6 : a.v > 5 ? 9 : 5.5));
  const spin = dt > 0 && !fresh ? angle(d.yaw - was) / dt : 0;
  const rise = dt > 0 && !fresh ? (d.y - y0) / dt : 0;
  const lifts = nowAndThen(p, 6.7, 1.8, 1) > 0;
  const eats = GRAZES.includes(k.name) ? !lifts : SNIFFS.includes(k.name) ? nowAndThen(p, 7.9, 2.6, 1) > 0 : false;
  const to = (
    of: 'down' | 'lie' | 'alert' | 'warn' | 'spread' | 'go' | 'turn' | 'lean' | 'climb',
    v: number,
    rate: number,
  ) => {
    d[of] += (v - d[of]) * ease(rate);
  };
  to(
    'down',
    there && ((what === CALM && eats) || (what === DRINK && a.rest % 6.5 < 4.6) || (what === GO && eats)) ? 1 : 0,
    3.2,
  );
  to('lie', what === SLEEP && there ? 1 : 0, 2.4);
  to(
    'alert',
    what === LOOK || (what === PERCH && k.name === 'macaw' && lifts) ? 1 : what === BOLT || what === BALL ? 0.6 : 0,
    7,
  );
  to('warn', what === WARN && a.rest > 0 ? 1 : what === CHARGE ? 0.75 : 0, 6);
  to('spread', aloft ? 1 : 0, 9);
  to('go', still || what === FLY ? 0 : clamp01(a.v / (paceOf(k.pace, what) * 0.55)), 14);
  if (!still) d.gait = what === GO ? 1 : what === BOLT || what === CHARGE || what === HIDE ? 2 : 0;
  // Looks about with its head while the rest of it stands.
  to(
    'turn',
    what === LOOK
      ? angle(yaw - d.yaw)
      : there && d.down < 0.5 && what !== SLEEP
        ? Math.sin(t * 0.7 + n * 2.3) * 0.6 * (what === CALM || what === PERCH || what === GO ? 1 : 0.2)
        : 0,
    4,
  );
  to(
    'lean',
    aloft ? Math.max(-0.75, Math.min(0.75, spin * 0.45)) : a.v > 5 ? Math.max(-0.18, Math.min(0.18, spin * 0.07)) : 0,
    5,
  );
  to('climb', a.off ? Math.max(-0.7, Math.min(0.7, Math.atan2(rise, Math.max(3, a.v)))) : 0, 7);
  d.seen = true;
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
  const c = l ? cellAt(l, d.x, d.z) : -1;
  p.wet = l && !a.off && depthAt(l, c) > 0.1 ? Math.max(0, l.water[c] - d.y) : 0;
  sin = Math.sin(d.yaw);
  cos = Math.cos(d.yaw);
}
