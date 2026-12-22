// How each kind of craft goes: on wheels, on the water, under it and in the air. Each changes the Drive it is given, which is a copy, by one tick.
// The server and browsers both run it, so it goes only by the world, the craft and the control.
import * as K from '../../paintball/protocol.ts';
import { airy, groundAt, slide, type World } from '../../paintball/world.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Tide } from '../sea/surface.ts';
import { BAG, CEILING, DRAFT, SPEC, WHEELS } from './craft.ts';
import { AGROUND, ALOFT, BOOST, SKID, type Drive } from './drive.ts';
import { CLIMB, against, clear, loose, room, under, waterAt, type Near } from './solid.ts';

const GRAVITY = 20;
/** The furthest anything goes at once, in metres, so that nothing is ever skipped over. */
const BIT = 0.24;
/** How much of its speed into a wall it keeps, coming back off it. */
const BOUNCE = 0.22;
/** How high it is with its roof brushing through leaves. */
const DUCKED = 1.25;
/** The most it is lifted in a tick, in metres. */
const LIFT = 0.3;
/** Seconds that a full boost lasts, and that it takes to come back. */
const LASTS = 2.2, REFILL = 7;
const ease = (rate: number) => 1 - Math.exp(-rate * TICK);
const near0 = (v: number, by: number) => (v > by ? v - by : v < -by ? v + by : 0);
type Fits = (x: number, y: number, z: number, yaw: number) => boolean;

/** Turns it by `by`, if it has room to. By a wall it swings about its back wheels, then its front, then edges off a little. */
function round(q: Drive, by: number, fits: Fits, near: Near | undefined) {
  if (!by) return;
  const was = against(q.kind, q.x, q.y, q.z, q.yaw, near), l = SPEC[q.kind].long * 0.6, yaw = angle(q.yaw + by);
  const sx = Math.sin(yaw) - Math.sin(q.yaw), sz = Math.cos(yaw) - Math.cos(q.yaw);
  for (let i = 0; i < 7; i++) {
    const p = i === 1 ? -l : i === 2 ? l : 0, x = q.x + sx * p + (i === 3 ? 0.05 : i === 4 ? -0.05 : 0), z = q.z + sz * p + (i === 5 ? 0.05 : i === 6 ? -0.05 : 0);
    if (against(q.kind, x, q.y, z, yaw, near) > Math.max(was, 0.01) || !fits(x, q.y, z, yaw)) continue;
    q.x = x; q.z = z; q.yaw = yaw;
    return;
  }
  q.turn *= 0.3;
}
/** Takes it along as far as there is room, sliding along what is in the way and coming back off it a little. */
function along(q: Drive, fits: Fits, near: Near | undefined) {
  const dx = q.vx * TICK, dz = q.vz * TICK, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / BIT), side = { x: 0, z: 0, vx: 0, vz: 0 };
  let ix = dx / n, iz = dz / n;
  for (let i = 0; i < n; i++) {
    const was = against(q.kind, q.x, q.y, q.z, q.yaw, near), ok = (x: number, z: number) => against(q.kind, x, q.y, z, q.yaw, near, side) <= Math.max(was - 0.0001, 0.005) && fits(x, q.y, z, q.yaw);
    if (ok(q.x + ix, q.z + iz)) { q.x += ix; q.z += iz; continue; }
    if (against(q.kind, q.x + ix, q.y, q.z + iz, q.yaw, near, side) > 0.005) {
      // Off another craft: it loses what speed it had into it, and is turned along its side.
      const into = (q.vx - side.vx) * side.x + (q.vz - side.vz) * side.z;
      if (into < 0) { q.vx -= side.x * into * (1 + BOUNCE); q.vz -= side.z * into * (1 + BOUNCE); }
      ix = q.vx * TICK / n; iz = q.vz * TICK / n;
      if (ok(q.x + ix, q.z + iz)) { q.x += ix; q.z += iz; }
      continue;
    }
    const x = Math.abs(ix) >= Math.abs(iz);
    if (ok(x ? q.x + ix : q.x, x ? q.z : q.z + iz)) { if (x) { q.x += ix; q.vz *= -BOUNCE; iz = 0; } else { q.z += iz; q.vx *= -BOUNCE; ix = 0; } }
    else if (ok(x ? q.x : q.x + ix, x ? q.z + iz : q.z)) { if (x) { q.z += iz; q.vx *= -BOUNCE; ix = 0; } else { q.x += ix; q.vz *= -BOUNCE; iz = 0; } }
    else { q.vx *= -BOUNCE; q.vz *= -BOUNCE; break; }
  }
}
/** Should it ever be somewhere it hasn't room, after a fall or a push, it comes out to the nearest place it has: up, then round about. */
function free(q: Drive, fits: Fits) {
  if (fits(q.x, q.y, q.z, q.yaw)) return;
  for (let up = 0.1; up <= 1.5; up += 0.1) if (fits(q.x, q.y + up, q.z, q.yaw)) { q.y += up; q.vy = Math.max(0, q.vy); return; }
  for (let r = 0.25; r <= 5; r += 0.25) for (let i = 0; i < 12; i++) for (let up = 0; up <= 2; up += 0.5) {
    const x = q.x + Math.sin(i * Math.PI / 6) * r, z = q.z + Math.cos(i * Math.PI / 6) * r;
    if (fits(x, q.y + up, z, q.yaw)) { q.x = x; q.y += up; q.z = z; q.vx = q.vy = q.vz = 0; return; }
  }
  for (let y = groundAt_(q); y < CEILING; y += 1) if (fits(q.x, y, q.z, q.yaw)) { q.y = y; q.vx = q.vy = q.vz = 0; return; }
}
const groundAt_ = (q: Drive) => Math.ceil(q.y);

/** Whether a boost is on, and what is left of it. */
function boosting(q: Drive, k: K.Control, can: boolean) {
  const on = can && !!(k.b & K.JUMP) && q.fuel > (q.on & BOOST ? 0 : 0.02) && k.fwd > 0.1;
  q.fuel = clamp(q.fuel + (on ? -TICK / LASTS : k.b & K.JUMP ? 0 : TICK / REFILL), 0, 1);
  if (on) q.on |= BOOST;
  return on;
}
/** How much higher it may climb for having got nowhere. */
function jammed(q: Drive, k: K.Control, manned: boolean) {
  q.jam = manned && Math.abs(k.fwd) > 0.3 && Math.hypot(q.vx, q.vz) < 0.7 ? Math.min(130, q.jam + 1) : Math.max(0, q.jam - 2);
  return clamp((q.jam - 50) / 60, 0, 1) * 1.3;
}
/** Lets it come to rest at its new height and tilt if it has room there, or else as high as it was, or where it was. `on` is what would hold it up here. */
function settle(q: Drive, was: Readonly<Drive>, on: number, nose: number, fits: Fits, tilted: (rise: number) => Fits) {
  if (!fits(q.x, q.y, q.z, q.yaw)) {
    // Something under or over its middle is in the way.
    const to = q.y;
    q.y = was.y; q.up = q.y - on;
    // Held down by a branch, on a slope, it may still go whichever way doesn't take it further in.
    if (on - q.y < Math.max(0.4, 0.0001 - was.up) && fits(q.x, q.y, q.z, q.yaw)) q.vy = 0;
    else if (fits(was.x, was.y, was.z, was.yaw)) { q.x = was.x; q.z = was.z; q.yaw = was.yaw; q.vx *= -BOUNCE; q.vz *= -BOUNCE; q.vy = 0; q.turn = 0; }
    else { q.y = to; free(q, fits); }
  }
  if (tilted(Math.sin(nose))(q.x, q.y, q.z, q.yaw)) q.pitch = nose;
}
/** How fast it goes along the way it points, changed by what is asked of it for a tick. */
function pull(v: number, ask: number, top: number, back: number, go: number, brake: number, drag: number) {
  if (Math.abs(ask) < 0.05) return near0(v, drag * TICK);
  if (ask * v < -0.2) return near0(v, brake * TICK);
  const most = ask > 0 ? top * Math.min(1, ask) : back * Math.max(-1, ask);
  if (Math.abs(v) > Math.abs(most)) return v - Math.sign(v) * Math.min(Math.abs(v) - Math.abs(most), drag * 1.5 * TICK);
  // It pulls away hard, and gains the last of its speed slowly.
  return v + Math.sign(ask) * Math.min(Math.abs(most - v), go * TICK * (1.08 - (v / (ask > 0 ? top : back)) ** 2));
}
/** What holds it up: a spring under it, which can only push. `rise` is how fast that is coming up at it, and `give` how far it can sink in. */
function ride(q: Drive, on: number, rise: number, stiff: number, damp: number, give: number) {
  const was = q.y, gap = q.y - on, a = gap < 0.16 ? Math.max(-GRAVITY, -stiff * stiff * gap - 2 * damp * stiff * (q.vy - rise)) : -GRAVITY;
  q.vy = clamp(q.vy + a * TICK, -30, 16);
  q.y += q.vy * TICK;
  // However far under it is, it is lifted no faster than this, so that it clambers up onto things and never pops.
  if (q.y < on - give) { q.y = Math.min(on - give, Math.max(q.y, was + LIFT)); q.vy = Math.max(q.vy, Math.min(9, rise * 0.75), 0); }
  q.up = q.y - on;
}

// ---- On wheels
export function wheel(w: World, q: Drive, k: K.Control, tide: Tide | undefined, near: Near | undefined, manned: boolean) {
  const from = { ...q }, s = SPEC[q.kind], [track, front, back] = WHEELS[q.kind]!, buggy = q.kind === 'buggy', t = Math.min(track, s.post - 0.06);
  const sea = waterAt(w, q.x, q.z, tide, true), deep = sea ? sea.y - q.y : 0;
  // Up to its axles it only slows. Then the water has it, and it floats, low, paddling along with its wheels.
  const wet = clamp((deep - 0.35) / 0.4, 0, 1), hold = q.up < 0.14 ? 1 : 1 - clamp((q.up - 0.14) / 0.35, 0, 1);
  const boost = boosting(q, k, s.boost > 1 && wet < 0.5), slip = manned && buggy && !!(k.b & K.CROUCH), sand = loose(w, q.x, q.z);
  let fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), v = q.vx * fx + q.vz * fz, side = q.vx * -fz + q.vz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(12);
  if (hold > 0) {
    // Hills slow it going up and speed it going down, but it stays where it is left.
    const slope = -Math.sin(q.pitch) * GRAVITY * 0.32;
    v = pull(v, manned ? k.fwd * hold : 0, (s.top * (boost ? s.boost : 1) * (sand && !buggy ? 0.85 : 1)) * (1 - wet * 0.82), s.back * (1 - wet * 0.5), s.go * (boost ? 1.7 : 1) * (1 - wet * 0.6), 17, manned ? 2.4 : 5);
    if (Math.abs(v) > 0.6 || manned && Math.abs(k.fwd) > 0.05) v += slope * TICK * hold * (1 - wet); else v = near0(v, 6 * TICK);
    if (slip) v = near0(v, 6.5 * TICK);
    v = near0(v, wet * Math.abs(v) * 2.6 * TICK);
    const grip = (sand ? buggy ? 3.4 : 6 : buggy ? 7.5 : 11) * (slip ? 0.28 : 1) * (1 - wet * 0.75);
    side *= Math.exp(-grip * hold * TICK);
    if (Math.abs(side) > 2.4 && hold > 0.5 && wet < 0.5 || slip && Math.abs(v) > 4 && wet < 0.5) q.on |= SKID;
  }
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * (buggy ? 7 : 6), TICK * (buggy ? 7 : 6));
  // As tight as its wheels turn while it is slow, and as its tyres hold once it is fast.
  const tight = buggy ? 3.7 : 2.7, held = (buggy ? 17 : 12) * (slip ? 1.5 : 1), rate = Math.sign(v) * Math.min(Math.abs(v) / tight, held / Math.max(1, Math.abs(v))) * (1 - wet * 0.4);
  q.turn += (-q.steer * rate - q.turn) * ease(11) * hold;
  if (hold < 0.2) q.turn *= Math.exp(-0.6 * TICK);
  q.vx = fx * v - fz * side; q.vz = fz * v + fx * side;
  if (sea && deep > 0.45) {
    // Water that runs takes it along.
    const run = Math.hypot(sea.vx, sea.vz);
    if (run > 0.3) { const e = ease(2.6 * clamp((deep - 0.3) / 0.5, 0, 1)); q.vx += (sea.vx - q.vx) * e; q.vz += (sea.vz - q.vz) * e; }
  }
  const fast = Math.hypot(q.vx, q.vz), limit = s.top * s.boost * 1.12 + (sea ? Math.hypot(sea.vx, sea.vz) : 0);
  if (fast > limit) { q.vx *= limit / fast; q.vz *= limit / fast; }
  // Out of the water it can haul itself up a bank it couldn't climb on land, but not up through a roof.
  const more = jammed(q, k, manned), built = CLIMB + more, climb = (wet > 0.3 && sea ? Math.max(CLIMB, sea.y + 1.15 - q.y) : CLIMB) + more, rise = Math.sin(q.pitch), level = climb - more;
  // Jammed, or under a branch already, it ducks: its roof brushes through what is over it.
  const ducks = more > 0 || !room(w, q.kind, q.x, q.y, q.z, q.yaw, rise, level, CLIMB), tilted = (rise: number): Fits => (x, y, z, yaw) => room(w, q.kind, x, y, z, yaw, rise, climb, built) || ducks && room(w, q.kind, x, y, z, yaw, rise, level, CLIMB, DUCKED), fits = tilted(rise);
  round(q, q.turn * TICK, fits, near);
  along(q, fits, near);
  fx = -Math.sin(q.yaw); fz = -Math.cos(q.yaw);
  const lean = Math.sin(q.roll), at = (x: number, f: number) => under(w, q.x + fx * f - fz * x, q.z + fz * f + fx * x, q.y + rise * f - lean * x, climb, built);
  const a = at(-t, front), b = at(t, front), c = at(-t, back), d = at(t, back), was = q.y - q.up;
  let on = (a + b + c + d) / 4;
  const here = waterAt(w, q.x, q.z, tide, true), floats = !!here && here.y - 0.62 > on;
  if (floats) on = here.y - 0.62;
  // Nor does its belly go through what is between its wheels.
  for (const p of s.posts) on = Math.max(on, under(w, q.x + fx * p, q.z + fz * p, q.y + rise * p, climb, built) - rise * p - 0.12);
  ride(q, on, clamp((on - was) / TICK, -fast - 1, fast * 0.75 + 1), floats ? 5 : 11, 0.62, floats ? 0.5 : 0.2);
  if (q.up > 0.3) q.on |= ALOFT;
  const g = clamp(q.up / 0.3, 0, 1), e = g < 1 ? ease(13 - 11 * g) : ease(1.6);
  const nose = g < 1 && !floats ? Math.atan2(a + b - c - d, 2 * (front - back)) : floats ? 0.05 * q.gas : Math.atan2(q.vy, Math.max(6, fast)) * 0.8;
  const over = g < 1 && !floats ? Math.atan2(a + c - b - d, 4 * t) + clamp(q.turn * v * (buggy ? 0.0075 : 0.011), -0.13, 0.13) : 0;
  settle(q, from, on, q.pitch + (clamp(nose, -0.7, 0.7) - q.pitch) * e, fits, tilted);
  q.roll += (clamp(over, -0.5, 0.5) - q.roll) * e;
}

// ---- On the water
/** What each hull is like: how tight it turns, how fast it turns at all, how it keeps from sliding, how it leans and lifts its bow, and how hard it bobs. */
const HULL = {
  speedboat: { tight: 8, spin: 1.25, keel: 2.3, lean: 0.019, bow: 0.16, bob: 5.5, damp: 0.62 },
  jetski: { tight: 5, spin: 2.1, keel: 3, lean: 0.021, bow: 0.17, bob: 7.5, damp: 0.42 },
  pedalo: { tight: 1.6, spin: 0.85, keel: 2.6, lean: 0.03, bow: 0.02, bob: 5, damp: 0.5 },
} as const;
/** The chop out on open water, in metres over its middle: always the same in the same place, so that both sides have it. */
const chop = (x: number, z: number) => 0.17 * Math.sin(x * 0.42 + z * 0.19) + 0.13 * Math.sin(z * 0.53 - x * 0.23 + 1.3) + 0.06 * Math.sin((x + z) * 0.9);
/** How high a step out of the water a hull slides up, of the shore and of anything built: not onto a dock. */
const SHORE = 0.62, DOCK = 0.44;
/** Once its bow is over boards, it is on a ramp, and goes on up the next step. */
const RAMP = 0.62;
/** Whether there are boards right under it there, near enough to its keel to matter. */
const decked = (w: World, x: number, z: number, y: number) => { const top = under(w, x, z, y, 0, 0); return top > y - 0.9 && top > groundAt(w, x, z) + 0.3; };
export function afloat(w: World, q: Drive, k: K.Control, tide: Tide | undefined, near: Near | undefined, manned: boolean) {
  const from = { ...q }, s = SPEC[q.kind], h = HULL[q.kind as keyof typeof HULL], keel = DRAFT[q.kind]! * 0.8;
  const sea = waterAt(w, q.x, q.z, tide), wet = !!sea && q.up < 0.3, hold = wet ? 1 : q.up < 0.3 ? 0.35 : 0.06, ground = !!(q.on & AGROUND);
  let fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw);
  const boost = boosting(q, k, s.boost > 1 && wet), run = sea ?? { vx: 0, vz: 0 }, wx = q.vx - run.vx, wz = q.vz - run.vz;
  let v = wx * fx + wz * fz, side = wx * -fz + wz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(8);
  // How much of it lies on the bottom is felt below, from 0 to 1, and kept in the last tick's lean on it.
  const depth = sea ? sea.y - Math.max(groundAt(w, q.x, q.z), groundAt(w, q.x + fx * s.long, q.z + fz * s.long)) : 0, boards = !wet && q.up < 0.3 && decked(w, q.x, q.z, q.y), shoal = wet ? clamp((depth - 0.3) / 1.6, 0.3, 1) : boards ? 1 : 0.12;
  if (q.up < 0.3) {
    const top = s.top * (boost ? s.boost : 1) * (q.kind === 'pedalo' ? 1 : shoal);
    v = pull(v, manned ? k.fwd : 0, Math.max(top, 1.6), Math.max(s.back * (wet ? 1 : 0.4), 1.5), s.go * (boost ? 1.6 : 1) * (wet ? 1 : 0.5), s.go * 1.3, manned ? 1.6 + Math.abs(v) * 0.16 : 1 + Math.abs(v) * 0.4);
    side *= Math.exp(-h.keel * hold * TICK);
  }
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * 5, TICK * 5);
  // A jet or a propeller turns it a little even from still, and backwards it answers the other way round.
  const push = Math.abs(v) / h.tight + (manned ? Math.abs(k.fwd) * 0.35 : 0) + (q.kind === 'pedalo' ? 0.5 : 0.12);
  q.turn += (-q.steer * Math.min(h.spin, push) * (v < -0.4 ? -1 : 1) - q.turn) * ease(5) * hold;
  q.vx = fx * v - fz * side + run.vx; q.vz = fz * v + fx * side + run.vz;
  const rise = Math.sin(q.pitch), shore = SHORE + jammed(q, k, manned), dock = decked(w, q.x + fx * s.long * 0.7, q.z + fz * s.long * 0.7, q.y) ? RAMP : DOCK;
  const tilted = (rise: number): Fits => (x, y, z, yaw) => room(w, q.kind, x, y, z, yaw, rise * 0.6, shore, dock), fits = tilted(rise);
  let fast = Math.hypot(q.vx, q.vz);
  const limit = s.top * s.boost * 1.12 + Math.hypot(run.vx, run.vz);
  if (fast > limit) { q.vx *= limit / fast; q.vz *= limit / fast; fast = limit; }
  round(q, q.turn * TICK, fits, near);
  along(q, fits, near);
  fx = -Math.sin(q.yaw); fz = -Math.cos(q.yaw);
  // What holds it up at its bow, its stern and each side: the water, or the ground under its keel.
  let dry = 0, built = 0, wide = 0, gx = 0, gz = 0;
  const lift = (x: number, f: number) => {
    const px = q.x + fx * f - fz * x, pz = q.z + fz * f + fx * x, top = waterAt(w, px, pz, tide), bed = under(w, px, pz, q.y + rise * 0.6 * f - keel, shore, dock) + keel, d = top ? top.y - bed : -1;
    if (d < 0) { dry++; if (bed - keel > groundAt(w, px, pz) + 0.1) built++; gx -= px - q.x; gz -= pz - q.z; }
    // Chop only where it is deep and wide enough for some.
    const open = top ? clamp((d - 1.4) / 3, 0, 1) : 0;
    wide += open;
    return top && d >= 0 ? top.y + chop(px, pz) * open * (q.kind === 'pedalo' ? 0.35 : 1) : bed;
  };
  const long = s.long * 0.72, half = s.wide * 0.7, a = lift(0, long), b = lift(0, -long), c = lift(-half, 0), d = lift(half, 0), was = q.y - q.up;
  if (dry) {
    // It scrapes to a stop, and slides back toward the water by itself. Boards are slick, so that it flies off a ramp.
    const drag = Math.exp(-(1.5 * dry - 1.4 * built) * TICK);
    q.vx = near0(q.vx * drag, dry * 0.35 * TICK); q.vz = near0(q.vz * drag, dry * 0.35 * TICK);
    if (dry < 4) { const l = Math.hypot(gx, gz) || 1; q.vx += gx / l * 2.2 * TICK; q.vz += gz / l * 2.2 * TICK; }
    q.on |= AGROUND;
  }
  // Going fast it comes up onto the water and skims.
  const skim = wet && !ground ? clamp(fast / s.top, 0, 1.2) * (q.kind === 'pedalo' ? 0 : 0.14) : 0;
  let on = (a + b + c + d) / 4 + skim;
  for (const p of s.posts) on = Math.max(on, under(w, q.x + fx * p, q.z + fz * p, q.y + rise * 0.6 * p, shore, dock) - rise * 0.6 * p);
  ride(q, on, clamp((on - was) / TICK, -fast * 0.5 - 1, fast * 0.4 + 1) * (0.55 + 0.45 * wide / 4), dry > 1 ? 10 : h.bob, h.damp, 0.42);
  if (q.up > 0.3) q.on |= ALOFT;
  const g = clamp(q.up / 0.4, 0, 1), hump = fast / s.top, plane = hump * Math.exp(1 - hump * 2.4) * 1.6;
  const nose = g < 1 ? Math.atan2(a - b, 2 * long) + (wet && v > 0 ? h.bow * (plane + Math.max(0, q.gas) * 0.25) : 0) : Math.atan2(q.vy, Math.max(8, fast)) * 0.8;
  const over = Math.atan2(c - d, 2 * half) * (1 - g) - clamp(q.turn * v * h.lean, -0.42, 0.42) * (dry ? 0.2 : 1);
  settle(q, from, on, q.pitch + (clamp(nose, -0.5, 0.55) - q.pitch) * ease(g < 1 ? 7 : 2.5), fits, tilted);
  q.roll += (clamp(over, -0.5, 0.5) - q.roll) * ease(6);
}

// ---- Under it
/** How far under the water its middle is when it is up: with the bubble well out of it. */
const FLOATS = -0.25;
export function dive(w: World, q: Drive, k: K.Control, tide: Tide | undefined, near: Near | undefined, manned: boolean) {
  const s = SPEC.sub, sea = waterAt(w, q.x, q.z, tide), top = sea ? sea.y - FLOATS : -Infinity, wet = !!sea && q.y < sea.y + 0.6;
  let fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw);
  const run = sea ?? { vx: 0, vz: 0 }, wx = q.vx - run.vx, wz = q.vz - run.vz;
  let v = wx * fx + wz * fz, side = wx * -fz + wz * fx;
  q.gas += ((manned ? k.fwd : 0) - q.gas) * ease(5);
  v = pull(v, manned ? k.fwd : 0, wet ? s.top : 1.2, wet ? s.back : 1.2, s.go, s.go * 1.6, 0.6 + Math.abs(v) * 0.55);
  side *= Math.exp(-(wet ? 2.4 : 6) * TICK);
  q.steer += clamp((manned ? k.side : 0) - q.steer, -TICK * 4, TICK * 4);
  q.turn += (-q.steer * Math.min(1.15, 0.55 + Math.abs(v) * 0.14) * (wet ? 1 : 0.3) - q.turn) * ease(4);
  q.vx = fx * v - fz * side + run.vx; q.vz = fz * v + fx * side + run.vz;
  const fits: Fits = (x, y, z, yaw) => clear(w, 'sub', x, y, z, yaw) && !airy(w, x - Math.sin(yaw) * 2, y, z - Math.cos(yaw) * 2);
  const limit = s.top * 1.12 + Math.hypot(run.vx, run.vz), fast = Math.hypot(q.vx, q.vz);
  if (fast > limit) { q.vx *= limit / fast; q.vz *= limit / fast; }
  if (!wet && q.up < 0.1) { q.vx = near0(q.vx, 9 * TICK); q.vz = near0(q.vz, 9 * TICK); }
  round(q, q.turn * TICK, fits, near);
  along(q, fits, near);
  fx = -Math.sin(q.yaw); fz = -Math.cos(q.yaw);
  if (wet) {
    // No further up than it floats, however long that is held.
    const up = manned && k.b & K.JUMP ? clamp((top - q.y) * 3, 0, 3.4) : manned && k.b & K.CROUCH ? -3.4 : 0;
    // It keeps off the bottom, and climbs what comes up ahead of it before it gets there, but not out of the water: it would lie there on a dock for good.
    let bed = -Infinity;
    const ahead = v >= 0 ? 1 : -1;
    for (const f of [0, 1.6, 3.2]) bed = Math.max(bed, under(w, q.x + fx * f * ahead, q.z + fz * f * ahead, q.y + s.low, 1.2));
    const low = Math.min(top, bed - s.low + 0.25), want = q.y < low ? Math.min(4.5, (low - q.y) * 5) : low + 0.5 > q.y ? Math.max(up, (low - q.y) * 4) : up;
    q.vy += (want - q.vy) * ease(3.4);
    // Nobody at the wheel, it comes back up.
    if (!manned) q.vy += (0.8 - q.vy) * ease(1.5);
    if (q.y > top - 0.6) { const to = (top - q.y) * 3; if (q.vy > to) q.vy += (to - q.vy) * ease(12); }
  } else q.vy = Math.max(-25, q.vy - GRAVITY * TICK);
  const y = q.y;
  let left = q.vy * TICK;
  // Down a bit at a time, as far as there is room.
  for (let n = 0; Math.abs(left) > 1e-7 && n < 8; n++) {
    const by = clamp(left, -0.2, 0.2);
    if (!fits(q.x, q.y + by, q.z, q.yaw)) { if (Math.abs(left) > 0.02) { left *= 0.5; continue; } q.vy = 0; break; }
    q.y += by; left -= by;
  }
  if (!fits(q.x, q.y, q.z, q.yaw)) free(q, fits);
  q.up = !wet && q.y < y - 0.001 ? 1 : 0;
  if (!wet) q.on |= q.up ? ALOFT : AGROUND;
  q.pitch += (clamp(q.vy * 0.085 + q.gas * 0.02, -0.4, 0.4) * (wet ? 1 : 0) - q.pitch) * ease(3);
  q.roll += (-q.turn * v * 0.022 - q.roll) * ease(3);
}

// ---- In the air
/** The wind so high over the sea, in metres a second: out from the west down low, and backing round as it goes up, so that where to go is a matter of how high. */
export function wind(y: number): { x: number; z: number } {
  const h = clamp(y, 0, CEILING), a = 0.35 + h * 0.055, f = 0.9 + h * 0.03;
  return { x: Math.cos(a) * f, z: Math.sin(a) * f };
}
export function fly(w: World, q: Drive, k: K.Control, tide: Tide | undefined, near: Near | undefined, manned: boolean) {
  const s = SPEC.balloon, r = s.wide, sea = waterAt(w, q.x, q.z, tide, true), landed = q.up < 0.06;
  const burn = manned && !!(k.b & K.JUMP), vent = manned && !!(k.b & K.CROUCH);
  // Left alone it cools and comes slowly down. The burner lifts it, and letting air out drops it.
  q.fuel = clamp(q.fuel + (burn ? 0.75 : vent ? -0.8 : q.fuel > 0.45 ? -0.16 : manned ? -0.012 : -0.09) * TICK, 0, 1);
  if (burn) q.on |= BOOST;
  q.gas = burn ? 1 : vent ? -1 : 0;
  const lift = clamp((q.fuel - 0.42) * 9, -3.4, 4.6);
  q.vy += ((landed && lift < 0 ? 0 : lift) - q.vy) * ease(1.1);
  if (q.y > CEILING - 6 && q.vy > 0) q.vy *= clamp((CEILING - q.y) / 6, 0, 1);
  const { x: ax, z: az } = landed && lift < 0.4 ? { x: 0, z: 0 } : wind(q.y), sn = Math.sin(k.yaw), cs = Math.cos(k.yaw), help = manned && !landed ? 4.2 : 0;
  // A small fan pushes it the way they lean on the stick, from where they look.
  const tx = ax + (-sn * k.fwd + cs * k.side) * help, tz = az + (-cs * k.fwd - sn * k.side) * help, e = ease(landed && lift < 0.4 ? 5 : 0.75);
  q.vx += (tx - q.vx) * e; q.vz += (tz - q.vz) * e;
  if (sea && landed && q.y < sea.y + 0.3) { q.vx += (sea.vx - q.vx) * ease(3); q.vz += (sea.vz - q.vz) * ease(3); }
  q.turn += ((landed ? 0 : 0.07 * Math.sin(q.y * 0.21)) - q.turn) * ease(0.8);
  q.yaw = angle(q.yaw + q.turn * TICK);
  // The basket and the bag over it each go only as far as both can.
  const go = (axis: 0 | 1 | 2, d: number) => {
    const by = slide(w, axis, d, q.x - r, q.y + 0.02, q.z - r, q.x + r, q.y + 1.3, q.z + r);
    const bag = slide(w, axis, by, q.x - BAG.half, q.y + BAG.low, q.z - BAG.half, q.x + BAG.half, q.y + BAG.high, q.z + BAG.half);
    return Math.abs(bag) < Math.abs(by) ? bag : by;
  };
  const edge = 4, side = { x: 0, z: 0, vx: 0, vz: 0 };
  let dx = go(0, clamp(q.x + q.vx * TICK, edge - w.w / 2, w.w / 2 - edge) - q.x);
  if (against('balloon', q.x + dx, q.y, q.z, q.yaw, near) > Math.max(0.005, against('balloon', q.x, q.y, q.z, q.yaw, near))) dx = 0;
  if (Math.abs(dx - q.vx * TICK) > 1e-6) q.vx *= -BOUNCE;
  q.x += dx;
  let dz = go(2, clamp(q.z + q.vz * TICK, edge - w.d / 2, w.d / 2 - edge) - q.z);
  if (against('balloon', q.x, q.y, q.z + dz, q.yaw, near, side) > Math.max(0.005, against('balloon', q.x, q.y, q.z, q.yaw, near))) dz = 0;
  if (Math.abs(dz - q.vz * TICK) > 1e-6) q.vz *= -BOUNCE;
  q.z += dz;
  const dy = q.vy * TICK, floor = sea ? sea.y - 0.12 : -Infinity;
  let got = go(1, dy);
  if (q.y + got < floor) got = Math.min(floor - q.y, 2 * TICK);
  q.y += got;
  const down = dy < 0 && got > dy + 1e-7 || sea && q.y <= floor + 0.02;
  if (Math.abs(got - dy) > 1e-7) q.vy = down && q.vy < -1.4 ? -q.vy * 0.18 : 0;
  q.up = down ? 0 : landed && Math.abs(q.vy) < 0.05 ? q.up : 1;
  if (q.up) q.on |= ALOFT;
  // It swings a little under its bag as it picks up speed.
  const fwd = -Math.sin(q.yaw) * (tx - q.vx) - Math.cos(q.yaw) * (tz - q.vz), across = Math.cos(q.yaw) * (tx - q.vx) - Math.sin(q.yaw) * (tz - q.vz);
  q.pitch += ((landed ? 0 : clamp(-fwd * 0.03, -0.12, 0.12)) - q.pitch) * ease(1.5);
  q.roll += ((landed ? 0 : clamp(across * 0.03, -0.12, 0.12)) - q.roll) * ease(1.5);
}
