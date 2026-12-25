// The parts of a body that clothes are drawn with: a trunk, hips, legs, boots, heads, packs and straps, out of the smooth shapes of a Rig (kit/three/shapes.ts). Whole people are in body.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';

const { ink, cream } = C;
export const HAIR = '#5a3b28', SOLE = '#f4ecd6', KHAKI = '#b99a63', LIPS = '#7a4526';
/** The engine's own steel would be printed in the blue of one of the sides. */
export const STEEL = '#9aa6b8';

/** How far down the knee is from the hip and the ankle from the knee, for whoever stands on their own legs, and for whoever is held just so on something that was built to the box figures. */
export const LONG = [0.36, 0.33] as const, SHORT = [0.32, 0.3] as const;
/** The legs being drawn now, for whoever dresses them. */
export const leg = { thigh: LONG[0] as number, shin: LONG[1] as number };

// ---- Parts of a body, for clothes to be drawn with

/** How wide the trunk is `y` up from the belt, and how deep next to that. */
export const broad = (y: number) => 0.405 + 0.125 * Math.max(0, Math.min(1, y / 0.66));
export const DEEP = 0.66;
/** The trunk from the belt to the shoulders, which it rounds off itself. `fat` is how much of a coat it is. */
export function trunk(r: Rig, c: string, fat = 0, low = 0.02) {
  const w = broad(low) + fat; r.can(w, 0.69 - low, w * DEEP, c, 0, (0.69 + low) / 2, 0, (broad(0.66) + fat) / w, 1);
}
/** What goes round the trunk at a height, `h` high, such as a belt, a hem or a stripe. `out` is how far it stands out. */
export function round_(r: Rig, y: number, h: number, c: string, out = 0.014, soft = 0.4) { const w = broad(y) + out; r.can(w, h, w * DEEP, c, 0, y, 0, 1 + 0.19 * h / w, soft); }
/** The hips, in what the legs wear. */
export const hips = (r: Rig, c: string) => r.ball(0.4, 0.27, 0.29, c, 0, 0.03, 0);
/** Where the front of the trunk is at a height, off to one side. */
export const front = (y: number, x = 0, fat = 0) => { const w = (broad(y) + fat) / 2; return -DEEP * Math.sqrt(Math.max(0.05, w * w - x * x)); };
export const collar = (r: Rig, c: string) => r.ring(0.27, 0.085, 0.24, c, 0, 0.67, 0);
/** A scarf round the neck, as every ranger has. */
export function kerchief(r: Rig, c: string, knot = c) {
  collar(r, c); if (r.far) return;
  r.push().move(0, 0.625, -0.135).rx(0.18).rz(Math.PI).can(0.17, 0.13, 0.045, c, 0, 0.04, 0, 0.1).pop().ball(0.055, 0.05, 0.05, knot, 0, 0.645, -0.15);
}
/** Shorts to over the knee, or trousers all the way. */
export function thigh(r: Rig, cloth: string, bare: string | null, t = 0.2) {
  const { thigh: l } = leg;
  if (bare === null) { r.bone(0, 0.02, 0, 0, -l, 0, t, t * 0.8, cloth); return; }
  r.bone(0, 0.02, 0, 0, -l * 0.8, 0, t, t * 0.93, cloth); if (!r.far) r.bone(0, -l * 0.7, 0, 0, -l, 0, 0.128, 0.122, bare);
}
export const shin = (r: Rig, c: string, a = 0.125, b = 0.095) => r.bone(0, 0, 0, 0, -leg.shin, 0, a, b, c);
/** A sock or the leg of a boot, from `from` to `to` of the way down the shin. */
export const sock = (r: Rig, c: string, from: number, to: number, a = 0.14, b = a * 0.94) => r.bone(0, -leg.shin * from, 0, 0, -leg.shin * to, 0, a, b, c);
/** A boot with a turned-down sock and a pale sole, the sole at -0.39. */
export function boot(r: Rig, c: string, cuff: string | null = cream, sole = SOLE) {
  r.bone(0, -0.335, 0.035, 0, -0.33, -0.12, 0.15, 0.138, c); if (r.far) return;
  r.bone(0, -0.2, 0.005, 0, -0.31, 0.02, 0.145, 0.15, c).pill(0.16, 0.05, 0.33, sole, 0, -0.367, -0.045);
  if (cuff) r.ring(0.165, 0.045, 0.165, cuff, 0, -0.205, 0.005);
}
export function trainer(r: Rig, c: string, sole = SOLE) {
  r.bone(0, -0.335, 0.035, 0, -0.34, -0.12, 0.14, 0.128, c); if (r.far) return;
  r.pill(0.155, 0.055, 0.33, sole, 0, -0.367, -0.045).ball(0.12, 0.1, 0.13, c, 0, -0.29, 0.02).ball(0.08, 0.03, 0.09, sole, 0, -0.277, -0.09);
}
/** A head of box size, from the bottom of its neck: its face is at -0.21, its brow at 0.33 and its crown at 0.44. */
export function skull(r: Rig, c: string) {
  r.can(0.17, 0.26, 0.17, c, 0, -0.03, 0.02, 0.9, 0.3).ball(0.4, 0.43, 0.42, c, 0, 0.225, 0);
  if (r.far) return;
  r.ball(0.29, 0.24, 0.3, c, 0, 0.115, -0.05).ball(0.062, 0.085, 0.08, c, 0, 0.19, -0.215);
  for (const s of [-1, 1]) r.ball(0.06, 0.11, 0.08, c, s * 0.2, 0.2, 0.01);
}
/** Short hair, close to the head, as low as the ears behind. */
export const crop = (r: Rig, c: string) => r.ball(0.43, 0.4, 0.42, c, 0, 0.26, 0.032);
export function smile(r: Rig, c = LIPS, w = 0.1, y = 0.1) {
  if (r.far) return;
  r.bone(-w / 2, y + 0.016, -0.18, 0, y, -0.192, 0.016, 0.02, c).bone(w / 2, y + 0.016, -0.18, 0, y, -0.192, 0.016, 0.02, c);
}
/** Round dark glasses, so that a face reads from far off. */
export function shades(r: Rig, rim: string, glass = rim) {
  for (const s of [-1, 1]) {
    r.push().move(s * 0.08, 0.245, -0.2).ry(s * -0.24).rx(Math.PI / 2).can(0.125, 0.03, 0.125, rim, 0, 0, 0, 1, 0.5); if (glass !== rim) r.can(0.095, 0.034, 0.095, glass, 0, 0, 0, 1, 0.5); r.pop();
    if (!r.far) r.bone(s * 0.135, 0.255, -0.185, s * 0.205, 0.25, 0, 0.018, 0.018, rim);
  }
  r.pill(0.07, 0.02, 0.02, rim, 0, 0.255, -0.214);
}
/** Eyes with a brow over each. */
export function eyes(r: Rig, mane: string) { for (const s of [-1, 1]) r.ball(0.05, 0.075, 0.03, ink, s * 0.082, 0.235, -0.197).bone(s * 0.05, 0.31, -0.2, s * 0.12, 0.305, -0.183, 0.024, 0.018, mane); }
/** A pack with a pocket in their colour and a mat rolled up on top, on a back that is at the rig. */
export function rucksack(r: Rig, c: string, bag = ink, mat = cream) {
  r.soft(0.33, 0.42, 0.18, bag, 0, 0.35, 0.075, 0.9).ball(0.21, 0.18, 0.13, c, 0, 0.27, 0.15);
  r.bone(-0.17, 0.61, 0.08, 0.17, 0.61, 0.08, 0.13, 0.13, mat); if (r.far) return;
  for (const s of [-1, 1]) r.push().move(s * 0.1, 0.61, 0.08).rz(Math.PI / 2).ring(0.152, 0.026, 0.152, bag).pop();
}
/** The straps of whatever is on their back, over each shoulder. */
export function straps(r: Rig, c: string, fat = 0) {
  if (r.far) return;
  for (const s of [-1, 1]) { const x = s * 0.13, z = front(0.5, x, fat) - 0.008; r.bone(x, 0.33, front(0.33, x, fat) - 0.006, x, 0.58, z, 0.035, 0.035, c, 0.6).bone(x, 0.58, z, x * 0.95, 0.69 + fat / 4, -0.03, 0.035, 0.035, c).bone(x * 0.95, 0.69 + fat / 4, -0.03, x, 0.6, -z, 0.035, 0.035, c); }
}
