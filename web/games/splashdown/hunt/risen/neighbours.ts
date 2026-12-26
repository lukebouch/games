// Whoever was down there already, or a part of them. See rising.ts.
import type { Rig } from '../../../../kit/three/rig.ts';
import { SURPRISE } from '../told.ts';
import { BRASS, INK, TAU, WHITE, ball, both, clamp, disc, drum, ease, hop } from '../../toys/craft.ts';
import { heft } from '../models.ts';
import { type Rise } from './effects.ts';

const BONE = '#f1ead6';
const BONE2 = '#d8cdb0';
const FUR = '#4a4350';
const FUR2 = '#5f5768';
const GREEN = '#5da345';
const GREEN2 = '#7cc05a';
const GREEN3 = '#417a33';
const SHELL = '#fbf3dc';
const SPOT = '#4fb3a5';

/**
 * In his nightcap, and he would like a word. After that there is only as much of him as it takes to see that you have
 * gone.
 */
export function mole(r: Rig, rise: Rise) {
  const { t, real, clock } = rise;
  const a = Math.min(real, t);
  const out = ease(a, 0.22, SURPRISE - 0.12);
  const back = ease(a, 0.7, 5.6);
  const cross = a > SURPRISE && a < 5.6 ? 1 : 0;
  const peer = 0.5 + 0.5 * Math.sin(clock * 0.45 + rise.n);
  // First there is only earth on the move.
  if (a < SURPRISE) {
    for (let i = 0; i < 7; i++) {
      const g = i * 2.4;
      r.push()
        .move(Math.cos(g) * 0.26, 0.05 + 0.1 * Math.abs(Math.sin(a * 22 + i)), Math.sin(g) * 0.26)
        .ry(g + a * 3)
        .box(0.2, 0.16, 0.2, rise.soil[i % 3])
        .pop();
    }
  }
  if (out <= 0) return;
  r.push()
    .move(
      0,
      -0.95 +
        0.95 * out +
        0.22 * Math.sin(clamp((a - SURPRISE + 0.12) / 0.35) * Math.PI) -
        back * (0.72 - 0.1 * peer) +
        cross * Math.abs(Math.sin(a * 11)) * 0.05,
      0,
    )
    .ry(cross * Math.sin(a * 5) * 0.22);
  drum(r, 0.34, 0.42, FUR);
  drum(r, 0.31, 0.34, FUR, 0.4);
  drum(r, 0.24, 0.12, FUR, 0.72);
  r.box(0.34, 0.4, 0.08, FUR2, 0, 0.24, 0.29);
  r.box(0.24, 0.17, 0.16, FUR2, 0, 0.55, 0.3)
    .box(0.13, 0.1, 0.1, '#ff8fa8', 0, 0.58, 0.41)
    .box(0.14, 0.05 + 0.05 * cross * Math.abs(Math.sin(a * 14)), 0.03, '#7a2536', 0, 0.45, 0.36);
  for (const s of both) {
    r.box(0.07, 0.05, 0.03, WHITE, s * 0.12, 0.69, 0.27).box(0.035, 0.045, 0.035, INK, s * 0.11, 0.685, 0.275);
    r.push()
      .move(s * 0.12, 0.75, 0.28)
      .rz(s * (0.42 * (cross || 0.45)))
      .box(0.14, 0.04, 0.04, '#2d2933')
      .pop();
    for (let i = 0; i < 2; i++)
      r.push()
        .move(s * 0.14, 0.55 - i * 0.04, 0.37)
        .rz(s * (i * 0.3 - 0.1))
        .box(0.2, 0.012, 0.012, '#d9d2e2', s * 0.08, 0, 0)
        .pop();
    // Those hands were made for shaking at people.
    const w = cross ? Math.sin(a * 17 + (s > 0 ? Math.PI : 0)) : 0;
    r.push()
      .move(s * 0.3, 0.42, 0.06)
      .rz(s * (0.7 + 0.95 * cross + 0.3 * w))
      .rx(-0.5 * cross)
      .box(0.14, 0.3, 0.16, FUR, 0, -0.1, 0)
      .box(0.26, 0.16, 0.12, '#ff9fb4', 0, -0.3, 0);
    for (let i = 0; i < 4; i++) r.box(0.04, 0.11, 0.05, BONE, -0.095 + i * 0.063, -0.42, 0.02);
    r.pop();
  }
  r.push().move(0, 0.82, 0).rz(-0.14);
  drum(r, 0.27, 0.09, WHITE);
  for (let i = 0; i < 4; i++) drum(r, 0.23 - i * 0.05, 0.12, i % 2 ? WHITE : '#5b8fd8', 0.08 + i * 0.1, i * 0.05);
  r.push()
    .move(0.2, 0.46, 0)
    .rz(-1.3 + (cross ? Math.sin(a * 11) * 0.4 : Math.sin(clock) * 0.06))
    .box(0.09, 0.26, 0.09, '#5b8fd8', 0, 0.1, 0);
  ball(r, 0.08, WHITE, 0, 0.27, 0);
  r.pop().pop().pop();
}
/** The rest of it has been asleep since before there was an island. */
export function toe(r: Rig, rise: Rise) {
  const { t, clock } = rise;
  const y = heft(t, 0.1, 1.1, 1.5);
  const curl = t > 1.5 && t < 3.4 ? Math.sin((t - 1.5) * 9) * 0.16 * (1 - ease(t, 1.9, 1.5)) : 0;
  const idle = Math.max(0, Math.sin(clock * 0.31 + rise.n)) ** 20 * Math.sin(clock * 9) * 0.06;
  r.push()
    .move(0, y - 0.1, -0.05)
    .rx(0.12 + curl + idle);
  drum(r, 0.52, 0.42, GREEN);
  r.push()
    .move(0, 0.4, 0.02)
    .rx(0.12 + curl);
  drum(r, 0.47, 0.36, GREEN2);
  drum(r, 0.5, 0.07, GREEN3, 0.0);
  r.push()
    .move(0, 0.34, 0.03)
    .rx(0.16 + curl);
  drum(r, 0.41, 0.26, GREEN);
  drum(r, 0.44, 0.06, GREEN3, 0.0);
  drum(r, 0.29, 0.1, GREEN2, 0.25);
  // It could do with a trim.
  r.push().move(0, 0.24, 0.16).rx(0.35);
  r.up(0.42, 0.3, 0.26, BONE2, 0, -0.06, 0)
    .up(0.32, 0.22, 0.2, BONE, 0, 0.22, 0.03)
    .up(0.2, 0.17, 0.14, BONE, 0, 0.42, 0.07)
    .up(0.09, 0.1, 0.08, WHITE, 0, 0.57, 0.1);
  r.pop().pop();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    r.push()
      .ry(a)
      .box(0.12, 0.1, 0.05, i % 2 ? GREEN3 : GREEN2, 0, 0.1 + 0.03 * (i % 4), 0.45)
      .pop();
  }
  r.pop();
  for (let i = 0; i < 6; i++)
    r.push()
      .ry((i * TAU) / 6 + 0.3)
      .box(0.15, 0.12, 0.05, i % 2 ? GREEN3 : GREEN2, 0, 0.2, 0.5)
      .pop();
  r.pop();
}
/** Warm, and knocking. Who is in it is drawn by the show from then on, as they go. */
export function egg(r: Rig, rise: Rise) {
  const { t, n } = rise;
  const y = heft(t, 0, 0.5, 1.2);
  const k = ease(t, 0.35, 1.75);
  const knock = t > 0.6 && t < 1.75 ? Math.sin(t * 26) * 0.09 * (Math.sin(t * 7) > -0.2 ? 1 : 0) : 0;
  r.push()
    .move(0, y - 0.05, 0)
    .rz(knock + 0.06)
    .rx(knock * 0.6)
    .scale(1.18);
  drum(r, 0.28, 0.14, SHELL, 0);
  drum(r, 0.37, 0.3, SHELL, 0.1);
  for (let i = 0; i < 5; i++)
    r.push()
      .ry(i * 1.35 + n)
      .box(0.13, 0.1 + 0.03 * (i % 2), 0.05, SPOT, 0, 0.17 + 0.05 * (i % 3), 0.33)
      .pop();
  for (let i = 0; i < 8; i++)
    r.push()
      .ry((i * TAU) / 8)
      .move(0, 0.4, 0.32)
      .rz(0.78)
      .box(0.17, 0.17, 0.04, SHELL)
      .pop();
  if (k > 0) drum(r, 0.3, 0.02, '#e2cfa0', 0.32);
  if (t > 1.1 && k <= 0) {
    for (let i = 0; i < 5; i++)
      r.push()
        .ry(i * 0.3 - 0.6)
        .move(0, 0.43, 0.365)
        .rz(i % 2 ? 0.8 : -0.8)
        .box(0.16, 0.02, 0.02, INK)
        .pop();
  }
  if (k < 1) {
    r.push()
      .move(0, 0.4 + k * 0.7, k * -0.5)
      .rx(-k * 2);
    cap();
    r.pop();
  }
  // Good morning.
  if (k > 0 && t < 2.35) {
    r.push().move(0, 0.18 + 0.2 * k, 0);
    r.box(0.29, 0.27, 0.27, '#5fbf6a', 0, 0.2, 0).box(0.21, 0.13, 0.12, '#8fdc84', 0, 0.14, 0.18);
    for (const s of both)
      r.box(0.03, 0.1, 0.08, INK, s * 0.146, 0.24, 0.07).box(0.034, 0.03, 0.03, WHITE, s * 0.147, 0.27, 0.085);
    r.pop();
  }
  r.pop();
  if (k >= 1) {
    const h = hop(t - 2.1, 0.3, 2);
    r.push()
      .move(0.15, 0.08 + (h ?? 0), -0.78)
      .rx(-2.6)
      .rz(0.3);
    cap();
    r.pop();
  }
  function cap() {
    drum(r, 0.35, 0.17, SHELL, -0.02);
    drum(r, 0.29, 0.16, SHELL, 0.14);
    drum(r, 0.2, 0.12, SHELL, 0.28);
    drum(r, 0.1, 0.05, SHELL, 0.39);
    for (let i = 0; i < 4; i++)
      r.push()
        .ry(i * 1.7 + 1)
        .box(0.13, 0.09, 0.05, SPOT, 0, 0.05, 0.32)
        .pop();
  }
}
/** His hand is up. It has been up for some time. */
export function hand(r: Rig, rise: Rise) {
  const { t, clock } = rise;
  const y = heft(t, 0.05, 0.7, 1.5);
  const wave = t > 0.9 && t < 3.2 ? Math.sin((t - 0.9) * 11) * 0.32 * (1 - ease(t, 0.5, 2.7)) : 0;
  const thumb = ease(t, 0.35, 3.1);
  const tap = Math.max(0, Math.sin(clock * 0.37 + rise.n)) ** 24 * Math.sin(clock * 13) * 0.12;
  r.push()
    .move(0, y - 0.1, 0)
    .rz(0.06);
  for (const s of both) r.limb(s * 0.075, 0, 0, s * 0.05, 0.72, 0, 0.075, s > 0 ? BONE : BONE2);
  r.box(0.26, 0.1, 0.13, BONE2, 0, 0.02, 0).up(0.2, 0.26, 0.05, '#5b6b8c', 0, -0.02, 0.06);
  // What is left of a sleeve, and a watch that has stopped.
  drum(r, 0.19, 0.16, '#5b6b8c', 0.02);
  r.up(0.22, 0.06, 0.17, '#6d4527', 0, 0.56, 0);
  disc(r, 0.07, 0.03, BRASS, 0, 0.59, 0.1);
  disc(r, 0.05, 0.035, WHITE, 0, 0.59, 0.1);
  r.push().move(0, 0.74, 0).rz(wave).rx(tap);
  r.box(0.2, 0.08, 0.1, BONE2, 0, 0.03, 0);
  for (let i = 0; i < 4; i++) {
    const x = -0.105 + i * 0.07;
    const bend = 1.5 * thumb;
    const l = [0.13, 0.155, 0.15, 0.12][i];
    r.up(0.045, 0.17, 0.06, i % 2 ? BONE : BONE2, x, 0.06, 0);
    r.push()
      .move(x, 0.24, 0)
      .rz((i - 1.5) * -0.08 * (1 - thumb))
      .rx(bend)
      .up(0.05, l, 0.055, BONE)
      .move(0, l, 0)
      .rx(bend * 1.05)
      .up(0.045, l * 0.85, 0.05, BONE2, 0, 0.012, 0)
      .pop();
  }
  r.push()
    .move(0.13, 0.1, 0.02)
    .rz(-1.0 + 1.0 * thumb)
    .up(0.055, 0.14, 0.06, BONE)
    .move(0, 0.15, 0)
    .rz(0.25 - 0.3 * thumb)
    .up(0.05, 0.13, 0.055, BONE2)
    .pop();
  r.pop().pop();
}
