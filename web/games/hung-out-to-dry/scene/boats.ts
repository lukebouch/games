// The four kinds of boat, bows toward -z. What is DYED is a color of each one's own.
import { Parts, V } from '../plane/parts.ts';
import { DYED } from './crowd.ts';
import { hand, hull, sail } from './hull.ts';

const WHITE = '#fff3dc';
const PINE = '#c79a62';
const PLANK = '#a77d55';
const MAST = '#6b4a30';
const SPAR = '#8a5a3c';
const DARK = '#3c3846';
const LIT = '#ffc35c';
const CANVAS = '#fff0d2';

/** For fishing, with a cabin and a chimney. */
export function smack() {
  const p = new Parts();
  hull(
    p,
    { long: 9.6, wide: 3.1, side: 0.95, bow: 0.95, stern: 0.25, full: 2.3, square: true },
    { below: DYED, strake: WHITE, floor: 0.5 },
  );
  p.box(1.9, 2, 2.3, WHITE, { y: 1.5, z: 1.5 });
  p.box(2.3, 0.18, 2.9, '#504a58', { y: 2.6, z: 1.45 });
  for (const x of [-0.5, 0.5]) p.box(0.66, 0.66, 0.06, LIT, { x, y: 1.95, z: 0.33 });
  for (const x of [-0.97, 0.97]) p.box(0.06, 0.66, 1.2, LIT, { x, y: 1.95, z: 1.3 });
  p.cyl(0.16, 0.2, 1, DYED, { y: 3.1, z: 2.2 }, 8);
  p.cyl(0.21, 0.21, 0.2, DARK, { y: 3.62, z: 2.2 }, 8);
  p.cyl(0.08, 0.12, 5.6, MAST, { y: 3.2, z: -0.9 }, 6);
  p.pole(V(0, 1.6, -0.9), V(0, 4.1, 2.9), 0.07, MAST);
  p.pole(V(0, 5.8, -0.9), V(0, 1.95, -4.6), 0.025, DARK, 3);
  p.pole(V(0, 5.8, -0.9), V(0, 4.1, 2.9), 0.025, DARK, 3);
  // Nets, crates of fish, a float or two.
  p.ball(0.62, '#4f7f78', { x: 0.35, y: 0.75, z: -2.3, sx: 1.2, sy: 0.55, sz: 1.3 }, 1);
  p.box(0.8, 0.45, 0.6, '#d9a45c', { x: -0.6, y: 0.75, z: -1.7 });
  p.box(0.8, 0.45, 0.6, '#e2533f', { x: 0.5, y: 0.75, z: 3.5 });
  for (const [x, z] of [
    [-1.55, 0.8],
    [1.55, -0.6],
  ])
    p.ball(0.24, '#e8793a', { x, y: 0.7, z }, 1);
  hand(p, -0.7, 0.55, 3.6, '#d9a02c');
  return p.build();
}
/** The old kind, high at both ends, under one square sail. */
export function longboat() {
  const p = new Parts();
  hull(p, { long: 9, wide: 2.3, side: 0.6, bow: 1.5, stern: 1.25, full: 2 }, { below: DYED, strake: PINE, floor: 0.2 });
  p.cyl(0.08, 0.12, 6.4, MAST, { y: 3.3, z: -0.4 }, 6);
  p.cyl(0.07, 0.07, 4.5, MAST, { y: 6, z: -0.62, rz: Math.PI / 2, ry: 0.35 }, 6);
  // Made side on, as the others are, then turned across the boat to fill forward.
  p.frame.makeRotationY(-Math.PI / 2 + 0.35).setPosition(0, 0, -0.62);
  sail(p, [V(0, 1.7, -2.3), V(0, 1.7, 2.3), V(0, 5.95, 2.1), V(0, 5.95, -2.1)], 0.85, CANVAS, '#c4553a');
  p.frame.identity();
  for (const z of [-2.2, 1.4]) p.box(1.8, 0.1, 0.4, PLANK, { y: 0.55, z });
  hand(p, 0.1, 0.55, 3, '#3f6f9a');
  p.pole(V(0.1, 1.2, 3.2), V(0.55, 1, 4.4), 0.05, MAST);
  return p.build();
}
/** One mast, a mainsail and a jib. */
export function sloop() {
  const p = new Parts();
  hull(
    p,
    { long: 8, wide: 2.5, side: 0.75, bow: 0.6, stern: 0.15, full: 2.1, square: true },
    { below: WHITE, strake: DYED, floor: 0.35 },
  );
  p.box(1.4, 0.6, 2.1, PINE, { y: 0.95, z: -1 });
  p.box(1.6, 0.1, 2.3, WHITE, { y: 1.28, z: -1 });
  p.cyl(0.06, 0.1, 8.4, SPAR, { y: 4.4, z: -0.9 }, 6);
  p.pole(V(0, 1.7, -0.85), V(-0.7, 1.75, 3.5), 0.06, SPAR);
  p.pole(V(0, 1.1, -3.8), V(0, 0.95, -4.9), 0.06, SPAR);
  sail(p, [V(0, 1.85, -0.75), V(-0.7, 1.9, 3.4), V(-0.35, 7.9, 0.2), V(0, 8.2, -0.75)], 0.5, CANVAS);
  sail(p, [V(0, 1.15, -4.7), V(-0.55, 1.6, -0.9), V(0, 7.4, -1), V(0, 7.5, -1.05)], 0.45, DYED);
  p.box(0.03, 0.45, 0.9, '#e2533f', { x: -0.1, y: 8.4, z: -0.4 });
  hand(p, 0.5, 0.4, 2.7, '#c8402f');
  return p.build();
}
/** One with oars, for one. */
export function rower() {
  const p = new Parts();
  hull(
    p,
    { long: 5, wide: 1.6, side: 0.42, bow: 0.4, stern: 0.3, full: 2 },
    { below: DYED, strake: WHITE, floor: 0.05 },
  );
  for (const z of [-1, 0.3, 1.5]) p.box(1.3, 0.08, 0.35, PINE, { y: 0.3, z });
  hand(p, 0, 0.3, 0.3, '#3f5f8a');
  p.ball(0.26, '#d9a45c', { x: 0.1, y: 0.35, z: 1.9 }, 1);
  for (const s of [-1, 1]) {
    p.pole(V(s * 0.2, 0.85, 0), V(s * 2.5, 0.12, -0.5), 0.04, PINE, 4);
    p.box(0.6, 0.04, 0.2, PINE, { x: s * 2.6, y: 0.1, z: -0.52, ry: s * 0.2 });
  }
  return p.build();
}
