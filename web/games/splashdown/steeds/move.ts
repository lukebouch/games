// How steeds go, a tick at a time: over the ground, through water and, for the dolphin, out of it. The server runs it
// for every one of them, and whoever is on one runs it for theirs in their own browser.
// They go the way whoever rides them means to, as on foot: the stick is by where they look, and the steed comes round
// to it as fast as it can turn. So they can look, and shoot, anywhere while it runs.
import * as K from '../fight/messages.ts';
import { groundAt, airy, type World } from '../../../engine/world.ts';
import { angle, clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { under, waterAt, type Near } from '../fleet/solid.ts';
import type { Tide } from '../sea/surface.ts';
import { LOW, STEP, TALL, against, clear, met, room, type Herd } from './ground.ts';
import { SPEC, type Name } from './kinds.ts';

/**
 * One of them, `id` being its place from 0, and all there is to know of how it moves. Replaced every tick, never
 * changed.
 */
export type Steed = {
  id: number;
  kind: Name;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** `pitch` lifts its nose, and `turn` is how fast it turns to its left, in radians a second. */ yaw: number;
  pitch: number;
  turn: number;
  /** How far it is over what would hold it up, in metres. */ up: number;
  /** Ticks it has pushed at something and got nowhere, after which it scrambles up over what it otherwise couldn't, so that no hole holds it. */ jam: number;
  /** Where it was when it last got anywhere, how many ticks it has been up against things about there since, and which ways it tried, an eighth of a turn to a bit. */ px: number;
  pz: number;
  held: number;
  ways: number;
  /** Ticks of fright it has left, and which way it means to go meanwhile. */ wild: number;
  flee: number;
  /** ALOFT, AFLOAT and the rest, added up. */ on: number;
};
/**
 * Off the ground, swimming, sitting or drawn into its shell, refusing to go on, frightened, head down in the grass,
 * asleep, under water; and Jump was down last tick, and it steps back to have room to turn.
 */
export const ALOFT = 1;
export const AFLOAT = 2;
export const TUCKED = 4;
export const BALKS = 8;
export const WILD = 16;
export const GRAZES = 32;
export const SLEEPS = 64;
export const UNDER = 128;
export const HELD = 256;
export const BACKS = 512;

export const standing = (id: number, kind: Name, x: number, y: number, z: number, yaw: number): Steed => ({
  id,
  kind,
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw,
  pitch: 0,
  turn: 0,
  up: 0,
  jam: 0,
  px: x,
  pz: z,
  held: 0,
  ways: 0,
  wild: 0,
  flee: 0,
  on: 0,
});

const GRAVITY = 20;
const FALL = 28;
/** The furthest anything goes at once, in metres, so that nothing is ever skipped over. */
const BIT = 0.24;
/**
 * The most it is lifted in a tick, in metres, and as it hauls itself up onto something too high to step on, and how far
 * down its legs reach for the ground before it is falling.
 */
const LIFT = 0.28;
const HAULS = 0.08;
const REACH = 0.42;
/** How high something may be for it to jump over by itself, and how far off it sees that coming, in seconds. */
const FENCE = 1.45;
const SEES = 0.24;
/** The most it is pushed out of something in a tick. */
const PUSH = 0.16;
/** How far round it has yet to go, in radians, for it to be worth stepping back when there is no room to turn. */
const COMES_ABOUT = 0.5;
const ease = (rate: number) => 1 - Math.exp(-rate * TICK);
const near0 = (v: number, by: number) => (v > by ? v - by : v < -by ? v + by : 0);
type Fits = (x: number, y: number, z: number, yaw: number) => boolean;

/**
 * What it does this tick for whoever rides it, or, with `manned` false, for whatever it has in mind itself. `herd` and
 * `craft` are what is about it.
 */
export function moveOn(
  w: World,
  at: Steed,
  k: K.Control,
  tide?: Tide,
  herd?: Herd,
  craft?: Near,
  manned = true,
): Steed {
  const q = { ...at };
  q.on = (k.b & K.JUMP ? HELD : 0) | (q.on & (GRAZES | SLEEPS)) | (q.wild > 0 ? WILD : 0);
  if (q.wild > 0) q.wild--;
  bumped = false;
  if (q.kind === 'dolphin') fin(w, q, at, k, tide, herd, craft, manned);
  else legs(w, q, at, k, tide, herd, craft, manned);
  return q;
}

/** Which way it is asked to go, and how hard: 1 all out, down to -1 for stepping back. */
const asked = { to: 0, go: 0, /** How sharply it may turn now, as a share of its best. */ sharp: 1 };
function ask(q: Steed, k: K.Control) {
  const l = Math.min(1, Math.hypot(k.side, k.fwd));
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  // Pulling back while looking the way it goes is for slowing down, and then a step or two back. Otherwise it comes
  // about.
  const back = k.fwd < -0.3 && Math.abs(angle(k.yaw - q.yaw)) < 1.2;
  asked.to = back || l < 0.08 ? q.yaw : Math.atan2(s * k.fwd - c * k.side, c * k.fwd + s * k.side);
  asked.go = l < 0.08 ? 0 : back ? -l : l;
  asked.sharp = 1;
  if (!q.wild) return;
  const { fright } = SPEC[q.kind];
  // Frightened, it has a mind of its own, though it still listens a little.
  if (fright === 'tuck' || fright === 'sit') {
    asked.go = 0;
    asked.to = q.yaw;
    return;
  }
  const own = angle(q.flee - q.yaw);
  const heard = l > 0.08 && !back ? angle(asked.to - q.yaw) : 0;
  const dart = fright === 'dash' ? Math.sin(q.wild * 0.19) * 0.9 : 0;
  asked.to = q.yaw + own * 0.7 + clamp(heard, -1, 1) * 0.5 + dart;
  asked.go = 1;
  asked.sharp = fright === 'charge' ? 0.6 : 1;
}
/** Its new speed the way it faces, `top` being the most it does here. */
function paced(v: number, go: number, top: number, back: number, s: { go: number; stop: number }): number {
  const want = go > 0 ? top * go : back * go;
  if (go * v < -0.2 || !go) return near0(v, (go ? s.stop * 1.25 : s.stop) * TICK);
  if (Math.abs(v) > Math.abs(want))
    return v - Math.sign(v) * Math.min(Math.abs(v) - Math.abs(want), s.stop * 0.7 * TICK);
  // It sets off with a will, and gains the last of its speed slowly.
  return (
    v + Math.sign(go) * Math.min(Math.abs(want - v), s.go * TICK * (1.15 - 0.85 * (v / (go > 0 ? top : back)) ** 2))
  );
}
/** Whether it has come up against anything this tick. */
let bumped = false;
/** Brings its head round, at up to `rate`, and its body if there is room for that. */
function round(
  w: World,
  q: Steed,
  from: Readonly<Steed>,
  rate: number,
  hold: number,
  fits: Fits,
  herd: Herd | undefined,
  craft: Near | undefined,
) {
  const off = angle(asked.to - q.yaw);
  const want = clamp(off * 5, -rate, rate) * asked.sharp;
  q.turn += (want - q.turn) * ease(9 * hold + 0.5);
  if (Math.abs(q.turn) < 1e-4) {
    q.turn = 0;
    return;
  }
  const yaw = angle(q.yaw + q.turn * TICK);
  const was = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
  const l = SPEC[q.kind].long * 0.6;
  const sx = Math.sin(yaw) - Math.sin(q.yaw);
  const sz = Math.cos(yaw) - Math.cos(q.yaw);
  // About its middle, or by a wall about its hind feet, then its front ones, then with a step aside.
  for (let i = 0; i < 7; i++) {
    const p = i === 1 ? -l : i === 2 ? l : 0;
    const x = q.x + sx * p + (i === 3 ? 0.05 : i === 4 ? -0.05 : 0);
    const z = q.z + sz * p + (i === 5 ? 0.05 : i === 6 ? -0.05 : 0);
    if (against(w, q.kind, x, q.y, z, yaw, herd, craft) > Math.max(was, 0.01) || !fits(x, q.y, z, yaw)) continue;
    q.x = x;
    q.z = z;
    q.yaw = yaw;
    return;
  }
  q.turn *= 0.3;
  bumped = true;
  // It sets about stepping back afresh, however long it has pushed at something, and by turns with scrambling if
  // neither helps.
  if (Math.abs(off) > COMES_ABOUT) {
    if (!(from.on & BACKS) || q.jam >= 130) q.jam = 0;
    q.on |= BACKS;
  }
}
/**
 * Whether it goes backward now, as it had no room to come about, until it faces the way it is asked to or has nothing
 * behind it but a wall.
 */
const backs = (q: Steed, from: Readonly<Steed>, go: number, v: number, off: number) =>
  !!(from.on & BACKS) && go > 0 && v < 1.2 && off > COMES_ABOUT && q.jam < 50;
/** How fast it turns to get past something round, in radians a second. */
const VEERS = 2;
/** Takes it along as far as there is room, and slides it along what is in the way. */
function along(w: World, q: Steed, fits: Fits, herd: Herd | undefined, craft: Near | undefined) {
  const far = Math.max(Math.abs(q.vx), Math.abs(q.vz)) * TICK;
  const n = Math.ceil(far / BIT);
  const { mass } = SPEC[q.kind];
  if (far < 1e-6) return;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const on = q.vx * fx + q.vz * fz > 0;
  let ix = (q.vx * TICK) / n;
  let iz = (q.vz * TICK) / n;
  const ok = (x: number, z: number) =>
    against(w, q.kind, x, q.y, z, q.yaw, herd, craft) <= Math.max(was - 0.0001, 0.005) && fits(x, q.y, z, q.yaw);
  let was = 0;
  for (let i = 0; i < n; i++) {
    was = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
    if (ok(q.x + ix, q.z + iz)) {
      q.x += ix;
      q.z += iz;
      continue;
    }
    bumped = true;
    if (against(w, q.kind, q.x + ix, q.y, q.z + iz, q.yaw, herd, craft) > 0.005) {
      // It turns its head to whichever side gets it past.
      if (met.round && on) q.turn += ((met.z * -fx + met.x * fz < 0 ? -VEERS : VEERS) - q.turn) * 0.5;
      const into = (q.vx - met.vx) * met.x + (q.vz - met.vz) * met.z;
      // The heavier it is beside what it has met, the less that takes off it.
      const keeps = met.mass === Infinity ? 0 : clamp(mass / (mass + met.mass) - 0.15, 0, 0.7);
      if (into < 0) {
        q.vx -= met.x * into * (1 - keeps);
        q.vz -= met.z * into * (1 - keeps);
      }
      ix = (q.vx * TICK) / n;
      iz = (q.vz * TICK) / n;
      const x = q.x + ix - met.x * Math.min(0, ix * met.x + iz * met.z);
      const z = q.z + iz - met.z * Math.min(0, ix * met.x + iz * met.z);
      if (ok(x, z)) {
        q.x = x;
        q.z = z;
      }
      continue;
    }
    const x = Math.abs(ix) >= Math.abs(iz);
    if (ok(x ? q.x + ix : q.x, x ? q.z : q.z + iz)) {
      if (x) {
        q.x += ix;
        q.vz = iz = 0;
      } else {
        q.z += iz;
        q.vx = ix = 0;
      }
    } else if (ok(x ? q.x : q.x + ix, x ? q.z + iz : q.z)) {
      if (x) {
        q.z += iz;
        q.vx = ix = 0;
      } else {
        q.x += ix;
        q.vz = iz = 0;
      }
    } else {
      q.vx = q.vz = 0;
      break;
    }
  }
}
/** Whatever has come into it, a cart or another steed, puts it aside. */
function aside(w: World, q: Steed, fits: Fits, herd: Herd | undefined, craft: Near | undefined) {
  const deep = against(w, q.kind, q.x, q.y, q.z, q.yaw, herd, craft);
  if (deep < 0.02) return;
  const go = Math.min(deep, PUSH);
  const x = q.x + met.x * go;
  const z = q.z + met.z * go;
  if (fits(x, q.y, z, q.yaw)) {
    q.x = x;
    q.z = z;
  }
}
/**
 * Should it ever be somewhere it hasn't room, after a fall or a push, it comes out to the nearest place it has: up,
 * then round about.
 */
function free(q: Steed, fits: Fits) {
  for (let up = 0.1; up <= 1.5; up += 0.1) {
    if (fits(q.x, q.y + up, q.z, q.yaw)) {
      q.y += up;
      q.vy = Math.max(0, q.vy);
      return;
    }
  }
  for (let r = 0.25; r <= 6; r += 0.25) {
    for (let i = 0; i < 12; i++) {
      for (let up = 0; up <= 2; up += 0.5) {
        for (let t = 0; t < 2; t++) {
          const x = q.x + Math.sin((i * Math.PI) / 6) * r;
          const z = q.z + Math.cos((i * Math.PI) / 6) * r;
          const yaw = q.yaw + (t * Math.PI) / 2;
          if (fits(x, q.y + up, z, yaw)) {
            q.x = x;
            q.y += up;
            q.z = z;
            q.yaw = angle(yaw);
            q.vx = q.vy = q.vz = 0;
            return;
          }
        }
      }
    }
  }
  for (let y = Math.ceil(q.y); y < 120; y++) {
    if (fits(q.x, y, q.z, q.yaw)) {
      q.y = y;
      q.vx = q.vy = q.vz = 0;
      return;
    }
  }
}
/**
 * Ticks it tries to be off from about one place, each that it is up against something there counting as BUMP, and how
 * many ways it has tried by then, before it is taken to be shut in there; how far off it is once it has got away; and
 * how far it may be put to be out of that.
 */
const SHUT_IN = 540;
const BUMP = 3;
const TRIED = 4;
const AWAY = 4;
const OUT = 8;
const HEADINGS = [0, 1, -1, 2, -2, 3, -3, 4].map(n => (n * Math.PI) / 4);
const EIGHTS = [0, 1, 2, 3, 4, 5, 6, 7];
/**
 * Should it have got itself into a place that it can't turn round in or back out of, it is let out of there at last,
 * the nearest way to the one it is asked to go.
 */
function letOut(
  w: World,
  q: Steed,
  fits: (x: number, y: number, z: number, yaw: number) => boolean,
  floor: (x: number, z: number) => number,
) {
  if (Math.hypot(q.x - q.px, q.z - q.pz) > AWAY) {
    q.px = q.x;
    q.pz = q.z;
    q.held = q.ways = 0;
    return;
  }
  if ((!bumped && !q.held) || Math.abs(asked.go) < 0.3) return;
  q.held += bumped ? BUMP : 1;
  q.ways |= 1 << (Math.round(asked.to / (Math.PI / 4)) & 7);
  if (q.held < SHUT_IN || EIGHTS.filter(n => (q.ways >> n) & 1).length < TRIED) return;
  q.held = 0;
  const ok = (x: number, z: number, yaw: number) => {
    const y = floor(x, z);
    return Math.abs(y - q.y) < 3 && fits(x, y + 0.02, z, yaw);
  };
  const goes = (x: number, z: number, yaw: number) =>
    [1.5, 3, 4.5].every(d => ok(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, yaw));
  // Often it only has to be turned round where it is.
  for (let far = 0; far <= OUT; far += 0.5) {
    for (const a of HEADINGS) {
      const yaw = angle(asked.to + a);
      const x = q.x - Math.sin(yaw) * far;
      const z = q.z - Math.cos(yaw) * far;
      // Somewhere it can go on from, straight ahead and at least one other way.
      if (!ok(x, z, yaw) || !goes(x, z, yaw) || HEADINGS.filter(b => goes(x, z, yaw + b)).length < 2) continue;
      q.x = q.px = x;
      q.y = floor(x, z) + 0.02;
      q.z = q.pz = z;
      q.yaw = yaw;
      q.vx = q.vy = q.vz = q.turn = q.pitch = 0;
      q.jam = q.ways = 0;
      return;
    }
  }
}

// ---- On legs
function legs(
  w: World,
  q: Steed,
  from: Readonly<Steed>,
  k: K.Control,
  tide: Tide | undefined,
  herd: Herd | undefined,
  craft: Near | undefined,
  manned: boolean,
) {
  const s = SPEC[q.kind];
  const sea = waterAt(w, q.x, q.z, tide, true);
  const deep = sea ? sea.y - q.y : 0;
  const ground = q.up < 0.05;
  const rider = manned ? (k.b & K.CROUCH ? LOW : TALL) : 0;
  /** From dry, 0, to swimming, 1. */
  const wet = clamp((deep - 0.35) / (Math.max(0.5, s.float) - 0.35), 0, 1);
  const hold = ground ? 1 : 0.12;
  ask(q, k);
  if (q.wild && (s.fright === 'tuck' || s.fright === 'sit') && ground) q.on |= TUCKED;
  let fx = -Math.sin(q.yaw);
  let fz = -Math.cos(q.yaw);
  let v = q.vx * fx + q.vz * fz;
  let side = q.vx * -fz + q.vz * fx;
  const off = Math.abs(angle(asked.to - q.yaw));
  const top = lerp(
    s.top * (q.wild && s.fright !== 'sit' && s.fright !== 'tuck' ? 1.12 : 1),
    Math.max(1.2, s.swim),
    wet,
  );
  const jam = clamp((q.jam - 50) / 60, 0, 1);
  // It lifts its feet round to face the other way before it is off again.
  let go = asked.go > 0 ? asked.go * (off > 0.7 ? clamp(1.35 - off * 0.55, 0.1, 1) : 1) : asked.go;
  if (backs(q, from, go, v, off)) {
    go = -0.7;
    q.on |= BACKS;
  }
  const floor = (f: number) => under(w, q.x + fx * f, q.z + fz * f, q.y, STEP);
  const brave = s.brave + jam * 40;
  /** Whether it would come down further there than it likes. Water breaks a fall. */
  const sheer = (f: number) => {
    const y = floor(f);
    if (q.y - y <= brave) return false;
    const sea = waterAt(w, q.x + fx * f, q.z + fz * f, tide, true);
    return !sea || sea.y - y < 1.2 || q.y - sea.y > brave * 2;
  };
  /** Or whether it is water, which it won't have. */
  const soaks = (f: number) => {
    if (s.swim || jam > 0.5) return false;
    const x = q.x + fx * f;
    const z = q.z + fz * f;
    const sea = waterAt(w, x, z, tide, true);
    return !!sea && sea.y - floor(f) > s.float && deep < s.float;
  };
  if (
    ground &&
    go > 0 &&
    !(q.wild && s.fright === 'charge') &&
    ((sheer(s.long + 0.5 + v * 0.3) && !sheer(s.posts[0] * 0.6)) || soaks(s.long + 0.3 + v * 0.3))
  ) {
    go = Math.min(go, 0);
    q.on |= BALKS;
  }
  if (ground || deep > 0.5) {
    v = paced(v, go, top, s.back, s);
    side *= Math.exp(-9 * TICK);
  }
  // Off the ground it can only reach out ahead a little.
  else if (go > 0 && v < 4.5) v = Math.min(4.5, v + 9 * TICK);
  if (wet > 0) v = near0(v, wet * Math.max(0, Math.abs(v) - top) * 3 * TICK);
  if (q.on & BALKS && v > 0) v = near0(v, 16 * TICK);
  q.vx = fx * v - fz * side;
  q.vz = fz * v + fx * side;
  if (sea && deep > 0.45) {
    // Water that runs takes it along.
    const run = Math.hypot(sea.vx, sea.vz);
    if (run > 0.3) {
      const e = ease(2.6 * clamp((deep - 0.3) / 0.5, 0, 1));
      q.vx += (sea.vx - q.vx) * e;
      q.vz += (sea.vz - q.vz) * e;
    }
  }
  // Having got nowhere for a while it scrambles, and out of the water it can haul itself up a bank.
  q.jam =
    Math.abs(asked.go) > 0.3 && Math.hypot(q.vx, q.vz) < Math.min(0.6, s.top * 0.08) && !(q.on & TUCKED)
      ? Math.min(130, q.jam + 1)
      : Math.max(0, q.jam - 2);
  const climb = Math.max(STEP, wet > 0.3 && sea ? sea.y + 1.15 - q.y : 0) + jam * 1.3;
  const tilt = Math.sin(q.pitch);
  const leant =
    (tilt: number): Fits =>
    (x, y, z, yaw) =>
      room(w, q.kind, x, y, z, yaw, tilt, climb, rider);
  const fits = leant(tilt);
  if (!fits(q.x, q.y, q.z, q.yaw)) free(q, fits);
  round(w, q, from, lerp(s.spin, s.wheel, clamp(Math.abs(v) / s.top, 0, 1)), Math.max(hold, wet), fits, herd, craft);
  // Up over a fence that comes up before it, or whenever it is asked to.
  const jump =
    ground &&
    deep < 0.7 &&
    s.jump &&
    !(q.on & TUCKED) &&
    ((k.b & K.JUMP && !(from.on & HELD)) || (go > 0.5 && v > 5.5 && s.jump > 6 && fence(w, q, v, tilt, rider)));
  aside(w, q, fits, herd, craft);
  along(w, q, fits, herd, craft);
  if (ground && manned)
    letOut(
      w,
      q,
      (x, y, z, yaw) => room(w, q.kind, x, y, z, yaw, 0, STEP, rider),
      (x, z) => under(w, x, z, q.y, 1.5),
    );
  fx = -Math.sin(q.yaw);
  fz = -Math.cos(q.yaw);
  // What it stands on, as its feet feel it, or the water once that is deep enough.
  const fore = s.posts[0] * 0.6;
  const hind = s.posts[s.posts.length - 1] * 0.8;
  const a = under(w, q.x + fx * fore, q.z + fz * fore, q.y + tilt * fore, climb);
  const b = under(w, q.x + fx * hind, q.z + fz * hind, q.y + tilt * hind, climb);
  const mid = (a * -hind + b * fore) / (fore - hind);
  const here = waterAt(w, q.x, q.z, tide, true);
  const afloat = here ? here.y - Math.max(0.6, s.float) : -Infinity;
  const on = Math.max(mid, under(w, q.x, q.z, q.y, climb) - 0.25, afloat);
  const was = q.y;
  if (afloat > mid && q.y < afloat + 0.4) q.on |= AFLOAT;
  if (jump) {
    q.vy = s.jump + Math.min(1, Math.abs(v) * 0.06);
    q.y += q.vy * TICK;
  } else if (q.y - on < (ground && from.vy < 3 ? REACH : 0.02) && q.vy < 3.5) {
    // On its feet: it follows the ground, quickly up and as quickly down.
    q.y += clamp((on - q.y) * ease(q.on & AFLOAT ? 6 : 20), -0.24, on - q.y > STEP + 0.15 ? HAULS : LIFT);
    q.vy = (q.y - was) / TICK;
    if (q.vy > 3) q.vy = 3;
  } else {
    const slow = q.vy < 0 && k.b & K.JUMP ? s.flutter : 1;
    q.vy = Math.max(-FALL * (slow < 1 ? 0.16 : 1), q.vy - GRAVITY * slow * TICK);
    q.y += q.vy * TICK;
    if (q.y < on) {
      q.y = Math.max(on, was - 0.6);
      q.vy = 0;
    }
  }
  if (!fits(q.x, q.y, q.z, q.yaw)) {
    // Something over it is in the way, or something under its middle.
    const to = q.y;
    q.y = was;
    if (fits(q.x, was, q.z, q.yaw)) q.vy = Math.min(0, q.vy);
    else if (fits(from.x, from.y, from.z, from.yaw)) {
      q.x = from.x;
      q.y = from.y;
      q.z = from.z;
      q.yaw = from.yaw;
      q.vx = q.vz = q.turn = 0;
      q.vy = 0;
    } else {
      q.y = to;
      free(q, fits);
    }
  }
  const gap = q.y - on;
  const falls = jump || gap > REACH || (gap > 0.02 && !ground);
  q.up = falls ? Math.max(0.06, gap) : 0;
  if (falls) q.on |= ALOFT;
  const nose = falls
    ? Math.atan2(q.vy, Math.max(7, Math.abs(v))) * 0.55
    : q.on & AFLOAT
      ? 0.08
      : Math.atan2(a - b, fore - hind);
  const pitch = q.pitch + (clamp(nose, -0.6, 0.6) - q.pitch) * ease(falls ? 6 : 11);
  if (leant(Math.sin(pitch))(q.x, q.y, q.z, q.yaw)) q.pitch = pitch;
}
/** Whether what comes up is something to jump: too high to step over, with room above it and beyond it. */
function fence(w: World, q: Steed, v: number, tilt: number, rider: number): boolean {
  const f = 0.5 + v * SEES;
  const fx = -Math.sin(q.yaw);
  const fz = -Math.cos(q.yaw);
  const x = q.x + fx * f;
  const z = q.z + fz * f;
  return (
    !room(w, q.kind, x, q.y, z, q.yaw, tilt, STEP, rider) &&
    room(w, q.kind, x, q.y + FENCE - STEP * 0.5, z, q.yaw, 0, 0.05, rider) &&
    room(w, q.kind, q.x + fx * (f + 1), q.y + FENCE - STEP * 0.5, q.z + fz * (f + 1), q.yaw, 0, STEP, rider)
  );
}

// ---- With fins
/** How far under the surface its middle is as it goes along at the top, and the least water it needs. */
const RIDES = 0.02;
const LEAST = 0.95;
/** How far down it ducks to get under something, in metres. */
const DUCKS = 1.3;
function fin(
  w: World,
  q: Steed,
  from: Readonly<Steed>,
  k: K.Control,
  tide: Tide | undefined,
  herd: Herd | undefined,
  craft: Near | undefined,
  manned: boolean,
) {
  const s = SPEC.dolphin;
  const sea = waterAt(w, q.x, q.z, tide);
  const wet = !!sea && q.y < sea.y + 0.12;
  const rider = manned ? TALL : 0;
  const run = sea ?? { vx: 0, vz: 0 };
  ask(q, k);
  let fx = -Math.sin(q.yaw);
  let fz = -Math.cos(q.yaw);
  let v = (q.vx - run.vx) * fx + (q.vz - run.vz) * fz;
  let side = (q.vx - run.vx) * -fz + (q.vz - run.vz) * fx;
  const off = Math.abs(angle(asked.to - q.yaw));
  const resting = !wet && from.vy === 0;
  let go = asked.go > 0 ? asked.go * (off > 0.9 ? clamp(1.5 - off * 0.55, 0.15, 1) : 1) : asked.go;
  if (wet && backs(q, from, go, v, off)) {
    go = -0.7;
    q.on |= BACKS;
  }
  /** Whether whoever is on it would hit their head, or it its nose, and a dive would take them under that. */
  const low = (f: number) =>
    !clear(w, 'dolphin', q.x + fx * f, q.y, q.z + fz * f, q.yaw, rider) &&
    clear(w, 'dolphin', q.x + fx * f, q.y - DUCKS, q.z + fz * f, q.yaw, rider);
  const dives = q.wild > 0 || (manned && (!!(k.b & K.CROUCH) || (wet && go > 0 && low(0.4 + Math.max(0, v) * 0.2))));
  if (wet) {
    v = paced(v, go, s.top * (q.wild ? 1.1 : 1), s.back, s);
    side *= Math.exp(-4.5 * TICK);
  }
  // Come down on a beach or a pier, it flops along until it is off that.
  else if (!sea || resting) {
    v = near0(v, 7 * TICK);
    side = near0(side, 7 * TICK);
    if (go > 0) v = Math.max(v, 1.4);
  }
  q.vx = fx * v - fz * side + run.vx;
  q.vz = fz * v + fx * side + run.vz;
  const bed = (x: number, z: number) => under(w, x, z, q.y - 0.3, 0.3);
  /** Only where there is water enough, or it would lie on a beach; but never held where there is none. */
  const swims = (x: number, z: number) => {
    const o = waterAt(w, x, z, tide);
    return !!o && o.y - Math.max(bed(x, z), groundAt(w, x, z)) > LEAST;
  };
  const ashore = !swims(q.x + fx * 0.9, q.z + fz * 0.9);
  const fits: Fits = (x, y, z, yaw) =>
    clear(w, 'dolphin', x, y, z, yaw, rider) &&
    (ashore || swims(x - Math.sin(yaw) * 0.9, z - Math.cos(yaw) * 0.9)) &&
    !airy(w, x, y, z);
  if (!clear(w, 'dolphin', q.x, q.y, q.z, q.yaw, rider))
    free(q, (x, y, z, yaw) => clear(w, 'dolphin', x, y, z, yaw, rider));
  round(w, q, from, lerp(s.spin, s.wheel, clamp(Math.abs(v) / s.top, 0, 1)), wet ? 1 : 0.15, fits, herd, craft);
  aside(w, q, fits, herd, craft);
  along(w, q, fits, herd, craft);
  if (manned && (wet || resting))
    letOut(
      w,
      q,
      (x, y, z, yaw) => clear(w, 'dolphin', x, y, z, yaw, rider) && swims(x, z),
      () => q.y,
    );
  fx = -Math.sin(q.yaw);
  fz = -Math.cos(q.yaw);
  const here = waterAt(w, q.x, q.z, tide);
  const top = here ? here.y - RIDES : -Infinity;
  if (here && q.y < here.y + 0.12) {
    const floor = Math.max(bed(q.x, q.z), bed(q.x + fx * 2, q.z + fz * 2)) + 0.6;
    const leap = !!(k.b & K.JUMP) && !(from.on & HELD) && manned;
    // Clear of the water with whatever speed it has, from the top or on its way up from below.
    if (leap && q.y > top - 2.5) {
      q.vy = s.jump * (0.62 + 0.38 * clamp(Math.abs(v) / 9, 0, 1)) + (top - q.y) * 1.5;
    } else {
      const rises = q.vy > 4 && !dives;
      const want = q.y < floor && floor < top ? Math.max(2, (floor - q.y) * 5) : dives ? -5.5 : (top - q.y) * 4.5;
      if (!(rises && q.y > top - 0.9)) q.vy += (clamp(want, -6, 7.5) - q.vy) * ease(dives || q.vy > want ? 5 : 9);
    }
    if (q.y < top - 0.45) q.on |= UNDER;
    q.on |= AFLOAT;
  } else {
    q.vy = Math.max(-FALL, q.vy - 17 * TICK);
  }
  q.jam = Math.abs(asked.go) > 0.3 && Math.hypot(q.vx, q.vz) < 0.6 ? Math.min(130, q.jam + 1) : Math.max(0, q.jam - 2);
  let left = q.vy * TICK;
  for (let n = 0; Math.abs(left) > 1e-7 && n < 8; n++) {
    const by = clamp(left, -0.2, 0.2);
    if (!clear(w, 'dolphin', q.x, q.y + by, q.z, q.yaw, rider)) {
      if (Math.abs(left) > 0.02) {
        left *= 0.5;
        continue;
      }
      q.vy = 0;
      break;
    }
    q.y += by;
    left -= by;
  }
  q.up = here ? Math.max(0, q.y - here.y) : 0;
  if (q.up > 0.12) q.on |= ALOFT;
  const steep = q.on & ALOFT ? Math.atan2(q.vy, Math.max(4, Math.abs(v))) : clamp(q.vy * 0.09, -0.6, 0.6);
  q.pitch += (clamp(steep, -1, 1) - q.pitch) * ease(q.on & ALOFT ? 9 : 5);
}
