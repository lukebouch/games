// What comes up out of a hole, each by its place in FINDS: how it gets out, what it does then, and how it is left lying
// for the rest of the match. All stand in the hole and face whoever dug, along +z, and all is at rest in the end. None
// needs a browser.
import type { Rig } from '../../../kit/three/rig.ts';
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
  YELLOW,
  ball,
  both,
  clamp,
  disc,
  drum,
  ease,
  hash,
  hop,
  spring,
  sway,
  word,
} from '../toys/craft.ts';
import { FINDS, type FindId } from './finds.ts';
import { heft, roll, sideOf, spade, type Soil } from './models.ts';
import { RUNS } from './told.ts';

/**
 * `t` is seconds since it began to come up, as good as for ever for those who asked for less motion, and `real` is that
 * in any case. `clock` only goes on, `n` is which hole, and what is drawn while `lit` shines.
 */
export type Rise = { t: number; real: number; clock: number; n: number; soil: Soil; lit(on: boolean): void };
type Look = (r: Rig, q: Rise) => void;
/** Seconds until whatever is under there has had enough (server.ts SURPRISE). */
const SURPRISE = 0.75;
const PINK = '#f29bb2';
const PINK2 = '#d9738f';
const BONE = '#f1ead6';
const BONE2 = '#d8cdb0';
const FUR = '#4a4350';
const FUR2 = '#5f5768';
const GREEN = '#5da345';
const GREEN2 = '#7cc05a';
const GREEN3 = '#417a33';
const SHELL = '#fbf3dc';
const SPOT = '#4fb3a5';
const FOAM = '#eefaff';
const WATER = '#58b9e4';
const WATER2 = '#9fdcf2';

/** Gold in a heap, by the middle of its foot. */
function coins(r: Rig, n: number, wide: number, many: number, high = 0.1) {
  for (let i = 0; i < many; i++) {
    const a = i * 2.4 + n;
    const d = wide * Math.sqrt((i + 0.5) / many);
    const y = high * (1 - (d / wide) ** 1.5);
    r.push()
      .move(Math.cos(a) * d, y + 0.02, Math.sin(a) * d)
      .ry(a)
      .rx((hash(i, n) - 0.5) * 0.9)
      .rz((hash(n, i) - 0.5) * 0.7);
    r.box(0.13, 0.03, 0.09, i % 4 ? GOLD : '#ffe07a')
      .box(0.09, 0.031, 0.13, i % 4 ? GOLD : '#ffe07a')
      .pop();
  }
}
/** Gold thrown up out of it, `t` seconds ago, to lie all round. */
function shower(
  r: Rig,
  t: number,
  n: number,
  many: number,
  wide: number,
  up: number,
  c: readonly string[] = [GOLD, '#ffe07a', '#f0a818'],
) {
  if (t > 0) {
    for (let i = 0; i < many; i++) {
      const h = hop(t - 0.02 * i, up * (0.6 + 0.6 * hash(i, 5)), 2);
      const k = clamp((t - 0.02 * i) / 1.1);
      const a = i * 2.4 + n;
      const d = 0.25 + (wide - 0.25) * hash(n, i) * (k * (2 - k));
      if (t > 0.02 * i)
        r.push()
          .move(Math.cos(a) * d, 0.03 + (h ?? 0), Math.sin(a) * d)
          .ry(a + (h ? t * 7 : 0))
          .rx(h ? t * 13 : 0)
          .box(0.12, 0.028, 0.08, c[i % c.length])
          .box(0.08, 0.029, 0.12, c[i % c.length])
          .pop();
    }
  }
}
/** Steam, or dust, in puffs that climb and are gone, `t` seconds from the first. */
function puffs(r: Rig, t: number, long: number, c: string, wide = 0.25, up = 1.6) {
  if (t > 0 && t < long + 1.2) {
    for (let i = 0; i < 12; i++) {
      const at = t - (i * long) / 12;
      const u = at / 1.2;
      if (u <= 0 || u >= 1) continue;
      const a = i * 2.4;
      const k = 0.14 + 0.3 * u;
      r.push()
        .move(Math.cos(a) * wide * (0.6 + u), 0.2 + up * u, Math.sin(a) * wide * (0.6 + u))
        .ry(a + u)
        .rx(u * 2)
        .box(k * (1 - u * u), k * (1 - u * u), k * (1 - u * u), c)
        .pop();
    }
  }
}
/** A star of light, `k` big. */
const star = (r: Rig, q: Rise, x: number, y: number, z: number, k: number, turn: number) => {
  if (k > 0.02) {
    q.lit(true);
    r.push()
      .move(x, y, z)
      .rz(turn)
      .box(k, k * 0.09, k * 0.09, '#fffbe0')
      .box(k * 0.09, k, k * 0.09, '#fffbe0')
      .pop();
    q.lit(false);
  }
};
const twinkle = (r: Rig, q: Rise, x: number, y: number, z: number) => {
  const u = (q.clock * 0.6 + q.n * 0.37) % 1;
  if (u < 0.3)
    star(
      r,
      q,
      x + 0.3 * (hash(Math.floor(q.clock * 0.6), q.n) - 0.5),
      y,
      z,
      0.42 * Math.sin((u / 0.3) * Math.PI),
      u * 6,
    );
};

const LOOKS: Record<FindId, Look> = {
  /** A china pig that somebody fed for years. It comes in half. */
  savings(r, q) {
    const { t, n } = q;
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
      twinkle(r, q, 0.1, 0.5, 0.2);
    }
  },
  /** Bound in brass, with a window in it, and a diver's helmet that has been looking out. */
  trunk(r, q) {
    const { t } = q;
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
  },
  /** The arrow says which way up it goes. Its sides had only been waiting. */
  crate(r, q) {
    const { t, n } = q;
    const y = heft(t, 0, 0.5, 1.2);
    const down = [0.8, 0.92, 1.02, 1.1].map(
      at => 1 - (t < at ? 1 : Math.max(0, Math.cos(Math.min(1.6, (t - at) * 5)))),
    );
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
  },
  /** Bright steel, riveted by a committee, and let out on the wrong day. */
  capsule(r, q) {
    const { t, clock } = q;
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
      q.lit(true);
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
      q.lit(false);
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
          -0.9 * k * sideOf(q.n),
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
  },
  /** Left, by somebody large. For a moment it has something to say. */
  boot(r, q) {
    const { t, n } = q;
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
    void n;
  },
  /**
   * In his nightcap, and he would like a word. After that there is only as much of him as it takes to see that you have
   * gone.
   */
  mole(r, q) {
    const { t, real, clock } = q;
    const a = Math.min(real, t);
    const out = ease(a, 0.22, SURPRISE - 0.12);
    const back = ease(a, 0.7, 5.6);
    const cross = a > SURPRISE && a < 5.6 ? 1 : 0;
    const peer = 0.5 + 0.5 * Math.sin(clock * 0.45 + q.n);
    // First there is only earth on the move.
    if (a < SURPRISE) {
      for (let i = 0; i < 7; i++) {
        const g = i * 2.4;
        r.push()
          .move(Math.cos(g) * 0.26, 0.05 + 0.1 * Math.abs(Math.sin(a * 22 + i)), Math.sin(g) * 0.26)
          .ry(g + a * 3)
          .box(0.2, 0.16, 0.2, q.soil[i % 3])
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
  },
  /** Nobody had drawn that on the plan. */
  main(r, q) {
    const { real, clock, n } = q;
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
    q.lit(false);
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
  },
  /** The rest of it has been asleep since before there was an island. */
  toe(r, q) {
    const { t, clock } = q;
    const y = heft(t, 0.1, 1.1, 1.5);
    const curl = t > 1.5 && t < 3.4 ? Math.sin((t - 1.5) * 9) * 0.16 * (1 - ease(t, 1.9, 1.5)) : 0;
    const idle = Math.max(0, Math.sin(clock * 0.31 + q.n)) ** 20 * Math.sin(clock * 9) * 0.06;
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
  },
  /** He was told to wait here with it, and he has. */
  gnome(r, q) {
    const { t } = q;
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
    q.lit(true);
    r.up(0.09, 0.13, 0.08, '#ffd964', 0, -0.09, 0);
    q.lit(false);
    r.up(0.13, 0.04, 0.11, INK, 0, 0.04, 0).pop();
    r.pop();
  },
  /** Whatever it was keeping in goes round, and down. */
  plug(r, q) {
    const { t, real, clock, n } = q;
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
        .move(
          x * (1 - u) + s * -0.4 * u + w * (1 - u),
          0.07 + (h ?? 0) * (1 - u) * 0.9 + 0.1 * (1 - u),
          z * (1 - u) + w,
        )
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
  },
  /** Warm, and knocking. Who is in it is drawn by the show from then on, as they go. */
  egg(r, q) {
    const { t, n } = q;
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
  },
  /** Somebody buried it wound up. */
  jack(r, q) {
    const { t, clock } = q;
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
    shower(r, t - 1.18, q.n, 20, 1.7, 1.9, [RED, YELLOW, TEAL, PURPLE, WHITE]);
  },
  /** It has been playing to the worms. */
  wireless(r, q) {
    const { t, real, clock } = q;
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
    q.lit(on);
    disc(r, 0.12, 0.03, on ? '#ffe28a' : '#8a7a55', 0.2, 0.37, 0.19);
    q.lit(false);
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
  },
  /** His hand is up. It has been up for some time. */
  hand(r, q) {
    const { t, clock } = q;
    const y = heft(t, 0.05, 0.7, 1.5);
    const wave = t > 0.9 && t < 3.2 ? Math.sin((t - 0.9) * 11) * 0.32 * (1 - ease(t, 0.5, 2.7)) : 0;
    const thumb = ease(t, 0.35, 3.1);
    const tap = Math.max(0, Math.sin(clock * 0.37 + q.n)) ** 24 * Math.sin(clock * 13) * 0.12;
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
  },
  /** With his hat on it, so he may be back. */
  spade(r, q) {
    const { t } = q;
    const y = heft(t, 0, 0.5, 1.2);
    const wob = sway(t - 0.45, 3, 2.2) * 0.2;
    r.push()
      .move(0, y + 1.0, 0)
      .rz(0.2 + wob)
      .rx(-1.45);
    spade(r, 0, q.soil, true);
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
  },
  /** Another of those, in something to keep the wet out. */
  tube(r, q) {
    const { t, real } = q;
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
      star(r, q, 0.05, 1.5, 0.1, 0.6 * Math.sin(clamp((real - 1.2) / 0.6) * Math.PI), real * 3);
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
        .move(-0.62 * k * sideOf(q.n), 0.1 + (h ?? 0) + 1.05 * Math.max(0, 1 - (t - 1.15) * 3), 0.3 * k)
        .rz(1.5 * k)
        .ry(1);
      drum(r, 0.175, 0.15, BRASS);
      drum(r, 0.09, 0.05, BRASS, 0.15);
      r.pop();
    }
  },
  /** All of it. Whoever it was had been at this for years. */
  hoard(r, q) {
    const { t, n, clock } = q;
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
      q.lit(true);
      r.up(1.2, 0.04, 0.6, '#ffd75a', 0, 0.56, 0);
      q.lit(false);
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
            q,
            (hash(i, Math.floor(clock * 0.7 + i * 0.37)) - 0.5) * 1.1,
            0.8 + 0.3 * hash(i, 2),
            0.3,
            0.5 * Math.sin((u / 0.35) * Math.PI),
            u * 5,
          );
      }
    }
  },
};
const ALL = FINDS.map(f => LOOKS[f.id]);
/** Draws whatever `what` of FINDS is. */
export const rising = (r: Rig, what: number, q: Rise) => ALL[what]?.(r, q);
