// Every hat of wardrobe/hats.ts out of smooth shapes, by name. Each is drawn from the brow of the skull in body.ts, looking along -z, and has something on it in the colour of whoever wears it.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import { STEEL } from './build.ts';
import { bloom, disc, hoop } from './body-clothes.ts';

const { ink, cream, yellow, lens } = C;
const TEAL = '#12b5b0', ORANGE = '#ff8a1f', PINK = '#ff8ab5', HIDE = '#7a4526', STRAW = '#ecc865', WHITE = '#fffaf0', FUR = '#8a5a34', LEAF = '#4fae52', GREY = '#a9b4c6';
const up = Math.PI / 2, both = [-1, 1] as const;

/** A crown on the head: `w` across at its bottom at `y`, `h` high and `taper` as wide at its top. */
const crown = (r: Rig, w: number, h: number, c: string, y = 0, taper = 0.85, soft = 0.6) => r.can(w, h, w * 1.02, c, 0, y + h / 2, 0.01, taper, soft);
const brim = (r: Rig, w: number, c: string, y = 0, d = w, t = 0.035) => r.can(w, t, d, c, 0, y, 0.01, 1, 1);
const band = (r: Rig, w: number, c: string, y = 0.02, h = 0.065, taper = 0.97) => r.can(w, h, w * 1.02, c, 0, y + h / 2, 0.01, taper, 0.2);
/** What is close to the head, from the brow up and over. */
const cap = (r: Rig, c: string, w = 0.47, h = 0.2, y = -0.01) => r.dome(w, h, w * 1.02, c, 0, y, 0.01);
const peak = (r: Rig, c: string, w = 0.36, y = 0.005, z = -0.2) => r.push().move(0, y, z).rx(0.12).can(w, 0.028, w, c, 0, 0, 0, 1, 1).pop();
/** On the front of a cap, facing out from it. */
const badge = (r: Rig, c: string, k = 0.12) => r.push().move(0, 0.105, -0.183).rx(0.7).ball(k, k * 0.85, 0.03, c).pop();
/** Down the back and over the ears, for a hat that is a hood. */
function hood(r: Rig, c: string, low = -0.32) { r.ball(0.48, 0.32 - low, 0.36, c, 0, (0.24 + low) / 2, 0.075); for (const s of both) r.bone(s * 0.2, 0.05, -0.02, s * 0.195, low + 0.07, 0, 0.13, 0.12, c); }
const loop = (r: Rig, w: number, h: number, c: string, y = 0) => r.ring(w, h, w * 1.02, c, 0, y, 0.01);

type Draw = (r: Rig, c: string, t: number) => void;
export const ROUND: Readonly<Record<string, Draw>> = {
  Cap(r, c) { cap(r, c); peak(r, c); r.ball(0.045, 0.03, 0.045, cream, 0, 0.19, 0.01); badge(r, cream); },
  'Ranger’s hat'(r, c) {
    const s = '#e6d3a0'; brim(r, 0.8, s, 0.0, 0.8, 0.045); crown(r, 0.46, 0.19, s, 0.01, 0.76, 0.7); for (const x of both) r.ball(0.2, 0.12, 0.28, s, x * 0.075, 0.18, 0.01); band(r, 0.47, c, 0.02, 0.075, 0.95); disc(r, 0.09, 0.03, GOLD, 0, 0.075, -0.23);
  },
  'Fishing hat'(r, c) {
    const s = '#c9b98c'; r.can(0.64, 0.09, 0.64, s, 0, -0.01, 0.01, 0.74, 0.7); crown(r, 0.46, 0.17, s, 0.01, 0.86); band(r, 0.475, c, 0.03, 0.06); if (r.far) return;
    for (const [a, body, wing] of [[0.35, ORANGE, cream], [-0.45, yellow, TEAL], [1.35, TEAL, yellow], [-1.5, ORANGE, cream], [2.6, PINK, yellow]] as const) r.push().ry(a).move(0, 0.08, -0.245).rz(0.5).ball(0.1, 0.035, 0.035, body).ball(0.05, 0.08, 0.025, wing, -0.045, 0.03, 0).pop();
  },
  'Sun visor'(r, c) { band(r, 0.445, c, -0.03, 0.085, 1); if (!r.far) loop(r, 0.47, 0.025, cream, 0.012); peak(r, TEAL, 0.44, -0.02, -0.2); },
  Beanie(r, c) { cap(r, c, 0.475, 0.23); r.ring(0.52, 0.11, 0.53, cream, 0, 0, 0.01).ball(0.15, 0.15, 0.15, cream, 0, 0.25, 0.01); },
  'Bear hood'(r, c) {
    cap(r, FUR, 0.5, 0.2, -0.02); hood(r, FUR); for (const s of both) { r.ball(0.16, 0.16, 0.08, FUR, s * 0.17, 0.17, 0.02); if (!r.far) r.ball(0.09, 0.09, 0.05, c, s * 0.17, 0.165, -0.015).ball(0.045, 0.05, 0.03, ink, s * 0.09, 0.075, -0.228); }
    r.ball(0.17, 0.1, 0.13, '#dcb98c', 0, 0.035, -0.25).ball(0.065, 0.045, 0.04, ink, 0, 0.065, -0.305); loop(r, 0.38, 0.07, c, -0.36);
  },
  'Raccoon cap'(r, c) {
    const g = '#8d8577', d = '#3a3640'; cap(r, g, 0.5, 0.22, -0.02); r.ring(0.52, 0.09, 0.53, c, 0, -0.01, 0.01); for (const s of both) { r.ball(0.12, 0.12, 0.06, g, s * 0.16, 0.18, -0.03); if (!r.far) r.ball(0.13, 0.07, 0.04, d, s * 0.075, 0.075, -0.222).ball(0.035, 0.035, 0.03, WHITE, s * 0.08, 0.08, -0.238); }
    r.ball(0.09, 0.07, 0.08, cream, 0, 0.045, -0.255); if (!r.far) r.ball(0.04, 0.03, 0.03, ink, 0, 0.06, -0.295);
    // Its tail, ringed, hangs down behind one shoulder.
    r.push().move(0.13, 0.01, 0.25).ry(0.3).rx(0.12).rz(0.1); for (let i = 0; i < 5; i++) r.ball(0.13 - (i === 4 ? 0.03 : 0), 0.12, 0.13 - (i === 4 ? 0.03 : 0), i & 1 ? d : g, 0, -i * 0.08, 0); r.pop();
  },
  'Pith helmet'(r, c) { const s = '#e6d3a0'; r.can(0.66, 0.08, 0.76, s, 0, -0.02, 0.01, 0.75, 0.8); cap(r, s, 0.51, 0.24, 0); band(r, 0.52, c, 0.01, 0.07, 0.97); r.ball(0.07, 0.05, 0.07, HIDE, 0, 0.245, 0.01); if (!r.far) for (const e of both) r.bone(e * 0.21, 0, -0.08, e * 0.12, -0.28, -0.1, 0.022, 0.022, HIDE); },
  'Chef’s hat'(r, c) { band(r, 0.46, WHITE, -0.03, 0.17, 1); if (!r.far) band(r, 0.47, c, -0.02, 0.05, 1); for (const [x, z, k] of [[-0.12, -0.1, 0.3], [0.13, -0.08, 0.29], [0.12, 0.13, 0.3], [-0.13, 0.12, 0.29]]) r.ball(k, 0.22, k, WHITE, x, 0.2, z); r.ball(0.34, 0.2, 0.34, WHITE, 0, 0.26, 0.01); },
  Snorkel(r, c) {
    loop(r, 0.46, 0.05, ink, 0.02); r.soft(0.38, 0.19, 0.1, c, 0, 0.045, -0.215, 1).soft(0.3, 0.12, 0.03, lens, 0, 0.05, -0.262, 0.9); if (!r.far) r.push().move(-0.08, 0.075, -0.278).rz(0.6).ball(0.08, 0.02, 0.01, WHITE).pop();
    r.bone(0.25, -0.2, -0.1, 0.25, 0.3, 0.02, 0.055, 0.055, yellow).bone(0.25, -0.2, -0.1, 0.08, -0.215, -0.2, 0.05, 0.045, yellow).can(0.075, 0.09, 0.075, ORANGE, 0.25, 0.3, 0.02, 1, 0.5);
  },
  Headlamp(r, c, t) { band(r, 0.455, c, -0.02, 0.07, 1); r.soft(0.15, 0.1, 0.07, ink, 0, 0.015, 0.24, 0.7); disc(r, 0.18, 0.09, ink, 0, 0.02, -0.25); disc(r, 0.13, 0.03, Math.sin(t * 9) + Math.sin(t * 23) > 1.7 ? STEEL : '#fff3b0', 0, 0.02, -0.3); },
  'Hard hat'(r, c) { const y = '#ffc21f'; r.can(0.54, 0.05, 0.56, y, 0, 0, 0.0, 0.92, 1); peak(r, y, 0.38, 0, -0.18); cap(r, y, 0.5, 0.23, 0); if (!r.far) for (const x of [-0.1, 0.1]) r.push().move(x, 0, 0.01).rz(up).can(0.42, 0.045, 0.47, y, 0, 0, 0, 1, 0.8).pop(); r.push().move(0, 0.0, 0.01).rz(up).can(0.48, 0.085, 0.53, c, 0, 0, 0, 1, 0.8).pop(); },
  'Captain’s cap'(r, c) {
    band(r, 0.47, ink, -0.03, 0.11, 1); band(r, 0.48, c, 0.045, 0.035, 1); r.can(0.48, 0.09, 0.49, WHITE, 0, 0.12, 0.01, 1.28, 0.6).ball(0.58, 0.1, 0.59, WHITE, 0, 0.165, 0.01); peak(r, ink, 0.36, -0.02, -0.19); if (r.far) return;
    r.bone(-0.14, 0.0, -0.2, 0.14, 0.0, -0.2, 0.02, 0.02, GOLD); hoop(r, 0.085, 0.022, GOLD, 0, 0.055, -0.247); r.bone(0, 0.02, -0.25, 0, 0.13, -0.27, 0.024, 0.024, GOLD);
  },
  'Party hat'(r, c, t) {
    r.push().move(0.03, 0.07, 0).rz(-0.14).can(0.32, 0.4, 0.32, c, 0, 0.2, 0, 0.1, 0.1); for (const y of [0.07, 0.2]) { const w = (at: number) => 0.32 * (1 - 0.9 * at / 0.4) + 0.012; r.can(w(y), 0.05, w(y), cream, 0, y + 0.025, 0, w(y + 0.05) / w(y), 0.1); }
    r.push().move(0, 0.41, 0).ry(t); for (const a of [0, 1.05, 2.1]) r.push().rz(a).ball(0.16, 0.035, 0.035, yellow).pop(); r.ball(0.08, 0.08, 0.08, yellow).pop().pop(); if (!r.far) for (const s of both) r.bone(s * 0.14, 0.09, -0.05, s * 0.2, -0.16, -0.06, 0.014, 0.014, cream);
  },
  'Flower crown'(r, c) { loop(r, 0.47, 0.06, LEAF, 0.02); const n = r.far ? 6 : 9; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = [c, WHITE, PINK, c, yellow][i % 5]; r.push().move(-Math.sin(a) * 0.215, 0.045, 0.01 - Math.cos(a) * 0.22).ry(a).rx(0.45); if (r.far) r.ball(0.13, 0.13, 0.06, s); else bloom(r, i & 1 ? 0.13 : 0.16, s, s === yellow ? ORANGE : yellow); r.pop(); } },
  'Propeller cap'(r, c, t) {
    cap(r, c, 0.47, 0.21); r.push().move(0, 0.0, 0.01).rz(up).can(0.415, 0.13, 0.485, yellow, 0, 0, 0, 1, 0.7).pop(); loop(r, 0.485, 0.04, cream, 0); peak(r, ORANGE, 0.36, 0); r.can(0.03, 0.12, 0.03, STEEL, 0, 0.25, 0.01);
    r.push().move(0, 0.31, 0.01).ry(t * 7); for (const s of both) r.push().rx(s * 0.3).ball(0.26, 0.022, 0.1, s < 0 ? ORANGE : yellow, s * 0.13, 0, 0).pop(); r.ball(0.06, 0.06, 0.06, cream).pop();
  },
  'Bucket hat'(r, c) { r.can(0.66, 0.11, 0.67, c, 0, -0.015, 0.01, 0.72, 0.5); crown(r, 0.475, 0.17, c, 0.02, 0.86, 0.4); band(r, 0.482, cream, 0.035, 0.045); if (!r.far) { r.push().move(0.13, 0.09, -0.2).ry(-0.55); bloom(r, 0.13, WHITE).pop(); } },
  'Straw hat'(r, c) { brim(r, 0.82, STRAW, 0, 0.82, 0.04); crown(r, 0.465, 0.19, STRAW, 0.01, 0.86, 0.6); band(r, 0.475, c, 0.02, 0.085, 0.96); if (!r.far) { r.ring(0.84, 0.03, 0.84, '#c99a55', 0, 0, 0.01); r.push().move(-0.14, 0.08, -0.2).ry(0.6); bloom(r, 0.14, WHITE, ORANGE).pop(); } },
  'Cowboy hat'(r, c) {
    const s = '#8f5230'; r.can(0.52, 0.04, 0.74, s, 0, 0, 0.01, 1, 1); for (const e of both) r.push().move(e * 0.28, 0.045, 0.01).rz(e * 0.65).ball(0.22, 0.04, 0.62, s).pop();
    r.can(0.46, 0.2, 0.48, s, 0, 0.11, 0.01, 0.8, 0.5); for (const e of both) r.bone(e * 0.09, 0.2, -0.1, e * 0.08, 0.215, 0.11, 0.13, 0.15, s); band(r, 0.47, c, 0.02, 0.07, 0.94); disc(r, 0.075, 0.03, GOLD, 0, 0.055, -0.232);
  },
  'Aviator’s cap'(r, c) { cap(r, HIDE, 0.475, 0.2, -0.02); hood(r, HIDE, -0.28); loop(r, 0.49, 0.06, c, 0.04); if (!r.far) for (const s of both) r.ball(0.1, 0.12, 0.12, cream, s * 0.185, -0.25, -0.02); for (const s of both) { r.push().move(s * 0.095, 0.075, -0.215).ry(s * -0.25).rx(up + 0.25).can(0.17, 0.07, 0.14, GOLD, 0, 0, 0, 1, 0.5).can(0.12, 0.08, 0.095, lens, 0, 0, 0, 1, 0.4).pop(); } },
  'Trapper hat'(r, c) { cap(r, c, 0.5, 0.22, 0); hood(r, cream, -0.3); r.soft(0.42, 0.15, 0.1, cream, 0, 0.045, -0.2, 1); if (!r.far) for (const s of both) r.bone(s * 0.235, 0.0, 0.0, s * 0.235, -0.18, 0, 0.1, 0.1, c); },
  'Mushroom cap'(r, c) { brim(r, 0.6, cream, -0.03, 0.6, 0.07); r.dome(0.8, 0.27, 0.8, c, 0, -0.02, 0.01); for (const [a, e, k] of [[0.35, 0.7, 0.15], [-0.6, 0.45, 0.13], [1.5, 0.5, 0.15], [-1.7, 0.6, 0.15], [2.6, 0.5, 0.16], [-2.6, 0.75, 0.13], [0, 1.45, 0.17]]) { if (r.far && k < 0.15) continue; r.push().ry(a).move(0, -0.02 + 0.27 * Math.sin(e), 0.01 - 0.4 * Math.cos(e)).rx(Math.atan2(Math.sin(e) / 0.27, Math.cos(e) / 0.4)).ball(k, k, 0.035, WHITE).pop(); } },
  'Batting helmet'(r, c) { cap(r, c, 0.51, 0.24, -0.03); peak(r, c, 0.36, -0.01, -0.21); r.ball(0.08, 0.26, 0.24, c, -0.215, -0.1, 0.02); if (!r.far) r.ball(0.03, 0.09, 0.09, ink, -0.248, -0.11, 0.02); badge(r, cream, 0.13); if (!r.far) r.push().move(0, 0, 0.01).rz(up).can(0.435, 0.05, 0.545, cream, 0.0, 0, 0, 1, 0.8).pop(); },
  'Moose antlers'(r, c) {
    const s = '#7d5330'; r.push().move(0, -0.03, 0.02).rx(up).ring(0.46, 0.08, 0.42, c).pop();
    for (const e of both) { r.bone(e * 0.1, 0.17, 0.02, e * 0.27, 0.22, 0.02, 0.07, 0.06, s).push().move(e * 0.31, 0.27, 0.02).rz(e * 0.25).ball(0.26, 0.14, 0.07, s); for (const [x, h] of [[-0.09, 0.13], [-0.03, 0.17], [0.035, 0.17], [0.09, 0.13]]) r.bone(e * x, 0.02, 0, e * x * 1.5, h, 0, 0.05, 0.035, s); r.pop().push().move(e * 0.24, 0.07, 0).rz(-e * 1.3).ball(0.09, 0.18, 0.05, s); if (!r.far) r.ball(0.05, 0.12, 0.03, PINK, 0, 0, -0.015); r.pop(); }
  },
  Pumpkin(r, c) {
    const s = '#f0862a'; for (let i = 0; i < (r.far ? 4 : 7); i++) { const a = i / (r.far ? 4 : 7) * Math.PI * 2; r.ball(0.33, 0.29, 0.33, s, Math.sin(a) * 0.13, 0.09, 0.01 - Math.cos(a) * 0.13); }
    r.bone(0, 0.2, 0.01, 0.045, 0.32, 0.01, 0.08, 0.06, '#6f8a3a').push().move(0.12, 0.235, 0).rz(-0.3).ball(0.2, 0.03, 0.13, LEAF).pop(); band(r, 0.475, c, -0.05, 0.05, 1);
  },
  'Traffic cone'(r, c) {
    const s = '#ff7a2a', w = (y: number) => 0.4 - 0.3 * (y / 0.4); r.soft(0.54, 0.05, 0.54, ink, 0, 0.0, 0.01, 0.5).can(0.47, 0.05, 0.47, c, 0, 0.035, 0.01).can(0.4, 0.4, 0.4, s, 0, 0.24, 0.01, 0.25, 0.1); for (const y of [0.09, 0.22]) r.can(w(y) + 0.01, 0.065, w(y) + 0.01, WHITE, 0, 0.0725 + y, 0.01, w(y + 0.065) / w(y), 0.05);
  },
  // ---- Found, and never dealt
  'Pirate hat'(r, c) {
    cap(r, ink, 0.47, 0.2); r.push().move(0, 0.13, -0.2).rx(0.12).ball(0.66, 0.3, 0.06, ink).ball(0.62, 0.26, 0.055, GOLD, 0, 0.026, 0.008).ball(0.6, 0.27, 0.06, ink, 0, 0.004, -0.003); if (!r.far) r.ball(0.13, 0.11, 0.04, WHITE, 0, 0.02, -0.035).soft(0.075, 0.05, 0.035, WHITE, 0, -0.045, -0.035, 0.6).ball(0.034, 0.034, 0.02, ink, -0.03, 0.015, -0.053).ball(0.034, 0.034, 0.02, ink, 0.03, 0.015, -0.053); r.pop();
    for (const e of both) r.push().move(e * 0.21, 0.1, 0.06).ry(-e * 0.45).rz(-e * 0.2).ball(0.06, 0.24, 0.56, ink).pop(); r.push().move(0.2, 0.2, 0).rz(-0.5).ball(0.12, 0.38, 0.05, c, 0, 0.14, 0).pop();
  },
  'Feathered crown'(r, c) {
    band(r, 0.475, GOLD, -0.02, 0.09, 1); disc(r, 0.13, 0.03, GOLD, 0, 0.07, -0.24); disc(r, 0.075, 0.04, c, 0, 0.07, -0.25);
    for (let i = -3; i <= 3; i++) { const h = 0.38 - Math.abs(i) * 0.025; r.push().move(i * 0.055, 0.04, -0.13 + Math.abs(i) * 0.02).rz(-i * 0.27).ball(0.1, h, 0.035, i & 1 ? '#18a877' : LEAF, 0, h / 2, 0).ball(0.075, 0.1, 0.045, i & 1 ? c : yellow, 0, h - 0.06, 0).pop(); }
  },
  'Wizard’s hat'(r, c, t) {
    const s = '#5a43b5'; brim(r, 0.8, s, 0, 0.8, 0.04); r.can(0.46, 0.24, 0.47, s, 0, 0.12, 0.01, 0.55, 0.1); band(r, 0.47, c, 0.015, 0.055, 0.9); r.bone(0, 0.22, 0.01, 0.06, 0.36, 0.03, 0.25, 0.15, s).bone(0.06, 0.36, 0.03, 0.2, 0.42, 0.04, 0.15, 0.06, s); if (r.far) return;
    disc(r, 0.08, 0.03, GOLD, 0, 0.045, -0.24); for (const [x, y, z] of [[-0.09, 0.16, -0.155], [0.1, 0.24, -0.1], [0.17, 0.13, 0.08], [-0.16, 0.13, 0.06], [-0.22, 0.03, -0.24], [0.24, 0.03, 0.22]]) { const k = 0.05 + 0.02 * Math.sin(t * 3 + x * 40); r.ball(k, k, k, '#ffe27a', x, y, z); }
  },
  'Viking helmet'(r, c) {
    cap(r, GREY, 0.49, 0.25, -0.01); band(r, 0.5, GOLD, -0.02, 0.06, 0.99); if (!r.far) r.push().move(0, -0.01, 0.01).rz(up).can(0.52, 0.06, 0.515, GOLD, 0, 0, 0, 1, 0.8).pop(); r.soft(0.06, 0.15, 0.05, GOLD, 0, -0.055, -0.225, 0.6).ball(0.08, 0.08, 0.05, c, 0, 0.05, -0.242);
    for (const e of both) r.push().move(e * 0.23, 0.08, 0.01).rz(-e * 1.2).can(0.15, 0.07, 0.15, c, 0, 0.0, 0).pop().bone(e * 0.24, 0.09, 0.01, e * 0.36, 0.16, 0.01, 0.12, 0.1, cream).bone(e * 0.36, 0.16, 0.01, e * 0.37, 0.34, 0.01, 0.1, 0.025, cream);
  },
  'Space boppers'(r, c, t) {
    r.push().move(0, -0.03, 0.02).rx(up).ring(0.46, 0.06, 0.42, STEEL).pop(); for (const e of both) { r.push().move(e * 0.12, 0.15, 0.02).rz(-e * (0.3 + 0.1 * Math.sin(t * 5 + e))).rx(0.1 * Math.cos(t * 4 + e)); for (let i = 0; i < 4; i++) r.ring(0.055, 0.02, 0.055, c, 0, 0.03 + i * 0.04, 0); r.can(0.02, 0.22, 0.02, STEEL, 0, 0.1, 0).ball(0.15, 0.15, 0.15, '#8dff5a', 0, 0.26, 0); if (!r.far) r.ball(0.04, 0.05, 0.02, WHITE, -0.03, 0.29, -0.065); r.pop(); }
  },
  'Golden crown'(r, c) { band(r, 0.48, GOLD, -0.02, 0.11, 1.04); const n = 8; for (let i = 0; i < n; i++) { r.push().ry(i * Math.PI * 2 / n).move(0, 0, 0.01); const h = i & 1 ? 0.12 : 0.17; r.can(0.13, h, 0.045, GOLD, 0, 0.07 + h / 2, -0.225, 0.2, 0.3); if (!r.far) r.ball(0.05, 0.05, 0.05, i & 1 ? cream : c, 0, 0.09 + h, -0.225).ball(0.055, 0.055, 0.03, i & 1 ? TEAL : c, 0, 0.035, -0.243); r.pop(); } },
  'Rubber duck'(r, c) {
    const s = '#ffd21f'; r.push().move(0, 0.13, 0).ball(0.36, 0.2, 0.42, s, 0, 0.08, 0.02).bone(0, 0.12, 0.15, 0, 0.19, 0.24, 0.12, 0.05, s).ball(0.23, 0.22, 0.22, s, 0, 0.27, -0.09).ball(0.13, 0.045, 0.13, '#ff7a1f', 0, 0.255, -0.21).ring(0.19, 0.05, 0.19, c, 0, 0.175, -0.085);
    if (!r.far) for (const e of both) r.ball(0.05, 0.1, 0.2, s, e * 0.17, 0.1, 0.05).ball(0.03, 0.05, 0.045, ink, e * 0.09, 0.3, -0.155); r.pop();
  },
  'Top hat'(r, c) { const s = '#23222e'; brim(r, 0.7, s, 0, 0.7, 0.04); r.can(0.45, 0.34, 0.46, s, 0, 0.17, 0.01, 1.1, 0.2); band(r, 0.462, c, 0.02, 0.08, 1.02); r.push().move(0.22, 0.14, -0.06).rz(-0.2).ball(0.04, 0.2, 0.1, '#5bc46a').pop(); },
  'Bird’s nest'(r, c, t) {
    const s = '#9a6b3c'; r.can(0.44, 0.12, 0.44, s, 0, 0.09, 0.01, 1.2, 0.8); for (let i = 0; i < (r.far ? 1 : 3); i++) r.push().move(0, 0.1 + i * 0.03, 0.01).ry(i).rz(0.1 * (i - 1)).ring(0.56 - i * 0.02, 0.05, 0.56 - i * 0.02, i & 1 ? '#c99a55' : s).pop(); for (const [x, z] of [[0.09, 0.09], [0.1, -0.07]]) r.ball(0.1, 0.13, 0.1, '#9fe0ea', x, 0.18, z);
    // A chick, which looks about.
    r.push().move(-0.08, 0.15, 0).ry(Math.sin(t * 1.3) * 0.7).ball(0.18, 0.17, 0.19, c, 0, 0.06, 0.01).ball(0.14, 0.14, 0.14, c, 0, 0.18, -0.02).can(0.05, 0.07, 0.04, ORANGE, 0, 0.175, -0.1); if (!r.far) for (const e of both) r.ball(0.024, 0.028, 0.024, ink, e * 0.05, 0.2, -0.07); r.pop();
  },
  Shark(r, c) {
    const s = '#7f93ad'; cap(r, s, 0.5, 0.21, -0.01); hood(r, s); r.ball(0.36, 0.16, 0.42, s, 0, 0.07, -0.2); r.push().move(0, 0.13, 0.06).rx(0.55).ball(0.06, 0.4, 0.2, s, 0, 0.12, 0).pop();
    for (const e of both) { r.ball(0.05, 0.06, 0.06, WHITE, e * 0.145, 0.1, -0.25).ball(0.035, 0.04, 0.045, ink, e * 0.158, 0.1, -0.262); if (!r.far) for (let i = 0; i < 3; i++) r.bone(e * 0.257, -0.06, 0.0 + i * 0.05, e * 0.25, -0.15, 0.0 + i * 0.05, 0.024, 0.024, c); }
    for (let i = r.far ? 3 : -2; i <= 2; i++) r.push().move(i * 0.062, 0.0, -0.345 + Math.abs(i) * 0.03).rz(Math.PI).can(0.05, 0.06, 0.03, WHITE, 0, 0, 0, 0.1, 0.2).pop(); loop(r, 0.4, 0.07, c, -0.33);
  },
};
