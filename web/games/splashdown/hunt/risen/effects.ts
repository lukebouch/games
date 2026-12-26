// What comes up out of a hole throws up: gold, steam and stars. And what each of them goes by.
import type { Rig } from '../../../../kit/three/rig.ts';
import { GOLD, clamp, hash, hop } from '../../toys/craft.ts';
import type { Soil } from '../models.ts';

/**
 * `t` is seconds since it began to come up, as good as for ever for those who asked for less motion, and `real` is that
 * in any case. `clock` only goes on, `n` is which hole, and what is drawn while `lit` shines.
 */
export type Rise = { t: number; real: number; clock: number; n: number; soil: Soil; lit(on: boolean): void };

/** Gold in a heap, by the middle of its foot. */
export function coins(r: Rig, n: number, wide: number, many: number, high = 0.1) {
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
export function shower(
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
export function puffs(r: Rig, t: number, long: number, c: string, wide = 0.25, up = 1.6) {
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
export const star = (r: Rig, rise: Rise, x: number, y: number, z: number, k: number, turn: number) => {
  if (k > 0.02) {
    rise.lit(true);
    r.push()
      .move(x, y, z)
      .rz(turn)
      .box(k, k * 0.09, k * 0.09, '#fffbe0')
      .box(k * 0.09, k, k * 0.09, '#fffbe0')
      .pop();
    rise.lit(false);
  }
};
export const twinkle = (r: Rig, rise: Rise, x: number, y: number, z: number) => {
  const u = (rise.clock * 0.6 + rise.n * 0.37) % 1;
  if (u < 0.3)
    star(
      r,
      rise,
      x + 0.3 * (hash(Math.floor(rise.clock * 0.6), rise.n) - 0.5),
      y,
      z,
      0.42 * Math.sin((u / 0.3) * Math.PI),
      u * 6,
    );
};
