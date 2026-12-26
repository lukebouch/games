// What people left behind. See rising.ts.
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BRASS,
  CREAM,
  GOLD,
  INK,
  IRON,
  PURPLE,
  RED,
  STEEL,
  TAU,
  TEAL,
  WHITE,
  YELLOW,
  ball,
  both,
  clamp,
  disc,
  drum,
  ease,
  sway,
  word,
} from '../../toys/craft.ts';
import { heft, spade } from '../models.ts';
import { shower, puffs, type Rise } from './effects.ts';

/** Left, by somebody large. For a moment it has something to say. */
export function boot(r: Rig, rise: Rise) {
  const { t } = rise;
  const y = heft(t, 0, 0.5, 1.3);
  const talk = t > 0.7 && t < 2.6 ? Math.abs(Math.sin((t - 0.7) * 9)) * (1 - ease(t, 0.5, 2.1)) : 0;
  const gape = 0.14 + 0.42 * talk;
  const L = '#8a5a34';
  const L2 = '#6d4527';
  const L3 = '#a77443';
  r.push()
    .move(0, y + 0.1, -0.1)
    .rz(0.1)
    .rx(-0.08 - talk * 0.08);
  r.up(0.42, 0.68, 0.46, L, 0, 0.3, -0.1)
    .up(0.48, 0.13, 0.52, L3, 0, 0.92, -0.1)
    .up(0.3, 0.02, 0.34, '#2c1c12', 0, 1.045, -0.1);
  r.up(0.42, 0.34, 0.5, L, 0, 0.1, -0.08);
  r.push()
    .move(0, 0.12, 0.12)
    .rx(-gape * 0.5)
    .up(0.42, 0.26, 0.5, L, 0, 0.02, 0.24)
    .up(0.36, 0.1, 0.3, L, 0, 0.26, 0.18)
    .up(0.44, 0.12, 0.13, L2, 0, 0.02, 0.46);
  // There is a hole in it, with a sock in it, with a hole in it.
  r.box(0.16, 0.14, 0.05, '#2c1c12', 0.08, 0.2, 0.51)
    .box(0.11, 0.1, 0.08, RED, 0.08, 0.2, 0.51)
    .box(0.05, 0.05, 0.1, '#eab98d', 0.09, 0.2, 0.51)
    .pop();
  r.push().move(0, 0.1, 0.12).rx(gape).up(0.46, 0.06, 0.62, L2, 0, -0.06, 0.24);
  for (let i = 0; i < 4; i++) r.box(0.03, 0.05, 0.03, STEEL, -0.15 + i * 0.1, 0.01, 0.5);
  r.pop();
  r.up(0.46, 0.12, 0.3, L2, 0, 0.0, -0.18);
  for (let i = 0; i < 4; i++) {
    for (const s of both)
      r.push()
        .move(0, 0.46 + i * 0.13, 0.14)
        .rz(s * 0.5)
        .box(0.24, 0.035, 0.03, YELLOW)
        .pop();
  }
  for (const s of both) {
    r.box(0.05, 0.05, 0.02, BRASS, s * 0.13, 0.46, 0.135).box(0.05, 0.05, 0.02, BRASS, s * 0.13, 0.72, 0.135);
    r.push()
      .move(s * 0.08, 0.4, 0.22)
      .rz(s * 0.5)
      .rx(-0.5)
      .box(0.17, 0.03, 0.03, YELLOW)
      .pop();
  }
  r.push().move(0.26, 0.5, -0.16).rz(-0.2).box(0.03, 0.26, 0.2, L3).pop();
  r.pop();
  puffs(r, t - 0.7, 1.2, '#c9b48a', 0.3, 0.7);
}
/** He was told to wait here with it, and he has. */
export function gnome(r: Rig, rise: Rise) {
  const { t } = rise;
  const y = heft(t, 0, 0.55, 1.5);
  const done = ease(t, 0.4, 2.2);
  const nod = sway(t - 0.6, 2, 2) * 0.16;
  r.push().move(0, y, 0).rx(nod).ry(-0.1);
  r.up(0.5, 0.05, 0.4, '#8b9084');
  for (const s of both) r.up(0.17, 0.15, 0.3, INK, s * 0.11, 0.05, 0.04);
  r.up(0.42, 0.42, 0.32, '#2f6fc4', 0, 0.18, 0)
    .up(0.44, 0.07, 0.34, '#5e3f28', 0, 0.28, 0)
    .box(0.09, 0.08, 0.03, BRASS, 0, 0.315, 0.175);
  r.up(0.34, 0.24, 0.28, '#efb48e', 0, 0.58, 0).box(0.09, 0.08, 0.08, '#e0906e', 0, 0.68, 0.17);
  for (const s of both)
    r.box(0.045, 0.05, 0.02, INK, s * 0.09, 0.74, 0.142).box(0.09, 0.03, 0.03, WHITE, s * 0.09, 0.79, 0.142);
  r.box(0.34, 0.16, 0.12, WHITE, 0, 0.58, 0.13)
    .box(0.26, 0.16, 0.11, WHITE, 0, 0.46, 0.15)
    .box(0.14, 0.12, 0.09, WHITE, 0, 0.36, 0.16);
  drum(r, 0.24, 0.07, '#b92f22', 0.8);
  drum(r, 0.2, 0.17, RED, 0.86);
  drum(r, 0.14, 0.17, RED, 1.02);
  drum(r, 0.08, 0.16, RED, 1.18, 0.02);
  r.push().move(0.05, 1.36, 0).rz(-0.7).box(0.07, 0.16, 0.07, RED).pop();
  // Out it goes, and then he can put his arms down.
  for (const s of both)
    r.push()
      .move(s * 0.24, 0.52, 0.02)
      .rx(-1.45 + 1.25 * done)
      .rz(s * 0.12)
      .box(0.12, 0.34, 0.13, '#2f6fc4', 0, -0.14, 0)
      .box(0.11, 0.1, 0.12, '#efb48e', 0, -0.33, 0)
      .pop();
  r.push().move(-0.17, 0.3, 0.2).rx(0.1);
  r.up(0.12, 0.02, 0.1, INK, 0, -0.11, 0);
  rise.lit(true);
  r.up(0.09, 0.13, 0.08, '#ffd964', 0, -0.09, 0);
  rise.lit(false);
  r.up(0.13, 0.04, 0.11, INK, 0, 0.04, 0).pop();
  r.pop();
}
/** Somebody buried it wound up. */
export function jack(r: Rig, rise: Rise) {
  const { t, clock } = rise;
  const y = heft(t, 0, 0.35, 0.9);
  const wind = clamp((t - 0.35) / 0.8);
  const open = ease(t, 0.12, 1.15);
  const up = open ? 0.82 + 0.75 * sway(t - 1.2, 2.4, 1.6) : 0;
  const lean = open ? 0.55 * sway(t - 1.25, 1.1, 0.9) + Math.sin(clock * 1.1) * 0.05 : 0;
  const S = [RED, YELLOW, TEAL, PURPLE];
  r.push().move(0, y, 0).ry(0.2);
  r.up(0.62, 0.6, 0.62, CREAM);
  for (let i = 0; i < 4; i++) {
    r.push()
      .ry((i * TAU) / 4)
      .box(0.5, 0.48, 0.03, S[i], 0, 0.3, 0.305);
    for (const s of both)
      r.push()
        .move(0, 0.3, 0.325)
        .rz(s * 0.78)
        .box(0.3, 0.08, 0.012, S[(i + 1) % 4])
        .pop();
    r.pop();
  }
  r.push()
    .move(0.34, 0.3, 0)
    .rx(wind * 21);
  drum(r.push().rz(-1.57), 0.04, 0.1, IRON);
  r.pop();
  r.box(0.03, 0.2, 0.04, IRON, 0.1, 0.08, 0).box(0.12, 0.06, 0.06, RED, 0.15, 0.18, 0).pop();
  r.push()
    .move(0, 0.6, -0.31)
    .rx(-2.1 * open)
    .up(0.66, 0.05, 0.66, RED, 0, 0, 0.31)
    .pop();
  if (open) {
    const h = Math.max(0.15, up);
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      r.push()
        .move(Math.sin(lean) * h * u * u, 0.5 + h * u, 0)
        .rz(-lean * u)
        .ry(i * 0.7)
        .box(0.32, 0.04, 0.32, i % 2 ? STEEL : '#9aa6b4')
        .pop();
    }
    r.push()
      .move(Math.sin(lean) * h, 0.52 + h, 0)
      .rz(-lean * 1.3);
    r.up(0.5, 0.1, 0.4, YELLOW);
    for (let i = 0; i < 5; i++)
      r.push()
        .ry((i * TAU) / 5)
        .move(0, 0.03, 0.27)
        .rx(0.5)
        .box(0.17, 0.05, 0.16, i % 2 ? RED : TEAL)
        .pop();
    r.up(0.34, 0.32, 0.3, '#f7d9bd', 0, 0.1, 0);
    ball(r, 0.06, RED, 0, 0.26, 0.18);
    r.box(0.2, 0.05, 0.02, '#b92f22', 0, 0.16, 0.155);
    for (const s of both) {
      r.box(0.06, 0.08, 0.02, INK, s * 0.09, 0.32, 0.155).box(0.07, 0.06, 0.02, '#ff9fb4', s * 0.13, 0.22, 0.153);
      r.push()
        .move(s * 0.1, 0.42, 0)
        .rz(-s * 0.75)
        .up(0.17, 0.34, 0.2, s > 0 ? RED : PURPLE)
        .push()
        .move(0, 0.34, 0)
        .rz(-s * 0.9)
        .up(0.12, 0.16, 0.14, s > 0 ? RED : PURPLE);
      ball(r, 0.055, GOLD, 0, 0.19, 0);
      r.pop().pop();
    }
    r.pop();
  }
  r.pop();
  shower(r, t - 1.18, rise.n, 20, 1.7, 1.9, [RED, YELLOW, TEAL, PURPLE, WHITE]);
}
/** It has been playing to the worms. */
export function wireless(r: Rig, rise: Rise) {
  const { t, real, clock } = rise;
  const y = heft(t, 0, 0.6, 1);
  const on = real > 0.6;
  const jig = on && real < 40 ? Math.sin(clock * 8.4) * 0.05 : 0;
  const up = ease(t, 0.7, 0.9);
  const V = '#8a4f2b';
  const V2 = '#a8683a';
  r.push()
    .move(0, y + Math.abs(jig) * 0.6, 0)
    .rz(jig + 0.04);
  r.up(0.86, 0.5, 0.36, V)
    .up(0.74, 0.1, 0.36, V, 0, 0.5, 0)
    .up(0.56, 0.06, 0.36, V, 0, 0.6, 0)
    .up(0.9, 0.06, 0.4, '#5f3319', 0, 0, 0);
  r.box(0.76, 0.42, 0.02, V2, 0, 0.29, 0.18);
  disc(r, 0.18, 0.03, '#e6cf9a', -0.17, 0.32, 0.19);
  for (let i = 0; i < 4; i++) r.box(0.3, 0.018, 0.02, '#a8874f', -0.17, 0.22 + i * 0.066, 0.215);
  rise.lit(on);
  disc(r, 0.12, 0.03, on ? '#ffe28a' : '#8a7a55', 0.2, 0.37, 0.19);
  rise.lit(false);
  r.push()
    .move(0.2, 0.37, 0.215)
    .rz(Math.sin(clock * 0.9) * 0.9)
    .box(0.014, 0.1, 0.012, RED, 0, 0.045, 0)
    .pop();
  for (let i = 0; i < 3; i++) disc(r, 0.036, 0.05, BRASS, 0.1 + i * 0.1, 0.17, 0.2);
  r.push()
    .move(0.34, 0.55, -0.1)
    .rz(-0.35)
    .up(0.025, 0.1 + 0.75 * up, 0.025, STEEL);
  ball(r, 0.03, RED, 0, 0.12 + 0.75 * up, 0);
  r.pop().pop();
  // Whatever it plays can be seen from a way off.
  if (on && real < 40) {
    for (let i = 0; i < 4; i++) {
      const u = (clock * 0.42 + i / 4) % 1;
      const k = Math.sin(u * Math.PI);
      const x = (i % 2 ? 0.35 : -0.35) + Math.sin(clock * 2 + i) * 0.14;
      const c = [RED, TEAL, PURPLE, YELLOW][i];
      r.push()
        .move(x, 0.75 + 1.3 * u, 0.1)
        .rz(Math.sin(clock * 3 + i) * 0.25)
        .box(0.13 * k, 0.1 * k, 0.05, c)
        .box(0.03 * k, 0.32 * k, 0.05, c, 0.055 * k, 0.15 * k, 0)
        .box(0.12 * k, 0.06 * k, 0.05, c, 0.1 * k, 0.29 * k, 0)
        .pop();
    }
  }
}
/** With his hat on it, so he may be back. */
export function oldSpade(r: Rig, rise: Rise) {
  const { t } = rise;
  const y = heft(t, 0, 0.5, 1.2);
  const wob = sway(t - 0.45, 3, 2.2) * 0.2;
  r.push()
    .move(0, y + 1.0, 0)
    .rz(0.2 + wob)
    .rx(-1.45);
  spade(r, 0, rise.soil, true);
  r.pop();
  r.push()
    .move(-0.21, y + 1.05, 0.14)
    .rz(0.32 + wob)
    .rx(0.12);
  drum(r, 0.36, 0.03, '#e6c778');
  drum(r, 0.2, 0.17, '#efd690', 0.02);
  drum(r, 0.208, 0.05, RED, 0.035);
  r.pop();
  r.push()
    .move(0.05, y + 0.5, 0.2)
    .rz(-0.1 + wob * 0.5)
    .box(0.36, 0.24, 0.02, CREAM);
  word(r, 'GONE', 0, 0.045, 0.015, 0.018, INK);
  word(r, 'FISHING', 0, -0.05, 0.015, 0.0115, INK);
  r.pop();
  r.push().move(0.52, 0.09, 0.3).ry(0.7);
  drum(r, 0.1, 0.17, IRON, -0.02);
  drum(r, 0.105, 0.03, '#7d8797', 0.14);
  r.pop();
}
