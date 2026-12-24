// The dinosaur dig (visitors/models/dig.ts): the giant from its tail to the teeth of its top jaw, what else is in the wall, its tents, and the heap of earth. Its bottom jaw moves, so the model draws that.
import { BACK, K, SKULL } from '../../visitors/models/dig.ts';
import type { Clay, P3, Sculpt } from '../sculpt.ts';

const BONE = '#efe6cd', SHADE = '#dccfa8', INK = '#2d3142', TOOTH = '#f7f1e3', CLAW = '#7a5232', LOW = '#8d6238', TIMBER = '#7a5232', CREAM = '#fff3dc';
const both = [-1, 1] as const;

/** One bone of its back to a step: flat on top for feet, waisted, with a wing to each side. */
function back(c: Clay) {
  BACK.forEach(([x, y, z], i) => {
    const w = 0.31 + Math.min(i, 8) * 0.025, low = Math.max(0.02, y - 0.8), mid = Math.max(0.04, y - 0.68);
    c.hull([[x - 0.4, w * 0.92, y - 0.32, y - 0.02], [x - 0.28, w, y - 0.34, y], [x + 0.28, w, y - 0.34, y], [x + 0.4, w * 0.92, y - 0.32, y - 0.02]], BONE, { z, sides: 12, steps: 1, square: 3.2 });
    if (y > 0.6) c.hull([[x - 0.36, w * 0.8, low, y - 0.2], [x, w * 0.56, mid, y - 0.2], [x + 0.36, w * 0.8, low, y - 0.2]], BONE, { z, sides: 8, steps: 1, square: 2.2 });
    if (i && i < 18 && (i < 6 || i > 9)) for (const s of both) c.ball(0.34, 0.18, i < 3 ? 0.7 : 1.05, SHADE, x - 0.02, y - 0.25, z + s * (w + 0.02), [s * 0.22, 0, 0], 6);
    // Its spikes stand to one side of where feet go, and lean back.
    if (i > 3 && i < 18) { const h = 0.34 + 0.34 * Math.sin((i - 3) / 15 * Math.PI); c.board([[-0.2, -0.12], [0.2, -0.12], [0.1, h * 0.6], [-0.06, h], [-0.22, h * 0.94], [-0.17, h * 0.5]], 0.11, BONE, [x, y, z - w + 0.04]); }
  });
}
/** Ribs, down and round to the earth, big in the middle. */
function ribs(c: Clay) {
  for (let i = 0; i < 7; i++) {
    const x = -3.2 + i * 0.95, y = [4.1, 4.35, 4.6, 4.65, 4.6, 4.5, 4.55][i], r = [1.7, 2.2, 2.55, 2.7, 2.6, 2.2, 1.6][i], end = [2, 1.2, 0.5, 0.1, 0.3, 1.1, 2.2][i], z = -0.2;
    for (const s of both) c.tube([[x, y - 0.12, z + s * 0.25], [x + 0.08, y - 0.2, z + s * r * 0.62], [x + 0.18, y - 1.15, z + s * r * 0.98], [x + 0.2, (y - 1.2 + end) / 2, z + s * r], [x + 0.12, end + 0.06, z + s * r * 0.8]], [0.15, 0.17, 0.16, 0.14, 0.09], BONE, { sides: 7, steps: 2 });
  }
}
/** A long bone, thick at both ends and thin between. */
const long = (c: Clay, a: P3, b: P3, t: number, sides = 9) => { const at = (u: number): P3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; c.tube([a, at(0.28), at(0.72), b], [t, t * 0.62, t * 0.62, t], BONE, { sides, steps: 1 }); };
function legs(c: Clay) {
  c.ball(2.1, 0.8, 1.7, SHADE, -4.4, 3.02, -0.2, undefined, 14);
  for (const s of both) {
    const z = -0.2 + s * 1.05, q = -0.2 + s * 1.8;
    c.ball(2.8, 1.05, 0.4, BONE, -4.5, 3.3, z, [0, 0, 0.3], 16); c.tube([[-4.7, 2.9, z], [-5.3, 2.5, z - s * 0.35], [-5.9, 2.3, z - s * 0.75]], [0.2, 0.14, 0.18], BONE, { sides: 8, steps: 2 });
    long(c, [-4.45, 3.1, -0.2 + s * 1.3], [-2.95, 1.85, q], 0.38); c.ball(0.5, 0.5, 0.5, SHADE, -2.75, 1.75, q, [0, 0, 0], 12); long(c, [-2.98, 1.6, q], [-4.22, 0.5, q], 0.32);
    c.tube([[-4.3, 0.45, q], [-3.9, 0.26, q], [-3.4, 0.2, q]], [0.25, 0.2, 0.22], BONE, { sides: 8, steps: 2 });
    for (const j of [-1, 0, 1]) { const u = q + j * 0.52, x = j ? -2.95 : -2.75; c.tube([[-3.6, 0.2, q + j * 0.12], [-3.25, 0.22, q + j * 0.34], [x, 0.14, u]], [0.14, 0.13, 0.15], BONE, { sides: 6, steps: 1 }); c.tube([[x + 0.05, 0.16, u], [x + 0.24, 0.16, u + j * 0.03], [x + 0.42, 0.04, u + j * 0.05]], [0.1, 0.08, 0.015], CLAW, { sides: 5, steps: 1 }); }
  }
  c.tube([[-4.1, 2.8, -0.2], [-3.6, 2.45, -0.2], [-3.2, 2.3, -0.2]], [0.22, 0.15, 0.26], BONE, { sides: 8, steps: 2 });
}
/** Arms much too small for anything, off a shoulder each. */
function arms(c: Clay) {
  for (const s of both) {
    c.tube([[1.1, 4.75, s * 0.75], [2, 4.35, s * 1.05], [2.7, 3.95, s * 1]], [[0.09, 0.26], [0.09, 0.2], [0.13, 0.32]], BONE, { sides: 8, steps: 3 }); c.tube([[2.75, 3.95, s * 0.95], [2.95, 3.5, s * 0.6], [3, 3.35, 0]], [0.18, 0.11, 0.12], SHADE, { sides: 8, steps: 3 });
    long(c, [2.85, 3.95, s * 1], [3.6, 3.32, s * 1.12], 0.17, 8); long(c, [3.6, 3.32, s * 1.12], [4.3, 3.6, s * 1.05], 0.12, 8);
    for (const j of both) c.tube([[4.3, 3.6, s * 1.05], [4.52, 3.58, s * 1.05 + j * 0.1], [4.68, 3.36, s * 1.05 + j * 0.14]], [0.07, 0.06, 0.012], CLAW, { sides: 5, steps: 1 });
  }
}
/** Its head but for the bottom jaw: where along it, how wide, and from what height to what. */
const HEAD: readonly (readonly [number, number, number, number])[] = [[4.5, 0.8, 4.55, 5.62], [4.75, 1.1, 4.15, 5.82], [5.4, 1.22, 4, 5.87], [6.05, 1.2, 4.12, 5.88], [6.5, 1.12, 4.82, 5.86], [7.4, 1.04, 4.98, 5.84], [8.4, 0.98, 4.92, 5.83], [9.3, 0.95, 4.93, 5.81], [9.95, 0.87, 4.9, 5.68], [10.38, 0.64, 4.98, 5.46]];
const wide = (x: number) => { const i = Math.max(1, HEAD.findIndex(h => h[0] >= x)), [a, b] = [HEAD[i - 1], HEAD[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
function skull(c: Clay) {
  const [X, , Z] = SKULL;
  c.hull(HEAD, BONE, { z: Z, sides: 28, square: 3.4, steps: 2 });
  for (const s of both) {
    const on = (x: number, out = 0) => Z + s * (wide(x) + out), hole = (x: number, y: number, w: number, h: number, lean: number) => c.ball(w, h, 0.16, INK, x, y, on(x, -0.03), [0, s * 0.05, lean], 12);
    // Its eye, in a socket with a brow over it, and the gaps that make the rest of it light enough to lift.
    hole(6.1, 5.24, 0.84, 0.8, 0); hole(7.45, 5.4, 1.1, 0.56, -0.2); hole(5.12, 5, 0.42, 0.95, 0.12); hole(9.85, 5.38, 0.42, 0.26, 0.4); c.ball(0.24, 0.24, 0.12, '#ffe08a', 6.17, 5.26, on(6.1, 0.05), [0, 0, 0], 10);
    c.tube(Array.from({ length: 13 }, (_, i): P3 => { const a = i / 12 * Math.PI * 2; return [6.1 + Math.cos(a) * 0.5, 5.24 + Math.sin(a) * 0.48, on(6.1, -0.02)]; }), Array(13).fill(0.09), SHADE, { sides: 5, steps: 1 });
    c.tube([[5.45, 5.84, on(5.5, -0.16)], [6, 5.96, on(6, -0.1)], [6.75, 5.82, on(6.7, -0.12)]], [0.1, 0.18, 0.1], BONE, { sides: 8, steps: 3 });
    c.tube([[4.95, 4.4, on(5, 0)], [5.7, 4.55, on(5.7, 0.02)], [6.6, 5, on(6.6, 0)], [8, 5.04, on(8, 0)], [9.6, 5, on(9.6, 0)]], [0.16, 0.13, 0.11, 0.1, 0.08], SHADE, { sides: 8, steps: 3 });
    // Teeth, some of them missing.
    for (let i = 0; i < 9; i++) if ((i * 5 + s) % 7) { const l = (0.4 + (i % 3) * 0.13) * K, x = X + (-0.5 + i * 0.36) * K; c.can(0.015, 0.14, l + 0.1, TOOTH, x - 0.04, 5.08 - l / 2, on(x, -0.16), [0, 0, -0.1], 8); }
  }
  for (const j of both) c.can(0.015, 0.12, 0.56, TOOTH, 10.18, 4.84, Z + j * 0.2, [0, 0, -0.1], 8);
}
/** Something with a frill and three horns, and shells, not yet out of the wall. */
function wall(c: Clay) {
  const z = -6.58;
  c.placed([0, -0.2, 0], [0, 0, 0], () => {
    c.ball(1.2, 1.05, 0.2, BONE, -4.75, 0.85, z, undefined, 14); for (let i = 0; i < 6; i++) { const a = 0.75 + i * 0.52; c.ball(0.2, 0.2, 0.18, SHADE, -4.75 + Math.cos(a) * 0.58, 0.85 + Math.sin(a) * 0.51, z, [0, 0, 0], 8); }
    c.tube([[-4.6, 0.7, z + 0.04], [-4.1, 0.66, z + 0.04], [-3.62, 0.5, z + 0.03]], [0.3, 0.24, 0.1], BONE, { sides: 8, steps: 2 }); c.ball(0.17, 0.17, 0.1, INK, -4.3, 0.76, z + 0.24, [0, 0, 0], 10);
    for (const [x, y, l] of [[-4.35, 0.92, 0.5], [-3.85, 0.72, 0.24]]) c.tube([[x, y, z + 0.12], [x + l * 0.4, y + l * 0.45, z + 0.12], [x + l * 0.95, y + l * 0.6, z + 0.12]], [0.09, 0.07, 0.015], TOOTH, { sides: 6, steps: 2 });
  });
  for (const [x, y, r] of [[-6.6, 0.85, 0.34], [0.3, 0.78, 0.4], [2, 1.08, 0.24]]) c.tube(Array.from({ length: 20 }, (_, i): P3 => { const a = 0.4 - i * 0.72, q = r * (1 - i / 21) ** 1.3; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + 0.02 + 0.06 * i / 20]; }), Array.from({ length: 20 }, (_, i) => r * 0.27 * (1 - i / 23)), BONE, { sides: 5, steps: 1 });
}

/** A ridge tent `l` long: canvas a little full of wind between its poles, walls under it, and its doors tied back. */
function tent(c: Clay, l: number, cloth: string, trim: string) {
  const N = 12, zs = Array.from({ length: N + 1 }, (_, j) => (j / N - 0.5) * (l + 0.24)), dip = (z: number) => 0.05 * (1 - (2 * z / l) ** 2);
  const roof = (out: number, us: readonly number[]) => zs.map(z => us.map((u): P3 => { const a = Math.abs(u); return [-u * (2.2 + out), 3.1 + out - 1.93 * a + 0.12 * Math.sin(a ** 0.7 * Math.PI) - dip(z) * (1 - a * 0.5), z]; }));
  c.loft(roof(0, Array.from({ length: 17 }, (_, i) => i / 8 - 1)), cloth, { both: true }); c.loft(roof(0.03, [-0.17, -0.09, 0, 0.09, 0.17]), trim, { both: true });
  for (const s of both) {
    c.box(0.07, 1.24, l - 0.04, cloth, s * 2.06, 0.62, 0); c.box(0.1, 0.12, l, trim, s * 2.06, 0.06, 0);
    // The edge that hangs down over the wall, in scallops.
    const n = 6, hem: [number, number][] = [[-l / 2 - 0.12, 0.08]]; for (let i = 0; i < n * 6; i++) hem.push([-l / 2 - 0.12 + (l + 0.24) * i / (n * 6), -0.06 - 0.17 * Math.sin(i % 6 / 6 * Math.PI)]); hem.push([l / 2 + 0.12, -0.06], [l / 2 + 0.12, 0.08]);
    c.board(hem, 0.05, trim, [s * 2.24, 1.12, 0], [0, s * Math.PI / 2, 0]);
  }
  for (const e of both) {
    c.can(0.07, 0.055, 3.1, TIMBER, 0, 1.55, e * (l / 2 - 0.1), undefined, 10); c.ball(0.18, 0.18, 0.18, trim, 0, 3.2, e * (l / 2 - 0.1), undefined, 10);
    for (const s of both) {
      c.board([[0.06, 3.05], [1, 2.28], [2.08, 1.24], [2.08, 0], [1.5, 0], [1.66, 0.55], [1.74, 0.98], [1.42, 1.3], [0.9, 1.85], [0.4, 2.45]].map(([x, y]) => [x * s, y]), 0.06, cloth, [0, 0, e * (l / 2 - 0.02)]); c.ball(0.52, 0.15, 0.18, trim, s * 1.86, 0.98, e * l / 2, undefined, 10);
      const peg: P3 = [s * 2.72, 0.05, e * (l / 2 + 0.5)]; c.limb([s * 2.15, 1.18, e * (l / 2 + 0.05)], peg, 0.025, 0.025, CREAM); c.limb([peg[0] - s * 0.05, 0.22, peg[2] - e * 0.03], [peg[0] + s * 0.03, 0, peg[2]], 0.045, 0.03, TIMBER);
    }
  }
}

export const dig: Record<string, Sculpt> = {
  dig(c) { back(c); ribs(c); legs(c); arms(c); skull(c); wall(c); },
  'dig-tent': c => tent(c, 4.6, '#e9dcae', '#d8674f'),
  'dig-tent-green': c => tent(c, 4.2, '#5f9e7c', CREAM),
  'dig-heap'(c) {
    const lump = (a: number) => 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5), rows = [[1.42, 0], [1.2, 0.12], [0.88, 0.4], [0.55, 0.72], [0.28, 0.9], [0.01, 0.95]].map(([r, y]) => Array.from({ length: 24 }, (_, i): P3 => { const a = -i / 24 * Math.PI * 2; return [Math.cos(a) * r * lump(a), y, Math.sin(a) * r * lump(a)]; }));
    c.loft(rows, LOW, { closed: true }); for (const [a, r, t] of [[0.5, 1.25, 0.3], [1.6, 1.3, 0.22], [2.7, 1.1, 0.36], [4.1, 1.25, 0.26], [5.2, 1.15, 0.32], [1, 0.6, 0.26], [3.5, 0.55, 0.3]]) c.ball(t * 1.2, t * 0.8, t, '#7a5232', Math.cos(a) * r, Math.max(0.08, 0.98 - r * 0.8), Math.sin(a) * r, [0, a, 0.2], 7);
    c.tube([[0.35, 0.72, 0.35], [0.75, 0.55, 0.5]], [0.05, 0.05], BONE, { sides: 6 }); for (const s of both) c.ball(0.13, 0.13, 0.13, BONE, 0.78 + s * 0.02, 0.54 + s * 0.05, 0.5 - s * 0.05, undefined, 8);
  },
};
