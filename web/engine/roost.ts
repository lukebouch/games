// Little birds on top of three landmarks. Each seat is on the top face of the
// marked box. Its bird leaves along the ledge and banks out over open air.
import type { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';
import type { Box } from './world.ts';
import type { SceneryCue } from './scenery.ts';

type Bird = 'pigeons' | 'macaws' | 'gulls';
type Seat = readonly [x: number, z: number, outwardX: number, outwardZ: number];
const seats: Record<Bird, readonly Seat[]> = {
  pigeons: [
    [-3.25, 4.61, 0, 1],
    [-1.7, 4.61, 0, 1],
    [4.61, 2.3, 1, 0],
    [2.25, -4.61, 0, -1],
    [3.8, -4.61, 0, -1],
    [-4.61, -2.55, -1, 0],
  ],
  macaws: [
    [-2.95, 2.5, 0, 1],
    [-1.35, 2.5, 0, 1],
    [2.7, 2.5, 0, 1],
    [2.15, -2.5, 0, -1],
  ],
  gulls: [
    [-4.7, 0, 0, -1],
    [2.6, 0, 0, 1],
    [-2.4, 0, 0, -1],
    [4.5, 0, 0, 1],
  ],
};

const TAU = Math.PI * 2;
const sides = [-1, 1] as const;
type Coat = { kind: Bird } & Record<'feet' | 'back' | 'head' | 'bib' | 'wing' | 'tip' | 'bill', string>;
const gull: Coat = {
  kind: 'gulls',
  feet: '#f18a22',
  back: '#f9f6e7',
  head: '#fff9eb',
  bib: '#ffeace',
  wing: '#a7c3d3',
  tip: '#273456',
  bill: '#ff9e27',
};
const pigeon: Coat = {
  kind: 'pigeons',
  feet: '#f78080',
  back: '#99a6c3',
  head: '#596682',
  bib: '#46948c',
  wing: '#8293ae',
  tip: '#384363',
  bill: '#ffc178',
};
const dove: Coat = {
  kind: 'pigeons',
  feet: '#f78080',
  back: '#e6dacb',
  head: '#fff8e5',
  bib: '#dca291',
  wing: '#fff3dc',
  tip: '#997e81',
  bill: '#f8a269',
};
const scarlet: Coat = {
  kind: 'macaws',
  feet: '#594349',
  back: '#ef4137',
  head: '#ff4d34',
  bib: '#ff733d',
  wing: '#ffbd18',
  tip: '#1674cc',
  bill: '#ffe0a0',
};
const blue: Coat = {
  kind: 'macaws',
  feet: '#594349',
  back: '#008fc0',
  head: '#12a7b7',
  bib: '#ffb52e',
  wing: '#1dc7ad',
  tip: '#284982',
  bill: '#283346',
};
function coatOf(kind: Bird, i: number) {
  if (kind === 'macaws') return i % 2 ? blue : scarlet;
  if (kind === 'gulls') return gull;
  return i === 1 ? dove : pigeon;
}

/** Fold each wing backwards against the body. On the upstroke the tip follows the elbow. */
export function bird(r: Rig, kind: Bird, i: number, t: number, spread: number, beat: number, dip: number) {
  const coat = coatOf(kind, i);
  const look = t * 1.24 + i * 2.2;
  if (r.smooth) rounded(r, coat, look, spread, beat, dip);
  else square(r, coat, look, spread, beat, dip);
}
function square(r: Rig, coat: Coat, look: number, spread: number, beat: number, dip: number) {
  const { kind, feet, back, head, bib, wing, tip, bill } = coat;
  const parrot = kind === 'macaws';
  const still = 1 - spread;
  const peck = still * Math.max(0, Math.sin(look)) ** 18;
  for (const s of sides) r.box(0.06, 0.082, 0.12, feet, s * 0.066, 0.041 + 0.055 * spread, -0.025 + 0.17 * spread);
  r.move(0, 0.18 - 0.04 * dip + 0.007 * Math.sin(look * 3), 0);
  r.box(0.26, 0.24, 0.4, back).box(0.225, 0.18, 0.17, bib, 0, 0.034, -0.158);
  r.box(0.165, 0.058, 0.26, parrot ? back : tip, 0, -0.023, 0.29);
  if (parrot) r.box(0.11, 0.04, 0.23, tip, 0, -0.04, 0.528);
  const length = 0.18 + (kind === 'gulls' ? 0.21 : 0.14) * spread;
  for (const s of sides) {
    r.push()
      .move(s * 0.133, 0.055, -0.128)
      .ry((-s * still * Math.PI) / 2)
      .rz(s * spread * (0.22 + beat));
    r.box(length + 0.018, 0.135 - spread * 0.06, 0.08 + 0.16 * spread, wing, (s * length) / 2);
    r.move(s * length, 0, 0).rz(-s * spread * (0.35 + 0.3 * beat));
    r.box(length, 0.095 - spread * 0.05, 0.065 + 0.095 * spread, tip, s * length * 0.48, 0, spread * 0.045).pop();
  }
  r.move(0, 0.193 - 0.093 * spread - 0.076 * peck, -0.18 - 0.073 * spread - 0.046 * peck);
  r.ry(0.66 * still * Math.tanh(2 * Math.sin(look * 1.5)))
    .rx(-0.62 * peck)
    .box(0.217, 0.2, 0.22, head);
  if (parrot) r.box(0.226, 0.127, 0.137, '#fff1c9', 0, -0.011, -0.048);
  const blink = Math.sin(look * 0.87) > 0.998;
  for (const s of sides) r.box(0.028, blink ? 0.012 : 0.046, 0.043, '#23233a', s * 0.11, 0.014, -0.055);
  r.box(0.112, parrot ? 0.1 : 0.062, kind === 'gulls' ? 0.19 : 0.12, bill, 0, -0.017, -0.165);
  if (parrot) r.box(0.084, 0.059, 0.071, '#312336', 0, -0.076, -0.18);
}

/**
 * The same bird for a rig that draws round shapes, moving as the square one does, and leaving the rig at its head just
 * the same.
 */
function rounded(r: Rig, coat: Coat, look: number, spread: number, beat: number, dip: number) {
  const { kind, feet, back, head, bib, wing, tip, bill } = coat;
  const parrot = kind === 'macaws';
  const still = 1 - spread;
  const peck = still * Math.max(0, Math.sin(look)) ** 18;
  for (const s of sides) r.pill(0.055, 0.1, 0.13, feet, s * 0.066, 0.045 + 0.055 * spread, -0.025 + 0.17 * spread);
  r.move(0, 0.18 - 0.04 * dip + 0.007 * Math.sin(look * 3), 0);
  r.ball(0.29, 0.27, 0.56, back, 0, 0, 0.02).ball(0.25, 0.24, 0.26, bib, 0, 0.02, -0.13);
  r.push()
    .move(0, -0.01, 0.17)
    .rx(Math.PI / 2)
    .can(0.12, 0.26, 0.05, parrot ? back : tip, 0, 0.12, 0, 1.6, 0.6)
    .pop();
  if (parrot) r.ball(0.12, 0.05, 0.42, tip, 0, -0.035, 0.46);
  const length = 0.18 + (kind === 'gulls' ? 0.21 : 0.14) * spread;
  const deep = 0.13 - spread * 0.075;
  for (const s of sides) {
    r.push()
      .move(s * 0.133, 0.055, -0.128)
      .ry((-s * still * Math.PI) / 2)
      .rz(s * spread * (0.22 + beat));
    // Broad at the shoulder, and to a point at the tip, which is dark.
    r.ball(length * 1.35, deep, 0.09 + 0.16 * spread, wing, s * length * 0.48);
    r.move(s * length, 0, 0).rz(-s * spread * (0.35 + 0.3 * beat));
    r.push()
      .rz((-s * Math.PI) / 2)
      .can(0.115 - spread * 0.07, length * 1.15, 0.08 + 0.12 * spread, tip, 0, length * 0.42, spread * 0.02, 0.2, 0.8)
      .pop()
      .pop();
  }
  r.move(0, 0.193 - 0.093 * spread - 0.076 * peck, -0.18 - 0.073 * spread - 0.046 * peck);
  r.ry(0.66 * still * Math.tanh(2 * Math.sin(look * 1.5)))
    .rx(-0.62 * peck)
    .ball(0.235, 0.23, 0.25, head);
  if (parrot) r.ball(0.235, 0.14, 0.16, '#fff1c9', 0, -0.011, -0.04);
  const blink = Math.sin(look * 0.87) > 0.998;
  for (const s of sides) r.ball(0.035, blink ? 0.014 : 0.055, 0.048, '#23233a', s * 0.097, 0.02, -0.065);
  r.push()
    .move(0, -0.015, -0.1)
    .rx(-Math.PI / 2 - (parrot ? 0.5 : 0.08))
    .can(
      0.09,
      kind === 'gulls' ? 0.2 : 0.13,
      parrot ? 0.11 : 0.075,
      parrot ? '#312336' : bill,
      0,
      kind === 'gulls' ? 0.08 : 0.05,
      0,
      0.25,
      0.8,
    )
    .pop();
}

export class Roost {
  private kind: Bird;
  private x: number;
  private y: number;
  private z: number;
  private across: boolean;
  private id?: number;
  private left = -Infinity;
  private wing = 0;
  constructor(b: Box, kind: Bird) {
    this.kind = kind;
    this.id = b.roost;
    this.x = (b.x0 + b.x1) / 2;
    this.y = b.y1;
    this.z = (b.z0 + b.z1) / 2;
    this.across = b.z1 - b.z0 > b.x1 - b.x0;
  }
  /** Allow one flight per roost, even for a whole volley. The market roof and
   * the skull's eye sockets are decoration, so count hits on the solids behind. */
  startle(box: Box, t: number) {
    if (box.roost === undefined || box.roost !== this.id || t - this.left < 9) return;
    this.left = t;
    this.wing = 0;
  }
  draw(r: Rig, eye: Vector3, t: number, hear?: SceneryCue) {
    const distance = (this.x - eye.x) ** 2 + (this.y - eye.y) ** 2 + (this.z - eye.z) ** 2;
    if (distance >= 86 ** 2) return;
    const flock = seats[this.kind];
    const age = t - this.left;
    for (let i = 0; i < flock.length; i++) {
      const [px, pz, nx, nz] = flock[i];
      const elapsed = age - 0.105 * i;
      const duration = 5.5 + (i % 3) * 0.34;
      // A short crouch, a steep climb, then an outward circle tangent to the sill.
      const u = Math.max(0, Math.min(1, (elapsed - 0.135) / duration));
      const a = TAU * u - 0.52 * Math.sin(TAU * u);
      const radius = 5.6 + i * 0.46;
      const along = Math.sin(a) * radius;
      const out = (1 - Math.cos(a)) * radius;
      const lx = px + nx * out + nz * along;
      const lz = pz + nz * out - nx * along;
      const x = this.x + (this.across ? -lz : lx);
      const z = this.z + (this.across ? lx : lz);
      const spread = Math.min(1, u * 17, (1 - u) * 16);
      const beat = Math.sin(t * (24 + i * 0.95)) * (0.31 + 0.56 * Math.cos(Math.PI * u) ** 2);
      const y = this.y + (5 + i * 0.6) * Math.sin(Math.PI * u) + spread * 0.042 * beat;
      const d = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
      const size = Math.min(1, (86 ** 2 - distance) / 2100, (d - 0.85) / 3);
      // Listen once for the first visible downstroke. The auction has a bell of
      // its own and its canvas can hide the gulls even from directly beneath.
      if (hear && this.kind !== 'gulls' && i === this.wing && elapsed >= 0.33) {
        this.wing++;
        if (elapsed < 0.48 && d < 34 && size > 0.5 && hear('flutter', x, y + 0.2, z, 0.46)) this.wing = flock.length;
      }
      if (size <= 0) continue;
      const yaw = Math.atan2(-nz, nx) - a - (this.across ? Math.PI / 2 : 0);
      const dip =
        elapsed < 0.135
          ? Math.sin((Math.PI * Math.max(0, elapsed)) / 0.135)
          : Math.max(0, 1 - Math.abs(elapsed - duration - 0.22) / 0.085);
      r.reset()
        .move(x, y, z)
        .ry(yaw)
        .rx(0.26 * spread * Math.cos(Math.PI * u))
        .rz(-0.47 * spread * Math.sin(Math.PI * u));
      bird(r.scale(size * (this.kind === 'pigeons' ? 0.92 : 1.13)), this.kind, i, t, spread, beat, dip);
    }
  }
}
