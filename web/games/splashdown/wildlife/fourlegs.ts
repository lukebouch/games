// Anything on four legs, from a rabbit to a bison: how it is put together, and how all of it moves together.
import type { Rig } from '../../../kit/three/rig.ts';
import { SIDES, TAU, blocks, clamp01, mix, type Block, type Pose } from './bones.ts';
import { end, leg, rock, rocking, stride, strideOf, type Leg } from './gaits.ts';
import { coat } from './splats.ts';

export type Bones = {
  /** How high its hips are, how far ahead of its middle and behind it, and how far out its legs are. */
  hip: number;
  fore: number;
  hind: number;
  out: number;
  /** How thick its legs are, above and below, and its hooves or paws: high and long. */
  thick: number;
  thin: number;
  hoof: readonly [h: number, d: number];
  /** The colours of its legs above and below, and of its feet. */
  legs: readonly [string, string, string];
  /**
   * Where its neck leaves the body, from between its hips, how long it is, how steeply it holds it, and how thick and
   * what colour it is.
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
  /** What colour its thighs are, and how much thicker than its legs. */
  haunch?: readonly [string, number];
  /** How much of its height it sinks when it lies down. */
  low?: number;
  /** It bounds rather than gallops, this many metres up. */
  bound?: number;
  /** It rears up before it charges. */
  rears?: true;
  /** What of it is painted by a ball. */
  skin: readonly Block[];
  size: readonly [number, number, number];
  /** The rest of its body, its head from where the neck ends, and its tail from between its hips, `y` and `z` first. */
  trim?: readonly Block[];
  head(r: Rig, p: Pose): void;
  tail?(r: Rig, p: Pose): void;
  extra?(r: Rig, p: Pose): void;
  /** What grows along its neck, which goes `long` that way from the rig. */
  mane?(r: Rig, long: number, p: Pose): void;
};

/** How far its thighs are thicker than its legs, if it isn't said. */
const HAUNCH = 1.6;
type Legs = { front: Leg; /** As it rears up, which shows the thigh. */ raised: Leg; back: Leg };
const legsOf = new WeakMap<Bones, Legs>();
/** The legs of each kind, worked out once. */
function kindsOfLeg(b: Bones): Legs {
  const had = legsOf.get(b);
  if (had) return had;
  const [upper, lower] = b.legs;
  const thigh = b.haunch?.[0] ?? b.skin[1][3];
  const front: Leg = {
    long: b.hip * 1.03,
    bend: -1,
    thick: b.thick,
    thin: b.thin,
    upper,
    lower,
    half: 0.52,
    haunch: null,
    big: b.haunch?.[1] ?? HAUNCH,
  };
  const legs = { front, raised: { ...front, haunch: thigh }, back: { ...front, bend: 1, half: 0.48, haunch: thigh } };
  legsOf.set(b, legs);
  return legs;
}

/**
 * Where each foot is, front left and right, then hind left and right: how far behind its hip, how high the ground is
 * there, and how far off that it is.
 */
const behind = [0, 0, 0, 0];
const ground = [0, 0, 0, 0];
const lifted = [0, 0, 0, 0];
/** How the one being drawn holds itself. It is worked out once, for all its parts to go by. */
const held = {
  /** Which gait it keeps, as gaits.ts counts them, and how far into a stride it is, in radians. */
  beat: 0,
  round: 0,
  /** How far it has reared up, 0 to 1. */
  rear: 0,
  /** Where the middle between its hips is, and how far that tips back, in radians. */
  y: 0,
  z: 0,
  pitch: 0,
};

/** Works out where its feet are. */
function plant(p: Pose, b: Bones) {
  const { beat } = held;
  const air = p.off > 0;
  for (let i = 0; i < 4; i++) {
    if (air) {
      behind[i] = (i < 2 ? -0.45 : 0.5) * b.hip;
      ground[i] = b.hip * 0.3;
      lifted[i] = 0;
      continue;
    }
    const f = stride(p, b.hip, i & 1 ? b.out : -b.out, i < 2 ? -b.fore : b.hind, i, beat, beat > 1 ? 0.45 : 0.24);
    behind[i] = f.z;
    ground[i] = f.y;
    lifted[i] = f.up;
  }
  // `rest` is below 0 while it is still on its way, when it needs all its feet.
  if (p.warn > 0.2 && p.off === 0 && p.rest >= 0) paw(b, (p.rest * 1.7) % 1);
}
/** Pawing the ground: one front foot reaches out and scrapes back. `u` is how far through that it is. */
function paw(b: Bones, u: number) {
  if (u < 0.35) {
    behind[0] = mix(0.3, -0.42, u / 0.35) * b.hip;
    lifted[0] = Math.sin((u / 0.35) * Math.PI) * 0.3 * b.hip;
    return;
  }
  const back = (u - 0.35) / 0.4;
  behind[0] = mix(-0.42, 0.3, back > 1 ? 1 : back) * b.hip;
  lifted[0] = 0;
}
/** Works out how it holds its body over those. */
function hold(p: Pose, b: Bones) {
  const { beat } = held;
  const front = (ground[0] + ground[1]) / 2;
  const back = (ground[2] + ground[3]) / 2;
  held.round = (p.s / strideOf(b.hip, p.v, beat)) * TAU;
  held.rear = b.rears && p.act === 4 ? clamp01(p.rest * 5) * clamp01((0.85 - p.rest) * 4) : 0;
  rock(p, b.hip, beat, held.round, b.bound);
  held.pitch =
    (p.tilt ?? Math.atan2(front - back, b.fore + b.hind) * 0.85) +
    rocking.back -
    p.down * 0.09 -
    p.warn * 0.11 +
    (p.off > 0 ? p.climb : 0);
  const breath = p.go < 0.1 ? Math.sin(p.t * 1.7 + p.n) * 0.006 * b.hip : 0;
  const under = p.tilt === undefined ? (front + back) / 2 : 0;
  held.y = under + b.hip * (1 - p.lie * (b.low ?? 0.62)) + rocking.y + breath;
  held.z = 0;
  if (!held.rear) return;
  const up = held.rear * 1.02;
  held.pitch += up;
  held.y += Math.sin(up) * b.hind;
  held.z = (1 - Math.cos(up)) * b.hind * 0.6;
}

/** Its legs folded under it. */
function folded(r: Rig, b: Bones) {
  const { y } = held;
  for (const s of SIDES) {
    r.box(b.thick * 1.2, b.thick, b.hip * 0.62, b.legs[1], s * b.out * 1.15, y - b.hip * 0.18, -b.fore * 0.8);
    r.box(b.thick * 1.3, b.thick * 1.3, b.hip * 0.6, b.legs[0], s * b.out * 1.25, y - b.hip * 0.14, b.hind * 0.72);
  }
}
function standing(r: Rig, p: Pose, b: Bones) {
  const sin = Math.sin(held.pitch);
  const cos = Math.cos(held.pitch);
  const { front, raised, back } = kindsOfLeg(b);
  const { rear } = held;
  for (let i = 0; i < 4; i++) {
    const x = (i & 1 ? 1 : -1) * b.out;
    const along = i < 2 ? -b.fore : b.hind;
    const hy = held.y - along * sin;
    const hz = along * cos + held.z;
    let fy = ground[i] + lifted[i];
    let fz = along + behind[i];
    if (p.far > 1) {
      r.limb(x, hy, hz, x, fy, fz, b.thick, b.legs[1]);
      continue;
    }
    if (rear && i < 2) {
      const wave = Math.sin(p.rest * 14 + i * 2) * 0.12;
      fy = hy - b.hip * (0.3 - wave) * rear;
      fz = hz - b.hip * 0.55 * rear;
    }
    if (p.far) {
      r.limb(x, hy, hz, x, fy + b.hoof[0] / 2, fz, (b.thick + b.thin) / 2, b.legs[0]);
      continue;
    }
    const fore = rear ? raised : front;
    leg(r, i < 2 ? fore : back, x, hy, hz, fy + b.hoof[0] * 0.6, fz);
    hoof(r, b, x, lifted[i]);
  }
}
/** The foot at the end of the leg just drawn. */
function hoof(r: Rig, b: Bones, x: number, up: number) {
  const [high, long] = b.hoof;
  r.push()
    .move(x, end.y - high * 0.6, end.z)
    .rx(up ? -0.5 * Math.min(1, up / (0.2 * b.hip)) : 0)
    .up(b.thin * 1.32, high, long, b.legs[2], 0, 0, -long * 0.12)
    .pop();
}
/** Its neck and head: down far enough for its mouth to be in the grass, up and level when it has seen somebody. */
function neck(r: Rig, p: Pose, b: Bones) {
  const n = b.neck;
  const { beat, round, rear, pitch } = held;
  const high = b.hip + n.y;
  const graze = -Math.asin(Math.min(0.97, Math.max(0.2, (high - n.h * 0.3) / (n.long * 1.55))));
  const nod = Math.sin(round * (beat > 1 ? 1 : 2) + 1) * 0.05 * p.go;
  const munch = p.down > 0.7 ? Math.sin(p.t * 2.3 + p.n) * 0.05 : 0;
  const up =
    mix(mix(mix(n.up, n.up + 0.22, p.alert), graze, p.down), n.up * 0.4 - 0.42, p.warn) -
    rear * 0.4 -
    p.lie * 0.05 -
    (beat > 1 ? p.go * n.up * 0.45 : 0) +
    nod +
    munch;
  r.push()
    .move(0, n.y, n.z)
    .ry(p.turn * 0.55)
    .rx(up - pitch * 0.7);
  const reach = n.long * (1 + p.down * 0.22);
  if (b.mane) b.mane(r, reach, p);
  r.box(n.w, n.h, reach + n.h * 0.4, n.c, 0, 0, -reach / 2 + n.h * 0.1)
    .move(0, 0, -reach)
    .rx(-up + mix(mix(0, -0.95, p.down), -0.5, p.warn))
    .ry(p.turn * 0.45);
  b.head(r, p);
  r.pop();
}

/** Draws one standing at the rig's place and facing the way it does. */
export function beast(r: Rig, p: Pose, b: Bones) {
  held.beat = p.gait === 2 && b.bound ? 3 : p.gait;
  plant(p, b);
  hold(p, b);
  if (p.lie > 0.55) folded(r, b);
  else standing(r, p, b);
  // One that lies down rolls a little onto its side.
  const roll = p.lie > 0.5 ? 0.07 * (p.n & 1 ? 1 : -1) : 0;
  r.push()
    .move(0, held.y, held.z)
    .rx(held.pitch)
    .rz(p.lean + roll);
  blocks(r, b.skin, p.far);
  if (b.trim) blocks(r, b.trim, p.far);
  if (p.coat.length) coat(r, p, b.skin, b.hip, b.size);
  if (b.tail) {
    r.push();
    b.tail(r, p);
    r.pop();
  }
  neck(r, p, b);
  if (b.extra) b.extra(r, p);
  if (p.tack) p.tack(r, p);
  r.pop();
}
