// Flying a parachute: a square one that glides, turns by its brakes and noses up or down. The server and browsers both
// run this, a tick at a time.
//
// The canopy is a wing with its jumper hung under it. Each tick works out how the air meets the wing from which way it
// points and which way it is going, and from that its lift, square to the airflow and leaning over as far as the wing
// is banked, and its drag. Nothing sets its speed, sink or turn: they come of that and of gravity. So a turn banks,
// swings the jumper out, trades height for speed and carries on a little once let go, and noses up it climbs on what
// speed it has and slows as it does.
import type * as P from './fight/guns.ts';
import { clamp, angle as turn } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';

/** On the way down. Never changed, only replaced, so whoever holds one can keep it. */
export type Air = {
  /** How much of the canopy is out, up to 1. */
  open: number;
  /**
   * The way they face, as a yaw, how far the nose is up, and how far they are banked to the right. In radians, and how
   * fast the last two change.
   */
  head: number;
  nose: number;
  bank: number;
  nosing: number;
  rolling: number;
  /** How far down each brake is pulled, 0 to 1, and how far they tip it: from -1, nose down, to 1, nose up. */
  left: number;
  right: number;
  tilt: number;
  /** The wind they came down in, along the field's axes in metres a second, on a day that has any. */
  wind?: readonly [x: number, z: number];
};
/** What they ask for: to the right, and forward, which is nose down. */
export type Pull = { side: number; fwd: number };

const GRAVITY = 9.81;
/** How the air slows a body on its own: 50 metres a second is as fast as one falls. */
const BODY = GRAVITY / 50 ** 2;
/** Seconds for a canopy to fill. */
const FILL = 1.5;
/**
 * How hard it snatches as it fills, which takes the plane's speed off them and sets them off gliding the way they face,
 * whichever way they left.
 */
const SNATCH = 0.4;
/**
 * Half the air's weight times the wing's area over the jumper's mass: a canopy of 14 square metres and 85 kg under it.
 */
const WING = 0.1;
/**
 * How fast it flies left alone, in metres a second, which the pull of its lines is judged by, and how much of that is
 * ahead and down.
 */
const TRIM = 13;
const AHEAD = 12.1;
const SINK = 4.6;
/**
 * How much more steeply the wing meets the air tipped all the way up, and how much less all the way down, in radians.
 * Up stops short of a stall.
 */
const UP = 0.14;
const DOWN = 0.15;
/**
 * How far from the edge of the map the wind off the sea begins, and how hard it blows there. Nothing flies out against
 * it.
 */
const SHORE = 40;
const GALE = 20;

/** Just out of the plane, looking along `yaw`, with their canopy starting to open. */
export const opening = (yaw: number, wind?: Air['wind']): Air => ({
  open: 1e-3,
  head: yaw,
  nose: -0.25,
  bank: 0,
  nosing: 0,
  rolling: 0,
  left: 0,
  right: 0,
  tilt: 0,
  ...(wind ? { wind } : {}),
});

const STILL = [0, 0] as const;
const toward = (at: number, to: number, by: number) => at + clamp(to - at, -by, by);
/** The wind at a place, along one side of a map that reaches `half` either way. */
export const windAt = (at: number, half: number) => {
  const in_ = Math.max(0, 1 - (half - Math.abs(at)) / SHORE);
  return in_ && -Math.sign(at) * GALE * in_ * in_;
};

/** One tick in a field that reaches `hw` and `hd` from its middle. Changes how fast `b` goes, but does not move it. */
export function fly(b: P.Body, a: Air, pull: Pull, hw: number, hd: number): Air {
  const [x, z] = a.wind ?? STILL;
  const wx = windAt(b.x, hw) + x;
  const wz = windAt(b.z, hd) + z;
  b.vx -= wx;
  b.vz -= wz;
  const next = glide(b, a, pull);
  b.vx += wx;
  b.vz += wz;
  return next;
}

/**
 * Lift and drag, for how the air meets the wing. Past `stall` it stops flying and only holds up the jumper as a sheet
 * would.
 */
function wing(meets: number, brake: number) {
  const from = 0.34;
  const u = clamp((Math.abs(meets) - from) / 0.25, 0, 1);
  const stalled = u * u * (3 - 2 * u);
  const lift = Math.max(-0.1, 3.2 * (meets + 0.06) + 0.45 * brake);
  const drag = 0.146 + 0.2 * lift * lift + 0.22 * brake;
  const sheet = Math.sin(meets);
  return {
    lift: lift + (Math.sin(2 * meets) - lift) * stalled,
    drag: drag + (1.3 * sheet * sheet + 0.1 - drag) * stalled,
  };
}

/** The jerk as it fills, toward gliding at `x`, `z`. */
function snatch(b: P.Body, open: number, x: number, z: number) {
  const dx = x - b.vx;
  const dy = -SINK - b.vy;
  const dz = z - b.vz;
  const k = 1 - 1 / (1 + SNATCH * open * (1 - open) * Math.hypot(dx, dy, dz) * TICK);
  b.vx += dx * k;
  b.vy += dy * k;
  b.vz += dz * k;
}
function glide(b: P.Body, a: Air, { side, fwd }: Pull): Air {
  const left = toward(a.left, clamp(-side, 0, 1), 2.6 * TICK);
  const right = toward(a.right, clamp(side, 0, 1), 2.6 * TICK);
  const tilt = toward(a.tilt, clamp(-fwd, -1, 1), 2.6 * TICK);
  // One brake drags its end of the wing back. It is packed with both partly down, so that it opens flying and not
  // diving.
  const steer = right - left;
  const brake = Math.min(1, 0.35 * Math.abs(steer) + 0.7 * (1 - a.open));

  // Ahead, up and to the right of the wing.
  const sh = Math.sin(a.head);
  const ch = Math.cos(a.head);
  const sn = Math.sin(a.nose);
  const cn = Math.cos(a.nose);
  const sb = Math.sin(a.bank);
  const cb = Math.cos(a.bank);
  const fx = -sh * cn;
  const fy = sn;
  const fz = -ch * cn;
  const tx = sh * sn;
  const ty = cn;
  const tz = ch * sn;
  const ux = tx * cb + ch * sb;
  const uy = ty * cb;
  const uz = tz * cb - sh * sb;
  const rx = ch * cb - tx * sb;
  const ry = -ty * sb;
  const rz = -sh * cb - tz * sb;
  const v = Math.max(1e-6, Math.hypot(b.vx, b.vy, b.vz));
  const ahead = b.vx * fx + b.vy * fy + b.vz * fz;
  const up = b.vx * ux + b.vy * uy + b.vz * uz;
  const slip = b.vx * rx + b.vy * ry + b.vz * rz;
  const meets = Math.atan2(-up, ahead);
  const firm = Math.min(1.6, (v / TRIM) ** 2);
  const area = a.open * a.open;
  const { lift, drag } = wing(meets, brake);

  // Lift, square to the way they go, in the plane the wing leans in. It turns them without slowing them.
  let lx = ux - ((up / v) * b.vx) / v;
  let ly = uy - ((up / v) * b.vy) / v;
  let lz = uz - ((up / v) * b.vz) / v;
  const l = Math.hypot(lx, ly, lz) || 1;
  const by = (WING * area * lift * v * v * TICK) / l;
  lx *= by;
  ly *= by;
  lz *= by;
  let vx = b.vx + lx;
  let vy = b.vy + ly;
  let vz = b.vz + lz;
  const same = v / Math.hypot(vx, vy, vz);
  const slow = same / (1 + (BODY * (1 - area) + WING * area * drag) * v * TICK);
  vx *= slow;
  vy *= slow;
  vz *= slow;
  // Side on, its ends and the jumper hold it back.
  const side_ = slip * (1 - 1 / (1 + WING * area * 1.1 * v * TICK));
  b.vx = vx - rx * side_;
  b.vy = vy - ry * side_ - GRAVITY * TICK;
  b.vz = vz - rz * side_;

  if (a.open < 1) snatch(b, a.open, -sh * AHEAD, -ch * AHEAD);

  // The nose swings to where the wing meets the air as its lines are set, past it and back again. Tipped up, it meets
  // it more steeply and so lifts more. Slow, it hangs level.
  // Until it has filled it isn't a wing yet, only a sheet that slows them.
  const flies = area * area * firm;
  const set = 0.11 + 0.1 * brake + (tilt > 0 ? UP : DOWN) * tilt;
  const stiff = 6.2 + 12 * Math.abs(tilt);
  const nosing =
    a.nosing +
    (stiff * flies * clamp(set - meets, -0.5, 0.5) +
      2 * Math.max(0, 1 - flies) * (-0.2 - a.nose) -
      (2.6 + 2.6 * Math.abs(tilt)) * a.nosing) *
      TICK;
  // The pulled end drops and the jumper swings out from under. Let go, they swing back past level.
  const lean = steer * Math.min(1.05, (0.88 * v) / TRIM) * area;
  const rolling = a.rolling + (5.3 * (lean - a.bank) - 2.5 * a.rolling) * TICK;
  // It heads round as its lift carries it round, and noses into any slip.
  const round =
    (lx * ch - lz * sh) / Math.max(5, v) + ((1.3 * Math.min(1, flies) * slip) / v + 0.25 * steer * area) * TICK;
  return {
    open: Math.min(1, a.open + TICK / FILL),
    head: turn(a.head - round),
    nose: clamp(a.nose + nosing * TICK, -1.3, 0.9),
    bank: a.bank + rolling * TICK,
    nosing,
    rolling,
    left,
    right,
    tilt,
    ...(a.wind ? { wind: a.wind } : {}),
  };
}
