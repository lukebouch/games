// Draws a small animal on four legs from how it holds itself (moves.ts): a chest and a rump that turn one after the
// other with a belly between, legs that end where its feet are, a neck, a head that looks at things and a tail. What
// each kind and coat is made of is in coats.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, blocks, clamp01, mix, type Block } from '../wildlife/bones.ts';
import type { Pal } from './pal.ts';
import { ABOARD } from './pal.ts';
import { frame, framed } from './feet.ts';
import { sometimes, type Moves } from './moves.ts';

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
export type Build = {
  /** How long its legs are, how far out they stand, how thick they are above and below, and its paws: high and long. */
  hip: number;
  out: number;
  thick: number;
  thin: number;
  paw: readonly [h: number, d: number];
  /** The colours of its front legs above and below, and of its paws, and the same behind. */
  fore: readonly [string, string, string];
  hind: readonly [string, string, string];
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
/** A stick from one point to another, square on to whatever it is on whichever way it leans. */
export function bar(
  r: Rig,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  w: number,
  d: number,
  c: string,
) {
  const x = bx - ax;
  const y = by - ay;
  const z = bz - az;
  const l = Math.sqrt(x * x + y * y + z * z) || 1e-3;
  r.push()
    .move((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
    .rx(Math.atan2(y, -z))
    .ry(-Math.asin(x / l))
    .box(w, d, l + w * 0.45, c)
    .pop();
}
/** Where the last leg drawn ended, as it only reaches so far. */
const end = { x: 0, y: 0, z: 0 };
/** A leg in two parts, its joint bent forward or back: -1 or 1. */
function leg(
  r: Rig,
  ax: number,
  ay: number,
  az: number,
  fx: number,
  fy: number,
  fz: number,
  long: number,
  bend: number,
  b: Build,
  c: readonly [string, string, string],
  far: number,
  thigh: boolean,
) {
  let x = fx - ax;
  let y = fy - ay;
  let z = fz - az;
  const l = Math.sqrt(x * x + y * y + z * z) || 1e-3;
  const d = Math.min(l, long * 0.995);
  x /= l;
  y /= l;
  z /= l;
  end.x = ax + x * d;
  end.y = ay + y * d;
  end.z = az + z * d;
  if (far) {
    bar(r, ax, ay, az, end.x, end.y, end.z, (b.thick + b.thin) / 2, (b.thick + b.thin) / 2, c[1]);
    return;
  }
  const h = long / 2;
  const out = Math.sqrt(Math.max(0, h * h - (d * d) / 4)) * bend;
  // Square to the way down, and as near as can be to ahead or behind.
  let ky = -y * z;
  let kz = 1 - z * z;
  let kx = -x * z;
  const k = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
  kx /= k;
  ky /= k;
  kz /= k;
  const jx = ax + (x * d) / 2 + kx * out;
  const jy = ay + (y * d) / 2 + ky * out;
  const jz = az + (z * d) / 2 + kz * out;
  bar(r, ax, ay, az, jx, jy, jz, b.thick, b.thick, c[0]);
  bar(r, jx, jy, jz, end.x, end.y, end.z, b.thin, b.thin, c[1]);
  if (thigh)
    bar(
      r,
      ax,
      ay + long * 0.1,
      az - long * 0.03,
      mix(ax, jx, 0.6),
      mix(ay, jy, 0.6),
      mix(az, jz, 0.35),
      b.thick * 1.25,
      b.thick * 2,
      c[0],
    );
}
/** Shaking itself dry, as it goes from its nose to its tail. */
const twist = (m: Moves, q: Look, along: number) =>
  m.shake > 0.02 ? Math.sin(q.t * 36 - along * 2.4) * 0.42 * m.shake : 0;

/** The rig is put where its chest is, on the ground, and faces north. */
export function body(r: Rig, m: Moves, p: Pal, q: Look, b: Build) {
  const { hip } = b;
  const long = p.kind.long;
  const lie = framed(p);
  const { t } = q;
  const bend = p.yaw - lie;
  const off = Math.atan2(Math.sin(bend), Math.cos(bend));
  const turns = Math.PI * 2 * m.round;
  const runs = m.gait > 1 ? m.go : 0;
  r.push().ry(lie);
  // From here on it lies along the rig: its chest at the middle, its hips `long` behind, all in metres from the ground
  // under its chest.
  const g = m.back - p.y;
  const f = m.front - p.y;
  const breath =
    m.go < 0.1
      ? Math.sin(t * (m.curl > 0.5 ? 1.5 : m.mouth > 0.5 ? 9 : 2.2) + q.n) * hip * (m.mouth > 0.5 ? 0.012 : 0.02)
      : 0;
  const bob = m.gait === 2 ? 0.1 * hip * Math.sin(turns + 0.7) : (m.gait ? 0.05 : 0.02) * hip * Math.sin(turns * 2);
  const low = m.swim * hip * 0.1;
  let cy = f + hip * (1 - 0.64 * m.lie - 0.52 * m.bow - 0.04 * m.dig * Math.sin(t * 30)) + bob * m.go + breath - low;
  let ry = g + hip * (1 - 0.64 * m.lie - 0.6 * m.sit) + bob * m.go - low;
  // At a gallop its back bends and straightens, and it goes up at one end and then the other.
  const rocks = runs * 0.11 * Math.sin(turns + 2.2) * long;
  cy += rocks;
  ry -= rocks;
  cy = mix(cy, ry + long * 0.94, m.beg);
  const up = Math.max(-long * 0.95, Math.min(long * 0.95, cy - ry));
  const flat = Math.sqrt(long * long - up * up) * (1 + 0.07 * runs * Math.sin(turns - 0.6));
  const spare = long - flat;
  const cz = spare * m.beg;
  const rz = long - spare * (1 - m.beg);
  const pitch = Math.atan2(up, flat) * (1 - 0.15 * m.lie) + m.climb * m.air * 0.6;
  if (m.roll > 0.01) {
    const h = (hip * 0.36 + b.chest[0][5] + b.chest[0][1] / 2) / 2;
    r.move(0, f + h + Math.sin(m.roll * Math.PI) * hip * 0.25, long / 2)
      .rz(m.roll * Math.PI * (q.n & 1 ? 1 : -1))
      .ry(Math.sin(t * 8) * 0.22 * m.roll)
      .move(0, -f - h, -long / 2);
  }
  r.rz(m.lean);
  const back = m.sit * (1 - m.beg) * hip * 0.1;
  // ---- Legs
  for (let i = 0; i < 4; i++) {
    const s = i & 1 ? 1 : -1;
    const hind = i > 1;
    const foot = m.feet[i];
    const sin = hind ? 0 : Math.sin(off * 0.55);
    const cos = hind ? 1 : Math.cos(off * 0.55);
    const jx = s * b.out * cos;
    const jy = (hind ? ry + back * 0.4 : cy) - hip * 0.02;
    const jz = (hind ? rz : cz) - s * b.out * sin;
    // Where that foot is, from here.
    const wx = foot.x - p.x;
    const wz = foot.z - p.z;
    let x = wx * frame.cos - wz * frame.sin;
    let y = foot.y + foot.up - p.y + b.paw[0] * 0.5;
    let z = wx * frame.sin + wz * frame.cos;
    const to = (k: number, ax: number, ay: number, az: number) => {
      x += (ax - x) * k;
      y += (ay - y) * k;
      z += (az - z) * k;
    };
    if (p.place === ABOARD) to(1, s * b.out * (hind ? 1.3 : 1), b.paw[0] * 0.5, hind ? rz - hip * 0.5 : cz);
    if (m.swim > 0.02) {
      const u = t * (5 + p.speed * 2) + (i === 0 || i === 3 ? 0 : Math.PI);
      to(m.swim, jx, jy - hip * (0.62 - 0.2 * Math.sin(u)), jz - hip * 0.36 * Math.cos(u));
    }
    if (m.air > 0.02 && p.leap) {
      const u = p.leap.t / p.leap.long;
      const reach = clamp01(u * 2 - 0.9);
      to(
        m.air,
        jx,
        jy - hip * (hind ? mix(0.6, 0.75, reach) : mix(0.42, 0.9, reach)),
        jz + hip * (hind ? mix(0.75, -0.25, reach) : mix(-0.5, -0.45, reach)),
      );
    }
    if (m.dig > 0.02 && !hind) {
      const u = Math.sin(t * (m.butt > 0.3 ? 9 : 26) + i * Math.PI);
      const k = m.butt > 0.3 ? (i ? 0 : m.dig) : m.dig;
      to(k, jx, Math.max(f, f + hip * 0.28 * u) + b.paw[0] * 0.5, jz - hip * (0.35 + 0.35 * u));
    }
    if (m.point > 0.02 && i === (q.n & 1)) to(m.point, jx, jy - hip * 0.52, jz - hip * 0.3);
    if (m.scratch > 0.02 && i === 2 + (q.n & 1)) {
      const u = Math.sin(t * 42) * 0.05;
      to(m.scratch, s * (b.out + 0.09), cy + hip * 0.16 + u, cz + hip * 0.08 - u);
    }
    if (m.beg > 0.02 && !hind)
      to(m.beg, jx * 0.8, jy - hip * (0.34 + 0.08 * Math.sin(t * 7 + i * 1.3)), jz - hip * 0.34);
    if (m.roll > 0.02) {
      const u = t * 7 + i * 1.9;
      to(
        clamp01(m.roll * 2.5),
        jx * 1.35,
        jy - hip * (0.62 + 0.16 * Math.sin(u)),
        jz + hip * (hind ? 0.16 : -0.16) + hip * 0.22 * Math.cos(u),
      );
    }
    const c = hind ? b.hind : b.fore;
    leg(r, jx, jy, jz, x, y, z, hip * 1.04, hind ? 1 : -1, b, c, q.far, hind);
    if (q.far) continue;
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
      .move(end.x, end.y - b.paw[0] * 0.5, end.z)
      .ry(hind ? 0 : off * 0.55)
      .rx(-0.75 * Math.min(1, lifted) * (1 - m.beg * 0.4))
      .up(b.thin * 1.36, b.paw[0], b.paw[1], c[2], 0, 0, -b.paw[1] * 0.16);
    if (b.boot && !q.bare) b.boot(r, q);
    r.pop();
  }
  // ---- The rest of it, back to front
  const swell = 1 + (breath / hip) * 1.4 - 0.16 * q.damp;
  r.push()
    .move(0, (cy + ry) / 2 + b.belly[2], (cz + rz) / 2)
    .rx(pitch)
    .rz((twist(m, q, 0) + twist(m, q, 1)) / 2);
  r.box(b.belly[0] * swell, b.belly[1], (flat / Math.max(0.3, Math.cos(pitch))) * 0.86, b.belly[3]);
  if (q.far < 2) r.box(b.belly[0] * 0.86 * swell, 0.05, long * 0.84, b.belly[4], 0, -b.belly[1] / 2, 0);
  if (b.tack) b.tack(r, m, q);
  r.pop();
  r.push()
    .move(0, ry, rz)
    .ry(-off * 0.16)
    .rx(pitch * (1 - 0.35 * m.sit) - m.bow * 0.1)
    .rz(twist(m, q, 1) + (m.gait < 2 ? Math.sin(turns) * 0.045 * m.go : 0) + m.curl * 0.2 * (q.n & 1 ? 1 : -1));
  blocks(r, b.rump, q.far);
  if (b.marks?.rump && q.far < 2) blocks(r, b.marks.rump, q.far);
  r.push().move(0, b.tailAt[0], b.tailAt[1]).ry(m.drag);
  b.tail(r, m, q);
  r.pop().pop();
  r.push()
    .move(0, cy, cz)
    .ry(off * 0.55)
    .rx(pitch * (1 - 0.3 * m.beg) + m.bow * 0.12)
    .rz(twist(m, q, 0) - (m.gait < 2 ? Math.sin(turns) * 0.03 * m.go : 0));
  blocks(r, b.chest, q.far);
  if (b.marks?.chest && q.far < 2) blocks(r, b.marks.chest, q.far);
  // ---- Its neck, up or along, or down until its nose is on the ground.
  const n = b.neck;
  const side = q.n & 1 ? 1 : -1;
  const rests = Math.max(m.down, m.sad * m.lie, m.curl);
  const high = cy - f + n.y * Math.cos(pitch) + n.z * -Math.sin(pitch);
  const floor = -Math.asin(
    Math.max(-0.3, Math.min(0.96, (high - n.h * (0.55 + 0.35 * m.curl)) / (n.long + n.h * 0.9))),
  );
  const nod = Math.sin(turns * (m.gait > 1 ? 1 : 2) + 1) * 0.06 * m.go;
  const sniffs = m.down > 0.6 && m.go < 0.3 ? Math.sin(t * 8) * 0.05 : 0;
  const held =
    mix(
      mix(
        n.up +
          0.12 * m.prick -
          runs * n.up * 0.5 -
          m.point * n.up * 0.45 +
          m.tilt * 0.3 +
          m.beg * 0.3 +
          m.swim * 0.25 -
          m.lie * 0.1,
        floor,
        rests,
      ),
      -0.35,
      m.butt,
    ) +
    nod +
    sniffs;
  const turn = Math.max(
    -1.7,
    Math.min(1.7, (m.turn + off * 0.45) * (1 - m.curl) + m.curl * side * 2 + m.scratch * side * 0.5),
  );
  r.push()
    .move(0, n.y, n.z)
    .ry(turn * 0.5)
    .rx(held - pitch * (1 - 0.3 * m.beg));
  r.box(n.w, n.h, n.long + n.h * 0.5, n.c, 0, 0, -n.long / 2 + n.h * 0.12);
  if (b.collar && !q.bare) b.collar(r, n.long, m, q);
  r.move(0, 0, -n.long)
    .rx(
      -held +
        mix(m.tilt * 0.75, m.curl > m.down ? -0.1 : -0.85, Math.max(m.down, m.curl)) -
        m.butt * 0.9 +
        m.scratch * 0.2,
    )
    .ry(turn * 0.5)
    .rz(m.cock + m.scratch * side * 0.5 + twist(m, q, -1) * 1.2 + (m.curl > 0.5 ? side * 0.25 : 0));
  b.head(r, m, q);
  if (q.brings) q.brings(r);
  r.pop().pop().pop();
}

// ---- What heads are made of
/** Eyes at the corners of a face `w` wide, seen from in front and from the side, that blink, and look sorry. */
export function eyes(r: Rig, m: Moves, q: Look, w: number, y: number, z: number, k: number, c = INK) {
  if (q.far > 1) return;
  const shut = m.shut > 0.5 || sometimes(q, 3.9, 0.14) > 0;
  for (const s of SIDES) {
    const x = s * (w / 2 - k * 0.42);
    if (shut) {
      r.box(k * 1.08, k * 0.22, k * 0.96, INK, x, y - k * 0.1, z);
      continue;
    }
    r.box(k * 1.06, k * 1.16, k * 0.98, c, x, y, z);
    if (q.far) continue;
    // The middle of it, and the light in it, go round the corner of its face with the rest.
    if (c !== INK) r.box(k * 0.74, k * 0.8, k * 0.76, INK, x + s * k * 0.2, y - k * 0.04, z - k * 0.16);
    r.box(k * 0.42, k * 0.38, k * 0.48, GLINT, x + s * k * 0.39, y + k * 0.24, z - k * 0.34);
    if (m.sad > 0.2)
      r.push()
        .move(x, y + k * 0.62, z)
        .rz(-s * 0.5 * m.sad)
        .box(k * 1.5, k * 0.4 * m.sad, k * 1.1, INK)
        .pop();
  }
}
/** Its lower jaw and its tongue, from the back of its mouth. */
export function mouth(r: Rig, m: Moves, q: Look, w: number, l: number, y: number, z: number, c: string) {
  if (q.far > 1) return;
  const open = m.mouth * (0.62 + 0.38 * Math.abs(Math.sin(q.t * 9 + q.n)));
  r.push()
    .move(0, y, z)
    .rx(-0.5 * open)
    .box(w * 0.86, l * 0.24, l * 0.92, c, 0, -l * 0.1, -l * 0.44);
  if (open > 0.1 && !q.far)
    r.box(w * 0.52, l * 0.12, l * 0.86, '#f0808c', 0, l * 0.06, -l * 0.52)
      .push()
      .move(0, l * 0.06, -l * 0.92)
      .rx(-0.9 * m.mouth)
      .box(w * 0.5, l * 0.11, l * 0.5, '#f0808c', 0, 0, -l * 0.2)
      .pop();
  r.pop();
}
/** Which way each ear is turned: to the sides, unless there is something it hears. */
export const listens = (m: Moves, q: Look, s: number) =>
  q.hark === null
    ? -s * 0.35 * sometimes(q, 3.1 + s * 0.7, 0.5, s)
    : Math.max(-1.7, Math.min(1.7, Math.atan2(Math.sin(q.hark - m.turn), Math.cos(q.hark - m.turn))));
/** A pricked ear, `s` which side. Laid back as it runs, or is sorry. */
export function pricked(
  r: Rig,
  m: Moves,
  q: Look,
  s: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  inner: string | null,
  tip: string | null,
  out = 0.16,
) {
  if (q.far > 1) return;
  r.push()
    .move(s * x, y, z)
    .ry(listens(m, q, s))
    .rz(-s * (out + (m.prick < 0 ? -m.prick * 0.7 : 0)))
    .rx(m.prick < 0 ? -m.prick * 0.9 : 0)
    .up(w, h * 0.62, d, c)
    .up(w * 0.62, h * 0.42, d * 0.9, tip ?? c, 0, h * 0.58, 0);
  if (inner && !q.far) r.up(w * 0.56, h * 0.62, 0.02, inner, 0, h * 0.06, -d / 2);
  r.pop();
}
/** An ear that hangs, and flies about. */
export function floppy(
  r: Rig,
  m: Moves,
  q: Look,
  s: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  end = c,
) {
  if (q.far > 1) return;
  const up = m.flap * 0.9 + m.shake * Math.sin(q.t * 36 + s) * 1.1 + 0.12 + Math.max(0, m.prick) * 0.14;
  r.push()
    .move(s * x, y, z)
    .rz(s * Math.max(0.05, Math.min(1.9, up + 0.1)))
    .rx(0.12)
    .box(w, h * 0.62, d, c, 0, -h * 0.28, 0)
    .rz(s * Math.max(-0.3, Math.min(0.8, up * 0.5)))
    .box(w * 0.94, h * 0.5, d * 1.08, end, 0, -h * 0.68, 0)
    .pop();
}
/** How its tail swings from side to side now, `along` from 0 at its root. */
export const wags = (m: Moves, along: number) => Math.sin(m.beat - along * 1.3) * 0.75 * m.wag * (0.5 + along);
