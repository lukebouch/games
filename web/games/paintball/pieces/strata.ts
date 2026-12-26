// Red rock in beds: the faces, crags and boulders that Rattlesnake Gulch is built of.
import { type Axis, type Kit, OUT, type Side, hash } from '../../../engine/kit.ts';
import { BEDS, type Flags, SAGE, STRATA } from '../../../engine/pieces/gulch.ts';
import { K1, K2, K3 } from '../../../engine/pieces/parts.ts';

type Stretch = [from: number, to: number];

/** What is left of a to b once the stretches in `cut` are out of it. */
function runs(a: number, b: number, cut: Stretch[]) {
  const out: Stretch[] = [];
  for (const [p, q] of [...cut].sort((i, j) => i[0] - j[0]).concat([[b, b]])) {
    if (Math.min(p, b) - a > 0.5) out.push([a, Math.min(p, b)]);
    a = Math.max(a, q);
  }
  return out;
}

/** A rock face from a to b along an axis at `v` across it, looking `out` (1 or -1), `h` high from y0. */
type Face = { ax: Axis; v: number; a: number; b: number; y0: number; h: number; out: number };
type Rim = { lip?: number; gaps?: Stretch[] };
/** How much taller than a head a face is before it gets ledges and an overhang. */
const TALL = 3.4;

/**
 * Strata on a rock face, their rim `lip` higher than the face and left out in its `gaps`.
 * Decoration: thin where heads pass, so no eye gets inside it, and deep at the foot and under the rim, where it throws
 * shadows.
 */
export function cliff(k: Kit, { ax, v, a, b, y0, h, out }: Face, seed: number, { lip = 0, gaps = [] }: Rim = {}) {
  let n = 0;
  const r = () => hash(seed, n++);
  const tall = h > TALL;
  const put = (u: number, l: number, y: number, t: number, p: number, c: string, f: Flags = {}) => {
    const q = v + out * p;
    const lo = Math.min(v, q);
    const hi = Math.max(v, q);
    return ax === 'x'
      ? k.span(u, y0 + y, lo, u + l, y0 + y + t, hi, c, { deco: true, ...f })
      : k.span(lo, y0 + y, u, hi, y0 + y + t, u + l, c, { deco: true, ...f });
  };
  /** One bed of rock in blocks, each standing out its own way, up to `deep`. Some of a broken bed are missing. */
  const bed = (y: number, t: number, deep: number, c: string, most = 4.8, broken = 0) => {
    for (let u = a; u < b - 0.01;) {
      let l = 1.2 + (most - 1.2) * r();
      if (b - u - l < 1) l = b - u;
      const p = deep * (0.35 + 0.65 * r());
      if (r() >= broken) {
        if (y + t > h && gaps.length) {
          for (const [start, end] of runs(u, u + l, gaps)) put(start, end - start, y, t, p, c);
        } else {
          put(u, l, y, t, p, c);
        }
      }
      u += l;
    }
  };
  /** How far the beds from `y` up stand out. */
  const depth = (y: number) => {
    if (!y) return 0.6;
    return tall && y > 2.9 ? 0.5 : 0.22;
  };
  /** The last bed ends just under the rim. */
  const thickness = (y: number) => {
    if (h - y < 1.4) return h - y - 0.28;
    return y ? 0.45 + 0.7 * r() : 0.4 + 0.35 * r();
  };
  for (let y = 0, i = Math.floor(r() * BEDS); y < h - 0.3; i += 1 + Math.floor(r() * 3)) {
    const t = thickness(y);
    bed(y, t, depth(y), STRATA[i % BEDS]);
    y += t;
  }
  // Ledges over everyone's head, sage clinging to some, and a pale rim that overhangs.
  if (tall) {
    for (let j = 0; j < (b - a) / 7; j++) {
      const l = Math.min(b - a, 1.5 + 3 * r());
      const u = a + (b - a - l) * r();
      const y = 3 + (h - 3.6) * r();
      put(u, l, y, 0.16, 0.5 + 0.35 * r(), K3);
      if (r() < 0.6) put(u + l * 0.3, 0.7, y + 0.16, 0.34, 0.62, SAGE, { breeze: 0.2 });
    }
  }
  bed(h - 0.28, 0.28 + lip, tall ? 0.55 : 0.24, K3, 3.2, 0.2);
}

type Bare = [side: Side, at: number, w: number];
/**
 * A flat-topped rock to walk on, its sides straight for bridges and stairs, with strata all round but where a side is
 * `bare`, for a ladder.
 */
export function crag(k: Kit, w: number, d: number, h: number, seed: number, bare: Bare[] = []) {
  for (let y = 0; y < h; y++) {
    const top = y + 1 >= h;
    k.box(w, Math.min(1, h - y), d, top ? K3 : STRATA[(y + seed) % BEDS], 0, y, 0, top ? {} : { off: true });
  }
  (['n', 's', 'e', 'w'] as const).forEach((side, i) => {
    const [dx, dz] = OUT[side];
    const out = dx || dz;
    const half = (dx ? d : w) / 2 + 0.25;
    const v = (out * (dx ? w : d)) / 2;
    const cuts = bare.filter(gap => gap[0] === side).map(([, at, width]): Stretch => [at - width / 2, at + width / 2]);
    for (const [a, b] of runs(-half, half, cuts)) {
      const face: Face = { ax: dx ? 'z' : 'x', v, a, b, y0: 0, h, out };
      cliff(k, face, seed * 8 + i * 2 + (a > -half ? 1 : 0), { lip: -0.04 });
    }
  });
}

/** A boulder: one solid block nobody stands on, and loose stone on it. */
export function boulder(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c = K2) {
  k.off(w, h, d, c, x, y, z);
  k.deco(w + 0.1, 0.12, d + 0.1, STRATA[1], x, y + h * 0.3, z);
  k.deco(w * 0.4, h * 0.55, d * 0.7, K1, x - w * 0.44, y, z + d * 0.22);
  k.deco(w * 0.5, h * 0.3, d * 0.5, K3, x + w * 0.4, y, z - d * 0.34);
  k.deco(w * 0.7, 0.3, d * 0.7, K3, x + w * 0.08, y + h, z - d * 0.05);
  k.deco(w * 0.35, 0.22, d * 0.4, c, x + w * 0.12, y + h + 0.3, z);
}
