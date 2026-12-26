// The island's own works, that nobody had drawn on the plan. See rising.ts.
import type { Rig } from '../../../../kit/three/rig.ts';
import { RUNS, SURPRISE } from '../told.ts';
import { BRASS, INK, STEEL, TAU, both, clamp, drum, ease, hash, hop } from '../../toys/craft.ts';
import { sideOf } from '../models.ts';
import { type Rise } from './effects.ts';

const FOAM = '#eefaff';
const WATER = '#58b9e4';
const WATER2 = '#9fdcf2';

/** Nobody had drawn that on the plan. */
export function main(r: Rig, rise: Rise) {
  const { real, clock, n } = rise;
  const on = real > SURPRISE && real < RUNS;
  const k = !on ? 0 : Math.min(1, (real - SURPRISE) * 4) * Math.min(1, (RUNS - real) / 1.6);
  const wet = Math.min(1, real / 3);
  const shake = on ? Math.sin(clock * 47) * 0.012 : 0;
  r.push().move(shake, 0, 0).ry(0.5);
  r.push()
    .move(0, 0.06, 0)
    .rz(Math.PI / 2);
  drum(r, 0.17, 1.5, '#3f7fa8', -0.75);
  for (const x of [-0.62, -0.2, 0.2, 0.62]) drum(r, 0.215, 0.09, '#2f6386', x - 0.045);
  r.pop();
  for (const s of both)
    r.push()
      .move(s * 0.09, 0.22, 0)
      .rz(-s * 0.7)
      .box(0.035, 0.2, 0.2, '#5f9fc4')
      .pop();
  r.pop();
  drum(r, 0.95 * wet, 0.028, WATER, -0.01);
  drum(r, 0.72 * wet, 0.034, WATER2, -0.01);
  if (real < SURPRISE) {
    for (let i = 0; i < 6; i++) {
      const u = (real * 3 + i * 0.17) % 1;
      const a = i * 2.4;
      r.push()
        .move(Math.cos(a) * u * 0.7, 0.2 + 1.4 * u * (1 - u), Math.sin(a) * u * 0.7)
        .ry(a)
        .box(0.05, 0.12, 0.05, FOAM)
        .pop();
    }
    return;
  }
  if (k <= 0) {
    const u = (clock * 0.8) % 1;
    if (clock > 0) r.box(0.04, 0.07, 0.04, WATER2, 0.12, 0.3 + 0.5 * u * (1 - u), 0.06);
    return;
  }
  // A column of it, never the same twice, that breaks at the top and comes down all round.
  const high = 6.2 * k;
  rise.lit(false);
  r.up(0.3, high * 0.7, 0.3, WATER2, 0, 0.1, 0);
  for (let i = 0; i < 26; i++) {
    const u = (i / 26 + clock * (1.5 + 0.5 * hash(i, 8))) % 1;
    const a = i * 2.4 + clock * 2;
    const d = 0.1 + 0.26 * u * u + 0.05 * Math.sin(clock * 23 + i);
    const w = (0.13 + 0.12 * hash(i, 9)) * (1 + 0.5 * u);
    r.push()
      .move(Math.cos(a) * d, 0.1 + high * u * 0.95, Math.sin(a) * d)
      .ry(a)
      .rx(0.05 + 0.12 * u)
      .box(w, high * (0.17 - 0.09 * u), w, i % 5 === 0 ? WATER : i % 2 ? FOAM : WATER2)
      .pop();
  }
  for (let i = 0; i < 46; i++) {
    const u = (hash(i, 1) + clock * (0.55 + 0.18 * hash(i, 2))) % 1;
    const a = i * 2.4 + n;
    const out = (0.5 + 1.9 * hash(i, 4)) * u;
    const top = high * (0.8 + 0.25 * hash(i, 6));
    const y = top * (1 - (u * 1.02) ** 2) + 1.2 * k * u * (1 - u) * 4;
    const s = (0.09 + 0.17 * hash(3, i)) * (1 - 0.4 * u);
    if (y > 0)
      r.push()
        .move(Math.cos(a) * out, y, Math.sin(a) * out)
        .ry(a)
        .rx(u * 5)
        .box(s, s * 1.5, s, i % 3 ? WATER2 : FOAM)
        .pop();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + clock * 0.7;
    const d = 0.75 + 0.5 * ((i * 0.37 + clock * 1.7) % 1);
    r.push()
      .move(Math.cos(a) * d, 0.05, Math.sin(a) * d)
      .ry(a)
      .box(0.16, 0.09, 0.16, FOAM)
      .pop();
  }
}
/** Whatever it was keeping in goes round, and down. */
export function plug(r: Rig, rise: Rise) {
  const { t, real, clock, n } = rise;
  const s = sideOf(n);
  const h = hop(t - 0.25, 1.5, 2, 0.3);
  const k = clamp((t - 0.25) / 1.3);
  const run = real > 0.25 && real < 15 ? 1 - ease(real, 6, 9) : 0;
  drum(r, 0.62, 0.05, '#7f8a96', -0.005);
  drum(r, 0.5, 0.055, '#c8d2dc', -0.005);
  drum(r, 0.42, 0.06, '#1b2027', -0.005);
  for (let i = 0; i < 4; i++)
    r.push()
      .ry((i * TAU) / 8)
      .box(0.84, 0.02, 0.05, '#8f9bab', 0, 0.05, 0)
      .pop();
  if (run > 0) {
    drum(r, 0.98 * Math.sqrt(run), 0.075, WATER, -0.005);
    for (let i = 0; i < 15; i++) {
      const u = (i / 15 + clock * 0.28) % 1;
      const a = i * 2.4 + clock * 3 + u * 5;
      const d = 0.95 * run * (1 - u) + 0.05;
      r.push()
        .move(Math.cos(a) * d, 0.085 - 0.03 * u, Math.sin(a) * d)
        .ry(-a - 0.4)
        .box(0.05, 0.02, 0.24 * (1 - u * 0.6), i % 2 ? FOAM : WATER2)
        .pop();
    }
    drum(r, 0.13 * run, 0.08, '#1b2027', 0);
  }
  if (t <= 0.25) {
    drum(r, 0.44, 0.14, INK, 0.02);
    ring(0, 0.16, 0);
    return;
  }
  const x = -s * 1.05 * k;
  const z = 0.4 * k;
  const y = 0.02 + (h ?? 0);
  r.push()
    .move(x, y + 0.12 * (h ? 1 : 0), z)
    .rx(h === null ? 0.12 : t * 8);
  drum(r, 0.46, 0.09, INK);
  drum(r, 0.38, 0.09, '#3a4152', 0.07);
  r.pop();
  if (h === null) ring(x, 0.17, z);
  else ring(x, y + 0.3, z);
  // A chain, to where a chain would have to go.
  for (let i = 0; i < 11; i++) {
    const u = (i + 0.5) / 11;
    const w = Math.sin(u * 9 + n) * 0.1;
    r.push()
      .move(x * (1 - u) + s * -0.4 * u + w * (1 - u), 0.07 + (h ?? 0) * (1 - u) * 0.9 + 0.1 * (1 - u), z * (1 - u) + w)
      .ry(u * 3)
      .rx(i % 2 ? 1.2 : 0)
      .box(0.05, 0.03, 0.13, i % 2 ? STEEL : '#9aa6b4')
      .pop();
  }
  function ring(a: number, b: number, c: number) {
    r.push().move(a, b, c);
    drum(r, 0.08, 0.05, BRASS);
    r.push().move(0, 0.11, 0);
    for (let i = 0; i < 6; i++)
      r.push()
        .rz((i * TAU) / 6)
        .box(0.09, 0.03, 0.03, BRASS, 0, 0.075, 0)
        .pop();
    r.pop().pop();
  }
}
