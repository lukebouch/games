// What is found, thrown, set down and worn on top, out of smooth shapes. Each stands in the same place, is as big and moves by the same numbers as the one out of boxes that it is drawn instead of.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../paintball/look.ts';
import { BACK, HEAD, round } from '../../paintball/models.ts';
import { roll } from '../../paintball/splat.ts';
import { PAD, SPRINKLER } from '../arms/rules.ts';
import { DEEP, STEEL, broad, collar, front, round_ as band, trunk } from './body.ts';
import { pipe } from './body-arms.ts';
import { bloom, disc, hoop } from './body-clothes.ts';

const { ink, cream, yellow, lens } = C;
const WATER = '#38b6f2', GLEAM = '#9fe6ff', CLEAR = '#e4f7fb', ORANGE = '#ff8a1f', TEAL = '#12b5b0', PINK = '#ff5fa2', HIDE = '#7a4526', WHITE = '#fffaf0', BRASS = '#d9a441', LEAF = ['#3f9148', '#4faa52', '#66bd5c'] as const;
/** What anything of steel is painted. */
export const PIPE = STEEL;
const Q = Math.PI / 4, up = Math.PI / 2, both = [-1, 1] as const;
/** A can by the middle of its bottom. */
const tin = (r: Rig, w: number, h: number, c: string, y: number, taper = 1, soft = 0.4) => r.can(w, h, w, c, 0, y + h / 2, 0, taper, soft);

// ---- To throw or set down (arms/things.ts)

export function pot(r: Rig, c: string, lit: number | null) {
  r.ball(0.33, 0.3, 0.33, c, 0, 0.155, 0).ring(0.34, 0.05, 0.34, cream, 0, 0.15, 0); tin(r, 0.24, 0.04, ink, 0); tin(r, 0.2, 0.06, ink, 0.27, 0.9); r.bone(0, 0.31, 0, 0.05, 0.42, 0.02, 0.028, 0.024, cream);
  if (lit !== null) { const s = 0.1 + 0.05 * Math.abs(Math.sin(lit * 31)); r.push().move(0.06, 0.44, 0.025).rz(lit * 9).ball(s * 1.7, s * 0.45, s * 0.45, yellow).ball(s * 0.45, s * 1.7, s * 0.45, yellow).ball(s, s, s, '#fff3b8').pop(); }
}
export function duck(r: Rig, c: string, air: number, flap: number, bill: number) {
  const s = '#ffcf2e', beak = '#ff7f27';
  r.push().scale(Math.max(0.05, 0.35 + 0.65 * air));
  r.ball(1.0, 0.72, 1.24, s, 0, 0.34, 0.02).bone(0, 0.42, 0.4, 0, 0.68, 0.78, 0.42, 0.14, s); for (const e of both) r.push().move(e * 0.45, 0.52, -0.05).rz(-e * flap * 0.9).ball(0.16, 0.34, 0.7, s, e * 0.03, -0.1, 0.1).pop();
  r.can(0.1, 0.1, 0.1, cream, 0.2, 0.7, 0.24, 1, 0.5);
  r.push().move(0, 0.72, -0.27).rx(-bill * 0.12).ball(0.64, 0.64, 0.62, s, 0, 0.24, -0.02).ball(0.36, 0.1, 0.34, beak, 0, 0.2, -0.38).push().move(0, 0.17, -0.3).rx(-bill * 0.6).ball(0.3, 0.07, 0.26, beak, 0, -0.02, -0.08).pop();
  for (const e of both) r.push().move(e * 0.235, 0.33, -0.2).ry(-e * 0.85).ball(0.12, 0.16, 0.06, ink).ball(0.045, 0.055, 0.03, WHITE, -0.015, 0.035, -0.025).pop();
  r.dome(0.63, 0.28, 0.62, c, 0, 0.4, -0.02).push().move(0, 0.42, -0.28).rx(0.12).can(0.46, 0.04, 0.46, c, 0, 0, 0, 1, 1).pop().ball(0.07, 0.05, 0.07, cream, 0, 0.68, -0.02).pop().pop();
}
export function pad(r: Rig, c: string, press: number, worn: number) {
  const w = PAD.half, top = 0.24, y = top - 0.02 - press * 0.13;
  r.ring(w * 2.18, 0.14, w * 2.18, c, 0, top, 0);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Q; r.push().ry(a); if (i & 1) r.ball(0.3, 0.15, 0.17, cream, 0, top, w * 1.02); r.bone(0, y, w * 0.78, 0, top, w - 0.03, 0.03, 0.03, STEEL); if (!(i & 1)) r.bone(0, top, w, 0, 0.03, w + 0.02, 0.06, 0.055, STEEL).ball(0.12, 0.05, 0.12, ink, 0, 0.025, w + 0.02); r.pop(); }
  r.can(w * 1.7, 0.04, w * 1.7, ink, 0, y, 0, 1, 0.4);
  // Two arrows, up and away.
  for (const [z, k] of [[-0.12, yellow], [0.24, PINK]] as const) for (const e of both) r.bone(0, y + 0.02, z - 0.1, e * 0.27, y + 0.02, z + 0.15, 0.11, 0.11, k, 0.35);
  for (let i = 0; i < Math.floor(worn * 5); i++) r.push().move(0.3 - 0.6 * roll(i, 3), y + 0.032 + i * 0.002, 0.3 - 0.6 * roll(i, 5)).ry(i * 1.9).soft(0.32, 0.02, 0.11, cream, 0, 0, 0, 1).soft(0.11, 0.02, 0.32, cream, 0, 0, 0, 1).pop();
}
/** A tent rolled up in its bag. */
export function bag(r: Rig, c: string) {
  r.bone(-0.3, 0, 0, 0.3, 0, 0, 0.27, 0.27, c); for (const x of [-0.2, 0.2]) r.push().move(x, 0, 0).rz(up).ring(0.3, 0.055, 0.3, HIDE).pop();
  r.bone(-0.2, 0.13, 0, -0.08, 0.21, 0, 0.035, 0.035, HIDE).bone(-0.08, 0.21, 0, 0.08, 0.21, 0, 0.045, 0.045, HIDE).bone(0.08, 0.21, 0, 0.2, 0.13, 0, 0.035, 0.035, HIDE); for (const [y, z] of [[0.05, 0.04], [-0.04, 0.02]]) r.bone(-0.48, y, z, 0.48, y, z, 0.035, 0.035, STEEL);
}
export function sprinkler(r: Rig, c: string, aim: number, hits: number, spray: boolean) {
  const { out, up: high } = SPRINKLER, y = high - 0.02;
  r.push().rz(hits * 0.22).rx(hits * 0.1); for (let i = 0; i < 3; i++) r.push().ry(i * Math.PI * 2 / 3).bone(0, 0.42, 0, 0, 0.04, -0.42, 0.08, 0.06, STEEL).ball(0.14, 0.05, 0.17, ink, 0, 0.025, -0.43).pop();
  tin(r, 0.36, 0.38, CLEAR, 0.31, 1, 0.5); tin(r, 0.372, 0.2, WATER, 0.33, 1, 0.4); r.ring(0.4, 0.06, 0.4, c, 0, 0.36, 0).ring(0.4, 0.06, 0.4, c, 0, 0.66, 0); tin(r, 0.12, 0.26, STEEL, 0.68);
  r.push().move(0, y, 0).ry(aim).ball(0.2, 0.16, 0.2, c).bone(0, 0, 0.07 - out, 0, 0, out - 0.07, 0.075, 0.075, BRASS).ball(0.05, 0.1, 0.3, c, 0, 0.09, 0);
  for (const s of both) { r.push().move(0, 0, s * (out - 0.07)).rx(s * 0.5).pill(0.13, 0.13, 0.22, BRASS); pipe(r, 0.09, s * 0.12 - 0.02, s * 0.12 + 0.02, ink, 0); if (spray) for (let i = 0; i < 3; i++) r.ball(0.075, 0.075, 0.075, i ? WATER : GLEAM, (roll(Math.floor(aim * 8) + i, 1) - 0.5) * 0.2, (roll(Math.floor(aim * 8) + i, 2) - 0.5) * 0.2, s * (0.2 + i * 0.1)); r.pop(); }
  r.pop().pop();
}
export function bush(r: Rig, seed: number, t: number, low: number, peek: number) {
  const sway = Math.sin(t * 1.4 + seed) * 0.03; r.push().scale(1 - low * 0.28);
  r.ball(1.62, 1.35, 1.5, LEAF[0], 0, 0.55, 0.05); for (const [x, y, z, k, i] of [[-0.42, 0.5, -0.3, 0.8, 0], [0.45, 0.42, -0.24, 0.78, 1], [-0.4, 0.45, 0.42, 0.85, 1], [0.42, 0.5, 0.4, 0.8, 0], [0, 1.1, 0.12, 1.12, 1], [-0.22, 1.5, 0.08, 0.72, 2], [0.24, 1.45, 0.1, 0.7, 2], [0, 1.74, 0.06, 0.48, 2], [0.02, 0.36, -0.5, 0.72, 1]]) r.ball(k, k * 0.86, k, LEAF[i], x + sway * y, y, z + sway);
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.9, y = 0.35 + (i * 0.618 % 1) * 1.05, d = y < 0.85 ? 0.82 : 0.6; if (y > 0.75 && y < 1.4 && Math.sin(a) < -0.45) continue; r.push().move(Math.cos(a) * d + sway * y, y, Math.sin(a) * d).ry(-a - up); if (i % 3) r.ball(0.1, 0.1, 0.1, ORANGE).ball(0.09, 0.09, 0.09, ORANGE, 0.1, -0.05, 0.02); else bloom(r, 0.2, WHITE); r.pop(); }
  if (peek > 0.05) for (const s of both) r.ball(0.2, 0.19 * peek + 0.02, 0.1, WHITE, s * 0.13, 1.1, -0.46).ball(0.095, 0.11 * peek, 0.05, ink, s * 0.13 + Math.sin(t * 0.7 + seed) * 0.03, 1.1, -0.505);
  r.pop();
}
/** On the head and the back of whoever has just been drawn. */
export function sprigs(r: Rig) {
  r.m.set(HEAD); r.dome(0.62, 0.24, 0.62, LEAF[0], 0, 0.36, 0).ball(0.4, 0.26, 0.4, LEAF[1], 0.03, 0.58, 0.03); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.3; r.push().move(Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3).ry(-a).rz(-0.5).ball(0.26, 0.06, 0.15, LEAF[i % 3]).pop(); } r.push().move(-0.12, 0.66, -0.12).rx(up * 0.6); bloom(r, 0.17, WHITE).pop();
  r.m.set(BACK); for (const s of both) r.ball(0.32, 0.18, 0.36, LEAF[s < 0 ? 0 : 2], s * 0.25, 0.29, -0.16).ball(0.08, 0.08, 0.08, ORANGE, s * 0.3, 0.35, -0.27);
  r.ball(0.56, 0.6, 0.3, LEAF[0], 0, 0, 0.1).ball(0.4, 0.4, 0.26, LEAF[1], 0.05, 0.06, 0.17);
}

// ---- Gadgets (gadgets/models.ts)

const JETS = '#e2483d', HOOK = '#8a6cf0', ROPE = '#e6d3a0';
/** A rocket standing up, its middle at the rig. */
export function rocket(r: Rig, s: number) {
  r.can(0.215, 0.5, 0.215, cream, 0, 0, 0, 1, 0.3).dome(0.215, 0.2, 0.215, JETS, 0, 0.24, 0).can(0.222, 0.08, 0.222, JETS, 0, 0.08, 0).can(0.13, 0.07, 0.13, STEEL, 0, -0.27, 0).can(0.2, 0.12, 0.2, ink, 0, -0.34, 0, 0.62);
  r.push().move(s * 0.12, -0.17, 0).rz(s * 0.25).ball(0.12, 0.26, 0.04, JETS).pop().push().move(0, -0.17, 0.12).rx(-0.25).ball(0.04, 0.26, 0.12, JETS).pop();
}
export const jetworks = (r: Rig) => { r.soft(0.2, 0.32, 0.16, ink, 0, 0.03, -0.02, 0.7); disc(r, 0.15, 0.03, yellow, 0, 0.08, 0.075); r.push().move(0, 0.08, 0.095).rz(0.7).bone(0, 0, 0, 0, 0.05, 0, 0.022, 0.016, ink).pop().bone(-0.16, -0.14, 0.02, 0.16, -0.14, 0.02, 0.05, 0.05, STEEL); };
/** Straps from what is on their back, at the middle of it, round to the front. */
export function harness(r: Rig, c: string, buckle: string, shoulders: boolean) {
  r.push().move(0, -0.36, -0.165); if (shoulders) for (const s of both) { const x = s * 0.13, z = front(0.5, x, 0.05); r.bone(x, 0.2, front(0.2, x, 0.05), x, 0.58, z, 0.055, 0.055, c, 0.6).bone(x, 0.58, z, x, 0.7, 0, 0.055, 0.055, c, 0.7).bone(x, 0.7, 0, x, 0.58, -z, 0.055, 0.055, c, 0.7); }
  band(r, 0.2, 0.05, c, 0.075); r.soft(0.1, 0.08, 0.03, buckle, 0, 0.2, front(0.2, 0, 0.08) - 0.01, 0.6).pop();
}
export function flame(r: Rig, f: number) { r.push().rz(Math.PI).can(0.21, 0.5 * f, 0.21, '#ff7a1a', 0, 0.22 * f, 0, 0.25, 0.9).can(0.15, 0.72 * f, 0.15, '#ffb52e', 0, 0.34 * f, 0, 0.1, 0.9).can(0.09, 0.42 * f, 0.09, '#fff2b8', 0, 0.2 * f, 0, 0.1, 0.9).pop(); }
export function grapnel(r: Rig) {
  r.bone(0, 0, 0, 0, 0, -0.34, 0.07, 0.08, STEEL); hoop(r, 0.13, 0.05, HOOK, 0, 0, -0.04); r.ball(0.13, 0.13, 0.11, HOOK, 0, 0, -0.34);
  for (let i = 0; i < 4; i++) r.push().move(0, 0, -0.34).rz(i * up + Q).bone(0, 0.03, 0, 0, 0.19, -0.05, 0.055, 0.05, STEEL).bone(0, 0.19, -0.05, 0, 0.25, 0.04, 0.05, 0.045, STEEL).bone(0, 0.25, 0.04, 0, 0.24, 0.15, 0.045, 0.015, cream).pop();
}
export function coil(r: Rig, wide: number) { for (const x of [-0.035, 0.035]) r.push().move(x, 0, 0).rz(up).ring(wide * 2 + 0.08, 0.075, wide * 2 + 0.08, ROPE).pop(); for (const s of both) r.ball(0.16, 0.1, 0.09, HOOK, 0, s * wide, 0); }

// ---- Paintball's own that Splashdown uses too

export function binoculars(r: Rig, c: string) { for (const s of both) { pipe(r, 0.13, -0.15, 0.11, ink, 0.005, s * 0.085, 1.15); pipe(r, 0.165, -0.17, -0.13, c, 0.005, s * 0.085); pipe(r, 0.125, -0.178, -0.165, lens, 0.005, s * 0.085); pipe(r, 0.1, 0.1, 0.155, cream, 0.005, s * 0.085); } r.soft(0.12, 0.08, 0.14, STEEL, 0, 0.01, 0, 0.8).ball(0.05, 0.05, 0.05, yellow, 0, 0.06, 0.02); }
export function sentry(r: Rig, c: string, yaw: number, aim: number, pitch: number) {
  r.push().ry(yaw); for (const [x, z] of [[0, -0.42], [-0.36, 0.3], [0.36, 0.3]]) r.bone(0, 0.6, 0, x, 0.05, z, 0.085, 0.065, STEEL).ball(0.16, 0.06, 0.16, ink, x, 0.03, z); r.can(0.19, 0.15, 0.19, ink, 0, 0.63, 0).pop();
  r.push().move(0, 0.85, 0).ry(aim).can(0.4, 0.05, 0.2, ink, 0, -0.15, 0.02); for (const s of both) r.bone(s * 0.18, -0.15, 0.02, s * 0.18, 0.02, 0.02, 0.06, 0.06, ink); r.rx(pitch);
  pipe(r, 0.085, -0.72, -0.15, ink, 0); pipe(r, 0.13, -0.75, -0.66, yellow, 0, 0, 1.2); r.fill(0.3, 0.27, 0.54, c, 0, 0, 0, 1); hoop(r, 0.31, 0.04, cream, 0, 0, 0.1, 0.28); disc(r, 0.08, 0.03, lens, 0.09, 0.07, -0.225);
  r.fill(0.2, 0.2, 0.32, CLEAR, 0, 0.2, 0.04, 1).fill(0.204, 0.204, 0.325, WATER, 0, 0.2, 0.04, 0.2).ball(0.14, 0.14, 0.09, yellow, 0, 0.0, 0.27).pop();
}
export function torch(r: Rig) { pipe(r, 0.075, -0.1, 0.11, ink, 0); pipe(r, 0.1, -0.15, -0.08, STEEL, 0, 0, 1.15); return r; }

// ---- To be found (models.ts)

export const pads = (r: Rig, c: string) => r.can(1.36, 0.1, 1.36, cream, 0, 0.05, 0, 0.97, 0.8).can(1.12, 0.2, 1.12, c, 0, 0.12, 0, 0.94, 0.5);
export const marker = (r: Rig, c: string) => r.can(0.26, 0.17, 0.26, c, 0, 0.085, 0, 0.05, 0.1).push().rz(Math.PI).can(0.26, 0.25, 0.26, c, 0, 0.125, 0, 0.05, 0.1).pop();
export function jug(r: Rig) {
  tin(r, 0.5, 0.56, CLEAR, 0, 0.96, 0.6); tin(r, 0.51, 0.4, WATER, -0.005, 0.98, 0.5); tin(r, 0.514, 0.035, GLEAM, 0.37, 1, 0.1); r.dome(0.46, 0.14, 0.46, CLEAR, 0, 0.53, 0); tin(r, 0.22, 0.12, ORANGE, 0.64, 0.92); for (const y of [0.1, 0.47]) r.ring(0.54, 0.04, 0.54, cream, 0, y, 0);
  r.bone(0.2, 0.58, 0, 0.38, 0.52, 0, 0.065, 0.065, cream).bone(0.38, 0.52, 0, 0.38, 0.24, 0, 0.065, 0.065, cream).bone(0.38, 0.24, 0, 0.23, 0.17, 0, 0.065, 0.065, cream); for (const s of both) { disc(r, 0.24, 0.03, cream, 0, 0.28, s * 0.248); r.ball(0.1, 0.1, 0.03, TEAL, 0, 0.265, s * 0.262).push().move(0, 0.33, s * 0.262).can(0.075, 0.09, 0.02, TEAL, 0, 0, 0, 0.05, 0.1).pop(); }
}
export function pack(r: Rig) {
  r.soft(0.24, 0.44, 0.16, HIDE, 0, 0, 0, 0.8); for (const y of [0.1, -0.12]) r.soft(0.26, 0.05, 0.18, yellow, 0, y, 0, 0.8);
  for (const s of both) { r.push().move(s * 0.13, 0.16, 0).rz(s * 0.32); [[0.74, cream], [0.6, ORANGE], [0.46, cream], [0.32, TEAL]].forEach(([h, c], i) => { r.ball(0.2, h as number, 0.07, c as string, s * (0.09 + i * 0.13), 0.12 - (h as number) / 2, i * 0.012); }); r.bone(s * 0.02, 0.12, 0, s * 0.56, 0.12, 0.02, 0.09, 0.07, cream).pop(); }
}
export function springBoot(r: Rig, c: string) {
  for (let i = 0; i < 3; i++) r.push().move(0, 0.045 + i * 0.085, 0).ry(i * 1.6).rx(0.12).ring(0.25, 0.05, 0.25, STEEL).pop();
  r.bone(0, 0.42, 0.07, 0, 0.39, -0.2, 0.25, 0.22, c).bone(0, 0.42, 0.07, 0, 0.74, 0.06, 0.24, 0.22, c).pill(0.27, 0.08, 0.5, ink, 0, 0.3, -0.06).ring(0.3, 0.09, 0.3, cream, 0, 0.78, 0.06); for (const y of [0.52, 0.61]) r.bone(-0.07, y, -0.04, 0.07, y, -0.04, 0.03, 0.03, yellow);
}
export function radar(r: Rig, t: number) {
  r.soft(0.54, 0.46, 0.24, TEAL, 0, 0.23, 0, 0.5).soft(0.57, 0.06, 0.27, ink, 0, 0.03, 0, 0.6);
  for (const s of both) { r.push().ry(s > 0 ? 0 : Math.PI); disc(r, 0.35, 0.03, cream, -0.06, 0.25, -0.115); disc(r, 0.29, 0.04, '#10351f', -0.06, 0.25, -0.118); r.push().move(-0.06, 0.25, -0.143).rz(-t * 2.4).bone(0, 0, 0, 0, 0.12, 0, 0.022, 0.022, '#7dff8a').pop().ball(0.04, 0.04, 0.02, '#7dff8a', 0.0, 0.3, -0.142).ball(0.07, 0.07, 0.05, ORANGE, 0.185, 0.32, -0.12).ball(0.07, 0.07, 0.05, yellow, 0.185, 0.2, -0.12).pop(); }
  r.can(0.05, 0.26, 0.05, STEEL, 0, 0.56, 0).push().move(0, 0.74, 0).ry(t * 1.6).rx(0.35); disc(r, 0.5, 0.05, cream); hoop(r, 0.52, 0.045, TEAL, 0, 0, -0.02); r.bone(0, 0, 0, 0, 0, -0.17, 0.04, 0.035, STEEL).ball(0.08, 0.08, 0.08, ORANGE, 0, 0, -0.18).pop();
}
const toggles = (r: Rig, z: (y: number) => number) => { for (let i = 0; i < 4; i++) { const y = 0.16 + i * 0.13; r.bone(-0.045, y, z(y), 0.045, y, z(y), 0.032, 0.032, cream).ball(0.04, 0.055, 0.04, ink, 0.05, y, z(y) - 0.008); } };
/** A yellow raincoat by itself, hung from the middle of its neck. */
export function coat(r: Rig) {
  r.push().move(0, -0.68, 0).can(0.6, 0.66, 0.24, yellow, 0, 0.33, 0, 0.72, 0.5).ring(0.3, 0.1, 0.2, yellow, 0, 0.66, 0).ball(0.3, 0.16, 0.16, yellow, 0, 0.62, 0.08).can(0.61, 0.03, 0.25, cream, 0, 0.05, 0, 0.99, 0.3); toggles(r, () => -0.118); r.pop();
}
/** The same over whoever has just been drawn: their sleeves, back and head still show whose side they are on. */
export function smock(r: Rig) {
  r.push(); r.m.set(BACK); r.move(0, -0.36, -0.165); trunk(r, yellow, 0.075, 0.1); r.can(0.64, 0.36, 0.44, yellow, 0, 0.04, 0, 0.86, 0.3).can(0.65, 0.03, 0.45, cream, 0, -0.11, 0, 0.99, 0.3); collar(r, yellow); r.ball(0.36, 0.2, 0.24, yellow, 0, 0.66, 0.13);
  if (!r.far) toggles(r, y => -Math.max(DEEP * (broad(y) + 0.085) / 2, y < 0.22 ? 0.44 / 2 - y * 0.06 : 0) - 0.004); r.pop();
}
Object.assign(round, { sentry, binoculars, torch });
