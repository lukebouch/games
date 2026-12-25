// How a small animal on four legs holds itself, eased from one thing it does to the next: how low, which way it looks,
// and what its ears and tail say of that. Its feet are in feet.ts, and body.ts draws what comes of it.
import { angle, clamp } from '../../../kit/math.ts';
import { nowAndThen, type Pose } from '../wildlife/bones.ts';
import { framed, newFoot, offGround, steps, type Foot } from './feet.ts';
import { BEG, DIG, GREET, LIE, LOOK, ROLL, SCRATCH, SIT, SLEEP, SNIFF, STRETCH } from './kinds.ts';
import { ABOARD, GLADLY, GOING, GROUND, MOPES, POINTS, ROOTS, SHAKES, type Pal, type Spot } from './pal.ts';
import { BUTT } from './told.ts';

/** Everything eased, 0 to 1 unless it says otherwise. */
export type Moves = {
  feet: Foot[];
  /** How far round in a stride it is, from 0 to 1, and whether that is a walk, a trot or a gallop. */
  round: number;
  gait: number;
  /** Nothing is known yet of how it was. */
  fresh: boolean;
  /** The ground under its chest and under its hips, as it feels it. */
  front: number;
  back: number;
  sit: number;
  lie: number;
  curl: number;
  bow: number;
  beg: number;
  roll: number;
  shake: number;
  scratch: number;
  dig: number;
  down: number;
  point: number;
  butt: number;
  /** Off the ground, afloat, and how much of a stride it takes. */
  air: number;
  swim: number;
  go: number;
  /** How far round and up it looks, in radians, from the way its chest faces and from level. */
  turn: number;
  tilt: number;
  cock: number;
  /** Its tail: how much it wags, how high it is held, how far it hangs to one side, and where in a wag it is. */
  wag: number;
  tail: number;
  drag: number;
  beat: number;
  /** Its ears: pricked, or laid back below 0, how they flap as it runs, in radians, and how fast they do. */
  prick: number;
  flap: number;
  flying: number;
  mouth: number;
  shut: number;
  sad: number;
  /** How far it leans into a turn, in radians, and its nose up as it jumps. */
  lean: number;
  climb: number;
  /** How it faced and how high its chest was a frame ago, and how fast it turns, in radians a second. */
  yaw: number;
  y: number;
  spun: number;
};
export const newMoves = (): Moves => ({
  feet: [newFoot(), newFoot(), newFoot(), newFoot()],
  round: 0,
  gait: 0,
  fresh: true,
  front: 0,
  back: 0,
  sit: 0,
  lie: 0,
  curl: 0,
  bow: 0,
  beg: 0,
  roll: 0,
  shake: 0,
  scratch: 0,
  dig: 0,
  down: 0,
  point: 0,
  butt: 0,
  air: 0,
  swim: 0,
  go: 0,
  turn: 0,
  tilt: 0,
  cock: 0,
  wag: 0,
  tail: 0.5,
  drag: 0,
  beat: 0,
  prick: 0.3,
  flap: 0,
  flying: 0,
  mouth: 0,
  shut: 0,
  sad: 0,
  lean: 0,
  climb: 0,
  yaw: 0,
  y: 0,
  spun: 0,
});
/** What else there is to know of one just now, from whoever draws it. */
export type About = {
  /** Seconds, for whatever only has to go on moving. */
  t: number;
  /** What it looks at, or null for nothing in particular: from where it is, in metres. */
  look: Spot | null;
  /** How pleased it is, 0 to 1. */
  joy: number;
  /** How high the floor is there, in the world, from about `y`. */
  floor(x: number, z: number, y: number): number;
  /** Too far off for anybody to see its feet. */
  far: boolean;
};

/** Now and then, by the clock (bones.ts), for something that only knows its number and what time it is. */
export const sometimes = (who: Pick<Pose, 'n' | 't'>, each: number, long: number, k = 0) =>
  nowAndThen(who as Pose, each, long, k);

// ---- What it does, as a body
/** Everything that is eased toward some number of its own. */
type Eased = Exclude<keyof Moves, 'feet' | 'fresh'>;
/** Eases one of those toward `v`, the faster the higher `rate`. */
type Ease = (of: Eased, v: number, rate: number) => void;
const during = ({ since }: Pal, from: number, to = Infinity) => since > from && since < to;
const one = (yes: boolean) => (yes ? 1 : 0);

/** Eases everything toward what it is doing. What comes later goes by what has been eased already. */
function holds(m: Moves, p: Pal, about: About, dt: number) {
  const ease: Ease = (of, v, rate) => {
    m[of] += (v - m[of]) * (m.fresh ? 1 : 1 - Math.exp(-dt * rate));
  };
  const still = p.speed < 0.25 && !p.leap;
  const wrings = (p.doing === SHAKES && during(p, 0.12, 1)) || (p.doing === ROLL && during(p, 4, 4.9));
  ease('shake', one(wrings), 16);
  rests(m, p, dt, ease, still && p.place === GROUND);
  heads(p, ease, still);
  ease('air', one(!!p.leap), 18);
  ease('swim', one(p.swims), 8);
  ease('wag', wagOf(p, about.joy), 4);
  ease('tail', tailOf(m, p), 5);
  ease('prick', earsOf(m, p), 7);
  ease('mouth', one(pants(m, p)), 3);
  ease('shut', one((p.doing === SLEEP && p.since > 1) || m.roll > 0.7 || wrings), 9);
  ease('sad', one(p.doing === MOPES), 3);
  gazes(m, p, about, ease, still);
}
/** What it does off its feet, or standing on some of them. `settled` is while it stands still on the ground. */
function rests(m: Moves, p: Pal, dt: number, ease: Ease, settled: boolean) {
  const { doing, since } = p;
  const glad = doing === GLADLY;
  const sits =
    doing === SIT || doing === SCRATCH || doing === BEG || (doing === ROLL && since > 5) || (glad && since > 1.2);
  const down = doing === LIE || (doing === MOPES && since > 3) || doing === SLEEP || (doing === ROLL && since < 3.9);
  ease('sit', one(settled && sits), 5.5);
  if (p.place === ABOARD) m.sit += (1 - m.sit) * Math.min(1, dt * 5);
  ease('lie', one(settled && down), 4.2);
  ease('curl', one(settled && doing === SLEEP && since > 1.1), 2);
  ease('bow', settled ? bowOf(p) : 0, 5);
  ease('beg', one(settled && ((doing === BEG && during(p, 0.5, 4)) || (glad && during(p, 0.35, 1)))), 6);
  ease('roll', one(settled && doing === ROLL && during(p, 0.6, 3.6)), 4.5);
  ease('scratch', one(settled && doing === SCRATCH && during(p, 0.6, 3)), 7);
  ease('dig', settled ? digOf(p) : 0, 7);
}
function bowOf(p: Pal): number {
  if (p.doing === STRETCH) return one(during(p, 0.3, 2.4));
  if (p.doing === GREET) return one(during(p, 1.8, 3.2));
  return p.doing === DIG ? 0.45 : 0;
}
const isGoat = (p: Pal) => p.kind.name === 'kid';
function digOf(p: Pal): number {
  if (p.doing === DIG) return one(during(p, 0.5, 5));
  if (p.doing === ROOTS) return p.since > 0.2 ? 0.8 : 0;
  return one(p.doing === POINTS && isGoat(p));
}
/** Its head down to the ground, held out at something, or lowered at somebody. */
function heads(p: Pal, ease: Ease, still: boolean) {
  const points = p.doing === POINTS;
  ease('down', downOf(p), 5);
  ease('point', one(still && points && !isGoat(p)), 6);
  ease('butt', one(isGoat(p) && (points || p.act[0] === BUTT)), 8);
}
function downOf({ doing, since, n }: Pal): number {
  if (doing === SNIFF) return since > 0.1 ? 0.55 + 0.45 * Math.sign(Math.sin(since * 1.3 + n)) : 0.9;
  if (doing === DIG || doing === ROOTS) return 0.9;
  if (doing === MOPES && since < 2.4) return 0.8;
  return doing === GREET && since < 1.6 ? 0.25 : 0;
}

// ---- What it lets on
/** How pleased its tail says it is. */
function wagOf({ doing }: Pal, joy: number): number {
  switch (doing) {
    case GLADLY:
      return 1;
    case GREET:
      return 0.9;
    case BEG:
      return 0.8;
    case ROLL:
      return 0.6;
    case STRETCH:
      return 0.5;
    case SIT:
      return 0.35 * joy;
    case GOING:
      return 0.25 + 0.3 * joy;
    case LOOK:
      return 0.15;
    default:
      return 0;
  }
}
function tailOf(m: Moves, { doing }: Pal): number {
  if (doing === MOPES || m.lie > 0.5) return 0;
  if (doing === POINTS) return 0.62;
  if (doing === GLADLY || doing === GREET || doing === STRETCH) return 1;
  if (doing === GOING) return m.gait > 1 ? 0.5 : 0.75;
  return 0.55;
}
function earsOf(m: Moves, { doing }: Pal): number {
  if (doing === MOPES) return -0.7;
  if (doing === POINTS || doing === LOOK || doing === GLADLY) return 1;
  if (m.gait > 1 && m.go > 0.5) return -0.6;
  return m.curl > 0.5 ? -0.3 : 0.35;
}
/** Out of breath, or pleased. */
const pants = (m: Moves, { doing, speed, still, kind }: Pal): boolean =>
  (doing === GOING && speed > kind.trot * 0.8) ||
  doing === GLADLY ||
  (doing === ROLL && m.roll > 0.4) ||
  (doing === SIT && still < 9) ||
  doing === GREET;
/** Where it looks: at whatever that is, and otherwise about it, or where it is going. */
function gazes(m: Moves, p: Pal, { t, look }: About, ease: Ease, still: boolean) {
  let turn = 0;
  let tilt = 0;
  if (look && m.curl < 0.5) {
    const d = Math.hypot(look.x, look.z);
    if (d > 0.15) turn = angle(Math.atan2(-look.x, -look.z) - p.yaw);
    tilt = Math.atan2(look.y - p.kind.hip * 1.7, Math.max(0.35, d));
    // Not over its own shoulder.
    if (Math.abs(turn) > 2.2) turn = tilt = 0;
  } else if (still) turn = Math.sin(t * 0.6 + p.n * 2.3) * 0.5 * (p.doing === SNIFF ? 0.8 : 1);
  ease('turn', clamp(turn, -1.45, 1.45), 6);
  ease('tilt', clamp(tilt, -0.7, 0.75), 6);
  // One head on one side, for something it can't make out.
  const wonders = still && look && (p.doing === SIT || p.doing === LOOK) && sometimes({ t, n: p.n }, 6.3, 1.5) > 0;
  const side = p.n & 1 ? 0.38 : -0.38;
  ease('cock', wonders ? side : 0, 8);
}

/** Everything about how it holds itself, `dt` seconds on. `hip` and `out` are its build's (body.ts). */
export function moves(m: Moves, p: Pal, about: About, dt: number, hip: number, out: number) {
  if (Math.hypot(p.x - m.feet[0].hipX, p.z - m.feet[0].hipZ) > 4) m.fresh = true;
  framed(p);
  holds(m, p, about, dt);
  steps(m, p, about, dt, hip, out);
  const ease = (rate: number) => (m.fresh ? 1 : 1 - Math.exp(-dt * rate));
  const first = m.fresh || dt <= 0;
  const [fl, fr, hl, hr] = m.feet;
  const off = offGround(p);
  // What its feet stand on is what carries it, a moment late, as legs give.
  const front = off ? p.y : (fl.y + fr.y) / 2;
  const back = off ? p.hy : (hl.y + hr.y) / 2;
  m.front += (front - m.front) * ease(off ? 60 : 13 + p.speed * 1.6);
  m.back += (back - m.back) * ease(off ? 60 : 13 + p.speed * 1.6);
  const spin = first ? 0 : angle(p.yaw - m.yaw) / dt;
  const rise = first ? 0 : (m.front - m.y) / dt;
  m.yaw = p.yaw;
  m.y = m.front;
  m.spun += (spin - m.spun) * ease(9);
  m.lean += (clamp(m.spun * p.speed * 0.016, -0.2, 0.2) - m.lean) * ease(7);
  const climb = p.leap ? clamp(Math.atan2(rise, Math.max(2, p.speed)), -0.75, 0.75) : 0;
  m.climb += (climb - m.climb) * ease(12);
  m.drag += (clamp(-m.spun * 0.16, -0.9, 0.9) - m.drag) * ease(6);
  m.beat += dt * (7 + 9 * m.wag);
  if (dt > 0) flaps(m, bounceOf(m, p, off, rise), Math.min(dt, 0.03));
  m.fresh = false;
}
/** How its going along throws its ears about. Soft ones go up as it comes down. */
function bounceOf(m: Moves, p: Pal, off: boolean, rise: number): number {
  if (m.gait > 0 && m.go > 0.3 && !off) {
    const gallops = m.gait > 1;
    return Math.sin(m.round * Math.PI * 2 * (gallops ? 1 : 2)) * (gallops ? 1.1 : 0.45) * m.go;
  }
  return p.leap ? -rise * 0.22 : 0;
}
function flaps(m: Moves, bounce: number, dt: number) {
  m.flying += ((bounce - m.flap) * 190 - m.flying * 13) * dt;
  m.flap = clamp(m.flap + m.flying * dt, -1.6, 1.6);
}
