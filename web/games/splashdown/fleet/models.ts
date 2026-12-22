// What there is to drive, out of boxes like the rest: carts, buggies, boats, a submarine and a balloon. Each is drawn about its middle on the ground or the waterline, looking along -z.
import type { Rig } from '../../../kit/three/rig.ts';
import { STEEL } from '../../paintball/guns.ts';
import { C } from '../../paintball/look.ts';
import { SPEC, WHEELS } from './craft.ts';
import { AGROUND, BOOST, HORN, type Craft } from './drive.ts';

const { ink, cream, yellow } = C;
const RED = '#f0503c', BLUE = '#2f7de0', TEAL = '#12b5b0', ORANGE = '#ff8a1f', PINK = '#ff7fb2', WHITE = '#fbf7ea', GREY = '#c9ced8', DARK = '#39414f', LAMP = '#fff3b8', GLASS = '#9fd9ee', BRASS = '#d9a441', WOOD = '#b9834a', TYRE = '#2b2f38', STOP = '#ff4a3a';
const Q = Math.PI / 4;
/** How one looks now. `t` is seconds, which stand still for less motion. */
export type Look = {
  steer: number; gas: number; speed: number; on: number; t: number; /** How far its wheels, paddles or propeller have turned. */ spin: number;
  /** How far each wheel is from where it rests, front left, front right, back left, back right. */ drop: readonly number[];
  /** Which of its colours it wears. */ n: number; /** 0 near to, 1 further off, 2 far away. */ far: 0 | 1 | 2; /** Whether anyone is at the wheel. */ manned: boolean;
};
const COLOURS: Record<Craft, readonly string[]> = {
  cart: ['#5fc36b', RED, BLUE, yellow], buggy: [ORANGE, TEAL, RED, '#8f5be8'], jetski: [yellow, PINK, TEAL, RED], speedboat: [RED, BLUE, TEAL, ORANGE], sub: ['#ffc21f'], balloon: [RED, BLUE, '#8f5be8'], pedalo: [WHITE, PINK, WHITE],
};
export const colourOf = (k: Craft, n: number) => COLOURS[k][n % COLOURS[k].length];

/** A tyre with its hub, turning. Two boxes make it round enough. */
function wheel(r: Rig, x: number, y: number, z: number, big: number, wide: number, steer: number, spin: number, hub: string, far: number) {
  const d = big * 1.56;
  r.push().move(x, y, z).ry(-steer).rx(-spin).box(wide, d, d, TYRE);
  if (far < 2) { r.rx(Q).box(wide * 0.98, d, d, TYRE).box(wide + 0.03, big * 0.92, big * 0.92, hub).rx(Q).box(wide + 0.05, big * 0.8, big * 0.8, hub); }
  if (!far) { r.box(wide + 0.08, big * 0.3, big * 0.3, STEEL); for (let i = 0; i < 2; i++) r.rx(Q * 2).box(wide + 0.065, big * 0.16, big * 1.1, ink); }
  r.pop();
}
/** A steering wheel, its middle at the rig, tipped back by `tip`. */
function helm(r: Rig, x: number, y: number, z: number, turn: number, tip = 0.6, big = 0.17) {
  r.push().move(x, y, z).rx(tip).rz(-turn * 1.9).box(big * 1.4, 0.035, 0.035, ink, 0, big, 0).box(big * 1.4, 0.035, 0.035, ink, 0, -big, 0).box(0.035, big * 1.4, 0.035, ink, big, 0, 0).box(0.035, big * 1.4, 0.035, ink, -big, 0, 0).box(big * 2, 0.03, 0.025, GREY).box(0.07, 0.07, 0.05, RED).pop();
}
/** A cloth on a stick at the rig, blown back by how fast it goes. */
function flag(r: Rig, tall: number, c: string, speed: number, t: number, c2 = WHITE) {
  const bend = Math.min(0.5, speed * 0.025);
  r.push().rx(bend * 0.5).up(0.03, tall, 0.03, GREY).move(0, tall - 0.14, 0);
  for (let i = 0; i < 3; i++) { r.move(0, -0.01, 0.06).ry(Math.sin(t * 9 - i * 1.3) * (0.25 + bend * 0.3)).box(0.02, 0.24 - i * 0.03, 0.13, i & 1 ? c2 : c, 0, 0, 0.05).move(0, 0, 0.06); }
  r.pop();
}

// ---- Golf cart
function cart(r: Rig, l: Look, c: string) {
  const { far } = l, [track, front, back] = WHEELS.cart!, big = 0.27, brake = l.gas < -0.1 && l.speed > 0.3, horn = l.on & HORN ? 1 + Math.sin(l.t * 40) * 0.12 : 1;
  [[-track, front], [track, front], [-track, back], [track, back]].forEach(([x, f], i) => wheel(r, x, big + l.drop[i], -f, big, 0.18, i < 2 ? l.steer * 0.5 : 0, l.spin / big, WHITE, far));
  // The body: a flat floor, a rounded nose and a box of a back end.
  r.up(1.16, 0.1, 1.5, DARK, 0, 0.24, -0.28).up(1.2, 0.3, 0.4, c, 0, 0.34, -1.16).up(1.08, 0.22, 0.34, c, 0, 0.62, -1.08).up(1.2, 0.42, 0.98, c, 0, 0.26, 0.72).up(1.24, 0.06, 1.02, WHITE, 0, 0.6, 0.72);
  if (far > 1) { r.up(1.44, 0.1, 2.3, WHITE, 0, 2.02, 0.05).up(1.1, 0.5, 0.12, cream, 0, 0.8, 0.4); for (const x of [-0.6, 0.6]) r.up(0.05, 1.1, 0.05, GREY, x, 0.9, -0.85).up(0.05, 1.3, 0.05, GREY, x, 0.7, 1); return; }
  r.push().move(0, 0.92, -0.98).rx(0.5).box(1.04, 0.07, 0.42, c).box(0.3, 0.075, 0.43, WHITE).pop();
  r.up(1.24, 0.1, 0.09, STEEL, 0, 0.28, -1.4).up(1.24, 0.1, 0.09, STEEL, 0, 0.28, 1.4);
  for (const s of [-1, 1]) {
    r.box(0.2, 0.17, 0.06, ink, s * 0.4, 0.52, -1.35).box(0.15, 0.12, 0.07, LAMP, s * 0.4, 0.52, -1.36).box(0.14, 0.09, 0.05, brake ? STOP : '#b8342a', s * 0.48, 0.52, 1.22);
    // Arches over its wheels.
    r.up(0.12, 0.07, 0.62, c, s * 0.62, 0.56, -front).up(0.12, 0.07, 0.62, c, s * 0.62, 0.57, -back);
    // Posts for the roof, raked at the front.
    r.limb(s * 0.56, 0.9, -1, s * 0.6, 2.02, -0.72, 0.045, GREY).limb(s * 0.58, 0.62, 1.12, s * 0.62, 2.02, 0.98, 0.045, GREY);
    r.up(0.05, 0.05, 0.44, GREY, s * 0.58, 0.98, 0.06).up(0.05, 0.05, 0.44, GREY, s * 0.58, 0.98, 0.86);
  }
  // Two benches in cream, with piping.
  for (const [z, b] of [[0.06, 0.34], [0.86, 1.14]]) r.up(1.1, 0.36, 0.44, c, 0, 0.3, z).up(1.12, 0.12, 0.48, cream, 0, 0.68, z).up(1.14, 0.03, 0.5, RED, 0, 0.66, z).push().move(0, 0.8, b).rx(-0.12).up(1.12, 0.4, 0.1, cream).up(1.14, 0.05, 0.12, RED, 0, 0.4, 0).pop();
  // The roof, striped, with a fringe that swings.
  r.up(1.44, 0.07, 2.3, WHITE, 0, 2.02, 0.05);
  for (let i = 0; i < 4; i++) r.up(0.2, 0.05, 2.32, c, -0.54 + i * 0.36, 2.06, 0.05);
  r.up(0.8, 0.05, 1.5, WHITE, 0, 2.1, 0.05);
  const n = far ? 4 : 9, blow = Math.min(0.7, l.speed * 0.05);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n - 0.5, w = 2.3 / n - 0.03, f = i & 1 ? c : WHITE, wave = Math.sin(l.t * 7 + i * 1.7) * 0.05 * (1 + l.speed * 0.2);
    for (const s of [-1, 1]) r.push().move(s * 0.72, 2.04, 0.05 + k * 2.3).rz(s * (0.08 + wave)).box(0.02, 0.15, w, f, 0, -0.075, 0).pop();
    if (i < n * 0.62) { const x = ((i + 0.5) / Math.ceil(n * 0.62) - 0.5) * 1.44, v = 1.44 / Math.ceil(n * 0.62) - 0.03; r.push().move(x, 2.04, 1.2).rx(-blow - wave).box(v, 0.15, 0.02, f, 0, -0.075, 0).pop().push().move(x, 2.04, -1.1).rx(-blow * 0.4 + wave).box(v, 0.15, 0.02, f, 0, -0.075, 0).pop(); }
  }
  helm(r, -0.33, 1.03, -0.44, l.steer);
  if (far) return;
  r.limb(-0.33, 1, -0.46, -0.33, 0.7, -0.86, 0.05, ink).up(1, 0.05, 0.24, ink, 0, 0.88, -0.84);
  // On the dash a ball on a tee and a cup of something, and a brass horn by the wheel.
  r.up(0.03, 0.05, 0.03, WOOD, 0.1, 0.93, -0.84).box(0.08, 0.08, 0.08, WHITE, 0.1, 1.02, -0.84).up(0.1, 0.14, 0.1, WHITE, 0.4, 0.93, -0.84).up(0.105, 0.05, 0.105, RED, 0.4, 0.97, -0.84);
  r.push().move(-0.62, 1.04, -0.86).scale(horn).box(0.09, 0.09, 0.22, BRASS).box(0.17, 0.17, 0.07, BRASS, 0, 0, -0.13).box(0.12, 0.12, 0.03, DARK, 0, 0, -0.17).box(0.12, 0.12, 0.12, ink, 0, 0, 0.16).pop();
  // Two bags of clubs strapped on behind.
  for (const [x, b, d] of [[-0.3, RED, 0], [0.3, BLUE, 1]] as const) {
    r.push().move(x, 0.62, 1.32).rx(0.1).up(0.3, 0.62, 0.26, b).up(0.32, 0.08, 0.28, WHITE, 0, 0.54, 0).up(0.32, 0.06, 0.28, ink, 0, 0.14, 0).up(0.14, 0.24, 0.05, WHITE, 0, 0.22, 0.14);
    for (let i = 0; i < 4; i++) { const px = (i % 2 - 0.5) * 0.15, pz = (i > 1 ? 1 : -1) * 0.06, h = 0.26 + (i * 7 + d * 3) % 4 * 0.05; r.up(0.025, h, 0.025, GREY, px, 0.62, pz).box(0.06, 0.06, 0.13, i === d ? WOOD : i === 3 ? yellow : STEEL, px, 0.64 + h, pz - 0.03); }
    r.pop();
  }
  r.push().move(0.64, 2.05, 1.12); flag(r, 0.7, c, l.speed, l.t); r.pop();
}

// ---- Dune buggy
function buggy(r: Rig, l: Look, c: string) {
  const { far } = l, [track, front, back] = WHEELS.buggy!, boost = !!(l.on & BOOST), shake = l.manned ? Math.sin(l.t * 60) * 0.004 : 0, TUBE = far > 1 ? 0.08 : 0.065;
  [[-track, front, 0.36, 0.26], [track, front, 0.36, 0.26], [-track, back, 0.43, 0.38], [track, back, 0.43, 0.38]].forEach(([x, f, big, wide], i) => {
    const y = big + l.drop[i], s = Math.sign(x);
    wheel(r, x, y, -f, big, wide, i < 2 ? l.steer * 0.55 : 0, l.spin / big, yellow, far);
    // Knobbles on its tyres, and the arms and springs that hold them.
    if (!far) {
      r.push().move(x, y, -f).ry(i < 2 ? -l.steer * 0.55 : 0).rx(-l.spin / big);
      for (let j = 0; j < 8; j++) r.rx(Q).box(wide * 1.04, 0.05, 0.1, '#20242c', 0, big * 0.96, 0);
      r.pop();
      r.limb(s * 0.4, 0.46, -f - 0.14, x - s * wide * 0.5, y, -f, 0.05, STEEL).limb(s * 0.4, 0.46, -f + 0.16, x - s * wide * 0.5, y, -f, 0.05, STEEL).limb(s * 0.46, 0.86, -f, x - s * wide * 0.62, y + 0.05, -f, 0.09, RED).limb(s * 0.45, 0.88, -f, x - s * wide * 0.55, y + 0.1, -f, 0.045, GREY);
    }
  });
  r.push().move(0, shake, 0);
  // A tub, a nose that drops away and pods down the sides.
  r.up(1.02, 0.32, 1.9, c, 0, 0.36, 0.12).up(0.86, 0.3, 0.6, c, 0, 0.4, -1.1).up(0.62, 0.2, 0.32, c, 0, 0.42, -1.5).up(1.06, 0.07, 1.92, DARK, 0, 0.32, 0.12);
  for (const s of [-1, 1]) {
    r.up(0.2, 0.3, 0.9, c, s * 0.58, 0.42, 0.06).up(0.21, 0.06, 0.92, WHITE, s * 0.58, 0.58, 0.06);
    r.limb(s * 0.52, 0.66, -0.62, s * 0.47, 1.84, -0.16, TUBE, WHITE).limb(s * 0.47, 1.84, -0.16, s * 0.47, 1.88, 0.66, TUBE, WHITE).limb(s * 0.47, 1.88, 0.66, s * 0.56, 0.7, 1.24, TUBE, WHITE).limb(s * 0.5, 1.3, 0.92, s * 0.54, 0.72, 0.28, TUBE, WHITE);
    if (far < 2) {
      // Mudguards, front lamps, back lamps.
      r.push().move(s * track, 0.82, -front).rx(-0.12).box(0.28, 0.04, 0.5, c).pop().push().move(s * track, 0.98, -back).rx(0.1).box(0.4, 0.04, 0.6, c).pop();
      r.box(0.16, 0.16, 0.08, ink, s * 0.3, 0.7, -1.42).box(0.12, 0.12, 0.09, LAMP, s * 0.3, 0.7, -1.43).box(0.12, 0.08, 0.05, l.gas < -0.1 ? STOP : '#b8342a', s * 0.42, 0.74, 1.42);
      // Seats like buckets.
      r.up(0.44, 0.12, 0.46, ink, s * 0.36, 0.54, 0.24).push().move(s * 0.36, 0.64, 0.5).rx(-0.14).up(0.44, 0.62, 0.1, ink).up(0.1, 0.62, 0.11, RED).up(0.26, 0.18, 0.09, ink, 0, 0.62, 0).pop();
    }
  }
  r.up(0.98, 0.05, 0.7, c, 0, 1.87, 0.24).box(1, TUBE, TUBE, WHITE, 0, 1.84, -0.16).box(1, TUBE, TUBE, WHITE, 0, 1.88, 0.66).box(1.04, TUBE, TUBE, WHITE, 0, 1.3, 0.94);
  // Its engine is out in the open at the back, with pipes that spit.
  r.up(0.62, 0.36, 0.56, STEEL, 0, 0.66, 1.1).up(0.3, 0.22, 0.4, RED, 0, 1, 1.08);
  if (far > 1) { r.pop(); return; }
  for (const s of [-1, 1]) {
    r.limb(s * 0.24, 0.84, 1.36, s * 0.3, 0.98, 1.56, 0.09, GREY).limb(s * 0.3, 0.98, 1.56, s * 0.34, 1.34, 1.62, 0.1, GREY).box(0.13, 0.05, 0.13, ink, s * 0.34, 1.38, 1.62);
    if (boost) { const f = 0.8 + Math.sin(l.t * 70 + s) * 0.3; r.push().move(s * 0.34, 1.4, 1.64).rx(0.5).up(0.13, 0.3 * f, 0.13, ORANGE).up(0.08, 0.46 * f, 0.08, yellow).pop(); }
    for (let i = 0; i < 3; i++) r.box(0.12, 0.03, 0.34, GREY, s * 0.36, 0.74 + i * 0.08, 1.1);
  }
  helm(r, -0.36, 1, -0.24, l.steer, 0.5, 0.15);
  // A row of lamps on the roof, a bar on the nose, stripes and its number.
  for (let i = 0; i < 4; i++) r.box(0.17, 0.15, 0.08, ink, -0.36 + i * 0.24, 1.98, -0.12).box(0.12, 0.1, 0.09, LAMP, -0.36 + i * 0.24, 1.98, -0.13);
  if (far) { r.pop(); return; }
  r.limb(-0.34, 0.42, -1.66, 0.34, 0.42, -1.66, 0.06, GREY).limb(-0.34, 0.42, -1.66, -0.3, 0.76, -1.56, 0.06, GREY).limb(0.34, 0.42, -1.66, 0.3, 0.76, -1.56, 0.06, GREY).limb(-0.3, 0.76, -1.56, 0.3, 0.76, -1.56, 0.06, GREY);
  for (const x of [-0.13, 0.13]) r.up(0.1, 0.012, 0.6, WHITE, x, 0.7, -1.1).up(0.1, 0.012, 0.32, WHITE, x, 0.62, -1.5);
  for (const s of [-1, 1]) r.box(0.012, 0.26, 0.3, WHITE, s * 0.686, 0.57, 0.06).box(0.014, 0.05, 0.16, ink, s * 0.69, 0.65, 0.06).box(0.014, 0.18, 0.05, ink, s * 0.69, 0.55, 0.06 - s * 0.05);
  r.push().move(0, 1.12, 1.4).rx(0.2); wheel(r, 0, 0, 0, 0.3, 0.2, Math.PI / 2, 0.3, yellow, 1); r.pop();
  r.limb(-0.36, 0.98, -0.26, -0.36, 0.72, -0.6, 0.05, ink).up(0.94, 0.14, 0.12, ink, 0, 0.68, -0.62).box(0.1, 0.1, 0.02, WHITE, -0.36, 0.8, -0.56).box(0.1, 0.1, 0.02, RED, 0.1, 0.78, -0.56);
  r.push().move(0.5, 0.7, 1.2); flag(r, 2.1, ORANGE, l.speed, l.t, yellow); r.pop();
  r.pop();
}

// ---- Speedboat
function speedboat(r: Rig, l: Look, c: string) {
  const { far } = l, bow = [[2.16, -1, 0.62], [1.94, -1.5, 0.5], [1.6, -1.94, 0.42], [1.16, -2.32, 0.36], [0.62, -2.64, 0.3]] as const;
  // The bottom, then the sides of the cockpit with a floor between them, and a bow in steps that come up as they narrow.
  r.up(1.8, 0.4, 3.9, WHITE, 0, -0.42, 0.7).up(1.2, 0.2, 3.7, c, 0, -0.52, 0.6).up(1.96, 0.1, 3.4, WOOD, 0, -0.06, 0.95);
  for (const s of [-1, 1]) r.up(0.16, 0.66, 3.5, WHITE, s * 1, -0.04, 0.96).up(0.03, 0.2, 3.5, c, s * 1.09, 0.22, 0.96).up(0.2, 0.05, 3.52, far ? WHITE : WOOD, s * 1, 0.62, 0.96);
  r.up(2.16, 0.66, 0.2, WHITE, 0, -0.04, 2.62).up(2.18, 0.2, 0.05, c, 0, 0.22, 2.72);
  bow.forEach(([w, z, d], i) => { r.up(w, 0.68, d, WHITE, 0, -0.04 + i * 0.012, z).up(w + 0.03, 0.2, d + 0.04, c, 0, 0.22 + i * 0.03, z).up(w * 0.72, 0.34 - i * 0.05, d, WHITE, 0, -0.38 + i * 0.09, z); });
  // An outboard that turns with the wheel, its propeller going round.
  r.push().move(0, 0, 2.76).ry(l.steer * 0.45).up(0.54, 0.46, 0.5, c, 0, 0.56, 0.18).up(0.5, 0.14, 0.46, WHITE, 0, 1, 0.18).up(0.24, 1, 0.24, DARK, 0, -0.42, 0.18).up(0.3, 0.05, 0.5, DARK, 0, -0.34, 0.24);
  if (!far) { r.up(0.56, 0.08, 0.52, WHITE, 0, 0.7, 0.18).push().move(0, -0.52, 0.46).rz(l.spin * 3).box(0.42, 0.09, 0.04, GREY).box(0.09, 0.42, 0.04, GREY).pop(); }
  r.pop();
  // Four seats facing forward.
  for (const x of [-0.45, 0.45]) for (const z of [0.3, 1.5]) {
    if (far > 1) { r.up(0.6, 0.8, 0.2, c, x, 0.1, z + 0.24); continue; }
    r.up(0.36, 0.38, 0.34, GREY, x, 0.02, z).up(0.62, 0.13, 0.52, cream, x, 0.38, z).up(0.64, 0.04, 0.54, c, x, 0.36, z).push().move(x, 0.46, z + 0.28).rx(-0.12).up(0.62, 0.52, 0.11, cream).up(0.64, 0.06, 0.13, c, 0, 0.5, 0).up(0.06, 0.5, 0.12, c, 0, 0.02, 0).pop();
  }
  // The windscreen, only as high as leaves whoever drives in sight.
  r.push().move(0, 0.64, -0.62).rx(0.62).up(1.9, 0.4, 0.05, GLASS).up(1.96, 0.05, 0.07, GREY, 0, 0.38, 0).up(0.05, 0.4, 0.07, GREY).pop();
  for (const s of [-1, 1]) r.push().move(s * 0.98, 0.64, -0.4).ry(s * 0.1).up(0.05, 0.26, 0.6, GLASS).pop();
  if (far > 1) return;
  // An arch over the back with speakers and a lamp, and chrome round the bow.
  for (const s of [-1, 1]) r.limb(s * 1, 0.62, 2.3, s * 0.86, 1.62, 1.98, 0.09, c).limb(s * 0.98, 0.64, -0.86, s * 0.9, 0.96, -1.3, 0.04, GREY).limb(s * 0.9, 0.96, -1.3, s * 0.5, 0.98, -2.3, 0.04, GREY).limb(s * 0.5, 0.98, -2.3, 0, 0.98, -2.64, 0.04, GREY).up(0.04, 0.3, 0.04, GREY, s * 0.72, 0.66, -1.8);
  r.box(1.8, 0.1, 0.12, c, 0, 1.64, 1.96);
  if (far) return;
  for (const s of [-1, 1]) r.box(0.3, 0.26, 0.22, ink, s * 0.5, 1.5, 1.96).box(0.2, 0.18, 0.23, GREY, s * 0.5, 1.5, 1.96).box(0.09, 0.07, 0.24, ink, s * 0.5, 1.5, 1.96);
  r.box(0.3, 0.12, 0.12, LAMP, 0, 1.75, 1.94).up(2, 0.24, 0.3, DARK, 0, 0.42, -0.62).box(0.12, 0.12, 0.02, WHITE, 0.24, 0.6, -0.46).box(0.12, 0.12, 0.02, WHITE, 0.66, 0.6, -0.46);
  helm(r, 0.45, 0.72, -0.24, l.steer, 0.4, 0.17); r.limb(0.45, 0.7, -0.26, 0.45, 0.6, -0.52, 0.05, ink).push().move(0.8, 0.62, -0.3).rx(-l.gas * 0.5).up(0.04, 0.18, 0.04, GREY).box(0.07, 0.07, 0.07, RED, 0, 0.2, 0).pop();
  // Planks and stripes on the foredeck, cleats, a ring to throw and fenders over the side.
  r.up(1.1, 0.02, 1, WOOD, 0, 0.66, -1.42); for (let i = 0; i < 4; i++) r.up(0.03, 0.025, 1, WHITE, -0.33 + i * 0.22, 0.66, -1.42);
  for (const [x, z] of [[-0.86, -1.1], [0.86, -1.1], [-1, 2.4], [1, 2.4]]) r.up(0.05, 0.05, 0.05, STEEL, x, 0.66, z).up(0.05, 0.04, 0.2, STEEL, x, 0.7, z);
  for (let i = 0; i < 8; i++) r.push().move(-0.62, 0.72, 2.44).ry(0).rx(-0.3).rz(i * Q).box(0.16, 0.08, 0.08, i & 1 ? RED : WHITE, 0, 0.18, 0).pop();
  for (const z of [0.2, 1.6]) r.up(0.12, 0.34, 0.12, BLUE, -1.16, 0.1, z).up(0.02, 0.2, 0.02, WHITE, -1.14, 0.44, z);
  r.push().move(0.9, 0.66, 2.6); flag(r, 0.9, c, l.speed, l.t); r.pop();
}

// ---- Jet ski
function jetski(r: Rig, l: Look, c: string) {
  const { far } = l;
  r.up(0.92, 0.3, 2.1, WHITE, 0, -0.26, 0.4).up(1.04, 0.12, 2.3, c, 0, 0.02, 0.34).up(0.6, 0.12, 2, DARK, 0, -0.36, 0.3);
  // A nose in steps, up out of the water.
  for (const [w, y, h, z, d] of [[0.94, -0.18, 0.34, -0.86, 0.4], [0.72, -0.08, 0.32, -1.16, 0.3], [0.44, 0.04, 0.26, -1.38, 0.22]]) r.up(w, h, d, WHITE, 0, y, z).up(w + 0.05, 0.1, d, c, 0, y + h - 0.12, z);
  // The hood rises to the handlebars, and the saddle runs back from them.
  r.up(0.62, 0.3, 0.9, c, 0, 0.14, -0.66).push().move(0, 0.44, -0.62).rx(0.34).up(0.5, 0.24, 0.74, c, 0, -0.06, 0).up(0.2, 0.26, 0.75, WHITE, 0, -0.06, 0).pop();
  r.up(0.4, 0.44, 1.5, WHITE, 0, 0.12, 0.42).up(0.36, 0.14, 0.64, ink, 0, 0.56, 0.1).up(0.36, 0.2, 0.62, ink, 0, 0.56, 0.74).up(0.42, 0.06, 1.42, c, 0, 0.5, 0.42);
  r.push().move(0, 0.98, -0.4).rx(-0.3).ry(-l.steer * 0.5).up(0.12, 0.2, 0.12, ink, 0, -0.2, 0).box(0.66, 0.05, 0.05, GREY).box(0.16, 0.07, 0.07, ink, -0.3, 0, 0).box(0.16, 0.07, 0.07, ink, 0.3, 0, 0);
  if (!far) r.box(0.2, 0.12, 0.06, DARK, 0, 0.08, -0.04).box(0.12, 0.06, 0.07, TEAL, 0, 0.09, -0.04);
  r.pop();
  if (far > 1) return;
  for (const s of [-1, 1]) {
    r.up(0.16, 0.06, 1.5, '#4a5263', s * 0.4, 0.14, 0.5).box(0.12, 0.12, 0.06, LAMP, s * 0.18, 0.44, -1.02);
    if (!far) { r.limb(s * 0.2, 0.58, -0.72, s * 0.32, 0.72, -0.72, 0.04, ink).push().move(s * 0.36, 0.76, -0.72).ry(s * 0.2).box(0.18, 0.11, 0.05, c).box(0.14, 0.08, 0.055, GLASS).pop(); r.push().move(s * 0.5, -0.02, 0.2); for (let i = 0; i < 3; i++) r.box(0.035, 0.1, 0.34, i & 1 ? c : ink, 0, 0, -0.6 + i * 0.42); r.pop(); }
  }
  r.up(0.8, 0.05, 0.42, '#4a5263', 0, 0.12, 1.34).up(0.3, 0.22, 0.2, DARK, 0, -0.24, 1.52).push().move(0, -0.13, 1.62).ry(l.steer * 0.5).box(0.18, 0.16, 0.16, STEEL).pop();
  // Its jet throws up a tail.
  if (l.gas > 0.1 && !(l.on & AGROUND) && l.speed > 3) for (let i = 0; i < 4; i++) r.box(0.12 + i * 0.05, 0.1 + i * 0.03, 0.2, i & 1 ? WHITE : '#d6faff', Math.sin(l.t * 31 + i * 2) * 0.05 * i, -0.06 + i * 0.13 - (i * i) * 0.02, 1.76 + i * 0.24);
}

// ---- Swan boat
function pedalo(r: Rig, l: Look, c: string, n: number) {
  const { far } = l, go = l.spin * 1.5, bob = Math.sin(go) * 0.05, flap = 0.1 + Math.abs(Math.sin(go * 0.5)) * Math.min(0.35, l.speed * 0.12), shade = c === WHITE ? '#dfe6ee' : '#e8629a';
  for (const s of [-1, 1]) r.up(0.5, 0.46, 2.7, c, s * 0.66, -0.3, 0.05).up(0.36, 0.34, 0.3, c, s * 0.66, -0.2, -1.42).up(0.52, 0.06, 2.72, shade, s * 0.66, -0.02, 0.05);
  r.up(1.3, 0.12, 2.5, shade, 0, -0.06, 0.1).up(1.3, 0.34, 0.36, c, 0, 0.04, -1.06);
  // Wings along the sides that lift as they pedal, and a tail that turns up.
  for (const s of [-1, 1]) {
    r.push().move(s * 0.86, 0.16, 0.1).rz(-s * flap).up(0.12, 0.5, 1.7, c).up(0.13, 0.34, 0.5, c, 0, 0.18, 0.92).up(0.1, 0.2, 0.4, c, 0, 0.4, 1.2);
    if (!far) for (let i = 0; i < 4; i++) r.up(0.15, 0.05, 0.36, shade, 0, 0.1 + (i & 1) * 0.14, -0.6 + i * 0.44);
    r.pop();
  }
  for (let i = 0; i < 3; i++) r.push().move(0, 0.2 + i * 0.2, 1.4 + i * 0.14).rx(-0.5 - i * 0.12).box(0.9 - i * 0.24, 0.12, 0.5, i & 1 ? shade : c).pop();
  // The neck: an S, nodding along.
  const neck = [[0, 0.5, -1.16, 0.44], [0, 0.8, -1.3, 0.38], [0, 1.1, -1.34, 0.32], [0, 1.4, -1.28, 0.3], [0, 1.68, -1.18, 0.3]] as const;
  neck.forEach(([x, y, z, w], i) => r.box(w, 0.36, w, c, x, y, z - bob * i * 0.4));
  r.push().move(0, 1.92, -1.24 - bob * 2).rx(0.08 + bob).box(0.42, 0.38, 0.52, c).box(0.24, 0.16, 0.36, ORANGE, 0, -0.06, -0.4).box(0.18, 0.08, 0.14, ink, 0, 0.04, -0.3);
  for (const s of [-1, 1]) r.box(0.04, 0.13, 0.1, ink, s * 0.21, 0.06, -0.1).box(0.045, 0.04, 0.04, WHITE, s * 0.212, 0.09, -0.12);
  // One in three is royal, and all of them have lashes.
  if (!far) for (const s of [-1, 1]) r.box(0.05, 0.03, 0.14, ink, s * 0.215, 0.14, -0.08);
  if (n % 3 === 0) { r.up(0.34, 0.1, 0.34, yellow, 0, 0.19, 0.04); for (const [x, z] of [[-0.13, -0.09], [0.13, -0.09], [-0.13, 0.17], [0.13, 0.17]]) r.up(0.08, 0.13, 0.08, yellow, x, 0.28, z); if (!far) r.box(0.08, 0.08, 0.03, RED, 0, 0.24, -0.14); }
  else if (!far) r.box(0.3, 0.12, 0.1, n & 1 ? TEAL : RED, 0, 0.24, 0.1).box(0.09, 0.14, 0.12, WHITE, 0, 0.24, 0.1);
  r.pop();
  if (far > 1) return;
  // A bench, pedals that go round and a lever to steer by.
  r.up(1.36, 0.4, 0.44, TEAL, 0, 0.06, 0.38).up(1.4, 0.12, 0.5, cream, 0, 0.44, 0.36).push().move(0, 0.54, 0.64).rx(-0.14).up(1.4, 0.44, 0.1, cream).up(1.42, 0.05, 0.12, TEAL, 0, 0.42, 0).pop();
  for (const x of [-0.38, 0.38]) r.push().move(x, 0.2, -0.36).rx(-go).box(0.26, 0.04, 0.04, STEEL).box(0.04, 0.3, 0.04, STEEL).box(0.12, 0.04, 0.12, RED, -0.12, 0.15, 0).box(0.12, 0.04, 0.12, RED, 0.12, -0.15, 0).pop();
  r.push().move(0, 0.3, 0.02).rz(-l.steer * 0.4).up(0.05, 0.5, 0.05, GREY).box(0.12, 0.09, 0.09, RED, 0, 0.52, 0).pop();
  // The paddle wheel behind.
  r.push().move(0, -0.06, 1.72).rx(-go); for (let i = 0; i < 4; i++) r.rx(Q).box(0.62, 0.62, 0.05, i & 1 ? RED : WHITE); r.pop();
}

// ---- Submarine
/** `glass` draws the bubble, which is see-through. */
function sub(r: Rig, l: Look, c: string, glass: Rig | null) {
  const { far } = l, trim = RED;
  // Fat and round: three boxes across each other, tapering at both ends.
  r.box(2, 0.9, 3, c, 0, -0.42, 0.24).box(1.5, 1.24, 3, c, 0, -0.42, 0.24).box(1.76, 1.08, 2.9, c, 0, -0.42, 0.24);
  r.box(1.6, 0.9, 0.4, c, 0, -0.42, -1.44).box(1.1, 0.62, 0.3, c, 0, -0.42, -1.74).box(1.5, 0.92, 0.36, c, 0, -0.4, 1.9).box(1, 0.66, 0.34, c, 0, -0.38, 2.2);
  r.box(2.04, 0.3, 0.2, trim, 0, -0.42, 1.1).box(1.54, 1.28, 0.2, trim, 0, -0.42, 1.1).box(1.8, 1.12, 0.2, trim, 0, -0.42, 1.1);
  // Fins like a cross, and a propeller in a ring.
  r.box(0.1, 1.5, 0.5, trim, 0, -0.3, 2.2).box(1.9, 0.1, 0.5, trim, 0, -0.38, 2.2);
  r.push().move(0, -0.38, 2.48).rz(l.spin * 2.4); for (let i = 0; i < 2; i++) r.rz(Q * 2).box(0.72, 0.16, 0.06, BRASS); r.box(0.16, 0.16, 0.16, BRASS).pop();
  if (far < 2) for (let i = 0; i < 8; i++) r.push().move(0, -0.38, 2.48).rz(i * Q).box(0.4, 0.06, 0.18, GREY, 0, 0.46, 0).pop();
  // The rim the bubble sits in, and its ribs.
  r.box(1.7, 0.1, 1.9, BRASS, 0, 0.24, -0.45).box(1.56, 0.11, 1.76, DARK, 0, 0.245, -0.45);
  const B = [[0.74, 0.28, 0.72, 0.8], [0.66, 0.8, 0.5, 1.14]] as const;
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (const [x, y, x1, y1] of B) r.limb(s * x, y, -0.45 + e * (x + 0.08), s * x1, y1, -0.45 + e * (x1 + 0.06), 0.05, BRASS);
  for (const s of [-1, 1]) for (const e of [-1, 1]) r.limb(s * 0.5, 1.14, -0.45 + e * 0.56, s * 0.18, 1.28, -0.45 + e * 0.18, 0.05, BRASS);
  r.box(0.4, 0.09, 0.4, BRASS, 0, 1.3, -0.45).box(0.18, 0.08, 0.18, trim, 0, 1.37, -0.45);
  if (glass) glass.box(1.5, 0.62, 1.66, GLASS, 0, 0.58, -0.45).box(1.16, 0.3, 1.3, GLASS, 0, 1.04, -0.45);
  // Two big lamps for the dark.
  for (const s of [-1, 1]) r.box(0.36, 0.36, 0.3, DARK, s * 0.72, 0.02, -1.42).box(0.27, 0.27, 0.32, LAMP, s * 0.72, 0.02, -1.44);
  if (far > 1) return;
  // Round windows down its sides, rivets, pipes and a periscope that looks about.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) r.box(0.05, 0.44, 0.3, BRASS, s * 1.01, -0.36, -0.7 + i * 0.78).box(0.052, 0.3, 0.44, BRASS, s * 1.01, -0.36, -0.7 + i * 0.78).box(0.07, 0.28, 0.28, GLASS, s * 1.01, -0.36, -0.7 + i * 0.78);
  r.push().move(0.3, 0.2, 0.92).ry(Math.sin(l.t * 0.6) * 0.9).up(0.11, 0.98, 0.11, GREY).box(0.17, 0.17, 0.3, GREY, 0, 1.02, -0.08).box(0.12, 0.12, 0.05, BLUE, 0, 1.02, -0.24).pop();
  if (far) return;
  for (const s of [-1, 1]) { r.box(0.09, 0.09, 1.2, GREY, s * 0.62, 0.24, 1.2).box(0.14, 0.2, 0.14, GREY, s * 0.62, 0.2, 0.64); for (let i = 0; i < 6; i++) r.box(0.05, 0.05, 0.05, BRASS, s * 0.78, 0.13, -1 + i * 0.5); }
  r.box(0.7, 0.42, 0.42, DARK, 0, 0.36, -0.98).box(0.12, 0.12, 0.05, TEAL, -0.2, 0.5, -0.76).box(0.12, 0.12, 0.05, yellow, 0, 0.5, -0.76).box(0.12, 0.12, 0.05, RED, 0.2, 0.5, -0.76);
  helm(r, -0.36, 0.3, -0.86, l.steer, 0.3, 0.15);
  r.push().move(-0.5, 0.2, 1.5); flag(r, 0.7, RED, l.speed, l.t); r.pop();
}

// ---- Hot-air balloon
/** The bag from its mouth up: how wide and how high each band of it starts. */
const BANDS = [[0.8, 6.1], [1.5, 6.8], [2.25, 7.8], [2.9, 9], [3.2, 10.3], [3.1, 11.6], [2.6, 12.8], [1.7, 13.8], [0.7, 14.4]] as const;
function balloon(r: Rig, l: Look, c: string) {
  const { far } = l, S = SPEC.balloon.wide, burn = !!(l.on & BOOST), sway = Math.sin(l.t * 0.8) * 0.012, twin = c === RED ? yellow : c === BLUE ? ORANGE : PINK, all = far > 1 ? 8 : 12;
  // A wicker basket, woven in two browns, with a leather rim and bags of sand.
  for (const s of [-1, 1]) {
    const rows = far ? 1 : 5;
    for (let i = 0; i < rows; i++) { const h = 1 / rows, b = i & 1 ? '#a97a45' : '#c4955a'; r.up(S * 2, h, 0.09, b, 0, 0.06 + i * h, s * (S - 0.04)).up(0.09, h, S * 2 - 0.16, b, s * (S - 0.04), 0.06 + i * h, 0); }
    r.up(S * 2 + 0.06, 0.12, 0.17, '#7a4526', 0, 1.04, s * (S - 0.04)).up(0.17, 0.12, S * 2 - 0.1, '#7a4526', s * (S - 0.04), 1.04, 0);
    for (const e of [-1, 1]) {
      r.up(0.13, 1.14, 0.13, '#7a4526', s * (S - 0.03), 0, e * (S - 0.03));
      if (far < 2) r.limb(s * (S - 0.08), 1.1, e * (S - 0.08), s * 0.6, 2.5, e * 0.6, 0.06, '#7a4526');
      r.limb(s * 0.6, 2.5, e * 0.6, s * BANDS[0][0] * 0.95, BANDS[0][1] + 0.1, e * BANDS[0][0] * 0.95, far > 1 ? 0.06 : 0.035, ink);
      if (!far) r.up(0.2, 0.34, 0.2, '#e0cf9f', s * (S + 0.08), 0.42, e * 0.42).up(0.1, 0.08, 0.1, '#b89a60', s * (S + 0.08), 0.76, e * 0.42).up(0.03, 0.3, 0.03, cream, s * (S + 0.08), 0.8, e * 0.42);
    }
  }
  r.up(S * 2 - 0.1, 0.07, S * 2 - 0.1, '#8a5a33', 0, 0.02, 0);
  // The burner on its frame, and its flame.
  for (const s of [-1, 1]) r.box(1.28, 0.06, 0.06, STEEL, 0, 2.5, s * 0.6).box(0.06, 0.06, 1.28, STEEL, s * 0.6, 2.5, 0).box(0.26, 0.24, 0.26, GREY, s * 0.2, 2.6, 0).box(0.2, 0.05, 0.2, ink, s * 0.2, 2.74, 0);
  r.box(1.2, 0.05, 0.05, STEEL, 0, 2.5, 0);
  if (burn) for (const s of [-1, 1]) { const f = 0.85 + Math.sin(l.t * 47 + s) * 0.2; r.up(0.3, 1.5 * f, 0.3, ORANGE, s * 0.2, 2.76, 0).up(0.2, 2 * f, 0.2, yellow, s * 0.2, 2.76, 0).up(0.1, 1.1 * f, 0.1, WHITE, s * 0.2, 2.76, 0); }
  else if (!far && l.manned) for (const s of [-1, 1]) r.up(0.07, 0.12, 0.07, BLUE, s * 0.2, 2.76, 0);
  // The bag: bands of panels round and round, each leaning in to the next, in stripes with a zigzag about its middle.
  r.push().move(0, BANDS[0][1], 0).rz(sway).rx(sway * 0.7).move(0, -BANDS[0][1], 0);
  for (let i = 0; i < BANDS.length - 1; i++) {
    // Where it draws in fast, in thinner rows, so that their corners don't stick out.
    const [a0, y0] = BANDS[i], [b0, y1] = BANDS[i + 1], rows = far > 1 ? 1 : Math.max(1, Math.round(Math.abs(b0 - a0) / (far ? 0.5 : 0.2))), lean = Math.atan2(b0 - a0, y1 - y0), tall = Math.hypot(y1 - y0, b0 - a0) / rows;
    for (let u = 0; u < rows; u++) {
      const a = a0 + (b0 - a0) * u / rows, b = a0 + (b0 - a0) * (u + 1) / rows, y = y0 + (y1 - y0) * (u + 0.5) / rows, wide = 2 * Math.max(a, b) * Math.tan(Math.PI / all) + 0.03;
      for (let j = 0; j < all; j++) {
        const band = i === 3 || i === 4, col = band ? (j + i & 1 ? WHITE : twin) : j & 1 ? WHITE : c;
        r.push().ry(j * Math.PI * 2 / all).move(0, y, -(a + b) / 2).rx(-lean).box(wide, tall + 0.04, 0.1, burn && i < 3 ? warm(col) : col).pop();
      }
    }
  }
  r.up(1.5, 0.12, 1.5, twin, 0, 14.38, 0).up(0.5, 0.2, 0.5, c, 0, 14.46, 0).pop();
}
/** Lit from within. */
const warm = (c: string) => c === WHITE ? '#ffe9a8' : c === RED ? '#ff7a48' : c === BLUE ? '#6aa0ea' : c;

/** Draws one about the rig, and what of it is see-through with `glass`, if there is room for that. */
export function craft(r: Rig, kind: Craft, l: Look, glass: Rig | null = null) {
  const c = colourOf(kind, l.n);
  if (kind === 'cart') cart(r, l, c); else if (kind === 'buggy') buggy(r, l, c); else if (kind === 'speedboat') speedboat(r, l, c); else if (kind === 'jetski') jetski(r, l, c);
  else if (kind === 'pedalo') pedalo(r, l, c, l.n); else if (kind === 'sub') sub(r, l, c, glass); else balloon(r, l, c);
}
/** Where whoever drives has their hands, from the middle of their hips, or null for on their gun. */
export function handsOn(kind: Craft, steer: number): readonly [readonly [number, number, number], readonly [number, number, number]] | null {
  const by = (x: number, y: number, z: number, turn = 0.1) => [[-x, y + steer * turn, z], [x, y - steer * turn, z]] as const;
  return kind === 'cart' ? by(0.17, 0.2, -0.42) : kind === 'buggy' ? by(0.15, 0.34, -0.42) : kind === 'speedboat' ? by(0.17, 0.2, -0.44) : kind === 'jetski' ? [[-0.3, 0.24, -0.46 - steer * 0.14], [0.3, 0.24, -0.46 + steer * 0.14]] : kind === 'pedalo' ? [[-0.4, 0.3, -0.1], [0.32, 0.3, -0.26]] : kind === 'sub' ? by(0.15, 0.3, -0.42) : null;
}
