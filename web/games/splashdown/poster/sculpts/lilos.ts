// What blew off the beach (dress/states/lilos.ts): the flamingo, and the rest of the toys. All of it is full of air, so it is fat, with a seam round it and a shine on top. The sea is at y 0 in all that is `placed` here.
import type { Clay, P3, Sculpt } from '../sculpt.ts';

const HOT = '#ff7fae', DEEP = '#ff8ab5', INK = '#2d3142', WHITE = '#f7f1e3', BROWN = '#6b4a1e', CROC = '#5cb94e', DARK = '#3f8a4a', PALE = '#a6e06a', SKY = '#4a8fe0', RED = '#e2483d', GOLD = '#ffc53d', TEAL = '#1f9e9a', NAVY = '#27406b';
const both = [-1, 1] as const;
/** Where the light catches it: a stroke along points on its skin. */
const shine = (c: Clay, points: readonly P3[], w = 0.09) => c.tube(points, points.map((_, i) => i && i < points.length - 1 ? [w, 0.03] : [w * 0.5, 0.02]), WHITE, { sides: 4, steps: 2 });

function flamingo(c: Clay) {
  // A ring to walk round, a little flat on top, with a floor to it.
  c.lathe(Array.from({ length: 19 }, (_, i) => { const a = (i / 18 - 0.25) * Math.PI * 2, f = (v: number) => Math.sign(v) * Math.abs(v) ** 0.8; return [2.47 + 0.95 * f(Math.cos(a)), 0.2 + 0.65 * f(Math.sin(a))] as const; }), HOT, 0, 0, 0, { sides: 48 });
  c.lathe([[1.75, 0.12], [1.3, 0.2], [0.9, 0.19], [0.5, 0.2], [0, 0.2]], '#ffd3e2', 0, 0, 0, { sides: 32 });
  for (const [a, b] of [[2, 2.75], [2.95, 3.1], [3.75, 4.3]]) shine(c, Array.from({ length: 5 }, (_, i): P3 => { const t = a + (b - a) * i / 4; return [Math.cos(t) * 2.86, 0.8, Math.sin(t) * 2.86]; }));
  // Its neck, up in front and over, and its head.
  c.tube([[2.2, 0.3, 0], [2.72, 1.15, 0], [2.97, 2.2, 0], [2.9, 3.2, 0], [2.62, 4.15, 0], [2.2, 4.95, 0], [1.85, 5.65, 0], [2, 6.2, 0]], [0.72, 0.62, 0.55, 0.52, 0.5, 0.5, 0.55, 0.6], HOT, { sides: 16, steps: 3 });
  c.ball(1.95, 1.62, 1.44, HOT, 2.08, 6.28, 0, [0, 0, -0.12], 24);
  // The bill, bent down at the end as they are.
  c.tube([[2.75, 6.05, 0], [3.3, 6.08, 0], [3.8, 5.95, 0], [4.14, 5.62, 0], [4.2, 5.28, 0]], [[0.4, 0.44], [0.38, 0.38], [0.34, 0.34], [0.28, 0.28], [0.12, 0.12]], (_, j) => j < 10 ? WHITE : INK, { sides: 14, steps: 3 });
  for (const s of both) {
    c.ball(0.52, 0.56, 0.2, WHITE, 2.36, 6.38, s * 0.66, [s * -0.14, 0, 0], 18); c.ball(0.27, 0.34, 0.14, INK, 2.43, 6.36, s * 0.75, [s * -0.14, 0, 0], 14); c.ball(0.1, 0.1, 0.06, WHITE, 2.49, 6.44, s * 0.83, undefined, 8);
    c.tube([[2.04, 6.42, s * 0.71], [2.13, 6.62, s * 0.68], [2.34, 6.72, s * 0.64], [2.56, 6.66, s * 0.63]], [0.035, 0.05, 0.05, 0.035], INK, { sides: 6 }); for (const [x, y] of [[1.88, 6.64], [2.02, 6.8]]) c.limb([x + 0.2, y - 0.1, s * 0.69], [x, y, s * 0.76], 0.035, 0.02, INK);
    // Wings: feathers laid one on another, each up at its end.
    for (let i = 0; i < 3; i++) { const x = -0.35 - i * 0.35, y = 0.8 + i * 0.36, l = 1.2 - i * 0.27, z = s * (2.9 + i * 0.1); c.tube([[x + l - 0.15, y - 0.06, z - s * 0.12], [x, y + 0.02, z + s * 0.04], [x - l * 0.8, y + 0.08, z - s * 0.1], [x - l - 0.3, y + 0.42, z - s * 0.32]], [[0.3, 0.2], [0.33, 0.24], [0.3, 0.2], [0.16, 0.1]], i % 2 ? HOT : DEEP, { sides: 10, steps: 3 }); }
  }
  shine(c, [[1.72, 6.96, 0.34], [2, 7.0, 0.36], [2.3, 6.95, 0.34]], 0.07); shine(c, [[3.12, 1.6, 0.4], [3.3, 2.3, 0.38], [3.24, 3, 0.36]], 0.06);
  // A step up at the back, its tail over that, and where the air goes in.
  c.hull([[-4.05, 0.5, -0.32, 0.27], [-3.9, 0.7, -0.4, 0.34], [-3.4, 0.75, -0.4, 0.35], [-2.95, 0.7, -0.4, 0.35]], DEEP, { square: 3.6 });
  for (const [z, y, x] of [[-0.36, 1.85, -3.35], [0.36, 1.85, -3.35], [0, 2.2, -3.5]]) c.tube([[-2.85, 0.7, z * 0.6], [-3.05, 1.2, z * 0.9], [x, y - 0.1, z]], [[0.28, 0.26], [0.32, 0.28], [0.16, 0.12]], z ? HOT : DEEP, { sides: 10, steps: 3 });
  c.can(0.1, 0.08, 0.2, WHITE, -3.2, 0.82, 1.2, [0.2, 0, 0.3], 10); c.ball(0.2, 0.1, 0.2, WHITE, -3.23, 0.92, 1.22, [0.2, 0, 0.3], 10);
}
function croc(c: Clay) {
  // Its back is flat to walk on. Round its middle goes the seam, which is its mouth as well.
  const S = 32; c.hull([[-0.55, 0.26, -0.24, 0.36], [-0.4, 0.4, -0.38, 0.48], [0, 0.5, -0.44, 0.5], [0.9, 0.47, -0.45, 0.5], [1.55, 0.69, -0.45, 0.5], [2.1, 0.78, -0.45, 0.5], [3.1, 0.95, -0.45, 0.5], [4.2, 1, -0.45, 0.5], [5.25, 0.95, -0.45, 0.5], [6.3, 0.8, -0.45, 0.5], [7.35, 0.56, -0.45, 0.5], [8.2, 0.4, -0.42, 0.5], [8.7, 0.28, -0.3, 0.48], [8.95, 0.12, -0.1, 0.4]], i => i === 8 || i === 23 ? DARK : i > 8 && i < 23 ? PALE : CROC, { square: 3, sides: S, steps: 2 });
  const out = (x: number) => x < 1 ? 0.48 : 0.48 + (x - 1) * 0.34;
  for (const s of both) {
    c.ball(0.72, 0.8, 0.52, CROC, 2.12, 0.64, s * 0.45, undefined, 14); c.ball(0.36, 0.42, 0.4, WHITE, 1.86, 0.78, s * 0.47, undefined, 12); c.ball(0.14, 0.3, 0.13, INK, 1.7, 0.79, s * 0.49, undefined, 10);
    c.ball(0.34, 0.24, 0.28, CROC, -0.24, 0.5, s * 0.22, undefined, 12); c.ball(0.08, 0.1, 0.12, INK, -0.36, 0.56, s * 0.24, undefined, 8);
    for (let i = 0; i < 6; i++) { const x = -0.15 + i * 0.38; c.can(0.1, 0.01, 0.24, WHITE, x, -0.07, s * out(x), [Math.PI, 0, 0], 8); }
    for (const x of [3.1, 6.3]) { const z = s * (x > 5 ? 1.05 : 1.2); c.tube([[x - 0.1, 0.05, s * 0.8], [x - 0.02, 0.06, z], [x - 0.25, 0.03, z + s * 0.42]], [[0.3, 0.16], [0.28, 0.16], [0.24, 0.12]], CROC, { sides: 8, steps: 2 }); for (const j of [-1, 0, 1]) c.ball(0.17, 0.15, 0.26, WHITE, x - 0.3 + j * 0.18, 0.03, z + s * (0.62 - Math.abs(j) * 0.06), [0, j * s * 0.3, 0], 6); }
    for (let i = 3; i < 9; i++) { const w = [1.9, 2, 1.9, 1.6, 1.1, 0.7][i - 3] * 0.26; c.lathe([[0.22, -0.03], [0.18, 0.1], [0.1, 0.21], [0.01, 0.26]], PALE, i * 1.05, 0.5, s * w, { sides: 8 }); }
  }
  shine(c, [[3.9, 0.5, -0.12], [4.7, 0.5, -0.12], [5.5, 0.5, -0.1]], 0.1);
}
function isle(c: Clay) {
  c.lathe(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.25) * Math.PI * 2; return [2.15 + 0.38 * Math.cos(a), 0.02 + 0.4 * Math.sin(a)] as const; }), (i, j) => i % 4 < 1 && j > 5 && j < 9 ? WHITE : SKY, 0, 0, 0, { sides: 40 });
  c.lathe([[2.1, 0.28], [1.95, 0.4], [1.6, 0.46], [0.8, 0.48], [0, 0.48]], '#ffe39a', 0, 0, 0, { sides: 28 });
  // Its trunk is blown up a piece at a time, and leans.
  const lean = (h: number): P3 => { const i = h / 0.58; return [-0.9 + i * i * 0.028, 0.45 + h, -0.6]; };
  for (let i = 0; i < 6; i++) { const [x, y, z] = lean(i * 0.58 + 0.29), r = 0.3 - i * 0.014; c.placed([x, y, z], [0, 0, -(2 * i + 1) * 0.045], () => c.lathe([[r * 0.8, -0.34], [r * 0.95, -0.24], [r * 1.02, 0], [r * 1.12, 0.2], [r * 0.95, 0.33], [0.05, 0.35]], i % 2 ? '#c98d4d' : '#8a5a34', 0, 0, 0, { sides: 14 })); }
  const [hx, hy, hz]: P3 = [-0.02, 3.95, -0.6];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898 + 0.3, l = i % 2 ? 2.35 : 2.15, d = i % 2 ? 1 : 0.8, at = (u: number, h: number): P3 => [hx + Math.cos(a) * l * u, hy + h, hz + Math.sin(a) * l * u];
    // Notched along both edges, with a rib down the middle.
    const M = 15, rows = Array.from({ length: M }, (_, j) => { const u = j / (M - 1), y = 0.12 + 0.42 * Math.sin(u * 2.2) - d * u * u * 1.05, w = 0.5 * Math.sin(Math.min(1, u * 1.25 + 0.12) * Math.PI * 0.5) * (1 - u ** 3.2) * (j % 3 === 2 ? 0.7 : 1) + 0.02; return [-1, -0.55, 0, 0.55, 1].map((v): P3 => { const [x, h, z] = at(u, y - Math.abs(v) ** 1.5 * w * 0.5); return [x + Math.sin(a) * v * w, h, z - Math.cos(a) * v * w]; }); });
    c.loft(rows, i % 2 ? '#8bc34f' : '#4fae4a', { both: true }); c.tube([0, 0.3, 0.6, 0.9].map(u => at(u, 0.13 + 0.42 * Math.sin(u * 2.2) - d * u * u * 1.05)), [0.07, 0.06, 0.05, 0.02], i % 2 ? '#4fae4a' : '#8bc34f', { sides: 4, steps: 2 });
  }
  for (const [a, b] of [[0.28, 0.16], [-0.24, 0.24], [0, -0.3]]) c.ball(0.38, 0.4, 0.38, BROWN, hx + a, hy - 0.12, hz + b, undefined, 10);
  // A drink, with the paper umbrella that the size of everything else would lead you to expect.
  c.placed([1.15, 0.47, 0.8], [0, 0, 0], () => {
    c.lathe([[0.24, 0], [0.27, 0.05], [0.29, 0.4], [0.32, 0.85], [0.35, 0.88], [0.35, 0.95], [0.29, 0.95], [0.27, 0.84], [0, 0.84]], (_, j) => j < 2 ? '#ff6f61' : j < 3 ? '#ffb347' : j < 6 ? WHITE : '#ffb347', 0, 0, 0, { sides: 20 });
    c.limb([-0.05, 0.6, -0.05], [-0.42, 2.18, -0.3], 0.03, 0.03, WHITE); c.placed([-0.41, 1.86, -0.3], [-0.12, 0, 0.2], () => c.lathe([[0.86, 0], [0.45, 0.16], [0.02, 0.3]], i => i >> 1 & 1 ? '#f58fa6' : TEAL, 0, 0, 0, { sides: 12, both: true })); c.limb([0.12, 0.6, 0.08], [0.26, 1.35, 0.2], 0.035, 0.035, RED);
    c.ball(0.2, 0.2, 0.2, RED, 0.18, 0.95, -0.12, undefined, 10);
  });
}

export const lilos: Record<string, Sculpt> = {
  'lilos-flamingo'(c) { c.placed([0, 0.5, 0], [0, 0, 0], () => {
    flamingo(c);
    // A flip-flop, for scale.
    c.placed([5.6, 0.04, -5.8], [0, 0.7, 0], () => { const sole = Array.from({ length: 24 }, (_, i): [number, number] => { const a = i / 24 * Math.PI * 2, x = Math.cos(a) * 0.52; return [x, Math.sin(a) * (0.2 + 0.05 * Math.sin(x * 4)) + 0.03 * Math.cos(x * 5)]; }); c.board(sole, 0.1, TEAL, [0, 0, 0], [-Math.PI / 2, 0, 0]); for (const s of both) c.tube([[0.3, 0.05, 0.02], [0.12, 0.15, s * 0.12], [-0.12, 0.05, s * 0.19]], [0.03, 0.035, 0.03], GOLD, { sides: 6 }); });
  }); },
  lilos(c) {
    c.placed([-6.4, 0.5, 8.6], [0, 0, 0], () => croc(c)); c.placed([4.4, 0.5, 5.4], [0, 0, 0], () => isle(c));
    // A lilo that has gone down.
    for (let i = 0; i < 5; i++) c.tube([-1.2, -0.4, 0.4, 1.2].map((z, j): P3 => [-4.4 + i * 0.38 + 0.12 * (i - 2) * z, 0.5 + [0.05, -0.02, 0.03, 0.1][j] - (i === 3 ? 0.03 : 0), -9 + z]), Array(4).fill([0.2, 0.07]), i % 2 ? WHITE : NAVY, { sides: 8 });
  },
  'lilos-banana'(c) {
    c.placed([1, 0.5, 2.2], [0, 0, 0], () => {
      const at = (u: number): P3 => { const t = 0.95 - 0.35 * u * u; return [u * 2.7, -0.35 + u * u * 0.6 + t / 2, -u * 0.9 + u * u * 0.8]; }, us = Array.from({ length: 9 }, (_, i) => i / 4 - 1);
      c.tube(us.map(at), us.map(u => [0.42 - 0.17 * u ** 4, 0.475 - 0.22 * u ** 4] as const), '#ffd21f', { sides: 14, steps: 2 });
      for (const e of both) { const [x, y, z] = at(e), [p, q, r] = at(e * 0.93), o = (k: number): P3 => [x + (x - p) * k, y + (y - q) * k, z + (z - r) * k]; c.tube([o(0.3), o(1.2), o(e < 0 ? 2.2 : 1.6)], [0.25, 0.17, 0.14], BROWN, { sides: 10, steps: 2 }); }
      // The shop's sticker, and its shine.
      c.ball(0.62, 0.44, 0.08, SKY, 0.35, 0.18, 0.36, [-0.12, 0.3, 0], 16); c.ball(0.4, 0.24, 0.08, WHITE, 0.355, 0.18, 0.385, [-0.12, 0.3, 0], 14); shine(c, [-0.55, -0.2, 0.15].map((u): P3 => { const [x, y, z] = at(u); return [x, y + 0.46, z]; }));
    });
    // The ball, in its colours, with a white cap to each end.
    c.placed([-2, 1.53, -1], [0.35, 0.4, 0.3], () => { const R = 1.55, M = 16; c.lathe(Array.from({ length: M + 1 }, (_, j) => { const a = (j / M - 0.5) * Math.PI; return [R * Math.cos(a), R * Math.sin(a)] as const; }), (i, j) => j < 1 || j >= M - 1 ? WHITE : [RED, WHITE, GOLD, WHITE, SKY, WHITE][Math.floor(i / 6)], 0, 0, 0, { sides: 36 }); });
  },
};
