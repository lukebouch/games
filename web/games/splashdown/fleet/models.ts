// What there is to drive, out of a few big round shapes: carts, buggies, boats and a submarine. Each is drawn about its middle on the ground or the waterline, looking along -z.
import type { Rig } from '../../../kit/three/rig.ts';
import { STEEL } from '../../paintball/guns.ts';
import { C } from '../../paintball/look.ts';
import { WHEELS } from './craft.ts';
import { axle, hoop, snout, tube } from '../round.ts';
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
  cart: ['#5fc36b', RED, BLUE, yellow], buggy: [ORANGE, TEAL, RED, '#8f5be8'], jetski: [yellow, PINK, TEAL, RED], speedboat: [RED, BLUE, TEAL, ORANGE], sub: ['#ffc21f'], pedalo: [WHITE, PINK, WHITE],
};
export const colourOf = (k: Craft, n: number) => COLOURS[k][n % COLOURS[k].length];

/** A fat tyre with its hub, turning. */
function wheel(r: Rig, x: number, y: number, z: number, big: number, wide: number, steer: number, spin: number, hub: string, far: number) {
  r.push().move(x, y, z).ry(-steer).rx(-spin); axle(r, big * 2, wide, TYRE, 0, 0, 0, 0.6);
  if (far < 2) axle(r, big * 1.1, wide + 0.04, hub);
  if (!far) { r.box(wide + 0.07, big * 0.2, big * 0.9, ink).rx(Q * 2).box(wide + 0.07, big * 0.2, big * 0.9, ink); axle(r, big * 0.42, wide + 0.09, hub, 0, 0, 0, 0.6); }
  r.pop();
}
/** A steering wheel, its middle at the rig, tipped back by `tip`. */
function helm(r: Rig, x: number, y: number, z: number, turn: number, tip = 0.6, big = 0.17) {
  r.push().move(x, y, z).rx(tip).rz(-turn * 1.9); hoop(r, big * 2, 0.045, ink, 8); r.box(big * 2, 0.05, 0.03, ink); tube(r, 0.1, 0.05, RED).pop();
}
/** A pennant on a stick at the rig, blown back by how fast it goes. */
function flag(r: Rig, tall: number, c: string, speed: number, t: number, c2 = WHITE) {
  const bend = Math.min(0.5, speed * 0.025);
  r.push().rx(bend * 0.5).can(0.035, tall, 0.035, c2, 0, tall / 2, 0).move(0, tall - 0.14, 0);
  for (let i = 0; i < 3; i++) r.ry(Math.sin(t * 9 - i * 1.3) * (0.25 + bend * 0.3)).box(0.025, 0.26 - i * 0.07, 0.15, c, 0, 0, 0.075).move(0, 0, 0.13);
  r.pop();
}
/** A bench or a seat with a back, both as fat as cushions: the top of its seat at y, its back leaning on z + `back`. */
function seat(r: Rig, w: number, c: string, x: number, y: number, z: number, back: number, tall: number, deep = 0.5) {
  r.soft(w, 0.17, deep, c, x, y - 0.085, z, 0.9).push().move(x, y, z + back).rx(-0.12).soft(w, tall, 0.14, c, 0, tall / 2, 0, 0.9).pop();
}

// ---- Golf cart
function cart(r: Rig, l: Look, c: string) {
  const { far } = l, [track, front, back] = WHEELS.cart!, big = 0.27, brake = l.gas < -0.1 && l.speed > 0.3, horn = l.on & HORN ? 1 + Math.sin(l.t * 40) * 0.12 : 1;
  [[-track, front], [track, front], [-track, back], [track, back]].forEach(([x, f], i) => wheel(r, x, big + l.drop[i], -f, big, 0.2, i < 2 ? l.steer * 0.5 : 0, l.spin / big, WHITE, far));
  // The body: a flat floor, a nose as round as a loaf and a back end to match.
  r.up(1.12, 0.12, 1.7, DARK, 0, 0.24, -0.2).soft(1.2, 0.66, 0.62, c, 0, 0.61, -1.08, 0.85, 0.86).soft(1.24, 0.46, 1.06, c, 0, 0.47, 0.76, 0.6, 0.94).soft(1.1, 0.14, 0.3, DARK, 0, 0.9, -0.88, 0.9);
  // The roof, with a stripe down it and a fringe that swings.
  r.soft(1.46, 0.13, 2.32, c, 0, 2.08, 0.05, 0.9).soft(0.62, 0.05, 2.1, WHITE, 0, 2.14, 0.05, 0.9);
  for (const s of [-1, 1]) r.limb(s * 0.56, 0.8, -1.02, s * 0.6, 2.04, -0.74, 0.06, WHITE).limb(s * 0.58, 0.62, 1.12, s * 0.62, 2.04, 0.98, 0.06, WHITE);
  if (far > 1) { r.soft(1.1, 0.5, 0.2, cream, 0, 1, 0.4, 0.8); return; }
  r.soft(1.26, 0.12, 0.14, DARK, 0, 0.34, -1.36, 1).soft(1.26, 0.12, 0.14, DARK, 0, 0.34, 1.33, 1);
  for (const s of [-1, 1]) {
    tube(r, 0.21, 0.1, ink, s * 0.38, 0.62, -1.36); tube(r, 0.16, 0.12, LAMP, s * 0.38, 0.62, -1.37); r.soft(0.16, 0.1, 0.06, brake ? STOP : '#b8342a', s * 0.44, 0.52, 1.28, 0.9);
    // Arches over its wheels.
    r.soft(0.17, 0.13, 0.66, c, s * 0.62, 0.6, -front, 1).soft(0.17, 0.13, 0.66, c, s * 0.62, 0.6, -back, 1);
  }
  seat(r, 1.12, cream, 0, 0.8, 0.06, 0.3, 0.44); seat(r, 1.12, cream, 0, 0.8, 0.86, 0.3, 0.44);
  const n = far ? 4 : 8, blow = Math.min(0.7, l.speed * 0.05), ends = far ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n - 0.5, w = 2.24 / n, f = i & 1 ? c : WHITE, wave = Math.sin(l.t * 7 + i * 1.7) * 0.05 * (1 + l.speed * 0.2);
    for (const s of [-1, 1]) r.push().move(s * 0.71, 2.06, 0.05 + k * 2.24).rz(s * (0.08 + wave)).soft(0.03, 0.18, w, f, 0, -0.07, 0, 0.9).pop();
    if (i < ends) { const x = ((i + 0.5) / ends - 0.5) * 1.4, v = 1.4 / ends; r.push().move(x, 2.06, 1.18).rx(-blow - wave).soft(v, 0.18, 0.03, f, 0, -0.07, 0, 0.9).pop().push().move(x, 2.06, -1.08).rx(-blow * 0.4 + wave).soft(v, 0.18, 0.03, f, 0, -0.07, 0, 0.9).pop(); }
  }
  helm(r, -0.33, 1.03, -0.44, l.steer); r.limb(-0.33, 1, -0.46, -0.33, 0.78, -0.86, 0.06, ink);
  if (far) return;
  // On the dash a cup of something, and a brass horn by the wheel.
  r.can(0.12, 0.17, 0.12, WHITE, 0.36, 1, -0.86, 1.2).can(0.125, 0.06, 0.125, RED, 0.36, 1, -0.86);
  r.push().move(-0.62, 1.04, -0.86).scale(horn); tube(r, 0.24, 0.3, BRASS, 0, 0, -0.08, 0.4).ball(0.15, 0.15, 0.15, ink, 0, 0, 0.13).pop();
  // Two bags of clubs strapped on behind.
  for (const [x, b, d] of [[-0.3, yellow, 0], [0.3, TEAL, 1]] as const) {
    r.push().move(x, 0.62, 1.32).rx(0.1).can(0.3, 0.64, 0.3, b, 0, 0.32, 0, 1.1).can(0.36, 0.08, 0.36, WHITE, 0, 0.6, 0).can(0.33, 0.08, 0.33, ink, 0, 0.18, 0);
    for (let i = 0; i < 3; i++) { const px = (i - 1) * 0.09, pz = (i & 1 ? 1 : -1) * 0.05, h = 0.26 + (i * 7 + d * 3) % 4 * 0.05; r.can(0.03, h, 0.03, GREY, px, 0.62 + h / 2, pz).ball(0.09, 0.09, 0.16, i === d ? WOOD : STEEL, px, 0.64 + h, pz - 0.03); }
    r.pop();
  }
  r.push().move(0.64, 2.05, 1.12); flag(r, 0.7, c, l.speed, l.t); r.pop();
}

// ---- Dune buggy
function buggy(r: Rig, l: Look, c: string) {
  const { far } = l, [track, front, back] = WHEELS.buggy!, boost = !!(l.on & BOOST), shake = l.manned ? Math.sin(l.t * 60) * 0.004 : 0, TUBE = 0.09;
  [[-track, front, 0.36, 0.28], [track, front, 0.36, 0.28], [-track, back, 0.43, 0.4], [track, back, 0.43, 0.4]].forEach(([x, f, big, wide], i) => {
    const y = big + l.drop[i], s = Math.sign(x);
    wheel(r, x, y, -f, big, wide, i < 2 ? l.steer * 0.55 : 0, l.spin / big, yellow, far);
    // Knobbles on its tyres, and the arms and springs that hold them.
    if (!far) {
      r.push().move(x, y, -f).ry(i < 2 ? -l.steer * 0.55 : 0).rx(-l.spin / big);
      for (let j = 0; j < 8; j++) r.rx(Q).box(wide * 0.94, 0.08, 0.13, TYRE, 0, big * 0.98, 0);
      r.pop();
      r.limb(s * 0.4, 0.46, -f, x - s * wide * 0.5, y, -f, 0.08, STEEL).limb(s * 0.46, 0.86, -f, x - s * wide * 0.62, y + 0.05, -f, 0.11, WHITE);
    }
  });
  r.push().move(0, shake, 0);
  // A tub, a nose that drops away and pods down the sides.
  r.soft(1.06, 0.4, 2, c, 0, 0.52, 0.12, 0.8); snout(r, 0.96, 0.4, 1.1, c, 0, 0.56, -1.16, 0.55, 0.9); r.up(1, 0.1, 1.96, DARK, 0, 0.29, 0.12);
  for (const s of [-1, 1]) {
    r.pill(0.24, 0.34, 1.05, c, s * 0.58, 0.57, 0.06);
    r.limb(s * 0.52, 0.66, -0.62, s * 0.47, 1.84, -0.16, TUBE, WHITE).limb(s * 0.47, 1.84, -0.16, s * 0.47, 1.88, 0.66, TUBE, WHITE).limb(s * 0.47, 1.88, 0.66, s * 0.56, 0.7, 1.24, TUBE, WHITE);
    if (far < 2) {
      // Mudguards, front lamps, back lamps.
      r.push().move(s * track, 0.82, -front).rx(-0.12).soft(0.34, 0.09, 0.6, c, 0, 0, 0, 1).pop().push().move(s * track, 0.98, -back).rx(0.1).soft(0.46, 0.09, 0.7, c, 0, 0, 0, 1).pop();
      tube(r, 0.24, 0.16, ink, s * 0.27, 0.76, -1.38); tube(r, 0.18, 0.18, LAMP, s * 0.27, 0.76, -1.39); r.soft(0.14, 0.1, 0.06, l.gas < -0.1 ? STOP : '#b8342a', s * 0.42, 0.74, 1.42, 1);
      // Seats like buckets.
      seat(r, 0.46, ink, s * 0.36, 0.68, 0.24, 0.26, 0.74, 0.48); if (!far) r.push().move(s * 0.36, 0.68, 0.5).rx(-0.12).pill(0.12, 0.7, 0.17, WHITE, 0, 0.34, 0).pop();
    }
  }
  r.soft(1.02, 0.09, 0.86, c, 0, 1.9, 0.25, 1);
  // Its engine is out in the open at the back, with pipes that spit.
  r.soft(0.64, 0.42, 0.58, DARK, 0, 0.86, 1.1, 0.6).can(0.34, 0.2, 0.34, WHITE, 0, 1.16, 1.08, 0.8);
  if (far > 1) { r.pop(); return; }
  for (const s of [-1, 1]) {
    r.limb(s * 0.24, 0.84, 1.36, s * 0.3, 0.98, 1.56, 0.12, GREY).limb(s * 0.3, 0.98, 1.56, s * 0.34, 1.34, 1.62, 0.13, GREY);
    if (boost) { const f = 0.8 + Math.sin(l.t * 70 + s) * 0.3; r.push().move(s * 0.34, 1.38, 1.64).rx(0.5).can(0.2, 0.36 * f, 0.2, ORANGE, 0, 0.18 * f, 0, 0, 0.5).can(0.11, 0.5 * f, 0.11, yellow, 0, 0.25 * f, 0, 0, 0.5).pop(); }
  }
  helm(r, -0.36, 1, -0.24, l.steer, 0.5, 0.15);
  // A row of lamps on the roof, a bar on the nose, stripes and its number.
  for (let i = 0; i < 4; i++) { const x = -0.36 + i * 0.24; tube(r, 0.2, 0.12, ink, x, 2.02, -0.13); tube(r, 0.14, 0.14, LAMP, x, 2.02, -0.14); }
  if (far) { r.pop(); return; }
  r.limb(-0.3, 0.44, -1.7, 0.3, 0.44, -1.7, 0.08, WHITE).limb(-0.3, 0.44, -1.7, -0.26, 0.74, -1.62, 0.08, WHITE).limb(0.3, 0.44, -1.7, 0.26, 0.74, -1.62, 0.08, WHITE).limb(-0.26, 0.74, -1.62, 0.26, 0.74, -1.62, 0.08, WHITE);
  r.push().move(0, 0.77, -1.06).rx(-0.09).box(0.2, 0.02, 0.8, WHITE).pop();
  for (const s of [-1, 1]) axle(r, 0.3, 0.02, WHITE, s * 0.7, 0.58, 0.06).box(0.03, 0.05, 0.14, ink, s * 0.7, 0.65, 0.06).box(0.03, 0.17, 0.05, ink, s * 0.7, 0.56, 0.06 - s * 0.05);
  r.push().move(0, 1.12, 1.4).rx(0.2); wheel(r, 0, 0, 0, 0.3, 0.2, Math.PI / 2, 0.3, yellow, 1); r.pop();
  r.limb(-0.36, 0.98, -0.26, -0.36, 0.72, -0.6, 0.06, ink).soft(0.94, 0.16, 0.16, ink, 0, 0.75, -0.62, 1);
  r.push().move(0.5, 0.7, 1.2); flag(r, 2.1, ORANGE, l.speed, l.t, yellow); r.pop();
  r.pop();
}

// ---- Speedboat
function speedboat(r: Rig, l: Look, c: string) {
  const { far } = l;
  // The bottom, then the sides of the cockpit with a floor between them, and a bow that comes to a point as it comes up.
  r.soft(1.9, 0.5, 3.7, c, 0, -0.27, 0.86, 0.8, 1).up(1.96, 0.1, 3.4, WOOD, 0, -0.06, 0.95);
  for (const s of [-1, 1]) { r.soft(0.2, 0.7, 3.66, WHITE, s * 1, 0.31, 0.92, 0.7).soft(0.05, 0.2, 3.5, c, s * 1.09, 0.3, 0.94, 0.8); if (!far) r.pill(0.22, 0.08, 3.6, WOOD, s * 1, 0.66, 0.94); }
  r.soft(2.2, 0.72, 0.24, WHITE, 0, 0.3, 2.64, 0.7).soft(2.1, 0.2, 0.05, c, 0, 0.3, 2.75, 0.8);
  r.push().move(0, 0.3, -1.76).rx(0.05); snout(r, 2.2, 0.74, 2.1, WHITE, 0, 0, 0, 0.24, 0.5); snout(r, 2.23, 0.2, 2.12, c, 0, 0, 0, 0.24, 0.5); snout(r, 1.8, 0.5, 1.9, c, 0, -0.42, 0.12, 0.2, 0.6); r.pop();
  // An outboard that turns with the wheel, its propeller going round.
  r.push().move(0, 0, 2.76).ry(l.steer * 0.45).soft(0.58, 0.66, 0.6, c, 0, 0.84, 0.2, 0.8, 0.84).up(0.24, 1, 0.24, DARK, 0, -0.42, 0.18).soft(0.32, 0.08, 0.56, DARK, 0, -0.32, 0.24, 1);
  if (!far) { r.soft(0.61, 0.1, 0.63, WHITE, 0, 0.74, 0.2, 0.9).push().move(0, -0.52, 0.46).rz(l.spin * 3).pill(0.44, 0.13, 0.06, BRASS).pill(0.13, 0.44, 0.06, BRASS).pop(); r.pill(0.18, 0.18, 0.44, DARK, 0, -0.52, 0.24); }
  r.pop();
  // Four seats facing forward.
  for (const x of [-0.45, 0.45]) for (const z of [0.3, 1.5]) {
    if (far > 1) { r.soft(0.6, 0.9, 0.24, cream, x, 0.5, z + 0.24, 0.8); continue; }
    r.can(0.3, 0.4, 0.3, DARK, x, 0.2, z); seat(r, 0.62, cream, x, 0.51, z, 0.27, 0.56, 0.54); if (!far) r.push().move(x, 0.5, z + 0.27).rx(-0.12).pill(0.14, 0.52, 0.17, c, 0, 0.29, 0).pop();
  }
  // The windscreen, only as high as leaves whoever drives in sight.
  r.push().move(0, 0.64, -0.62).rx(0.62).soft(1.9, 0.44, 0.06, GLASS, 0, 0.21, 0, 0.9).pill(1.98, 0.07, 0.09, WHITE, 0, 0.42, 0).pop();
  for (const s of [-1, 1]) r.push().move(s * 0.98, 0.64, -0.4).ry(s * 0.1).up(0.06, 0.26, 0.6, GLASS).pop();
  if (far > 1) return;
  // An arch over the back with a lamp, and a rail round the bow.
  for (const s of [-1, 1]) r.limb(s * 1, 0.62, 2.3, s * 0.86, 1.62, 1.98, 0.13, c).limb(s * 0.98, 0.64, -0.86, s * 0.8, 0.96, -1.4, 0.055, GREY).limb(s * 0.8, 0.96, -1.4, s * 0.3, 0.98, -2.5, 0.055, GREY).limb(s * 0.3, 0.98, -2.5, 0, 0.98, -2.6, 0.055, GREY).limb(s * 0.62, 0.62, -1.8, s * 0.62, 0.97, -1.8, 0.05, GREY);
  r.pill(1.84, 0.15, 0.17, c, 0, 1.64, 1.96);
  if (far) return;
  for (const s of [-1, 1]) { tube(r, 0.3, 0.24, ink, s * 0.5, 1.46, 1.96); tube(r, 0.2, 0.26, GREY, s * 0.5, 1.46, 1.96); }
  r.soft(0.32, 0.15, 0.15, LAMP, 0, 1.76, 1.94, 1).soft(1.9, 0.28, 0.34, DARK, 0, 0.54, -0.6, 0.7); for (const x of [0.24, 0.66]) tube(r, 0.15, 0.04, WHITE, x, 0.58, -0.43);
  helm(r, 0.45, 0.72, -0.24, l.steer, 0.4, 0.17); r.limb(0.45, 0.7, -0.26, 0.45, 0.6, -0.52, 0.06, ink).push().move(0.8, 0.62, -0.3).rx(-l.gas * 0.5).up(0.05, 0.18, 0.05, GREY).ball(0.11, 0.11, 0.11, RED, 0, 0.2, 0).pop();
  // Planks on the foredeck, cleats, a ring to throw and fenders over the side.
  r.push().move(0, 0.68, -1.72).rx(0.05); snout(r, 1.3, 0.06, 1.5, WOOD, 0, 0, 0, 0.3, 0.6); r.pop();
  for (const [x, z] of [[-1, 2.4], [1, 2.4]]) r.pill(0.07, 0.07, 0.26, STEEL, x, 0.73, z);
  r.push().move(-0.62, 0.74, 2.44).rx(-0.3); hoop(r, 0.36, 0.11, RED, 8, WHITE); r.pop();
  for (const z of [0.2, 1.6]) r.pill(0.16, 0.42, 0.16, BLUE, -1.18, 0.28, z).limb(-1.17, 0.48, z, -1.02, 0.66, z, 0.03, WHITE);
  r.push().move(0.9, 0.66, 2.6); flag(r, 0.9, c, l.speed, l.t); r.pop();
}

// ---- Jet ski
function jetski(r: Rig, l: Look, c: string) {
  const { far } = l;
  // A hull whose nose comes up out of the water, and a coloured deck on it.
  r.soft(0.98, 0.4, 2.2, WHITE, 0, -0.1, 0.46, 0.8, 1.04).push().move(0, -0.02, -1).rx(0.16); snout(r, 1, 0.44, 1.1, WHITE, 0, 0, 0, 0.3, 0.8); snout(r, 0.94, 0.24, 1.06, c, 0, 0.16, 0.06, 0.3, 0.9); r.pop().soft(1.06, 0.14, 2.24, c, 0, 0.07, 0.42, 0.9);
  // The hood rises to the handlebars, and the saddle runs back from them.
  r.push().move(0, 0.38, -0.6).rx(0.34).soft(0.6, 0.42, 1, c, 0, 0, 0, 0.95, 0.72).soft(0.2, 0.1, 0.8, WHITE, 0, 0.18, 0, 1).pop();
  r.soft(0.42, 0.5, 1.5, WHITE, 0, 0.32, 0.42, 0.7, 0.86).soft(0.4, 0.2, 0.7, ink, 0, 0.62, 0.1, 1).soft(0.4, 0.28, 0.72, ink, 0, 0.63, 0.74, 1);
  r.push().move(0, 0.98, -0.4).rx(-0.3).ry(-l.steer * 0.5).up(0.13, 0.22, 0.13, ink, 0, -0.2, 0).pill(0.66, 0.07, 0.07, GREY).pill(0.18, 0.1, 0.1, ink, -0.3, 0, 0).pill(0.18, 0.1, 0.1, ink, 0.3, 0, 0);
  if (!far) r.soft(0.24, 0.15, 0.09, DARK, 0, 0.09, -0.04, 0.9).box(0.15, 0.07, 0.1, TEAL, 0, 0.1, -0.04);
  r.pop();
  if (far > 1) return;
  for (const s of [-1, 1]) {
    r.soft(0.2, 0.08, 1.5, DARK, s * 0.4, 0.15, 0.5, 0.9); tube(r, 0.16, 0.1, LAMP, s * 0.19, 0.32, -1.02);
    if (!far) { r.limb(s * 0.2, 0.54, -0.72, s * 0.34, 0.74, -0.72, 0.05, ink).push().move(s * 0.38, 0.78, -0.72).ry(s * 0.2).ball(0.22, 0.14, 0.12, c).pop(); r.push().move(s * 0.5, -0.08, 0.2).pill(0.04, 0.12, 1, c).pop(); }
  }
  r.soft(0.8, 0.08, 0.42, DARK, 0, 0.13, 1.34, 0.9).push().move(0, -0.13, 1.56).ry(l.steer * 0.5); tube(r, 0.26, 0.24, DARK).pop();
  // Its jet throws up a tail.
  if (l.gas > 0.1 && !(l.on & AGROUND) && l.speed > 3) for (let i = 0; i < 4; i++) { const q = 0.17 + i * 0.07; r.ball(q, q, q * 1.5, WHITE, Math.sin(l.t * 31 + i * 2) * 0.05 * i, -0.06 + i * 0.13 - (i * i) * 0.02, 1.76 + i * 0.24); }
}

// ---- Swan boat
function pedalo(r: Rig, l: Look, c: string, n: number) {
  const { far } = l, go = l.spin * 1.5, bob = Math.sin(go) * 0.05, flap = 0.1 + Math.abs(Math.sin(go * 0.5)) * Math.min(0.35, l.speed * 0.12), shade = c === WHITE ? '#cdd3da' : '#c9508a';
  for (const s of [-1, 1]) r.pill(0.52, 0.52, 3, c, s * 0.66, -0.07, -0.04);
  r.soft(1.36, 0.14, 2.6, shade, 0, 0.02, 0.1, 0.8).soft(1.44, 0.44, 0.6, c, 0, 0.18, -1.08, 1);
  // Wings along the sides that lift as they pedal, and a tail that turns up.
  for (const s of [-1, 1]) {
    r.push().move(s * 0.86, 0.16, 0.1).rz(-s * flap).soft(0.2, 0.62, 1.9, c, 0, 0.28, 0, 1).push().move(0, 0.44, 0.94).rx(-0.5).soft(0.17, 0.4, 0.9, c, 0, 0, 0, 1).pop();
    if (!far) for (let i = 0; i < 3; i++) r.pill(0.06, 0.09, 0.6 + i * 0.12, shade, s * 0.09, 0.08 + i * 0.15, 0.1 + i * 0.2);
    r.pop();
  }
  r.push().move(0, 0.36, 1.5).rx(-0.7).soft(0.94, 0.26, 0.86, c, 0, 0, 0, 1).soft(0.56, 0.22, 0.8, c, 0, 0.12, 0.24, 1).pop();
  // The neck: an S, nodding along.
  const neck = [[0.3, -1.06, 0.5], [0.7, -1.3, 0.42], [1.14, -1.36, 0.35], [1.54, -1.26, 0.32], [1.9, -1.2, 0.32]] as const;
  neck.slice(1).forEach(([y, z, w], i) => { const [y0, z0] = neck[i]; r.limb(0, y0, z0 - bob * i * 0.4, 0, y, z - bob * (i + 1) * 0.4, w, c); });
  r.push().move(0, 1.94, -1.24 - bob * 2).rx(0.08 + bob).ball(0.48, 0.46, 0.62, c); snout(r, 0.27, 0.2, 0.46, ORANGE, 0, -0.06, -0.42, 0.6, 1); r.soft(0.24, 0.16, 0.16, ink, 0, 0.03, -0.27, 1);
  for (const s of [-1, 1]) { r.ball(0.06, 0.14, 0.12, ink, s * 0.21, 0.07, -0.1); if (!far) r.ball(0.04, 0.05, 0.05, WHITE, s * 0.235, 0.1, -0.12); }
  // One in three is royal.
  if (n % 3 === 0) { r.can(0.32, 0.12, 0.32, yellow, 0, 0.26, 0.04, 1.15); for (const [x, z] of [[-0.13, -0.09], [0.13, -0.09], [-0.13, 0.17], [0.13, 0.17]]) r.can(0.12, 0.17, 0.12, yellow, x, 0.37, z, 0, 0.3); }
  else if (!far) r.ball(0.2, 0.15, 0.13, n & 1 ? TEAL : RED, -0.1, 0.25, 0.1).ball(0.2, 0.15, 0.13, n & 1 ? TEAL : RED, 0.1, 0.25, 0.1).ball(0.09, 0.1, 0.12, WHITE, 0, 0.25, 0.08);
  r.pop();
  if (far > 1) return;
  // A bench, pedals that go round and a lever to steer by.
  r.up(1.36, 0.36, 0.44, TEAL, 0, 0.06, 0.38); seat(r, 1.4, cream, 0, 0.56, 0.36, 0.28, 0.46);
  for (const x of [-0.38, 0.38]) r.push().move(x, 0.2, -0.36).rx(-go).pill(0.3, 0.06, 0.06, STEEL).box(0.05, 0.3, 0.05, STEEL).soft(0.14, 0.06, 0.14, RED, -0.12, 0.15, 0, 0.8).soft(0.14, 0.06, 0.14, RED, 0.12, -0.15, 0, 0.8).pop();
  r.push().move(0, 0.3, 0.02).rz(-l.steer * 0.4).up(0.06, 0.5, 0.06, GREY).ball(0.15, 0.13, 0.13, RED, 0, 0.52, 0).pop();
  // The paddle wheel behind.
  r.push().move(0, -0.06, 1.72).rx(-go); for (let i = 0; i < 4; i++) r.rx(Q).soft(0.62, 0.66, 0.07, i & 1 ? RED : WHITE, 0, 0, 0, 0.8); r.pop();
}

// ---- Submarine
/** `glass` draws the bubble, which is see-through. */
function sub(r: Rig, l: Look, c: string, glass: Rig | null) {
  const { far } = l, trim = RED;
  // Fat and round, narrowing at both ends.
  tube(r, 2.02, 3.5, c, 0, -0.42, 0.1, 1, 0.75, 1.4); r.push().move(0, -0.4, 1.9).rx(Math.PI / 2).can(1.7, 1.2, 1.15, c, 0, 0, 0, 0.45, 0.5).pop();
  tube(r, 2.07, 0.24, trim, 0, -0.42, 1.1, 1, 0.3, 1.45);
  // Fins like a cross, and a propeller in a ring.
  r.soft(0.14, 1.5, 0.56, trim, 0, -0.3, 2.16, 0.9).soft(1.9, 0.14, 0.56, trim, 0, -0.38, 2.16, 0.9);
  r.push().move(0, -0.38, 2.48).rz(l.spin * 2.4); for (let i = 0; i < 2; i++) r.rz(Q * 2).pill(0.74, 0.2, 0.08, BRASS); r.ball(0.22, 0.22, 0.26, BRASS).pop();
  if (far < 2) { r.push().move(0, -0.38, 2.48); hoop(r, 0.94, 0.1, GREY, 10, GREY, 0.2); r.pop(); }
  // The rim the bubble sits in, and its ribs.
  r.can(1.74, 0.14, 1.94, BRASS, 0, 0.24, -0.45).can(1.54, 0.15, 1.74, DARK, 0, 0.245, -0.45);
  const B = [[0.8, 0.28, 0.74, 0.74], [0.74, 0.74, 0.5, 1.1], [0.5, 1.1, 0.12, 1.28]] as const;
  for (const s of [-1, 1]) for (const [x, y, x1, y1] of B) r.limb(s * x, y, -0.45, s * x1, y1, -0.45, 0.07, BRASS).limb(0, y, -0.45 + s * x * 1.1, 0, y1, -0.45 + s * x1 * 1.1, 0.07, BRASS);
  r.can(0.4, 0.12, 0.4, trim, 0, 1.32, -0.45, 0.7);
  if (glass) glass.ball(1.62, 2.1, 1.8, GLASS, 0, 0.28, -0.45);
  // Two big lamps for the dark.
  for (const s of [-1, 1]) { tube(r, 0.4, 0.36, DARK, s * 0.72, 0.02, -1.36, 1.2); tube(r, 0.34, 0.38, LAMP, s * 0.72, 0.02, -1.38, 1.1); }
  if (far > 1) return;
  // Round windows down its sides, pipes and a periscope that looks about.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { axle(r, 0.46, 0.1, BRASS, s * 0.99, -0.36, -0.7 + i * 0.72); axle(r, 0.3, 0.13, GLASS, s * 0.99, -0.36, -0.7 + i * 0.72); }
  r.push().move(0.3, 0.2, 0.92).ry(Math.sin(l.t * 0.6) * 0.9).can(0.13, 1, 0.13, GREY, 0, 0.5, 0); tube(r, 0.2, 0.34, GREY, 0, 1.02, -0.08); tube(r, 0.15, 0.36, BLUE, 0, 1.02, -0.09).pop();
  if (far) return;
  for (const s of [-1, 1]) r.pill(0.13, 0.13, 1.3, GREY, s * 0.62, 0.22, 1.2);
  r.soft(0.7, 0.42, 0.42, DARK, 0, 0.5, -0.98, 0.7); for (const [x, q] of [[-0.2, TEAL], [0, yellow], [0.2, RED]] as const) tube(r, 0.13, 0.05, q, x, 0.52, -0.76);
  helm(r, -0.36, 0.3, -0.86, l.steer, 0.3, 0.15);
  r.push().move(-0.5, 0.2, 1.5); flag(r, 0.7, RED, l.speed, l.t); r.pop();
}

/** Draws one about the rig, and what of it is see-through with `glass`, if there is room for that. */
export function craft(r: Rig, kind: Craft, l: Look, glass: Rig | null = null) {
  const c = colourOf(kind, l.n);
  if (kind === 'cart') cart(r, l, c); else if (kind === 'buggy') buggy(r, l, c); else if (kind === 'speedboat') speedboat(r, l, c); else if (kind === 'jetski') jetski(r, l, c);
  else if (kind === 'pedalo') pedalo(r, l, c, l.n); else sub(r, l, c, glass);
}
/** Where whoever drives has their hands, from the middle of their hips, or null for on their gun. */
export function handsOn(kind: Craft, steer: number): readonly [readonly [number, number, number], readonly [number, number, number]] | null {
  const by = (x: number, y: number, z: number, turn = 0.1) => [[-x, y + steer * turn, z], [x, y - steer * turn, z]] as const;
  return kind === 'cart' ? by(0.17, 0.2, -0.42) : kind === 'buggy' ? by(0.15, 0.34, -0.42) : kind === 'speedboat' ? by(0.17, 0.2, -0.44) : kind === 'jetski' ? [[-0.3, 0.24, -0.46 - steer * 0.14], [0.3, 0.24, -0.46 + steer * 0.14]] : kind === 'pedalo' ? [[-0.4, 0.3, -0.1], [0.32, 0.3, -0.26]] : kind === 'sub' ? by(0.15, 0.3, -0.42) : null;
}
