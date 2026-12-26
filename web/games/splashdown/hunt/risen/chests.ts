// Things somebody shut up and buried, and what is in them. See rising.ts.
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BRASS,
  CREAM,
  DARK,
  GOLD,
  INK,
  IRON,
  PURPLE,
  RED,
  STEEL,
  TAU,
  TEAL,
  WHITE,
  WOOD,
  ball,
  both,
  clamp,
  disc,
  drum,
  ease,
  hash,
  hop,
  spring,
  word,
} from '../../toys/craft.ts';
import { heft, roll, sideOf } from '../models.ts';
import { coins, shower, puffs, star, twinkle, type Rise } from './effects.ts';

const PINK = '#f29bb2';
const PINK2 = '#d9738f';
const FOAM = '#eefaff';

/** A china pig that somebody fed for years. It comes in half. */
export function savings(r: Rig, rise: Rise) {
  const { t, n } = rise;
  const y = heft(t, 0, 0.45, 1.1);
  const split = spring(t, 1.6, 6, 1);
  const shake = t > 0.55 && t < 1 ? Math.sin(t * 60) * 0.05 : 0;
  r.push()
    .move(0, y + 0.12, 0)
    .rz(shake);
  for (const s of both) {
    r.push()
      .move(s * 0.13 * split, 0, 0)
      .rz(-s * 1.05 * split)
      .move(s * 0.02 * split, 0, 0);
    r.box(0.3, 0.5, 0.74, PINK, s * 0.15, 0.38, 0)
      .box(0.24, 0.62, 0.56, PINK, s * 0.12, 0.38, 0)
      .box(0.36, 0.34, 0.5, PINK, s * 0.18, 0.38, -0.02);
    r.box(0.22, 0.36, 0.2, PINK, s * 0.11, 0.42, 0.42)
      .box(0.1, 0.17, 0.12, PINK2, s * 0.05, 0.38, 0.56)
      .box(0.035, 0.07, 0.02, '#8f3f58', s * 0.045, 0.38, 0.625);
    r.box(0.05, 0.08, 0.02, INK, s * 0.14, 0.52, 0.525)
      .box(0.02, 0.025, 0.01, WHITE, s * 0.13, 0.54, 0.538)
      .push()
      .move(s * 0.17, 0.66, 0.36)
      .rz(-s * 0.4)
      .box(0.13, 0.14, 0.05, PINK2)
      .pop();
    for (const z of [-0.22, 0.2]) r.up(0.13, 0.2, 0.14, PINK2, s * 0.2, -0.02, z);
    if (split > 0.1) r.box(0.02, 0.46, 0.68, '#c9849a', s * 0.006, 0.38, 0);
    else r.box(0.02, 0.03, 0.24, '#8f3f58', s * 0.01, 0.695, 0);
    r.pop();
  }
  r.pop();
  if (t > 1) {
    r.push().move(0, 0.03, 0.05);
    coins(r, n, 0.5 * ease(t, 0.4, 1), 26, 0.34);
    r.pop();
    shower(r, t - 1, n, 22, 1.35, 1.1);
    twinkle(r, rise, 0.1, 0.5, 0.2);
  }
}
/** Bound in brass, with a window in it, and a diver's helmet that has been looking out. */
export function trunk(r: Rig, rise: Rise) {
  const { t } = rise;
  const y = heft(t, 0, 0.6, 1.2);
  const open = spring(t, 1.3, 5, 0.85);
  const up = ease(t, 0.5, 1.05);
  r.push().move(0, y, 0).rz(0.05);
  r.up(0.96, 0.6, 0.62, '#2f6f76').up(1.0, 0.06, 0.66, BRASS, 0, 0, 0).up(1.0, 0.05, 0.66, BRASS, 0, 0.55, 0);
  for (const s of both) {
    for (const z of both) r.up(0.08, 0.6, 0.08, BRASS, s * 0.46, 0, z * 0.29);
  }
  for (const s of both) r.up(0.07, 0.61, 0.64, WOOD, s * 0.27, 0, 0);
  disc(r, 0.15, 0.05, BRASS, 0, 0.31, 0.31);
  disc(r, 0.1, 0.06, '#9fe0ea', 0, 0.31, 0.315);
  r.box(0.84, 0.02, 0.5, '#20474c', 0, 0.595, 0);
  r.push()
    .move(0, 0.6, -0.31)
    .rx(-1.75 * open)
    .move(0, 0, 0.31);
  r.up(0.96, 0.14, 0.62, '#37808a')
    .up(1.0, 0.05, 0.66, BRASS, 0, 0.004, 0)
    .box(0.9, 0.02, 0.56, '#e8d9b4', 0, -0.006, 0);
  for (const s of both) r.up(0.07, 0.15, 0.64, WOOD, s * 0.27, 0.006, 0);
  r.box(0.16, 0.12, 0.05, BRASS, 0, 0.02, 0.33);
  r.pop();
  // Up it looks, and round.
  if (up > 0) {
    r.push()
      .move(0, 0.22 + 0.42 * up, 0)
      .ry(Math.sin((clamp(t - 1.5, 0, 3) * TAU) / 3) * 0.7);
    ball(r, 0.23, '#d99a3a', 0, 0.12, 0);
    drum(r, 0.24, 0.07, BRASS, -0.16);
    disc(r, 0.13, 0.06, BRASS, 0, 0.13, 0.2);
    disc(r, 0.09, 0.07, '#bff0f5', 0, 0.13, 0.205);
    for (const s of both) {
      r.push().ry(s * 1.57);
      disc(r, 0.09, 0.06, BRASS, 0, 0.13, 0.2);
      disc(r, 0.06, 0.07, '#bff0f5', 0, 0.13, 0.205);
      r.pop();
    }
    r.box(0.1, 0.08, 0.1, BRASS, 0, 0.36, 0).pop();
  }
  r.pop();
  puffs(r, t - 0.9, 0.5, '#e6dcc0', 0.3, 1);
}
/** The arrow says which way up it goes. Its sides had only been waiting. */
export function crate(r: Rig, rise: Rise) {
  const { t, n } = rise;
  const y = heft(t, 0, 0.5, 1.2);
  const down = [0.8, 0.92, 1.02, 1.1].map(at => 1 - (t < at ? 1 : Math.max(0, Math.cos(Math.min(1.6, (t - at) * 5)))));
  r.push().move(0, y, 0).ry(0.12);
  r.up(0.86, 0.07, 0.86, DARK);
  for (let i = 0; i < 4; i++) {
    r.push()
      .ry((i * TAU) / 4)
      .move(0, 0.06, 0.42)
      .rx(1.5 * down[i]);
    for (let j = 0; j < 4; j++) r.up(0.21, 0.8, 0.04, j % 2 ? '#c99a62' : '#b98352', -0.315 + j * 0.21, 0, 0);
    for (const h of [0.06, 0.74]) r.box(0.86, 0.09, 0.03, '#9c6b3f', 0, h, 0.03);
    if (i % 2 === 0) {
      r.box(0.07, 0.24, 0.02, RED, 0.2, 0.46, 0.03);
      for (const s of both)
        r.push()
          .move(0.2 + s * 0.055, 0.385, 0.03)
          .rz(-s * 0.85)
          .box(0.05, 0.17, 0.02, RED)
          .pop();
      r.push().move(-0.14, 0.42, 0.03).rz(Math.PI);
      word(r, 'UP', 0, 0, 0, 0.042, RED);
      r.pop();
    }
    r.pop();
  }
  if (t < 0.8) r.up(0.84, 0.05, 0.84, '#b98352', 0, 0.82, 0);
  // Straw, and what else would it be packed in.
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + n;
    const d = 0.36 * Math.sqrt((i + 0.5) / 26);
    r.push()
      .move(Math.cos(a) * d, 0.1 + 0.3 * (1 - d / 0.4) * hash(i, 2) + 0.05, Math.sin(a) * d)
      .ry(a * 1.7)
      .rx((hash(n, i) - 0.5) * 1.1)
      .box(0.34, 0.025, 0.05, i % 3 ? '#efd27a' : '#d9b04e')
      .pop();
  }
  r.pop();
  shower(r, t - 0.8, n, 14, 1.7, 1.5, ['#efd27a', '#d9b04e']);
  puffs(r, t - 0.85, 0.3, '#e6dcc0', 0.6, 0.8);
}
/** Bright steel, riveted by a committee, and let out on the wrong day. */
export function capsule(r: Rig, rise: Rise) {
  const { t, clock } = rise;
  const y = heft(t, 0, 0.7, 1.4);
  const off = ease(t, 0.55, 0.95);
  const roll = hop(t - 1.35, 0.35, 2);
  r.push().move(0, y, 0).rz(0.08);
  drum(r, 0.34, 0.95, STEEL);
  drum(r, 0.37, 0.09, '#8f9bab', 0.06);
  drum(r, 0.37, 0.09, '#8f9bab', 0.82);
  drum(r, 0.355, 0.05, '#e4eaf0', 0.42);
  for (let i = 0; i < 8; i++) {
    r.push().ry((i * TAU) / 8 + 0.2);
    for (const h of [0.1, 0.86]) r.box(0.05, 0.05, 0.03, IRON, 0, h, 0.355);
    r.pop();
  }
  r.box(0.46, 0.26, 0.03, BRASS, 0, 0.62, 0.32).box(0.42, 0.22, 0.035, '#f3d27a', 0, 0.62, 0.322);
  word(r, 'LATER', 0, 0.62, 0.34, 0.02, INK);
  drum(r, 0.3, 0.02, '#23303c', 0.94);
  // Somebody thought that we would like to know what a lamp was.
  if (off > 0) {
    const h = 0.52 * ease(t, 0.5, 1.25);
    r.push().move(0, 0.55 + h, 0);
    rise.lit(true);
    drum(r, 0.13, 0.36, '#ff8a3a', -0.1);
    for (let i = 0; i < 3; i++)
      ball(
        r,
        0.06 + 0.015 * i,
        '#ffe14f',
        0.05 * Math.sin(clock + i * 2),
        0.09 + 0.13 * Math.sin(clock * 0.6 + i * 2.1),
        0.09,
      );
    rise.lit(false);
    drum(r, 0.16, 0.12, BRASS, -0.2);
    drum(r, 0.09, 0.1, BRASS, 0.26);
    r.pop();
  }
  if (off < 1) {
    r.push()
      .move(0, 0.92 + 0.65 * off, 0)
      .ry(off * 9)
      .rz(off * 0.4);
    lid();
    r.pop();
  }
  r.pop();
  if (off >= 1) {
    const k = clamp((t - 1.35) / 0.8);
    r.push()
      .move(
        -0.9 * k * sideOf(rise.n),
        0.14 + (roll ?? 0) + 1.35 * (1 - Math.min(1, (t - 1.35) * 2.6)) ** 2 * (t < 1.75 ? 1 : 0),
        0.35 * k,
      )
      .rz(2.7 * k);
    lid();
    r.pop();
  }
  puffs(r, t - 0.9, 1.3, FOAM, 0.32, 1.7);
  function lid() {
    drum(r, 0.37, 0.08, '#8f9bab');
    drum(r, 0.32, 0.1, STEEL, 0.08);
    drum(r, 0.22, 0.08, STEEL, 0.18);
    drum(r, 0.07, 0.08, RED, 0.26);
  }
}
/** Another of those, in something to keep the wet out. */
export function tube(r: Rig, rise: Rise) {
  const { t, real } = rise;
  const y = heft(t, 0, 0.5, 1.1);
  const off = ease(t, 0.35, 0.8);
  const up = ease(real, 0.45, 1.1);
  const k = clamp((t - 1.1) / 0.7);
  const h = hop(t - 1.15, 0.8, 2);
  r.push().move(0, y, 0).rz(-0.22).rx(0.1);
  drum(r, 0.15, 0.74, '#2f6f76');
  for (const at of [0, 0.32, 0.66]) drum(r, 0.175, 0.08, BRASS, at);
  drum(r, 0.12, 0.02, '#16282b', 0.73);
  for (const s of both)
    r.push()
      .move(0, 0.52, 0.15)
      .rz(s * 0.78)
      .box(0.17, 0.045, 0.02, RED)
      .pop();
  // From here on it is in somebody's hands.
  if (up > 0 && real < 1.85) {
    r.push()
      .move(0, 0.12 + 0.72 * up, 0)
      .ry(real * 4);
    roll(r, 0.6, 0.09);
    r.pop();
    star(r, rise, 0.05, 1.5, 0.1, 0.6 * Math.sin(clamp((real - 1.2) / 0.6) * Math.PI), real * 3);
  }
  if (off < 1) {
    r.push()
      .move(0, 0.72 + 0.4 * off, 0)
      .ry(off * 12);
    drum(r, 0.175, 0.15, BRASS);
    drum(r, 0.09, 0.05, BRASS, 0.15);
    r.pop();
  }
  r.pop();
  if (off >= 1) {
    r.push()
      .move(-0.62 * k * sideOf(rise.n), 0.1 + (h ?? 0) + 1.05 * Math.max(0, 1 - (t - 1.15) * 3), 0.3 * k)
      .rz(1.5 * k)
      .ry(1);
    drum(r, 0.175, 0.15, BRASS);
    drum(r, 0.09, 0.05, BRASS, 0.15);
    r.pop();
  }
}
/** All of it. Whoever it was had been at this for years. */
export function hoard(r: Rig, rise: Rise) {
  const { t, n, clock } = rise;
  const y = heft(t, 0, 0.85, 1.4);
  const open = spring(t, 1, 4.5, 1);
  const W = '#5b3723';
  const W2 = '#7a4d30';
  r.push().move(0, y, -0.1).rx(-0.05);
  r.up(1.34, 0.6, 0.76, W);
  for (let i = 0; i < 5; i++) r.up(0.2, 0.56, 0.78, W2, -0.5 + i * 0.25, 0.02, 0);
  for (const x of [-0.62, -0.22, 0.22, 0.62]) r.up(0.1, 0.62, 0.8, GOLD, x, 0, 0);
  r.up(1.38, 0.08, 0.83, GOLD, 0, 0.004, 0).up(1.38, 0.07, 0.83, GOLD, 0, 0.555, 0);
  disc(r, 0.13, 0.05, GOLD, 0, 0.42, 0.41);
  r.box(0.04, 0.09, 0.03, INK, 0, 0.41, 0.435);
  r.push()
    .move(0, 0.62, -0.38)
    .rx(-1.85 * open)
    .move(0, 0, 0.38);
  r.up(1.34, 0.16, 0.76, W)
    .up(1.28, 0.12, 0.56, W2, 0, 0.16, 0)
    .up(1.2, 0.06, 0.32, W, 0, 0.27, 0)
    .box(1.26, 0.02, 0.68, '#9c2f3c', 0, -0.008, 0);
  for (const x of [-0.62, -0.22, 0.22, 0.62])
    r.up(0.1, 0.18, 0.8, GOLD, x, 0.004, 0).up(0.1, 0.13, 0.6, GOLD, x, 0.17, 0).up(0.1, 0.05, 0.36, GOLD, x, 0.3, 0);
  r.pop();
  if (open > 0.02) {
    rise.lit(true);
    r.up(1.2, 0.04, 0.6, '#ffd75a', 0, 0.56, 0);
    rise.lit(false);
    r.push().move(0, 0.58, 0);
    coins(r, n, 0.5, 24, 0.3);
    r.pop();
    // A crown, a cup and a candlestick, and gems like boiled sweets.
    r.push().move(-0.26, 0.86, 0.05).rz(0.2).ry(0.3);
    drum(r, 0.18, 0.07, GOLD);
    for (let i = 0; i < 6; i++)
      r.push()
        .ry((i * TAU) / 6)
        .box(0.07, 0.14, 0.03, GOLD, 0, 0.12, 0.155)
        .box(0.05, 0.05, 0.03, i % 2 ? RED : TEAL, 0, 0.035, 0.175)
        .pop();
    r.pop();
    r.push().move(0.34, 0.7, 0.02).rz(-0.24);
    drum(r, 0.11, 0.04, '#e4eaf0');
    drum(r, 0.03, 0.17, '#e4eaf0', 0.03);
    drum(r, 0.13, 0.18, '#e4eaf0', 0.19);
    drum(r, 0.1, 0.02, '#b3204a', 0.36);
    r.pop();
    r.push().move(0.08, 0.82, -0.12).rz(0.1);
    drum(r, 0.03, 0.4, BRASS);
    for (const s of both)
      r.box(0.2, 0.035, 0.035, BRASS, s * 0.1, 0.24, 0).up(0.045, 0.16, 0.045, CREAM, s * 0.19, 0.25, 0);
    r.up(0.045, 0.16, 0.045, CREAM, 0, 0.4, 0).pop();
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + 1;
      r.push()
        .move(Math.cos(a) * 0.42, 0.7 + 0.05 * (i % 2), Math.sin(a) * 0.22)
        .ry(a)
        .rz(0.78)
        .box(0.1, 0.1, 0.1, [RED, TEAL, PURPLE, '#4fbf4a'][i % 4])
        .pop();
    }
  }
  r.pop();
  shower(r, t - 1.02, n, 40, 2.1, 1.9);
  if (open > 0.02) {
    for (let i = 0; i < 3; i++) {
      const u = (clock * 0.7 + i * 0.37) % 1;
      if (u < 0.35)
        star(
          r,
          rise,
          (hash(i, Math.floor(clock * 0.7 + i * 0.37)) - 0.5) * 1.1,
          0.8 + 0.3 * hash(i, 2),
          0.3,
          0.5 * Math.sin((u / 0.35) * Math.PI),
          u * 5,
        );
    }
  }
}
