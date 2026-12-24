// The biggest pumpkin in the world (dress/states/pumpkin.ts): its skin with a face cut out of it, its flesh, its lid, its candle and its vine.
import type { Clay, P3, Sculpt } from '../sculpt.ts';

type Pt = readonly [number, number];
const SKIN = '#f0832a', DEEP = '#de6c18', FLESH = '#ffc860', VINE = '#4f8a35', LEAF = '#5d9e3f', RIBS = 14;
/** How far out it swells at each height. */
const PROFILE: readonly Pt[] = [[3.3, 0], [3.95, 0.35], [4.45, 1], [4.7, 1.9], [4.72, 2.7], [4.55, 3.5], [4.15, 4.25], [3.5, 4.9], [2.7, 5.3], [1.8, 5.46], [0.9, 5.48], [0.1, 5.42]];
/** The same, smoothly, `v` from 0 to 1 of the way from its foot to its middle. */
function swell(v: number): Pt {
  const u = v * (PROFILE.length - 1), i = Math.min(PROFILE.length - 2, Math.floor(u)), t = u - i, q = (n: number) => PROFILE[Math.min(PROFILE.length - 1, Math.max(0, n))], f = (k: 0 | 1) => { const [a, b, c, d] = [q(i - 1)[k], q(i)[k], q(i + 1)[k], q(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); };
  return [f(0), f(1)];
}
/** A place on its skin, `k` of the way out to it. */
function skin(a: number, v: number, k: number): P3 { const [r, y] = swell(v), groove = 1 - 0.075 * (1 - Math.abs(Math.cos(a * RIBS / 2)) ** 0.7) * Math.min(1, r / 2.5), q = r * groove * k; return [Math.cos(a) * q, k < 1 ? 0.15 + (y - 0.15) * (1 - (1 - k) * 0.55) : y, Math.sin(a) * q]; }

const mirrored = (l: readonly Pt[]): Pt[] => [...l, ...l.slice().reverse().map(([x, y]): Pt => [-x, y])];
/** Seen flat on from the front: the grin, wide enough to walk in at, and an eye. They open wherever the boxes behind them do. */
const GRIN = mirrored([[0.9, -1], [0.9, 0.7], [1.16, 0.7], [1.2, 1.1], [1.48, 1.1], [1.54, 0.9], [2, 1.1], [2.5, 2.7], [1.95, 1.82], [1.5, 1.76], [1.5, 2.12], [1.16, 2.12], [1.14, 1.54], [0.88, 1.54], [0.88, 2.12]]);
const EYE: Pt[] = [[0.42, 2.72], [2.05, 2.78], [1.3, 3.9]], EYES = [EYE, EYE.map(([x, y]): Pt => [-x, y])], BACK: Pt[] = [[0.92, -1], [0.92, 1.6], [0.6, 2.1], [-0.6, 2.1], [-0.92, 1.6], [-0.92, -1]], HATCH: Pt[] = [[-2.32, -1.15], [-1.12, -1.15], [-1.12, 1.15], [-2.32, 1.15]];
/** How far a point is outside an outline, less than 0 inside. */
function outside(l: readonly Pt[], x: number, y: number) {
  let d = Infinity, in_ = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, ay] = l[j], [bx, by] = l[i], dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) in_ = !in_; }
  return in_ ? -d : d;
}
const cut = ([x, y, z]: P3) => { let d = outside(HATCH, x, z) + (y > 4 ? 0 : 9); if (z > 0) { d = Math.min(d, outside(GRIN, x, y)); for (const e of EYES) d = Math.min(d, outside(e, x, y)); } else d = Math.min(d, outside(BACK, x, y)); return d; };

/** Its skin, cut along the outlines, and how each cut goes, for the thickness of it to be seen there. `edge` is told the two ends of each piece of one. */
function shell(c: Clay, k: number, colour: (a: number, v: number) => string, edge?: (a: P3, b: P3) => void) {
  const N = 224, M = 72, inks = new Map<string, { pos: number[]; nor: number[] }>(), grid: { p: P3; n: P3; d: number }[][] = [];
  for (let j = 0; j <= M; j++) grid.push(Array.from({ length: N }, (_, i) => {
    const a = i / N * Math.PI * 2, v = j / M, e = 0.004, p = skin(a, v, k), [q, r, s, t] = [skin(a + e, v, k), skin(a - e, v, k), skin(a, Math.min(1, v + e), k), skin(a, Math.max(0, v - e), k)], u = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], w = [s[0] - t[0], s[1] - t[1], s[2] - t[2]], x = w[1] * u[2] - w[2] * u[1], y = w[2] * u[0] - w[0] * u[2], z = w[0] * u[1] - w[1] * u[0], l = (Math.hypot(x, y, z) || 1) * (k < 1 ? -1 : 1);
    // The cuts go straight in, so what is cut from the skin says what is cut from the flesh behind it.
    return { p, n: [x / l, y / l, z / l] as P3, d: cut(skin(a, v, 1)) };
  }));
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const ink = colour((i + 0.5) / N * Math.PI * 2, (j + 0.5) / M); let to = inks.get(ink); if (!to) inks.set(ink, to = { pos: [], nor: [] });
    const [A, B, C, D] = [grid[j][i], grid[j][(i + 1) % N], grid[j + 1][(i + 1) % N], grid[j + 1][i]];
    for (const tri of [[A, C, B], [A, D, C]]) {
      const l: { p: P3; n: P3 }[] = [], ends: P3[] = [];
      for (let q = 0; q < 3; q++) { const f = tri[q], g = tri[(q + 1) % 3]; if (f.d > 0) l.push(f); if (f.d > 0 !== g.d > 0) { const t = f.d / (f.d - g.d), mix = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], p = mix(f.p, g.p); l.push({ p, n: mix(f.n, g.n) }); if (f.d > 0) ends.unshift(p); else ends.push(p); } }
      if (k < 1) l.reverse();
      for (let q = 2; q < l.length; q++) for (const o of [l[0], l[q - 1], l[q]]) { to.pos.push(...o.p); to.nor.push(...o.n); }
      if (ends.length === 2) edge?.(ends[0], ends[1]);
    }
  }
  for (const [ink, { pos, nor }] of inks) c.mesh(pos, nor, ink);
}
const THICK = 0.8;
/** The way a cut goes, from a point of the skin to the one behind it in the flesh. */
const inward = ([x, y, z]: P3): P3 => [x * THICK, 0.15 + (y - 0.15) * (1 - (1 - THICK) * 0.55), z * THICK];

/** Something round lobed as a pumpkin is, `r` across and `h` high, on the ground at x, z. */
export function gourd(c: Clay, x: number, y: number, z: number, r: number, h: number, a = SKIN, b = DEEP) {
  const n = 8; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; c.ball(r * 0.95, h, r * 0.72, i % 2 ? b : a, x + Math.cos(t) * r * 0.27, y + h / 2, z + Math.sin(t) * r * 0.27, [0, -t, 0], 12); }
  c.tube([[x, y + h * 0.88, z], [x + 0.02, y + h * 1.12, z], [x + r * 0.18, y + h * 1.3, z]], [r * 0.09, r * 0.07, r * 0.06], VINE, { sides: 7, steps: 2 });
}
/** Where the vine goes: along the ground from under it, each stretch hopping up in its middle. */
const VINES: readonly (readonly Pt[])[] = [[[4.2, -1], [6.4, -2.6], [9, -2.2], [11.6, -4.4], [14.6, -4]], [[-3.9, 1.6], [-6, 3.2], [-8.8, 2.6], [-11.4, 4.6], [-13.6, 4]], [[-3.4, -2.8], [-5.4, -5], [-8.4, -4.6], [-10.6, -7.6]], [[2.6, 3.8], [5, 5.6], [8.2, 5], [10.4, 7.6]]];

export const pumpkin: Record<string, Sculpt> = {
  pumpkin: c => shell(c, 1, () => SKIN),
  'pumpkin-flesh'(c) {
    const pos: number[] = [], nor: number[] = [];
    // Lit from in here, so what there is to see of its ribs is in their colours.
    shell(c, THICK, (a, v) => { const rib = Math.abs(Math.cos(a * RIBS / 2)); return rib < 0.34 && v < 0.9 ? SKIN : rib < 0.72 && v < 0.96 ? '#ffc53d' : FLESH; });
    shell({ mesh() {} } as unknown as Clay, 1, () => FLESH, (a, b) => {
      const p = inward(a), q = inward(b), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      for (const [s, order] of [[1, [a, b, q, a, q, p]], [-1, [a, q, b, a, p, q]]] as const) for (const o of order) { pos.push(...o); nor.push(n[0] / l * s, n[1] / l * s, n[2] / l * s); }
    });
    c.mesh(pos, nor, FLESH);
  },
  'pumpkin-candle'(c) {
    c.lathe([[0.55, 0], [0.55, 0.12], [0.42, 0.2], [0.36, 0.3]], '#fff3dc', 0, 0, 0); c.lathe([[0.36, 0.25], [0.36, 1.45], [0.3, 1.55], [0.05, 1.5]], '#f7f1e3', 0, 0, 0);
    for (const [a, l] of [[0.3, 0.7], [1.7, 0.95], [2.9, 0.5], [4.2, 0.8], [5.3, 0.4]]) c.limb([Math.cos(a) * 0.35, 1.48, Math.sin(a) * 0.35], [Math.cos(a) * 0.37, 1.5 - l, Math.sin(a) * 0.37], 0.05, 0.08, '#fff3dc');
    c.limb([0, 1.5, 0], [0.02, 1.72, 0], 0.035, 0.03, '#3a2a20');
  },
  'pumpkin-lid'(c) {
    c.placed([0, 0.09, 0], [0, 0, 0.05], () => {
      c.lathe([[0.05, 0], [1.6, 0], [1.74, 0.12], [1.6, 0.3], [1.2, 0.48], [0.7, 0.56], [0.1, 0.56]], i => Math.floor(i / 3) % 2 ? SKIN : DEEP, 0, 0, 0, { sides: 36 });
      c.lathe([[0.85, 0.52], [0.7, 0.62], [0.42, 0.75], [0.3, 0.9]], '#7c9a3a', 0, 0, 0, { sides: 10 });
      c.tube([[0, 0.6, 0], [0, 1.2, 0], [0.1, 1.75, 0.04], [0.42, 2.2, 0.1], [0.95, 2.4, 0.12]], [0.36, 0.28, 0.24, 0.22, 0.24], VINE, { sides: 7 });
    });
  },
  'pumpkin-vine'(c) {
    // Its middle is half a metre east of the pumpkin's.
    c.placed([-0.5, 0, 0], [0, 0, 0], () => VINES.forEach((l, n) => {
      const path: P3[] = [[l[0][0] * 0.9, 1.5, l[0][1] * 0.9]];
      for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i]; path.push([(ax + bx) / 2, i === 1 ? 1.15 : 0.45, (az + bz) / 2], [bx, 0.14, bz]); }
      c.tube(path, path.map((_, i) => 0.17 - 0.09 * i / path.length), VINE, { sides: 7 });
      // A tendril at each root, and the small ones it left no room for.
      l.slice(1).forEach(([x, z], i) => { const s = n % 2 ? -1 : 1; c.tube(Array.from({ length: 9 }, (_, q): P3 => { const a = q * 0.9, r = 0.32 - q * 0.028; return [x + 0.3 * s + Math.cos(a) * r, 0.12 + q * 0.055, z - 0.35 + Math.sin(a) * r]; }), Array(9).fill(0.03), LEAF, { sides: 5, steps: 2 }); if (!(i % 2)) { const r = 1 + 0.16 * ((n * 3 + i) % 3); gourd(c, x + 0.9, 0, z + 0.6, r, r * 0.68); } });
    }));
  },
};
