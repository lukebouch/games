// How a small animal on four legs holds itself, eased from one thing it does to the next, and where each of its feet
// is. A foot that is down stays where it was put until it is picked up again, so nothing slides, on the flat, on a
// slope or up a flight of steps. body.ts draws what comes of it.
import { angle } from '../../../kit/math.ts';
import { clamp01, mix, nowAndThen as every } from '../wildlife/bones.ts';
import { BEG, DIG, GREET, LIE, LOOK, ROLL, SCRATCH, SIT, SLEEP, SNIFF, STRETCH } from './kinds.ts';
import { ABOARD, GLADLY, GOING, MOPES, POINTS, ROOTS, SHAKES, SHOULDER, lies, type Pal } from './pal.ts';

/**
 * One foot, from where the animal is drawn from, in metres: where it is, and where it was picked up while it is off the
 * ground, `up` that high. `u` is how much of a step it has done, or -1 while it is down, and `long` how many seconds
 * that takes, or 0 while it is the stride that says.
 */
type Foot = {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  ty: number;
  up: number;
  u: number;
  long: number;
  /** Where its hip was last, over the ground, and how fast that goes. */
  jx: number;
  jz: number;
  vx: number;
  vz: number;
};
/** Everything eased, 0 to 1 unless it says otherwise. */
export type Moves = {
  feet: Foot[];
  round: number;
  gait: number;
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
  yaw: number;
  vy: number;
  y: number;
  spun: number;
};
const foot = (): Foot => ({
  x: 0,
  y: 0,
  z: 0,
  sx: 0,
  sy: 0,
  sz: 0,
  ty: 0,
  up: 0,
  u: -1,
  long: 0,
  jx: 0,
  jz: 0,
  vx: 0,
  vz: 0,
});
export const newMoves = (): Moves => ({
  feet: [foot(), foot(), foot(), foot()],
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
  vy: 0,
  y: 0,
  spun: 0,
});
/** What else there is to know of one just now, from whoever draws it. */
export type About = {
  /** Seconds, for whatever only has to go on moving. */
  t: number;
  /** What it looks at, or null for nothing in particular: from where it is, in metres. */
  look: {
    x: number;
    y: number;
    z: number;
  } | null;
  /** How pleased it is, 0 to 1. */
  joy: number;
  /** How high the floor is there, in the world, from about `y`. */
  floor(x: number, z: number, y: number): number;
  /** Too far off for anybody to see its feet. */
  far: boolean;
};

// ---- What it does, as a body
/** In that much of what it is at: 1 from `a` seconds of it to `b`. */
const from = (p: Pal, a: number, b = 1e9) => (p.since > a && p.since < b ? 1 : 0);
/** Eases everything toward what it is doing. */
function holds(m: Moves, p: Pal, about: About, dt: number) {
  const { doing: d, kind: k } = p;
  const { t, joy } = about;
  const at = p.place === SHOULDER || p.place === ABOARD ? 0 : 1;
  const still = p.v < 0.25 && !p.leap;
  const on = still ? 1 : 0;
  const me = { t, n: p.n };
  const to = (
    of:
      | 'sit'
      | 'lie'
      | 'curl'
      | 'bow'
      | 'beg'
      | 'roll'
      | 'shake'
      | 'scratch'
      | 'dig'
      | 'down'
      | 'point'
      | 'butt'
      | 'air'
      | 'swim'
      | 'wag'
      | 'tail'
      | 'prick'
      | 'mouth'
      | 'shut'
      | 'sad'
      | 'lean'
      | 'climb'
      | 'turn'
      | 'tilt'
      | 'cock',
    v: number,
    rate: number,
  ) => {
    m[of] += (v - m[of]) * (m.fresh ? 1 : 1 - Math.exp(-dt * rate));
  };
  const goat = k.name === 'kid';
  const afloat = p.swims;
  const glad = d === GLADLY ? 1 : 0;
  const shakes = (d === SHAKES && p.since > 0.12 && p.since < 1) || (d === ROLL && p.since > 4 && p.since < 4.9);
  to('shake', shakes ? 1 : 0, 16);
  const down = d === LIE || (d === MOPES && p.since > 3);
  to(
    'sit',
    on *
      at *
      (d === SIT || d === SCRATCH || d === BEG || (d === ROLL && p.since > 5) || (glad && p.since > 1.2) ? 1 : 0),
    5.5,
  );
  if (p.place === ABOARD) m.sit += (1 - m.sit) * Math.min(1, dt * 5);
  to('lie', on * at * (down || d === SLEEP || (d === ROLL && p.since < 3.9) ? 1 : 0), 4.2);
  to('curl', on * at * (d === SLEEP ? from(p, 1.1) : 0), 2);
  to('bow', on * at * (d === STRETCH ? from(p, 0.3, 2.4) : d === GREET ? from(p, 1.8, 3.2) : d === DIG ? 0.45 : 0), 5);
  to('beg', on * at * (d === BEG ? from(p, 0.5, 4) : glad ? from(p, 0.35, 1) : 0), 6);
  to('roll', on * at * (d === ROLL ? from(p, 0.6, 3.6) : 0), 4.5);
  to('scratch', on * at * (d === SCRATCH ? from(p, 0.6, 3) : 0), 7);
  to(
    'dig',
    on * at * (d === DIG ? from(p, 0.5, 5) : d === ROOTS ? from(p, 0.2) * 0.8 : d === POINTS && goat ? 1 : 0),
    7,
  );
  to(
    'down',
    d === SNIFF
      ? p.since > 0.1
        ? 0.55 + 0.45 * Math.sign(Math.sin(p.since * 1.3 + p.n))
        : 0.9
      : d === DIG || d === ROOTS
        ? 0.9
        : d === MOPES && p.since < 2.4
          ? 0.8
          : d === GREET && p.since < 1.6
            ? 0.25
            : 0,
    5,
  );
  to('point', on * (d === POINTS && !goat ? 1 : 0), 6);
  to('butt', goat && (d === POINTS || p.act[0] === 6) ? 1 : 0, 8);
  to('air', p.leap ? 1 : 0, 18);
  to('swim', afloat ? 1 : 0, 8);
  // Its tail says how it is.
  const pleased = glad
    ? 1
    : d === GREET
      ? 0.9
      : d === BEG
        ? 0.8
        : d === SIT
          ? 0.35 * joy
          : d === GOING
            ? 0.25 + 0.3 * joy
            : d === STRETCH
              ? 0.5
              : d === ROLL
                ? 0.6
                : d === LOOK
                  ? 0.15
                  : 0;
  to('wag', pleased, 4);
  to(
    'tail',
    d === MOPES || m.lie > 0.5
      ? 0
      : d === POINTS
        ? 0.62
        : glad || d === GREET || d === STRETCH
          ? 1
          : d === GOING
            ? m.gait > 1
              ? 0.5
              : 0.75
            : 0.55,
    5,
  );
  to(
    'prick',
    d === MOPES
      ? -0.7
      : d === POINTS || d === LOOK || glad
        ? 1
        : m.gait > 1 && m.go > 0.5
          ? -0.6
          : m.curl > 0.5
            ? -0.3
            : 0.35,
    7,
  );
  // Out of breath, or pleased.
  to(
    'mouth',
    (d === GOING && p.v > k.trot * 0.8) ||
      glad ||
      (d === ROLL && m.roll > 0.4) ||
      (d === SIT && p.still < 9) ||
      d === GREET
      ? 1
      : 0,
    3,
  );
  to('shut', (d === SLEEP && p.since > 1) || m.roll > 0.7 || shakes ? 1 : 0, 9);
  to('sad', d === MOPES ? 1 : 0, 3);
  // Where it looks: at whatever that is, and otherwise about it, or where it is going.
  let turn = 0;
  let tilt = 0;
  const o = about.look;
  if (o && m.curl < 0.5) {
    const l = Math.hypot(o.x, o.z);
    if (l > 0.15) turn = angle(Math.atan2(-o.x, -o.z) - p.yaw);
    tilt = Math.atan2(o.y - k.hip * 1.7, Math.max(0.35, l));
    if (Math.abs(turn) > 2.2) {
      turn = 0;
      tilt = 0;
    }
  } else if (still) turn = Math.sin(t * 0.6 + p.n * 2.3) * 0.5 * (d === SNIFF ? 0.8 : 1);
  to('turn', Math.max(-1.45, Math.min(1.45, turn)), 6);
  to('tilt', Math.max(-0.7, Math.min(0.75, tilt)), 6);
  // One head on one side, for something it can't make out.
  to(
    'cock',
    on && o && (d === SIT || d === LOOK) ? (every(me as never, 6.3, 1.5) > 0 ? (p.n & 1 ? 0.38 : -0.38) : 0) : 0,
    8,
  );
}

// ---- Feet
/**
 * For a walk, a trot and a gallop: where in a stride each foot comes down, front left and right, then hind; how much of
 * one each is down for; and how long one is for each metre of leg, and for each metre a second.
 */
const BEATS = [
  [0.25, 0.75, 0, 0.5],
  [0, 0.5, 0.5, 0],
  [0.5, 0.62, 0, 0.12],
] as const;
const DUTY = [0.62, 0.46, 0.3];
const LONG = [1.95, 2.6, 4.2];
const FAST = [0, 0.05, 0.14];
const LIFTS = [0.24, 0.32, 0.42];
/** Seconds a step takes that is only to stand better. */
const SHUFFLE = 0.2;
/**
 * Where its hips are from where it is drawn from, and the way to its right and ahead, for its hind legs and its front
 * ones.
 */
export const frame = { hx: 0, hz: 0, sin: 0, cos: 1, fs: 0, fc: 1 };
export function framed(p: Pal) {
  const l = lies(p);
  const f = l + angle(p.yaw - l) * 0.55;
  frame.hx = p.hx - p.x;
  frame.hz = p.hz - p.z;
  frame.sin = Math.sin(l);
  frame.cos = Math.cos(l);
  frame.fs = Math.sin(f);
  frame.fc = Math.cos(f);
  return l;
}

/** `hip` is how long its legs are and `out` how far to the side they stand. */
function steps(m: Moves, p: Pal, about: About, dt: number, hip: number, out: number) {
  const v = p.v;
  const walks = p.kind.walk * 1.3;
  const trots = p.kind.trot * 1.45;
  if (v < (m.gait ? walks * 0.85 : walks)) m.gait = 0;
  else if (v < (m.gait > 1 ? trots * 0.85 : trots)) m.gait = 1;
  else m.gait = 2;
  const g = m.gait;
  const off = p.leap || p.swims || p.place !== 0;
  let fast = 0;
  let down = 0;
  for (let i = 0; i < 4; i++) {
    const f = m.feet[i];
    const s = i & 1 ? out : -out;
    const hind = i > 1;
    // Under its hip, a little ahead of that sitting or lying down.
    const on = hind
      ? hip * 0.5 * m.sit + hip * 0.35 * m.lie - hip * 0.05
      : hip * (0.62 * m.lie + 0.85 * m.bow - 0.06 * m.sit);
    const wide = s * (1 + 0.3 * m.sit * (hind ? 1 : 0) + (hind ? 0.5 : 0) * m.lie);
    const si = hind ? frame.sin : frame.fs;
    const co = hind ? frame.cos : frame.fc;
    const jx = p.x + (hind ? frame.hx : 0) + co * wide - si * on;
    const jz = p.z + (hind ? frame.hz : 0) - si * wide - co * on;
    if (m.fresh || dt <= 0) {
      f.vx = f.vz = 0;
    } else {
      const k = 1 - Math.exp(-dt * 25);
      f.vx += ((jx - f.jx) / dt - f.vx) * k;
      f.vz += ((jz - f.jz) / dt - f.vz) * k;
    }
    f.jx = jx;
    f.jz = jz;
    fast = Math.max(fast, Math.hypot(f.vx, f.vz));
    if (m.fresh || off || (about.far && v < 0.1)) {
      f.x = jx;
      f.z = jz;
      f.y = m.fresh && !off ? about.floor(jx, jz, hind ? p.hy : p.y) : hind ? p.hy : p.y;
      f.up = 0;
      f.u = -1;
    }
    if (f.u < 0) down++;
  }
  if (off) return;
  fast = Math.min(fast, 14);
  const long = hip * LONG[g] + fast * FAST[g];
  const duty = DUTY[g];
  const moving = v > 0.12 || fast > 0.5;
  m.go += ((moving ? clamp01(v / (p.kind.walk * 0.6)) : 0) - m.go) * Math.min(1, dt * 12);
  if (moving) m.round = (m.round + (fast * dt) / long) % 1;
  for (let i = 0; i < 4; i++) {
    const f = m.feet[i];
    const y = i > 1 ? p.hy : p.y;
    const at = (m.round + BEATS[g][i]) % 1;
    const lift = (tx: number, tz: number) => {
      f.sx = f.x;
      f.sy = f.y;
      f.sz = f.z;
      f.u = 0;
      f.ty = about.far ? y : about.floor(tx, tz, Math.max(y, f.y));
    };
    const lands = (tx: number, tz: number, u: number, high: number) => {
      const k = u * u * (3 - 2 * u);
      f.u = u;
      f.x = mix(f.sx, tx, k);
      f.z = mix(f.sz, tz, k);
      f.y = mix(f.sy, f.ty, k);
      f.up = Math.sin(u * Math.PI) * high + Math.max(0, f.ty - f.sy) * Math.sin(u * Math.PI) * 0.7;
      if (u >= 1) {
        f.x = tx;
        f.z = tz;
        f.y = about.far ? y : about.floor(tx, tz, Math.max(y, f.ty));
        f.up = 0;
        f.u = -1;
        f.long = 0;
      }
    };
    if (moving && !f.long) {
      if (at < duty) {
        if (f.u >= 0) {
          const l = (duty * long) / 2 / Math.max(fast, 0.1);
          lands(f.jx + f.vx * l, f.jz + f.vz * l, 1, 0);
        } else if (Math.hypot(f.x - f.jx, f.z - f.jz) > long * duty * 0.5 + hip * 0.55) {
          lift(f.jx, f.jz);
          f.long = 0.12;
        }
        continue;
      }
      const u = (at - duty) / (1 - duty);
      const l = (((1 - u) * (1 - duty) + duty / 2) * long) / Math.max(fast, 0.1);
      if (f.u < 0) lift(f.jx + f.vx * l, f.jz + f.vz * l);
      lands(
        f.jx + f.vx * l,
        f.jz + f.vz * l,
        Math.max(f.u, Math.min(0.999, u)),
        LIFTS[g] * hip * Math.min(1, 0.4 + fast * 0.4),
      );
      continue;
    }
    // Standing, or nearly: a foot that has been left behind comes up level with the rest, no more than two at a time.
    if (f.u < 0) {
      if (down > 2 && Math.hypot(f.x - f.jx, f.z - f.jz) > hip * 0.17 + 0.012) {
        lift(f.jx, f.jz);
        f.long = SHUFFLE;
        down--;
      } else {
        continue;
      }
    }
    if (!f.long) f.long = SHUFFLE;
    lands(f.jx + f.vx * 0.05, f.jz + f.vz * 0.05, Math.min(1, f.u + dt / f.long), hip * 0.16);
  }
}

/** Everything about how it holds itself, `dt` seconds on. */
export function moves(m: Moves, p: Pal, about: About, dt: number, hip = p.kind.hip, out = 0.1) {
  if (Math.hypot(p.x - m.feet[0].jx, p.z - m.feet[0].jz) > 4) m.fresh = true;
  framed(p);
  holds(m, p, about, dt);
  steps(m, p, about, dt, hip, out);
  const ease = (rate: number) => (m.fresh ? 1 : 1 - Math.exp(-dt * rate));
  const f = m.feet;
  const off = p.leap || p.swims || p.place !== 0;
  // What its feet stand on is what carries it, a moment late, as legs give.
  const front = off ? p.y : (f[0].y + f[1].y) / 2;
  const back = off ? p.hy : (f[2].y + f[3].y) / 2;
  m.front += (front - m.front) * ease(off ? 60 : 13 + p.v * 1.6);
  m.back += (back - m.back) * ease(off ? 60 : 13 + p.v * 1.6);
  const spin = m.fresh || dt <= 0 ? 0 : angle(p.yaw - m.yaw) / dt;
  const vy = m.fresh || dt <= 0 ? 0 : (m.front - m.y) / dt;
  m.yaw = p.yaw;
  m.y = m.front;
  m.spun += (spin - m.spun) * ease(9);
  m.lean += (Math.max(-0.2, Math.min(0.2, m.spun * p.v * 0.016)) - m.lean) * ease(7);
  m.climb += ((p.leap ? Math.max(-0.75, Math.min(0.75, Math.atan2(vy, Math.max(2, p.v)))) : 0) - m.climb) * ease(12);
  m.drag += (Math.max(-0.9, Math.min(0.9, -m.spun * 0.16)) - m.drag) * ease(6);
  m.beat += dt * (7 + 9 * m.wag);
  // Soft ears go up as it comes down.
  const bounce =
    m.gait > 0 && m.go > 0.3 && !off
      ? Math.sin(m.round * Math.PI * 2 * (m.gait > 1 ? 1 : 2)) * (m.gait > 1 ? 1.1 : 0.45) * m.go
      : p.leap
        ? -vy * 0.22
        : 0;
  if (dt > 0) {
    m.flying += ((bounce - m.flap) * 190 - m.flying * 13) * Math.min(dt, 0.03);
    m.flap += m.flying * Math.min(dt, 0.03);
    m.flap = Math.max(-1.6, Math.min(1.6, m.flap));
  }
  m.vy = vy;
  m.fresh = false;
}
