// The circus (visitors/models/circus.ts): the canvas of its big top, the ring, and all else there that is round. Everything is where the model has it, about the middle of the field.
import type { Clay, P3, Sculpt } from '../sculpt.ts';

const RED = '#e2483d', CREAM = '#fff3dc', GOLD = '#ffc53d', SKY = '#4a8fe0', INK = '#2d3142', STEEL = '#8d97a8', IRON = '#565d6b', WHITE = '#f7f1e3', TIMBER = '#7a5232', PINK = '#f58fa6';
const TAU = Math.PI * 2, both = [-1, 1] as const;
const TX = -1, TZ = -3, GZ = TZ + 8.4, SX = -8.7, SZ = 8.2, CX = 7.6, CZ = 7.4;

/** Five points, `r` out. */
export const star = (r: number, n = 5, deep = 0.45): [number, number][] => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * deep : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/** How far out the tent's wall is each way: eight sides with their corners rubbed off, as its boxes go. */
function wall(a: number) {
  const x = Math.abs(Math.cos(a)), z = Math.abs(Math.sin(a)), p = 28;
  return ((x / 7.95) ** p + (z / 7.95) ** p + ((x + z) / 10.7) ** p) ** (-1 / p);
}
const roof = (r: number) => 3.5 + 8.2 * Math.max(0, 1 - r / 7.5) ** 1.2;
const STRIPES = 16, WIDTH = TAU / STRIPES;
/** Where a stripe starts, the middle of the first being due east. */
const starts = (i: number) => (i - 0.5) * WIDTH;
const place = (a: number, out: number, y: number): P3 => [TX + Math.cos(a) * out, y, TZ + Math.sin(a) * out];

function tent(c: Clay) {
  const ROWS = [8.12, 7.6, 7, 6.2, 5.2, 4.2, 3.2, 2.3, 1.6, 1], N = 4;
  for (let i = 0; i < STRIPES; i++) {
    const a0 = starts(i), col = i % 2 ? RED : CREAM, other = i % 2 ? CREAM : RED;
    // The roof hangs a little between its seams, outside and in.
    const skin = (inside: boolean) => (inside ? [7.9, 7.1, 5.6, 3.9, 2.3, 1] : ROWS).map(r => Array.from({ length: N + 1 }, (_, q): P3 => {
      const u = inside ? q / N : 1 - q / N, a = a0 + u * WIDTH, hang = 0.2 * (4 * u * (1 - u)) * Math.min(1, (8.2 - r) / 2, r / 3);
      return place(a, r * wall(a) / 7.95, (inside ? roof(r + 0.45) - 0.12 : roof(r) + 0.05) - hang);
    }));
    c.loft(skin(false), col); c.loft(skin(true), col);
    c.loft([1, 0].map(o => Array.from({ length: 5 }, (_, q): P3 => { const a = a0 + q / 4 * WIDTH; return place(a, wall(a) / 7.95, o ? roof(1.45) - 0.12 : roof(1) + 0.05); })), other);
    // The valance: three scallops to a stripe, in the other colour, with a gold hem.
    const M = 12, at = (q: number, y: (dip: number) => number, out: number): P3 => { const u = q / M, a = a0 + (1 - u) * WIDTH; return place(a, wall(a) + out, y(Math.sqrt(1 - (2 * (u * 3 % 1) - 1) ** 2))); }, row = (y: (dip: number) => number, out: number) => Array.from({ length: M + 1 }, (_, q) => at(q, y, out));
    c.loft([row(d => 3.29 - d * 0.2, 0.2), row(() => 3.52, 0.17)], other, { both: true });
    c.loft([row(d => 3.23 - d * 0.23, 0.215), row(d => 3.3 - d * 0.2, 0.215)], GOLD, { both: true });
    const band = (y: number, out: number) => Array.from({ length: 5 }, (_, q): P3 => { const a = a0 + (1 - q / 4) * WIDTH; return place(a, wall(a) + out, y); });
    c.loft([band(3.42, 0.18), band(3.47, 0.26), band(3.55, 0.26), band(3.62, 0.12)], GOLD);
    // The wall, but for the ways in.
    const [s, e] = [a0, a0 + WIDTH], ways = [[Math.PI / 2, 2 / 7.9], [Math.PI * 1.5, 1 / 7.9]].map(([m, w]) => [m - Math.asin(w), m + Math.asin(w)]);
    let left = [[s, e]]; for (const [f, t] of ways) left = left.flatMap(([p, q]) => [[p, Math.min(q, f)], [Math.max(p, t), q]].filter(([v, w]) => w - v > 0.001));
    for (const [p, q] of left) {
      const L = 4, up = (y: number, out: number, back = false) => Array.from({ length: L + 1 }, (_, n): P3 => { const u = n / L, a = back ? p + (q - p) * u : q + (p - q) * u; return place(a, wall(a) + out + 0.05 * Math.abs(2 * u - 1) ** 3, y); });
      c.loft([up(0, 0.06), up(0.5, 0.02), up(3.5, 0)], col); c.loft([up(0, -0.1, true), up(0.5, -0.17, true), up(3.5, -0.2, true)], col);
      for (const [edge, end] of [[p, s], [q, e]]) if (edge !== end) { const [x, y, z] = place(edge, wall(edge) - 0.03, 1.74); c.can(0.17, 0.17, 3.48, GOLD, x, y, z, undefined, 10); };
    }
  }
  c.placed([TX, roof(1) + 0.06, TZ], [0, 0, 0], () => c.ring(1.02, 0.2, GOLD, 0, 0, 0, undefined, 24));
}

/** Sawdust, and the kerb round the ring, open where the ways in are. */
function ring(c: Clay) {
  const flat = (r: (a: number) => number, y: number, col: string) => c.loft([1, 0].map(k => Array.from({ length: 48 }, (_, i): P3 => { const a = -i / 48 * TAU; return place(a, r(a) * k, y); })), col, { closed: true });
  flat(a => wall(a) - 0.12, 0.03, '#c9a468'); flat(() => 3.1, 0.06, '#e3c46a');
  const half = 71 * Math.PI / 180, n = 9;
  for (const s of both) {
    const mid = s > 0 ? 0 : Math.PI;
    for (let i = 0; i < n; i++) { const from = mid - half + i / n * half * 2; c.lathe([[3.78, 0], [3.76, 0.3], [3.7, 0.36], [3, 0.36], [2.94, 0.3], [2.92, 0]], i % 2 ? WHITE : RED, TX, 0, TZ, { sides: 4, from, to: from + half * 2 / n }); }
    c.lathe([[3.8, 0.34], [3.82, 0.41], [3.74, 0.47], [2.96, 0.47], [2.88, 0.41], [2.9, 0.34]], GOLD, TX, 0, TZ, { sides: 22, from: mid - half, to: mid + half });
    for (const e of both) { const a = mid + e * half, [x, , z] = place(a, 3.35, 0); c.can(0.5, 0.48, 0.4, RED, x, 0.2, z, undefined, 12); c.lathe([[0.48, 0.34], [0.54, 0.38], [0.54, 0.46], [0.46, 0.53], [0.01, 0.56]], GOLD, x, 0, z, { sides: 14 }); }
  }
}

/** A wheel that faces north and south, standing on the ground. */
function wheel(c: Clay, x: number, y: number, z: number, r: number, rim: string, hub: string, thick: number) {
  c.placed([x, y + r, z], [Math.PI / 2, 0, 0], () => {
    c.lathe([[r * 0.8, -thick / 2], [r, -thick / 2], [r, thick / 2], [r * 0.8, thick / 2], [r * 0.8, -thick / 2]] as [number, number][], rim, 0, 0, 0, { sides: 22 });
    for (let i = 0; i < 4; i++) c.box(r * 0.13, r * 1.7, thick * 0.6, hub, 0, 0, 0, [Math.PI / 2, 0, i * Math.PI / 4]);
    c.lathe([[0.01, -thick * 0.8], [r * 0.2, -thick * 0.6], [r * 0.2, thick * 0.6], [0.01, thick * 0.8]], hub, 0, 0, 0, { sides: 10 });
  });
}

/** What tops the gate, and its drapes, gathered and tied back. */
function gate(c: Clay) {
  for (const s of both) {
    c.lathe([[0.42, 0], [0.42, 0.06], [0.2, 0.14], [0.2, 0.2]], RED, TX + s * 3.4, 5.44, GZ, { sides: 16 });
    c.lathe([[0.18, 0.16], [0.38, 0.28], [0.46, 0.46], [0.38, 0.64], [0.18, 0.78], [0.07, 0.92], [0.01, 1.12]], GOLD, TX + s * 3.4, 5.44, GZ, { sides: 18 });
    // Inner and outer edge at each height.
    const rows = ([[0.06, 1.55, 2.3], [0.7, 1.62, 2.28], [1.25, 1.78, 2.2], [1.42, 1.82, 2.18], [1.6, 1.78, 2.2], [2.3, 1.55, 2.28], [3, 1.34, 2.36], [3.5, 1.24, 2.4]] as const).map(([y, a, b]) => Array.from({ length: 17 }, (_, i): P3 => { const u = i / 16, x = a + (b - a) * (s > 0 ? u : 1 - u); return [TX + s * x, y, GZ - 0.6 + Math.sin(u * Math.PI * 8) * 0.13 * (b - a)]; }));
    c.loft(rows, RED, { both: true });
    c.ball(0.52, 0.17, 0.34, GOLD, TX + s * 2, 1.42, GZ - 0.6, undefined, 12);
  }
}

function strongman(c: Clay) {
  c.lathe([[0.52, 0], [0.5, 0.06], [0.34, 0.16], [0.28, 0.36], [0.23, 0.56], [0.12, 0.68], [0.01, 0.71]], GOLD, SX, 7.12, SZ - 0.18, { sides: 16, both: true }); c.ball(0.2, 0.2, 0.2, INK, SX, 7.12, SZ - 0.18, undefined, 10); c.ring(0.09, 0.05, GOLD, SX, 7.88, SZ - 0.18, [Math.PI / 2, 0, 0], 8);
  c.board(star(0.62), 0.2, GOLD, [SX, 8.68, SZ - 0.7]); c.board(star(0.36), 0.26, RED, [SX, 8.68, SZ - 0.7]);
  c.lathe([[0.62, 0], [0.62, 0.1], [0.56, 0.16], [0.46, 0.16]], IRON, SX, 0.3, SZ + 0.35, { sides: 24 }); c.lathe([[0.48, 0.1], [0.48, 0.24], [0.4, 0.31], [0.24, 0.33], [0.01, 0.34]], RED, SX, 0.3, SZ + 0.35, { sides: 24 }); c.can(0.24, 0.22, 0.03, '#ff7a66', SX, 0.645, SZ + 0.35);
  // His mallet and dumb-bell.
  c.tube([[SX + 1.5, 0.1, SZ + 1], [SX + 1.7, 0.2, SZ - 0.4]], [0.055, 0.055], TIMBER, { sides: 6, steps: 1 });
  c.placed([SX + 1.72, 0.22, SZ - 0.5], [0, 0.14, Math.PI / 2], () => { c.lathe([[0.01, -0.36], [0.17, -0.36], [0.21, -0.3], [0.23, 0], [0.21, 0.3], [0.17, 0.36], [0.01, 0.36]], RED, 0, 0, 0, { sides: 16 }); for (const e of both) c.can(0.24, 0.24, 0.08, GOLD, 0, e * 0.25, 0, undefined, 16); });
  for (const x of [1.5, 3]) { c.ball(0.58, 0.58, 0.58, INK, SX + x, 0.28, SZ - 1.6, undefined, 12); c.ball(0.3, 0.22, 0.06, WHITE, SX + x, 0.3, SZ - 1.32, undefined, 10); }
  c.can(0.06, 0.06, 1.3, STEEL, SX + 2.25, 0.28, SZ - 1.6, [0, 0, Math.PI / 2], 8);
}

function cannon(c: Clay) {
  // Its barrel stands along y here, from the breech up.
  c.placed([CX - 0.55, 1.65, CZ], [0, 0, Math.PI / 2 - 0.62], () => {
    const turn = (l: readonly (readonly [number, number])[], col: string) => c.lathe(l, col, 0, 0, 0, { sides: 20 });
    c.ball(0.42, 0.42, 0.42, GOLD, 0, -2, 0, undefined, 14);
    turn([[0.14, -1.95], [0.2, -1.78], [0.5, -1.62], [0.68, -1.4], [0.7, -1.18]], GOLD);
    turn([[0.68, -1.2], [0.75, -0.8], [0.76, -0.2], [0.72, 0.6]], RED); turn([[0.72, 0.9], [0.66, 1.9], [0.64, 2.6]], RED); turn([[0.63, 2.9], [0.63, 3.4], [0.7, 3.8]], RED);
    for (const [y, r] of [[0.75, 0.82], [2.75, 0.74]]) turn([[r - 0.12, y - 0.2], [r, y - 0.15], [r, y + 0.15], [r - 0.12, y + 0.2]], GOLD);
    turn([[0.66, 3.7], [0.79, 3.78], [0.84, 3.95], [0.79, 4.14], [0.66, 4.2], [0.56, 4.16], [0.54, 3.8]], GOLD); turn([[0.6, 3.92], [0.01, 3.92]], INK);
    for (const s of both) for (const [y, r] of [[-0.35, 0.75], [1.72, 0.67], [3.32, 0.62]]) c.board(star(0.34), 0.14, CREAM, [0, y, s * (r - 0.02)]);
  });
  for (const s of both) wheel(c, CX - 0.7, 0, CZ + s * 0.95, 0.85, GOLD, RED, 0.24);
  for (const [x, y, z] of [[0, 0.26, 0], [0.55, 0.26, 0.1], [0.24, 0.26, -0.44], [0.26, 0.68, -0.12]]) c.ball(0.52, 0.52, 0.52, INK, CX + 1.2 + x, y, CZ - 2 + z, undefined, 10);
  // The crash helmet nobody is wearing.
  const hx = CX + 2.5, hz = CZ - 1.7; c.lathe([[0.27, 0], [0.29, 0.12], [0.25, 0.27], [0.15, 0.37], [0.01, 0.4]], WHITE, hx, 1.1, hz, { sides: 18 }); c.lathe([[0.295, 0.08], [0.31, 0.15], [0.29, 0.22]], SKY, hx, 1.1, hz, { sides: 8, from: 0.6, to: 2.54 }); c.tube([[hx, 1.24, hz - 0.28], [hx, 1.42, hz - 0.17], [hx, 1.49, hz], [hx, 1.42, hz + 0.17]], [[0.03, 0.06], [0.03, 0.06], [0.03, 0.06], [0.03, 0.06]], RED, { sides: 6 });
}

/** The lion's wheels, and the lion. */
function wagon(c: Clay) {
  const FUR = '#f0832a', DARKER = '#7a5232';
  c.placed([8.8, 0, -4], [0, -Math.PI / 2, 0], () => {
    for (const s of both) for (const e of both) wheel(c, s * 1.6, 0, e * 1.3, 0.62, GOLD, SKY, 0.18);
    c.placed([-0.9, 1.1, 0.1], [0, 0, 0], () => {
      c.lathe([[0.55, 0], [0.76, 0.06], [0.78, 0.13], [0.62, 0.22], [0.01, 0.18]], PINK, 0, 0, 0, { sides: 20 });
      // Curled up, his chin on his paws and his tail round them.
      c.ball(0.86, 0.46, 0.6, FUR, 0.1, 0.36, -0.04, undefined, 18);
      for (const [x, w] of [[-0.06, 0.47], [0.12, 0.485], [0.3, 0.42]]) c.placed([x, 0.36, -0.04], [0, 0, Math.PI / 2], () => c.lathe([[w / 2, -0.035], [w / 2 + 0.012, 0], [w / 2, 0.035]], DARKER, 0, 0, 0, { sides: 16 }));
      c.ball(0.44, 0.38, 0.38, FUR, -0.36, 0.4, 0.14, undefined, 16);
      for (const e of both) { c.can(0.075, 0, 0.17, FUR, -0.36 + e * 0.13, 0.6, 0.12, [0, 0, -e * 0.25], 8); c.tube([[-0.36 + e * 0.15, 0.43, 0.3], [-0.36 + e * 0.1, 0.405, 0.325], [-0.36 + e * 0.05, 0.43, 0.33]], [0.013, 0.013, 0.013], INK, { sides: 5, steps: 2 }); c.ball(0.13, 0.1, 0.1, CREAM, -0.36 + e * 0.045, 0.34, 0.32, undefined, 6); }
      c.ball(0.06, 0.05, 0.05, PINK, -0.36, 0.385, 0.365, undefined, 8);
      c.tube([[0.46, 0.28, 0], [0.5, 0.24, 0.26], [0.24, 0.23, 0.4], [-0.08, 0.24, 0.42]], [0.075, 0.075, 0.075, 0.07], FUR, { sides: 8 }); c.ball(0.19, 0.16, 0.16, DARKER, -0.1, 0.24, 0.42, undefined, 10);
    });
  });
}

export const circus: Record<string, Sculpt> = {
  circus(c) {
    tent(c); ring(c); gate(c); strongman(c); cannon(c); wagon(c);
    // The king poles, as a barber has them.
    for (const s of both) c.loft(Array.from({ length: 15 }, (_, j) => Array.from({ length: 12 }, (_, i): P3 => { const a = (j * 2 - i) / 12 * TAU; return [TX + 1.05 + Math.cos(a) * (j > 13 ? 0 : 0.21), Math.min(j, 13) * 0.567, TZ + s * 3 + Math.sin(a) * (j > 13 ? 0 : 0.21)]; })), i => i % 6 < 3 ? RED : CREAM, { closed: true });
    // The back row, kept inside the canvas, and a star on the end of each bench.
    for (const s of both) c.box(0.86, 1.5, 5.2, '#27406b', TX + s * 7.28, 0.75, TZ);
    for (const s of both) for (let t = 0; t < 3; t++) for (const e of both) c.board(star(0.21), 0.06, GOLD, [TX + s * (4.75 + t * 0.85), 0.5 * t + 0.25, TZ + e * ([3.2, 3, 3][t] + 0.02)]);
    for (const [x, z] of [[-10.2, 3], [10, 1.6], [-10.2, -10.2], [10, -10.2]]) c.ball(0.4, 0.4, 0.4, GOLD, x, 5.36, z, undefined, 10);
    for (const s of both) wheel(c, -7.9 + s * 0.6, 0, 4.22, 0.4, GOLD, RED, 0.1);
    // A ball on a tub.
    c.placed([4.8, 0, 8.6], [0, 0, 0], () => {
      c.lathe([[0.82, 0], [0.82, 0.08], [0.78, 0.1]], GOLD, 0, 0, 0, { sides: 28 }); c.lathe([[0.79, 0.08], [0.7, 0.56]], SKY, 0, 0, 0, { sides: 28 }); c.lathe([[0.7, 0.54], [0.76, 0.56], [0.76, 0.66], [0.7, 0.69], [0.01, 0.69]], GOLD, 0, 0, 0, { sides: 28 });
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.placed([Math.sin(a) * 0.74, 0.31, Math.cos(a) * 0.74], [0, a, 0], () => c.board(star(0.19), 0.08, CREAM, [0, 0, 0])); }
      c.placed([0, 1.45, 0], [0.35, 0, -0.3], () => { c.lathe(Array.from({ length: 10 }, (_, i) => { const a = (i / 9 - 0.5) * Math.PI; return [Math.cos(a) * 0.78, Math.sin(a) * 0.78] as const; }), i => [RED, CREAM, SKY, CREAM, GOLD, CREAM][Math.floor(i / 3)], 0, 0, 0, { sides: 18 }); for (const e of both) c.ball(0.3, 0.06, 0.3, WHITE, 0, e * 0.77, 0, undefined, 10); });
    });
  },
  // The lights on the gate, about the middle of it.
  'circus-bulbs'(c) {
    const lamp = (x: number, y: number, z: number, d: number) => c.ball(d, d, d, '#ffe08a', x, y, z, undefined, 6);
    for (const s of both) for (let y = 0.6; y < 5; y += 0.55) lamp(s * 3.4, y + 0.1, 0.05, 0.24);
    for (let i = 0; i <= 12; i++) for (const y of [3.48, 5.26]) lamp(-3.3 + i * 0.55, y, -0.03, 0.19);
  },
};
