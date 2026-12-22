// Falling, and flying a parachute: a square one that glides, turns by its brakes and flares, as a real one does. The server and browsers both run this, a tick at a time.
//
// The canopy is a wing with its jumper hung under it. Each tick works out how the air meets the wing from which way it
// points and which way it is going, and from that its lift, square to the airflow and leaning over as far as the wing
// is banked, and its drag. Nothing sets its speed, sink or turn: they come of that and of gravity. So a turn banks, swings
// the jumper out, trades height for speed and carries on a little once let go, and pulling both brakes turns speed into lift.
import type * as P from '../paintball/physics.ts';
import { clamp, angle as turn } from '../../kit/math.ts';
import { TICK } from '../../shared/protocol.ts';

/** On the way down. Never changed, only replaced, so whoever holds one can keep it. */
export type Air = {
  /** How much of the canopy is out: 0 while still falling, up to 1. */
  open: number;
  /** The way they face, as a yaw, how far the nose is up, and how far they are banked to the right. In radians, and how fast the last two change. */
  head: number; nose: number; bank: number; nosing: number; rolling: number;
  /** How far down each brake is pulled, 0 to 1, and how hard they lean on the front lines, to dive. */
  left: number; right: number; dive: number;
};
/** What they ask for: to the right, forward, and which way they look. */
export type Pull = { side: number; fwd: number; yaw: number };

const GRAVITY = 9.81;
/** How a body falls: `v` metres a second flat out, and how much of the air's push someone leaning over turns to the side. */
const FALLING = 50, BODY = GRAVITY / FALLING ** 2, TRACK = 0.75;
/** Seconds for a canopy to fill. */
const FILL = 1.5;
/** Half the air's weight times the wing's area over the jumper's mass: a canopy of 14 square metres and 85 kg under it. */
const WING = 0.1;
/** How fast it flies left alone, in metres a second, which the pull of its lines is judged by. */
const TRIM = 13;
/** How far from the edge of the map the wind off the sea begins, and how hard it blows there. Nothing flies out against it. */
const SHORE = 40, GALE = 20;

export const falling = (yaw: number): Air => ({ open: 0, head: yaw, nose: 0, bank: 0, nosing: 0, rolling: 0, left: 0, right: 0, dive: 0 });
/** Pulled now. */
export const opened = (a: Air): Air => ({ ...a, open: 1e-3 });

const toward = (at: number, to: number, by: number) => at + clamp(to - at, -by, by);
/** The wind at a place, along one side of a map that reaches `half` either way. */
export const windAt = (at: number, half: number) => { const in_ = Math.max(0, 1 - (half - Math.abs(at)) / SHORE); return in_ && -Math.sign(at) * GALE * in_ * in_; };

/** One tick in a field that reaches `hw` and `hd` from its middle. Changes how fast `b` goes, but does not move it. */
export function fly(b: P.Body, a: Air, pull: Pull, hw: number, hd: number): Air {
  const wx = windAt(b.x, hw), wz = windAt(b.z, hd);
  b.vx -= wx; b.vz -= wz;
  const next = a.open ? glide(b, a, pull) : fall(b, a, pull);
  b.vx += wx; b.vz += wz;
  return next;
}

function fall(b: P.Body, a: Air, { side, fwd, yaw }: Pull): Air {
  const s = Math.sin(yaw), c = Math.cos(yaw), v = Math.hypot(b.vx, b.vy, b.vz);
  // Head down there is less of them for the air to push on, and flat out more.
  const push = BODY * (1 - 0.2 * fwd) * v, over = TRACK * push * v * TICK;
  const drag = 1 / (1 + push * TICK);
  b.vy = (b.vy - GRAVITY * TICK) * drag;
  b.vx = b.vx * drag + (c * side - s * fwd) * over; b.vz = b.vz * drag + (-s * side - c * fwd) * over;
  const turned = clamp(turn(yaw - a.head), -3 * TICK, 3 * TICK);
  return { ...a, head: turn(a.head + turned), nose: toward(a.nose, -0.6 * fwd, 2.5 * TICK), bank: toward(a.bank, 0.6 * side, 2.5 * TICK) };
}

/** Lift and drag, for how the air meets the wing. Past `stall` it stops flying and only holds up the jumper as a sheet would. */
function wing(meets: number, brake: number, dive: number) {
  const from = 0.34, u = clamp((Math.abs(meets) - from) / 0.25, 0, 1), stalled = u * u * (3 - 2 * u);
  const lift = Math.max(-0.1, 3.2 * (meets + 0.06) + 0.45 * brake), drag = 0.17 + 0.12 * lift * lift + 0.22 * brake + 0.05 * dive;
  const sheet = Math.sin(meets);
  return { lift: lift + (Math.sin(2 * meets) - lift) * stalled, drag: drag + (1.3 * sheet * sheet + 0.1 - drag) * stalled };
}

function glide(b: P.Body, a: Air, { side, fwd }: Pull): Air {
  // Both brakes down still leaves room to turn, by letting one up.
  const back = Math.max(0, -fwd) * (1 - 0.5 * Math.abs(side));
  const left = toward(a.left, clamp(back + Math.max(0, -side), 0, 1), 2.6 * TICK), right = toward(a.right, clamp(back + Math.max(0, side), 0, 1), 2.6 * TICK), dive = toward(a.dive, Math.max(0, fwd), 2 * TICK);
  // One brake drags its end of the wing back. Both slow all of it. It is packed with them partly down, so that it opens flying and not diving.
  const steer = right - left, brake = Math.min(1, Math.min(left, right) + 0.35 * Math.abs(steer) + 0.7 * (1 - a.open));

  // Ahead, up and to the right of the wing.
  const sh = Math.sin(a.head), ch = Math.cos(a.head), sn = Math.sin(a.nose), cn = Math.cos(a.nose), sb = Math.sin(a.bank), cb = Math.cos(a.bank);
  const fx = -sh * cn, fy = sn, fz = -ch * cn, tx = sh * sn, ty = cn, tz = ch * sn;
  const ux = tx * cb + ch * sb, uy = ty * cb, uz = tz * cb - sh * sb, rx = ch * cb - tx * sb, ry = -ty * sb, rz = -sh * cb - tz * sb;
  const v = Math.max(1e-6, Math.hypot(b.vx, b.vy, b.vz)), ahead = b.vx * fx + b.vy * fy + b.vz * fz, up = b.vx * ux + b.vy * uy + b.vz * uz, slip = b.vx * rx + b.vy * ry + b.vz * rz;
  const meets = Math.atan2(-up, ahead), firm = Math.min(1.6, (v / TRIM) ** 2), area = a.open * a.open, { lift, drag } = wing(meets, brake, dive);

  // Lift, square to the way they go, in the plane the wing leans in. It turns them without slowing them.
  let lx = ux - up / v * b.vx / v, ly = uy - up / v * b.vy / v, lz = uz - up / v * b.vz / v;
  const l = Math.hypot(lx, ly, lz) || 1, by = WING * area * lift * v * v * TICK / l;
  lx *= by; ly *= by; lz *= by;
  let vx = b.vx + lx, vy = b.vy + ly, vz = b.vz + lz;
  const same = v / Math.hypot(vx, vy, vz), slow = same / (1 + (BODY * (1 - area) + WING * area * drag) * v * TICK);
  vx *= slow; vy *= slow; vz *= slow;
  // Side on, its ends and the jumper hold it back.
  const side_ = slip * (1 - 1 / (1 + WING * area * 1.1 * v * TICK));
  b.vx = vx - rx * side_; b.vy = vy - ry * side_ - GRAVITY * TICK; b.vz = vz - rz * side_;

  // The nose swings to where the wing meets the air as its lines are set, past it and back again. Slow, it hangs level.
  // Until it has filled it isn't a wing yet, only a sheet that slows them.
  const flies = area * area * firm, set = 0.11 + 0.1 * brake - 0.08 * dive;
  const nosing = a.nosing + (6.2 * flies * clamp(set - meets, -0.5, 0.5) + 2 * Math.max(0, 1 - flies) * (-0.2 - a.nose) - 2.6 * a.nosing) * TICK;
  // The pulled end drops and the jumper swings out from under. Let go, they swing back past level.
  const lean = steer * Math.min(1.05, 0.88 * v / TRIM) * area, rolling = a.rolling + (5.3 * (lean - a.bank) - 2.5 * a.rolling) * TICK;
  // It heads round as its lift carries it round, and noses into any slip.
  const round = (lx * ch - lz * sh) / Math.max(5, v) + (1.3 * Math.min(1, flies) * slip / v + 0.25 * steer * area) * TICK;
  return {
    open: Math.min(1, a.open + TICK / FILL), head: turn(a.head - round), nose: clamp(a.nose + nosing * TICK, -1.3, 0.9), bank: a.bank + rolling * TICK, nosing, rolling, left, right, dive,
  };
}
