// Draws a small animal on four legs from how it holds itself (moves.ts): a chest and a rump that turn one after the
// other with a belly between, legs that end where its feet are, a neck, a head that looks at things and a tail. What
// each kind and coat is made of is in coats.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { blocks, clamp01, mix, type Block } from '../wildlife/bones.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { ABOARD, type Pal, type Spot } from './pal.ts';
import { frame, framed } from './feet.ts';
import { type Moves } from './moves.ts';

/** The rest of what there is to know as one is drawn. One is filled in over and over. */
export type Look = {
  /** Its number, and seconds, for whatever only has to go on moving. */
  n: number;
  t: number;
  /** 0 near by, 1 a way off, 2 far away. */
  far: number;
  /** How wet it is, 0 to 1: its coat goes flat. */
  damp: number;
  /** The colour of what it wears, and what it has in its mouth. */
  trim: string;
  brings?(r: Rig): void;
  /** Its ears are turned that way, in radians from ahead. */
  hark: number | null;
  /** Nobody has given it anything to wear yet. */
  bare?: boolean;
};
export const newLook = (): Look => ({ n: 0, t: 0, far: 0, damp: 0, trim: '#fff', hark: null });
type Leg = readonly [above: string, below: string, paw: string];
export type Build = {
  /** How long its legs are, how far out they stand, how thick they are above and below, and its paws: high and long. */
  hip: number;
  out: number;
  thick: number;
  thin: number;
  paw: readonly [h: number, d: number];
  /** The colours of its front legs above and below, and of its paws, and the same behind. */
  fore: Leg;
  hind: Leg;
  /** Blocks about its shoulders, and about its hips. */
  chest: readonly Block[];
  rump: readonly Block[];
  /** Between those two: wide and high, how far up from its hips, and its colour, above and below. */
  belly: readonly [w: number, h: number, y: number, c: string, under: string];
  /**
   * Where its neck leaves its shoulders, how long it is and how steeply it holds it, and how thick and what colour it
   * is.
   */
  neck: {
    y: number;
    z: number;
    long: number;
    up: number;
    w: number;
    h: number;
    c: string;
  };
  head(r: Rig, m: Moves, q: Look): void;
  /** From where it joins on, at the back of its rump. */
  tail(r: Rig, m: Moves, q: Look): void;
  tailAt: readonly [y: number, z: number];
  /** What it wears about its neck, `long` ahead of the rig, on its back between its hips, and on each foot. */
  collar?(r: Rig, long: number, m: Moves, q: Look): void;
  tack?(r: Rig, m: Moves, q: Look): void;
  boot?(r: Rig, q: Look): void;
  /** What is on its skin besides, only seen from near. */
  marks?: {
    chest?: readonly Block[];
    rump?: readonly Block[];
  };
};
/** Which way round this one likes to lie, roll and lift a paw: 1 or -1, by its number. */
export const sideOf = ({ n }: Look) => (n & 1 ? 1 : -1);

// ---- How it stands
/**
 * Where its chest and its hips are now, worked out by `stands` for the rest to go by: how high, and how far behind where
 * it is drawn from, all in metres along the way it lies.
 */
const stance = {
  /** How far apart those are when it stands, and over the ground now. */
  long: 0,
  flat: 0,
  chestY: 0,
  chestZ: 0,
  hipY: 0,
  hipZ: 0,
  /** The ground under its chest. */
  floor: 0,
  /** How steeply its back slopes, in radians, and how far its chest is turned from its hips. */
  pitch: 0,
  bend: 0,
  /** Where it is in a stride, in radians, how much of a gallop that is, and how far a breath raises it, in metres. */
  stride: 0,
  runs: 0,
  breath: 0,
};
function stands(m: Moves, p: Pal, q: Look, { hip }: Build, lie: number) {
  const { long } = p.kind;
  const stride = Math.PI * 2 * m.round;
  const runs = m.gait > 1 ? m.go : 0;
  const floor = m.front - p.y;
  const breath = breathOf(m, q, hip);
  const bob = bobOf(m.gait, hip, stride) * m.go;
  const low = m.swim * hip * 0.1;
  let chest = floor + hip * (1 - 0.64 * m.lie - 0.52 * m.bow - 0.04 * m.dig * Math.sin(q.t * 30)) + bob + breath - low;
  let hips = m.back - p.y + hip * (1 - 0.64 * m.lie - 0.6 * m.sit) + bob - low;
  // At a gallop its back bends and straightens, and it goes up at one end and then the other.
  const rocks = runs * 0.11 * Math.sin(stride + 2.2) * long;
  chest += rocks;
  hips -= rocks;
  chest = mix(chest, hips + long * 0.94, m.beg);
  const up = clamp(chest - hips, -long * 0.95, long * 0.95);
  const flat = Math.sqrt(long * long - up * up) * (1 + 0.07 * runs * Math.sin(stride - 0.6));
  const spare = long - flat;
  stance.long = long;
  stance.flat = flat;
  stance.chestY = chest;
  stance.chestZ = spare * m.beg;
  stance.hipY = hips;
  stance.hipZ = long - spare * (1 - m.beg);
  stance.floor = floor;
  stance.pitch = Math.atan2(up, flat) * (1 - 0.15 * m.lie) + m.climb * m.air * 0.6;
  stance.bend = angle(p.yaw - lie);
  stance.stride = stride;
  stance.runs = runs;
  stance.breath = breath;
}
/** Standing about it breathes, slowly asleep and fast out of breath. */
function breathOf(m: Moves, q: Look, hip: number): number {
  if (m.go >= 0.1) return 0;
  const pants = m.mouth > 0.5;
  let rate = 2.2;
  if (m.curl > 0.5) rate = 1.5;
  else if (pants) rate = 9;
  return Math.sin(q.t * rate + q.n) * hip * (pants ? 0.012 : 0.02);
}
/** How far it goes up and down as it goes along. */
const bobOf = (gait: number, hip: number, stride: number): number =>
  gait === 2 ? 0.1 * hip * Math.sin(stride + 0.7) : (gait ? 0.05 : 0.02) * hip * Math.sin(stride * 2);
/** Shaking itself dry, as it goes from its nose to its tail. */
const twist = (m: Moves, q: Look, along: number) =>
  m.shake > 0.02 ? Math.sin(q.t * 36 - along * 2.4) * 0.42 * m.shake : 0;

/** The rig is put where its chest is, on the ground, and faces north. */
export function body(r: Rig, m: Moves, p: Pal, q: Look, b: Build) {
  const lie = framed(p);
  stands(m, p, q, b, lie);
  // From here on it lies along the rig.
  r.push().ry(lie);
  if (m.roll > 0.01) rollsOver(r, m, q, b);
  r.rz(m.lean);
  for (let i = 0; i < 4; i++) drawLeg(r, i, m, p, q, b);
  drawBelly(r, m, q, b);
  drawRump(r, m, q, b);
  drawChest(r, m, q, b);
  r.pop();
}
function rollsOver(r: Rig, m: Moves, q: Look, b: Build) {
  const { floor, long } = stance;
  const middle = (b.hip * 0.36 + b.chest[0][5] + b.chest[0][1] / 2) / 2;
  r.move(0, floor + middle + Math.sin(m.roll * Math.PI) * b.hip * 0.25, long / 2)
    .rz(m.roll * Math.PI * sideOf(q))
    .ry(Math.sin(q.t * 8) * 0.22 * m.roll)
    .move(0, -floor - middle, -long / 2);
}

// ---- Legs
/** Where the top of the leg being drawn is, where its foot is to be, where that ends up, and two spots along it. */
const joint: Spot = { x: 0, y: 0, z: 0 };
const aim: Spot = { x: 0, y: 0, z: 0 };
const end: Spot = { x: 0, y: 0, z: 0 };
const knee: Spot = { x: 0, y: 0, z: 0 };
const thigh: Spot = { x: 0, y: 0, z: 0 };
/** Moves the foot part of the way to somewhere else. */
function pull(k: number, x: number, y: number, z: number) {
  aim.x += (x - aim.x) * k;
  aim.y += (y - aim.y) * k;
  aim.z += (z - aim.z) * k;
}
/** Leg `i`: front left and right, then hind. */
function drawLeg(r: Rig, i: number, m: Moves, p: Pal, q: Look, b: Build) {
  const { chestY, chestZ, hipY, hipZ, bend } = stance;
  const { hip, out, paw } = b;
  const hind = i > 1;
  const side = i & 1 ? 1 : -1;
  const sin = hind ? 0 : Math.sin(bend * 0.55);
  const cos = hind ? 1 : Math.cos(bend * 0.55);
  joint.x = side * out * cos;
  joint.y = (hind ? hipY + m.sit * (1 - m.beg) * hip * 0.1 * 0.4 : chestY) - hip * 0.02;
  joint.z = (hind ? hipZ : chestZ) - side * out * sin;
  // Where that foot is, from here.
  const foot = m.feet[i];
  const x = foot.x - p.x;
  const z = foot.z - p.z;
  aim.x = x * frame.cos - z * frame.sin;
  aim.y = foot.y + foot.up - p.y + paw[0] * 0.5;
  aim.z = x * frame.sin + z * frame.cos;
  if (p.place === ABOARD) pull(1, side * out * (hind ? 1.3 : 1), paw[0] * 0.5, hind ? hipZ - hip * 0.5 : chestZ);
  travels(i, m, p, q, hip);
  gestures(i, m, q, b);
  bends(r, b, hind, q.far);
  if (q.far) return;
  // A foot that is up hangs from its ankle.
  const lifted = Math.max(
    foot.up / (hip * 0.3),
    m.air,
    m.swim,
    m.beg * (hind ? 0 : 1),
    m.roll,
    m.point * (i === (q.n & 1) ? 1 : 0),
  );
  r.push()
    .move(end.x, end.y - paw[0] * 0.5, end.z)
    .ry(hind ? 0 : bend * 0.55)
    .rx(-0.75 * Math.min(1, lifted) * (1 - m.beg * 0.4))
    .up(b.thin * 1.36, paw[0], paw[1], (hind ? b.hind : b.fore)[2], 0, 0, -paw[1] * 0.16);
  if (b.boot && !q.bare) b.boot(r, q);
  r.pop();
}
/** Has the foot of leg `i` go as it does in the water and in the air. */
function travels(i: number, m: Moves, p: Pal, q: Look, hip: number) {
  const { x, y, z } = joint;
  const hind = i > 1;
  if (m.swim > 0.02) {
    const u = q.t * (5 + p.speed * 2) + (i === 0 || i === 3 ? 0 : Math.PI);
    pull(m.swim, x, y - hip * (0.62 - 0.2 * Math.sin(u)), z - hip * 0.36 * Math.cos(u));
  }
  if (m.air > 0.02 && p.leap) {
    const reach = clamp01((p.leap.t / p.leap.long) * 2 - 0.9);
    const down = hind ? mix(0.6, 0.75, reach) : mix(0.42, 0.9, reach);
    const back = hind ? mix(0.75, -0.25, reach) : mix(-0.5, -0.45, reach);
    pull(m.air, x, y - hip * down, z + hip * back);
  }
}
/** Has the foot of leg `i` do what that is wanted for, besides going anywhere. */
function gestures(i: number, m: Moves, q: Look, b: Build) {
  const { t, n } = q;
  const { hip } = b;
  const { x, y, z } = joint;
  const { chestY, chestZ, floor } = stance;
  const hind = i > 1;
  const favoured = n & 1;
  if (m.dig > 0.02 && !hind) {
    // About to charge, it paws the ground with one hoof.
    const paws = m.butt > 0.3;
    const u = Math.sin(t * (paws ? 9 : 26) + i * Math.PI);
    pull(
      paws && i ? 0 : m.dig,
      x,
      Math.max(floor, floor + hip * 0.28 * u) + b.paw[0] * 0.5,
      z - hip * (0.35 + 0.35 * u),
    );
  }
  if (m.point > 0.02 && i === favoured) pull(m.point, x, y - hip * 0.52, z - hip * 0.3);
  if (m.scratch > 0.02 && i === 2 + favoured) {
    const u = Math.sin(t * 42) * 0.05;
    pull(m.scratch, (i & 1 ? 1 : -1) * (b.out + 0.09), chestY + hip * 0.16 + u, chestZ + hip * 0.08 - u);
  }
  if (m.beg > 0.02 && !hind) pull(m.beg, x * 0.8, y - hip * (0.34 + 0.08 * Math.sin(t * 7 + i * 1.3)), z - hip * 0.34);
  if (m.roll > 0.02) {
    const u = t * 7 + i * 1.9;
    pull(
      clamp01(m.roll * 2.5),
      x * 1.35,
      y - hip * (0.62 + 0.16 * Math.sin(u)),
      z + hip * (hind ? 0.16 : -0.16) + hip * 0.22 * Math.cos(u),
    );
  }
}
/**
 * Draws a leg in two parts from `joint` toward `aim`, its knee bent back in front and forward behind. It only reaches
 * so far: `end` is where it ended.
 */
function bends(r: Rig, b: Build, hind: boolean, far: number) {
  const [above, below] = hind ? b.hind : b.fore;
  const long = b.hip * 1.04;
  let x = aim.x - joint.x;
  let y = aim.y - joint.y;
  let z = aim.z - joint.z;
  const l = Math.sqrt(x * x + y * y + z * z) || 1e-3;
  const d = Math.min(l, long * 0.995);
  x /= l;
  y /= l;
  z /= l;
  end.x = joint.x + x * d;
  end.y = joint.y + y * d;
  end.z = joint.z + z * d;
  if (far) {
    const thick = (b.thick + b.thin) / 2;
    bar(r, joint, end, thick, thick, below);
    return;
  }
  const half = long / 2;
  const out = Math.sqrt(Math.max(0, half * half - (d * d) / 4)) * (hind ? 1 : -1);
  // Square to the way down, and as near as can be to ahead or behind.
  let ky = -y * z;
  let kz = 1 - z * z;
  let kx = -x * z;
  const k = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
  kx /= k;
  ky /= k;
  kz /= k;
  knee.x = joint.x + (x * d) / 2 + kx * out;
  knee.y = joint.y + (y * d) / 2 + ky * out;
  knee.z = joint.z + (z * d) / 2 + kz * out;
  bar(r, joint, knee, b.thick, b.thick, above);
  bar(r, knee, end, b.thin, b.thin, below);
  if (!hind) return;
  thigh.x = mix(joint.x, knee.x, 0.6);
  thigh.y = mix(joint.y, knee.y, 0.6);
  thigh.z = mix(joint.z, knee.z, 0.35);
  joint.y += long * 0.1;
  joint.z -= long * 0.03;
  bar(r, joint, thigh, b.thick * 1.25, b.thick * 2, above);
}
/** A stick from one spot to another, `w` by `d`, square on to whatever it is on whichever way it leans. */
function bar(r: Rig, from: Spot, to: Spot, w: number, d: number, c: string) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const z = to.z - from.z;
  const l = Math.sqrt(x * x + y * y + z * z) || 1e-3;
  r.push()
    .move((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2)
    .rx(Math.atan2(y, -z))
    .ry(-Math.asin(x / l))
    .box(w, d, l + w * 0.45, c)
    .pop();
}

// ---- The rest of it, back to front
function drawBelly(r: Rig, m: Moves, q: Look, b: Build) {
  const { chestY, chestZ, hipY, hipZ, long, flat, pitch, breath } = stance;
  const [wide, high, up, colour, under] = b.belly;
  const swell = 1 + (breath / b.hip) * 1.4 - 0.16 * q.damp;
  r.push()
    .move(0, (chestY + hipY) / 2 + up, (chestZ + hipZ) / 2)
    .rx(pitch)
    .rz((twist(m, q, 0) + twist(m, q, 1)) / 2);
  r.box(wide * swell, high, (flat / Math.max(0.3, Math.cos(pitch))) * 0.86, colour);
  if (q.far < 2) r.box(wide * 0.86 * swell, 0.05, long * 0.84, under, 0, -high / 2, 0);
  if (b.tack) b.tack(r, m, q);
  r.pop();
}
function drawRump(r: Rig, m: Moves, q: Look, b: Build) {
  const { hipY, hipZ, pitch, bend, stride } = stance;
  const sways = m.gait < 2 ? Math.sin(stride) * 0.045 * m.go : 0;
  r.push()
    .move(0, hipY, hipZ)
    .ry(-bend * 0.16)
    .rx(pitch * (1 - 0.35 * m.sit) - m.bow * 0.1)
    .rz(twist(m, q, 1) + sways + m.curl * 0.2 * sideOf(q));
  blocks(r, b.rump, q.far);
  if (b.marks?.rump && q.far < 2) blocks(r, b.marks.rump, q.far);
  r.push().move(0, b.tailAt[0], b.tailAt[1]).ry(m.drag);
  b.tail(r, m, q);
  r.pop().pop();
}
function drawChest(r: Rig, m: Moves, q: Look, b: Build) {
  const { chestY, chestZ, pitch, bend, stride } = stance;
  const sways = m.gait < 2 ? Math.sin(stride) * 0.03 * m.go : 0;
  r.push()
    .move(0, chestY, chestZ)
    .ry(bend * 0.55)
    .rx(pitch * (1 - 0.3 * m.beg) + m.bow * 0.12)
    .rz(twist(m, q, 0) - sways);
  blocks(r, b.chest, q.far);
  if (b.marks?.chest && q.far < 2) blocks(r, b.marks.chest, q.far);
  drawHead(r, m, q, b);
  r.pop();
}
/** How steeply it holds its neck, up or along, or down until its nose is on the ground. */
function neckOf(m: Moves, q: Look, { neck }: Build): number {
  const { chestY, floor, pitch, stride, runs } = stance;
  const held =
    neck.up +
    0.12 * m.prick -
    runs * neck.up * 0.5 -
    m.point * neck.up * 0.45 +
    m.tilt * 0.3 +
    m.beg * 0.3 +
    m.swim * 0.25 -
    m.lie * 0.1;
  const high = chestY - floor + neck.y * Math.cos(pitch) + neck.z * -Math.sin(pitch);
  const down = -Math.asin(clamp((high - neck.h * (0.55 + 0.35 * m.curl)) / (neck.long + neck.h * 0.9), -0.3, 0.96));
  const rests = Math.max(m.down, m.sad * m.lie, m.curl);
  const nods = Math.sin(stride * (m.gait > 1 ? 1 : 2) + 1) * 0.06 * m.go;
  const sniffs = m.down > 0.6 && m.go < 0.3 ? Math.sin(q.t * 8) * 0.05 : 0;
  return mix(mix(held, down, rests), -0.35, m.butt) + nods + sniffs;
}
function drawHead(r: Rig, m: Moves, q: Look, b: Build) {
  const { pitch, bend } = stance;
  const { neck } = b;
  const side = sideOf(q);
  const held = neckOf(m, q, b);
  const turn = clamp((m.turn + bend * 0.45) * (1 - m.curl) + m.curl * side * 2 + m.scratch * side * 0.5, -1.7, 1.7);
  const level = mix(m.tilt * 0.75, m.curl > m.down ? -0.1 : -0.85, Math.max(m.down, m.curl));
  r.push()
    .move(0, neck.y, neck.z)
    .ry(turn * 0.5)
    .rx(held - pitch * (1 - 0.3 * m.beg));
  r.box(neck.w, neck.h, neck.long + neck.h * 0.5, neck.c, 0, 0, -neck.long / 2 + neck.h * 0.12);
  if (b.collar && !q.bare) b.collar(r, neck.long, m, q);
  r.move(0, 0, -neck.long)
    .rx(-held + level - m.butt * 0.9 + m.scratch * 0.2)
    .ry(turn * 0.5)
    .rz(m.cock + m.scratch * side * 0.5 + twist(m, q, -1) * 1.2 + (m.curl > 0.5 ? side * 0.25 : 0));
  b.head(r, m, q);
  if (q.brings) q.brings(r);
  r.pop();
}
