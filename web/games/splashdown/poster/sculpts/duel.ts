// High noon at Dry Gulch (dress/states/duel.ts): two clockwork gunslingers, all but their arms and keys, the clock they wait for with a buzzard on it, and the small ones in the stand.
import type { Clay, P3, Sculpt } from '../sculpt.ts';
import { star } from './circus.ts';

const RED = '#e2483d', CREAM = '#fff3dc', GOLD = '#ffc53d', TEAL = '#1f9e9a', NAVY = '#27406b', PINK = '#f58fa6', INK = '#2d3142', TIMBER = '#7a5232', WHITE = '#f7f1e3', STEEL = '#aab0bc', FACE = '#f0c49a', ROSY = '#e3a97c';
const TAU = Math.PI * 2, both = [-1, 1] as const;
/** The middle of all this, and of what is in it. */
const X = 19.4, Z = 178.4;
const MEN = [{ x: 13.8, turn: 3, hat: CREAM, band: RED, shirt: '#d9483c', coat: '#2f6fc4', legs: '#d9b36a', tash: '#b5652c' }, { x: 25, turn: 1, hat: '#34303c', band: GOLD, shirt: '#8a7bb0', coat: '#34303c', legs: '#565d6b', tash: '#24212b' }];

/** Rounds one on another, each `w` and `d` across at its height and moved forward by `f`: `square` is 2 for ovals, and more for squarer ones. `from` and `to` are of a turn, from east toward south. */
function stack(c: Clay, rounds: readonly (readonly [y: number, w: number, d: number, f?: number])[], col: string, { square = 2.6, sides = 16, from = 0, to = 1, both = false } = {}) {
  const whole = to - from >= 1, n = whole ? sides : sides + 1, pow = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square);
  c.loft(rounds.map(([y, w, d, f = 0]) => Array.from({ length: n }, (_, i): P3 => { const a = (to + (from - to) * i / sides) * TAU; return [pow(Math.cos(a)) * w / 2, y, pow(Math.sin(a)) * d / 2 + f]; })), col, { closed: whole, both });
}

/** A hat's brim, `r` out, curled up at the sides by `curl` and dipping before and behind. */
function brim(c: Clay, r: number, thick: number, curl: number, col: string, sides = 26) {
  const at = (k: number, up: number) => Array.from({ length: sides }, (_, i): P3 => { const a = -i / sides * TAU, x = Math.cos(a), z = Math.sin(a), q = Math.max(0, k - 0.45) / 0.55; return [x * r * k * (1 - 0.1 * curl * q), up + q * q * (curl * x * x * Math.abs(x) - 0.12 * curl * z * z), z * r * k]; });
  c.loft([at(0.45, 0), at(0.75, 0), at(0.98, 0), at(1, thick / 2), at(0.98, thick), at(0.75, thick), at(0.45, thick)], col, { closed: true });
}

function man(c: Clay, m: typeof MEN[number]) {
  // What he stands on, as toys do.
  c.lathe([[1.44, 0], [1.54, 0.05], [1.54, 0.15], [1.47, 0.2]], GOLD, 0, 0, 0, { sides: 30 }); c.lathe([[1.48, 0.15], [1.46, 0.25], [1.38, 0.3], [0.01, 0.3]], '#5aa84f', 0, 0, 0, { sides: 30 });
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, x = Math.cos(a) * 1.18, z = Math.sin(a) * 1.18; for (const j of [-1, 0, 1]) c.can(0.05, 0, 0.26 - Math.abs(j) * 0.06, '#79c46a', x + j * 0.07, 0.4 - Math.abs(j) * 0.02, z, [0, 0, -j * 0.4], 5); }
  for (const s of both) c.placed([s * 0.42, 0.3, 0], [0, s * 0.14, 0], () => {
    // Boots with a heel and a toe, spurs, and chaps that flare over them.
    stack(c, [[0, 0.5, 1, 0.16], [0.08, 0.52, 1.02, 0.16]], INK, { square: 2.4 }); stack(c, [[0.07, 0.48, 0.96, 0.16], [0.18, 0.48, 0.95, 0.15], [0.3, 0.44, 0.8, 0.09], [0.4, 0.42, 0.58, 0], [0.6, 0.42, 0.5, -0.03]], TIMBER, { square: 2.2 });
    c.board(star(0.17, 7, 0.5), 0.05, GOLD, [0, 0.2, -0.44], [0, Math.PI / 2, 0]); c.can(0.04, 0.04, 0.16, GOLD, 0, 0.21, -0.35, [Math.PI / 2, 0, 0], 5);
    stack(c, [[0.36, 0.62, 0.78], [0.42, 0.63, 0.78], [0.8, 0.55, 0.64], [1.2, 0.56, 0.66], [1.7, 0.6, 0.72]], m.legs);
    c.loft([0.4, 0.8, 1.2, 1.6].map((y, j) => [-1, 0, 1].map((q): P3 => [s * ([0.33, 0.3, 0.3, 0.32][j] + (q ? 0 : 0.03)), y, -s * q * 0.3])), CREAM, { both: true });
    for (let i = 0; i < 4; i++) c.ball(0.08, 0.13, 0.13, GOLD, s * [0.36, 0.34, 0.33, 0.34][i], 0.52 + i * 0.29, 0, undefined, 5);
  });
  // A barrel of a chest, in a coat that is open down the front and hangs over his belt.
  stack(c, [[1.78, 0.9, 0.7], [1.86, 1.3, 0.9], [2.1, 1.3, 0.92], [2.5, 1.36, 1], [2.85, 1.34, 0.96], [3.08, 1.08, 0.8], [3.24, 0.6, 0.55]], m.shirt);
  const coat = [[1.72, 1.6, 1.16], [1.95, 1.46, 1.04], [2.5, 1.48, 1.12], [2.86, 1.45, 1.06], [3.1, 1.17, 0.88], [3.24, 0.72, 0.64]] as const;
  stack(c, coat, m.coat, { from: 0.34, to: 1.16, both: true, sides: 18 });
  for (const s of both) c.board([[0, 0], [s * 0.26, -0.1], [s * 0.18, -0.24], [s * 0.24, -0.34], [s * 0.05, -0.72]], 0.05, m.coat, [s * 0.16, 3.08, 0.52], [0.05, 0, 0]);
  stack(c, [[1.8, 1.38, 0.96], [1.82, 1.42, 1], [2, 1.42, 1], [2.02, 1.38, 0.96]], TIMBER); c.board([[-0.24, -0.17], [0.24, -0.17], [0.24, 0.17], [-0.24, 0.17]], 0.1, GOLD, [0, 1.91, 0.52]); c.board([[-0.13, -0.07], [0.13, -0.07], [0.13, 0.07], [-0.13, 0.07]], 0.12, TIMBER, [0, 1.91, 0.52]);
  for (const s of both) c.placed([s * 0.82, 1.62, 0.05], [0, Math.PI / 2, s * 0.08], () => c.board([[-0.22, 0.32], [0.22, 0.32], [0.2, 0], [0.1, -0.34], [-0.08, -0.34], [-0.18, 0]], 0.14, TIMBER, [0, 0, 0]));
  c.board(star(0.24, 5, 0.5), 0.07, GOLD, [0.5, 2.55, 0.55], [0, 0.35, 0]);
  // The seam of the tin, down each side, and the plate the key goes in at.
  for (const s of both) c.tube([[s * 0.73, 1.8, 0], [s * 0.76, 2.5, 0], [s * 0.73, 2.88, 0], [s * 0.5, 3.17, 0]], [0.03, 0.03, 0.03, 0.03], STEEL, { sides: 4, steps: 1 });
  c.can(0.27, 0.27, 0.1, STEEL, 0, 2.45, -0.56, [Math.PI / 2, 0, 0], 20); c.can(0.1, 0.1, 0.36, GOLD, 0, 2.45, -0.7, [Math.PI / 2, 0, 0], 10);
  // A bandana, knotted behind.
  stack(c, [[3.05, 0.98, 0.94, 0.02], [3.14, 1.06, 1, 0.03], [3.28, 0.98, 0.92, 0.02], [3.36, 0.8, 0.76]], m.band); c.loft([[[-0.02, 2.62, 0.62], [0.02, 2.62, 0.62]], [[-0.24, 2.92, 0.6], [0.24, 2.92, 0.6]], [[-0.44, 3.2, 0.4], [0.44, 3.2, 0.4]]], m.band, { both: true });
  // His head: a jaw as wide as his brow, a nose, and more moustache than either.
  stack(c, [[3.28, 0.5, 0.46], [3.32, 0.74, 0.7], [3.46, 0.92, 0.88], [3.75, 0.97, 0.94], [4.1, 0.95, 0.92], [4.36, 0.9, 0.86]], FACE, { square: 2.7 });
  c.ball(0.27, 0.25, 0.28, ROSY, 0, 3.8, 0.53, undefined, 10);
  for (const s of both) {
    c.tube([[0, 3.65, 0.52], [s * 0.2, 3.61, 0.57], [s * 0.4, 3.55, 0.5], [s * 0.56, 3.62, 0.42], [s * 0.6, 3.76, 0.38], [s * 0.52, 3.79, 0.4]], [0.1, 0.13, 0.1, 0.07, 0.05, 0.03], m.tash, { sides: 7, steps: 2 });
    c.ball(0.15, 0.19, 0.06, INK, s * 0.22, 3.99, 0.46, undefined, 9); c.ball(0.05, 0.06, 0.03, WHITE, s * 0.22 + 0.03, 4.03, 0.49, undefined, 6); c.tube([[s * 0.1, 4.12, 0.48], [s * 0.36, 4.2, 0.42]], [0.05, 0.035], m.tash, { sides: 5, steps: 1 });
    c.ball(0.12, 0.26, 0.2, FACE, s * 0.5, 3.84, 0.02, undefined, 8); c.ball(0.2, 0.13, 0.05, '#f0a09a', s * 0.31, 3.8, 0.445, undefined, 8);
  }
  // A hat that can be told from the plane.
  c.placed([0, 4.27, 0], [0, 0, 0], () => {
    brim(c, 1.24, 0.09, 0.42, m.hat);
    stack(c, [[0.02, 1.1, 1.06], [0.26, 1.06, 1.02]], m.band, { square: 2.2 });
    // Pinched along the middle.
    const crown = (y: number, w: number, d: number, dip: number) => Array.from({ length: 20 }, (_, i): P3 => { const a = -i / 20 * TAU, x = Math.cos(a), z = Math.sin(a); return [x * w / 2, y - dip * (1 - Math.abs(x)) ** 1.5 * (0.5 + 0.5 * z), z * d / 2]; });
    c.loft([crown(0.24, 1.02, 1, 0), crown(0.55, 0.98, 0.96, 0.02), crown(0.8, 0.88, 0.86, 0.08), crown(0.9, 0.7, 0.68, 0.14), crown(0.88, 0.4, 0.5, 0.18), crown(0.76, 0.08, 0.36, 0.06), crown(0.74, 0, 0, 0)], m.hat, { closed: true });
  });
}

function clock(c: Clay) {
  c.lathe([[0.62, 0], [0.62, 0.16], [0.5, 0.3]], TIMBER, 0, 0, 0, { sides: 24 }); c.lathe([[0.46, 0.28], [0.46, 0.4], [0.3, 0.52], [0.2, 0.6]], GOLD, 0, 0, 0, { sides: 24 }); c.lathe([[0.2, 0.5], [0.16, 1.2], [0.16, 2.4], [0.2, 3]], NAVY, 0, 0, 0, { sides: 14 }); c.lathe([[0.18, 2.86], [0.34, 2.95], [0.34, 3.05], [0.24, 3.16]], GOLD, 0, 0, 0, { sides: 20 }); c.ring(0.19, 0.12, GOLD, 0, 1.7, 0, undefined, 12);
  // A brass drum with a face at each end of it.
  c.placed([0, 4.35, 0], [Math.PI / 2, 0, 0], () => { c.lathe([[1.22, -0.25], [1.22, 0.25]], NAVY, 0, 0, 0, { sides: 36 }); for (const s of both) { const l = [[1.08, 0.27], [1.12, 0.335], [1.2, 0.34], [1.26, 0.27], [1.24, 0.19]].map(([r, y]) => [r, y * s] as const); c.lathe(s > 0 ? l.reverse() : l, GOLD, 0, 0, 0, { sides: 36 }); c.can(1.12, 1.12, 0.03, CREAM, 0, s * 0.275, 0, undefined, 32); } });
  for (const s of both) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, big = i % 3 === 0; c.box(big ? 0.12 : 0.06, big ? 0.26 : 0.16, 0.04, i ? INK : RED, Math.sin(a) * 0.9, 4.35 + Math.cos(a) * 0.9, s * 0.3, [0, 0, -a]); }
  // A shelf over it with a scroll each side, and a stool for the buzzard.
  c.placed([0, 5.49, 0], [0, 0, 0], () => { stack(c, [[0, 1.7, 0.6], [0.05, 1.86, 0.74], [0.12, 1.96, 0.82], [0.2, 1.96, 0.82], [0.215, 1.9, 0.76], [0.215, 0, 0]], GOLD, { square: 5, sides: 20 }); c.lathe([[0.36, 0.2], [0.28, 0.28], [0.2, 0.38], [0.3, 0.5], [0.3, 0.56], [0.01, 0.56]], GOLD, 0, 0, 0, { sides: 18 }); });
  for (const s of both) c.tube(Array.from({ length: 8 }, (_, i): P3 => { const a = i * 0.75, r = 0.24 - i * 0.022; return [s * (1.12 + Math.cos(a) * r), 5.32 + Math.sin(a) * r, 0]; }), Array.from({ length: 8 }, () => [0.06, 0.2] as const), GOLD, { sides: 8, steps: 1 });
}

/** On top of it, in a tall hat, with a tape measure. */
function buzzard(c: Clay) {
  const DARK = '#3d3848', WING = '#5a5468', SKIN = '#f0a09a';
  c.placed([0, 0.42, -0.04], [0.3, 0, 0], () => { c.ball(0.62, 0.86, 0.66, DARK, 0, 0, 0, undefined, 14); for (const s of both) c.ball(0.2, 0.84, 0.6, WING, s * 0.29, 0, -0.06, [0, 0, s * 0.1], 11); for (const q of [-1, 0, 1]) c.tube([[q * 0.06, -0.3, -0.16], [q * 0.13, -0.56, -0.34]], [0.08, 0.05], DARK, { sides: 5, steps: 1 }); });
  c.placed([0, 0.8, 0.08], [0.45, 0, 0], () => { c.can(0.28, 0.2, 0.2, WHITE, 0, -0.02, 0, undefined, 10); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; c.ball(0.17, 0.15, 0.17, WHITE, Math.cos(a) * 0.25, -0.03, Math.sin(a) * 0.25, undefined, 6); } });
  c.tube([[0, 0.78, 0.08], [0, 1.02, 0.1], [0, 1.16, 0.24]], [0.12, 0.09, 0.1], SKIN, { sides: 9 }); c.ball(0.33, 0.31, 0.38, SKIN, 0, 1.17, 0.32, undefined, 14);
  c.tube([[0, 1.15, 0.46], [0, 1.15, 0.62], [0, 1.08, 0.72], [0, 0.98, 0.72]], [0.1, 0.085, 0.06, 0.02], GOLD, { sides: 8, steps: 3 });
  for (const s of both) { c.ball(0.06, 0.1, 0.1, WHITE, s * 0.14, 1.22, 0.42, undefined, 8); c.ball(0.04, 0.06, 0.06, INK, s * 0.165, 1.21, 0.44, undefined, 7); c.box(0.14, 0.05, 0.12, INK, s * 0.13, 1.295, 0.42, [0.3, s * 0.6, -s * 0.3]); c.can(0.04, 0.04, 0.2, GOLD, s * 0.14, 0.11, 0.08, undefined, 6); for (const q of [-1, 0, 1]) c.ball(0.07, 0.06, 0.24, GOLD, s * 0.14 + q * 0.05, 0.03, 0.17, [0, q * 0.35, 0], 5); }
  c.placed([0, 1.31, 0.29], [-0.12, 0, 0.1], () => { c.can(0.25, 0.25, 0.035, INK, 0, 0, 0, undefined, 18); c.can(0.15, 0.17, 0.4, INK, 0, 0.2, 0, undefined, 16); c.can(0.16, 0.162, 0.08, RED, 0, 0.06, 0, undefined, 16); });
  // A black tie, and the tape.
  c.board([[-0.04, 0.05], [0.04, 0.05], [0.09, -0.2], [0, -0.3], [-0.09, -0.2]], 0.03, INK, [0, 0.62, 0.42], [-0.12, 0, 0]);
  c.tube([[0.2, 0.62, 0.36], [0.26, 0.4, 0.46], [0.26, 0.1, 0.46], [0.26, -0.5, 0.45], [0.26, -0.95, 0.45]], Array.from({ length: 5 }, () => [0.015, 0.045] as const), GOLD, { sides: 4, steps: 2 }); for (let i = 0; i < 7; i++) c.box(0.1, 0.02, 0.05, INK, 0.26, -0.85 + i * 0.16, 0.455);
}

/** One of the town, sitting at the height its feet are not: a peg of a body, a round head, and a key in the back. */
function townsman(c: Clay, x: number, y: number, z: number, shirt: string, hat: string, tall: number, turn: number) {
  c.placed([x, y, z], [0, turn, 0], () => {
    stack(c, [[0, 0.46, 0.4], [0.06, 0.54, 0.44], [0.3, 0.52, 0.42], [0.52, 0.42, 0.34], [0.64, 0.2, 0.2]], shirt, { square: 2.2, sides: 10 });
    c.ball(0.42, 0.42, 0.4, FACE, 0, 0.8, 0, undefined, 10); c.ball(0.09, 0.08, 0.09, ROSY, 0, 0.77, 0.2, undefined, 7);
    for (const s of both) {
      c.ball(0.05, 0.07, 0.04, INK, s * 0.09, 0.84, 0.175, undefined, 6);
      c.tube([[s * 0.13, 0.09, 0.06], [s * 0.14, 0.1, 0.42], [s * 0.14, 0, 0.52], [s * 0.14, -0.28, 0.52]], [0.1, 0.09, 0.09, 0.08], NAVY, { sides: 5, steps: 1 }); c.ball(0.18, 0.15, 0.3, TIMBER, s * 0.14, -0.34, 0.58, undefined, 6);
      c.tube([[s * 0.24, 0.5, 0], [s * 0.33, 0.28, 0.08], [s * 0.2, 0.2, 0.3]], [0.075, 0.07, 0.06], shirt, { sides: 5, steps: 1 }); c.ball(0.13, 0.12, 0.13, FACE, s * 0.18, 0.2, 0.33, undefined, 6);
    }
    c.placed([0, 0.96, 0], [0, 0, 0], () => { if (tall) { c.can(0.3, 0.3, 0.04, hat, 0, 0, 0, undefined, 16); c.can(0.18, 0.2, tall + 0.04, hat, 0, tall / 2, 0, undefined, 14); c.can(0.19, 0.19, 0.08, RED, 0, 0.07, 0, undefined, 14); } else { brim(c, 0.4, 0.04, 0.13, hat, 14); c.lathe([[0.21, 0], [0.2, 0.16], [0.14, 0.26], [0.01, 0.23]], hat, 0, 0, 0, { sides: 14 }); } });
    c.can(0.03, 0.03, 0.14, GOLD, 0, 0.35, -0.26, [Math.PI / 2, 0, 0], 5); for (const s of both) c.ball(0.05, 0.17, 0.13, GOLD, 0, 0.35 + s * 0.09, -0.34, undefined, 6);
  });
}

export const duel: Record<string, Sculpt> = {
  duel(c) {
    for (const m of MEN) c.placed([m.x - X, 0, 179.6 - Z], [0, -m.turn * Math.PI / 2, 0], () => man(c, m));
    c.placed([0, 0, 184.2 - Z], [0, 0, 0], () => { clock(c); c.placed([0, 6.05, 0], [0, 0, 0], () => buzzard(c)); });
    c.placed([14.4 - X, 0, 172.6 - Z], [0, 0, 0], () => {
      for (const [x, y, z, shirt, hat, tall, turn] of [[-1.8, 1.5, -0.8, TEAL, INK, 0.42, 0.1], [-0.6, 1.5, -0.8, PINK, '#e9c46a', 0, 0.5], [1.7, 1.5, -0.8, '#8a7bb0', TIMBER, 0, -0.15], [0.6, 1, 0.12, RED, CREAM, 0, 0.35], [-1.5, 1, 0.12, GOLD, NAVY, 0.34, 0.2]] as const) townsman(c, x, y, z, shirt, hat, tall, turn);
    });
  },
};
