// Old stone, moss and iron, which Splashdown's landmarks away from its towns share.
import { hash, type Kit, type Side } from '../../../../engine/kit.ts';

export const OLD = ['#9b988f', '#aaa69b', '#8b8983', '#b7b2a6'];
export const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
export const IRON = '#3f4654';

/** Old stones showing here and there on a wall that faces a side, `v` out from the middle, from `a` to `b` along it. */
export function weathered(
  k: Kit,
  side: Side,
  v: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  seed: number,
  cs: readonly string[] = OLD,
  moss = 0.2,
  skip: (u: number, y: number) => boolean = () => false,
) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0, n = ((b - a) * (y1 - y0)) / 1.9; i < n; i++) {
    const u = a + 0.5 + (b - a - 1) * hash(i, seed, 141);
    const y = y0 + 0.1 + (y1 - y0 - 0.7) * hash(i, seed, 142);
    const w = 0.6 + 0.6 * hash(i, seed, 143);
    const c = hash(i, seed, 144) < moss ? MOSS[i % 3] : cs[i % cs.length];
    if (skip(u, y)) continue;
    const depth = 0.08 + (i % 4) * 0.018;
    k.deco(along ? w : depth, 0.42, along ? depth : w, c, along ? u : s * v, y, along ? s * v : u);
  }
}

/** Ivy hanging from `top` down a wall. */
export const ivy = (k: Kit, side: Side, v: number, u: number, w: number, top: number, drop: number, seed: number) => {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0; i < w / 0.55; i++) {
    const l = drop * (0.4 + 0.6 * hash(i, seed, 145));
    const x = u - w / 2 + 0.3 + i * 0.55;
    k.deco(
      along ? 0.5 : 0.14,
      l,
      along ? 0.14 : 0.5,
      ['#4f8f3f', '#5fa24a', '#3f7d3a'][i % 3],
      along ? x : s * (v + 0.06),
      top - l,
      along ? s * (v + 0.06) : x,
      { breeze: 0.08 },
    );
  }
};
