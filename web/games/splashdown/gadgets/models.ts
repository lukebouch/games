// The jetpack, the grappling hook and the golden key, out of boxes: lying about, and on whoever has them.
import { key } from '../chests/model.ts';
import { STEEL } from '../../../engine/look.ts';
import { tint } from '../../../engine/look.ts';
import { C } from '../../../engine/look.ts';
import { GOLD } from '../screen/look.ts';
import * as Round from '../poster/body-things.ts';
import type { Rig } from '../../../kit/three/rig.ts';

const { ink, cream, yellow } = C, Q = Math.PI / 4;
/** What each is coloured, as finds too. */
export const JETS = '#e2483d', HOOK = '#8a6cf0', ROPE = '#d9b77a', KEY = GOLD;
const DARK = tint(JETS, 0.7), TWINE = tint(ROPE, 0.78), OLD = tint(KEY, 0.72), HIDE = '#7a4526';

/** How far each rocket is from the middle, by itself and with an air tank between them, and how far down its nozzle ends. */
const APART = 0.18, WIDE = 0.33, NOZZLE = -0.42;
/** A rocket standing up, its middle at the rig. `s` is which side it is on. */
function rocket(r: Rig, s: number) {
  if (r.smooth) { Round.rocket(r, s); return; }
  r.box(0.21, 0.46, 0.21, JETS).push().ry(Q).box(0.18, 0.46, 0.18, tint(JETS, 1.15)).pop();
  r.box(0.218, 0.07, 0.218, cream, 0, 0.1, 0).box(0.218, 0.035, 0.218, yellow, 0, 0.03, 0);
  r.box(0.17, 0.09, 0.17, cream, 0, 0.27, 0).box(0.1, 0.09, 0.1, cream, 0, 0.35, 0).box(0.05, 0.06, 0.05, JETS, 0, 0.42, 0);
  r.box(0.14, 0.07, 0.14, STEEL, 0, -0.26, 0).box(0.2, 0.1, 0.2, ink, 0, -0.34, 0).box(0.13, 0.03, 0.13, '#ff9a2f', 0, -0.385, 0);
  r.push().move(s * 0.14, -0.16, 0).rz(s * 0.2).box(0.12, 0.2, 0.04, DARK).pop().box(0.04, 0.18, 0.13, DARK, 0, -0.17, 0.14);
}
/** Both, and the box of works between them, or over the tank of whoever wears one. */
export function jetpack(r: Rig, tanked = false) {
  for (const s of [-1, 1]) { r.push().move(s * (tanked ? WIDE : APART), 0, 0); rocket(r, s); r.pop(); }
  if (tanked && r.smooth) { r.bone(-0.3, 0.16, 0.12, 0.3, 0.16, 0.12, 0.06, 0.06, STEEL); return; }
  if (r.smooth) { Round.jetworks(r); return; }
  if (tanked) { r.box(0.6, 0.06, 0.06, STEEL, 0, 0.16, 0.12); return; }
  r.box(0.2, 0.3, 0.16, ink, 0, 0.03, -0.02).box(0.14, 0.14, 0.03, cream, 0, 0.08, 0.075).push().move(0, 0.08, 0.095).rz(0.7).box(0.025, 0.09, 0.01, JETS).pop().box(0.32, 0.05, 0.06, STEEL, 0, -0.14, 0.02);
}
/** On their back, with the straps round them. The rig is at the middle of their back (screen/models.ts BACK). */
export function wornJets(r: Rig, tanked: boolean) {
  jetpack(r.push().move(0, 0, 0.13), tanked); r.pop();
  if (r.smooth) { Round.harness(r, ink, yellow, !tanked); return; }
  if (!tanked) for (const s of [-1, 1]) r.box(0.08, 0.05, 0.46, DARK, s * 0.17, 0.25, -0.16).box(0.08, 0.42, 0.04, DARK, s * 0.17, 0.05, -0.4);
  r.box(0.66, 0.07, 0.03, DARK, 0, -0.16, -0.4).box(0.12, 0.1, 0.03, yellow, 0, -0.16, -0.42);
}
/** What burns under each rocket, from the same place as wornJets. `k` is how hard, 0 to 1, and `t` seconds for the flicker. */
export function flames(r: Rig, tanked: boolean, k: number, t: number) {
  for (const s of [-1, 1]) {
    const f = k * (0.85 + 0.15 * Math.sin(t * 61 + s) + 0.12 * Math.sin(t * 37 + s * 2));
    r.push().move(s * (tanked ? WIDE : APART), NOZZLE, 0.13).ry(t * 9 * s);
    if (r.smooth) { Round.flame(r, f); r.pop(); continue; }
    r.box(0.19, 0.26 * f, 0.19, '#ff7a1a', 0, -0.13 * f, 0).box(0.14, 0.34 * f, 0.14, '#ffb52e', 0, -0.36 * f, 0).box(0.09, 0.46 * f, 0.09, '#fff2b8', 0, -0.2 * f, 0).box(0.07, 0.24 * f, 0.07, '#ff9a2f', 0, -0.62 * f, 0);
    r.pop();
  }
}

/** The hook alone, its four prongs forward along -z, tied at the rig. */
export function grapnel(r: Rig) {
  if (r.smooth) { Round.grapnel(r); return; }
  r.box(0.07, 0.07, 0.34, STEEL, 0, 0, -0.17).box(0.1, 0.1, 0.07, HOOK, 0, 0, -0.03).box(0.11, 0.11, 0.09, tint(STEEL, 0.75), 0, 0, -0.34);
  for (let i = 0; i < 4; i++) r.push().move(0, 0, -0.34).rz(i * Math.PI / 2 + Q).limb(0, 0.03, 0, 0, 0.2, -0.05, 0.05, STEEL).limb(0, 0.2, -0.05, 0, 0.24, 0.1, 0.045, STEEL).box(0.035, 0.035, 0.07, cream, 0, 0.245, 0.14).pop();
}
/** Rope wound up, standing on edge across x. */
function coil(r: Rig, wide: number) {
  if (r.smooth) { Round.coil(r, wide); return; }
  for (let i = 0; i < 8; i++) { const a = i * Q; r.push().rx(a).box(0.1, 0.075, wide * 0.86, i & 1 ? ROPE : TWINE, 0, wide, 0).pop(); }
  r.box(0.13, 0.05, 0.1, HOOK, 0, wide, 0).box(0.13, 0.05, 0.1, HOOK, 0, -wide, 0);
}
/** The hook and all its rope, about its middle. */
export function hookAndLine(r: Rig) {
  coil(r.push().move(0, -0.14, 0.02).ry(Math.PI / 2), 0.24); r.pop();
  grapnel(r.push().move(0, -0.12, -0.12).rx(Math.PI / 2).scale(1.55)); r.pop();
}
/** On their right hip. The hook isn't there while it is `out`. */
export function wornHook(r: Rig, out: boolean) {
  r.push().move(r.smooth ? 0.29 : 0.35, -0.4, -0.14);
  coil(r, 0.13);
  if (!out) { grapnel(r.push().move(0.08, -0.12, 0).rx(-Math.PI / 2 + 0.15).scale(0.8)); r.pop(); }
  r.pop();
}

/** Standing up, its bow at the top. */
export function goldKey(r: Rig) {
  if (r.smooth) { key(r, 0.86); return; }
  for (let i = 0; i < 8; i++) r.push().move(0, 0.24, 0).rz(i * Q).box(0.17, 0.075, 0.1, i & 1 ? KEY : tint(KEY, 1.2), 0, 0.165, 0).pop();
  r.push().move(0, 0.24, 0).rz(Q).box(0.12, 0.12, 0.08, '#e8303a').box(0.06, 0.06, 0.1, '#ff8f8f').pop();
  r.box(0.09, 0.5, 0.09, KEY, 0, -0.18, 0).box(0.15, 0.05, 0.13, OLD, 0, 0.04, 0).box(0.13, 0.04, 0.12, OLD, 0, -0.04, 0);
  r.box(0.2, 0.08, 0.075, KEY, 0.12, -0.37, 0).box(0.07, 0.05, 0.075, KEY, 0.185, -0.31, 0).box(0.15, 0.07, 0.075, KEY, 0.1, -0.23, 0).box(0.11, 0.04, 0.11, OLD, 0, -0.44, 0);
}
/** On a cord at their left hip, swinging a little. */
export function wornKey(r: Rig, t: number) {
  r.push().move(r.smooth ? -0.29 : -0.36, -0.3, -0.1).rx(Math.sin(t * 2.3) * 0.12).box(0.03, 0.12, 0.03, HIDE, 0, -0.04, 0).move(0, -0.26, 0).ry(Math.PI / 2).scale(0.42); goldKey(r); r.pop();
}
