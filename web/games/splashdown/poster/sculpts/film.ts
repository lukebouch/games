// The film set (visitors/models/film.ts), what is round of it, in the set's own metres: the monster's foot, the horse of two halves, barrels, wheels, sandbags, lamps on their stands and the star's flowers.
import type { Clay, P3, Sculpt } from '../sculpt.ts';
import { barrel, stick, wheel } from './pirates.ts';

type Pt = readonly [number, number];
const { PI, sin, cos, min, max } = Math, sides = [-1, 1] as const;
const RED = '#e2483d', CREAM = '#fff3dc', GOLD = '#ffc53d', TEAL = '#1f9e9a', PINK = '#f58fa6', INK = '#2d3142', PLANK = '#c08e58', DARK = '#5e3f28', STEEL = '#8d97a8', IRON = '#565d6b', WHITE = '#f7f1e3', BULB = '#ffe08a';
const GREEN = '#5fae4d', DEEP = '#468a3c', BELLY = '#cfd98a', FOAM = '#f2e2a0', MX = -6.4, MZ = 3.6;

/** Its leg at each height: how far back its middle is, and how far out it goes to the side, to the front and to the back. */
const LEG: readonly (readonly [y: number, z: number, x: number, front: number, back: number])[] = [[0, 0.1, 1.62, 2, 1.85], [0.25, 0.1, 1.84, 2.15, 2.02], [0.7, 0.05, 1.86, 2.05, 2.05], [1.15, -0.1, 1.76, 1.75, 1.88], [1.6, -0.3, 1.6, 1.42, 1.62], [2.1, -0.45, 1.5, 1.42, 1.45], [2.7, -0.55, 1.4, 1.38, 1.36], [3.3, -0.6, 1.36, 1.35, 1.34], [3.9, -0.6, 1.4, 1.4, 1.4], [4.5, -0.6, 1.5, 1.5, 1.5], [5.1, -0.6, 1.61, 1.61, 1.61], [5.6, -0.6, 1.68, 1.68, 1.68]];
/** A place on it, `a` round from east toward the front, `k` metres off it. */
function skin(a: number, y: number, k = 0): P3 {
  const n = LEG.findIndex(l => l[0] > y), i = n < 0 ? LEG.length - 2 : max(0, n - 1), t = max(0, min(1, (y - LEG[i][0]) / (LEG[i + 1][0] - LEG[i][0]))), [, z, w, f, b] = LEG[i].map((o, q) => o + (LEG[i + 1][q] - o) * t);
  return [MX + cos(a) * (w + k), y, MZ + z + sin(a) * ((sin(a) > 0 ? f : b) + k)];
}
function foot(c: Clay) {
  const N = 32, row = (f: (a: number) => P3) => Array.from({ length: N }, (_, i) => f(-i / N * 2 * PI)), rag = (a: number) => 5.92 + 0.1 * sin(a * 5) + 0.05 * sin(a * 11);
  c.loft([...LEG.map(l => row(a => skin(a, l[0]))), row(a => { const p = skin(a, 5.6, 0.03); return [p[0], rag(a), p[2]]; })], GREEN, { closed: true });
  // Cut off above the ankle, and foam all through, as anyone can see from the bank's upstairs.
  const rim = (k: number, y: number | null) => row(a => { const p = skin(a, 5.6, k); return [p[0], y ?? rag(a), p[2]]; });
  c.loft([rim(0.03, null), rim(-0.2, null)], DEEP, { closed: true }); c.loft([rim(-0.2, null), rim(-0.24, 5.7)], FOAM, { closed: true }); c.loft([rim(-0.24, 5.72), rim(-0.9, 5.7), rim(-1.67, 5.72)], FOAM, { closed: true });
  for (const [r, h] of [[0.42, 0.1], [0.24, 0.16]]) c.can(r, r * 0.95, h, r > 0.3 ? PINK : CREAM, MX, 5.7 + h / 2, MZ - 0.6, undefined, 16);
  // Plates down its shin, each over the one below, and creases where it bends.
  const plate = (y: number, w: number, h: number) => c.loft(Array.from({ length: 4 }, (_, j) => Array.from({ length: 9 }, (_, i): P3 => { const q = i / 4 - 1, v = j / 3, a = PI / 2 - q * w * (0.86 + 0.14 * v); return skin(a, y + v * h + 0.12 * q * q, [0.17, 0.15, 0.09, -0.03][j] * (1 - q ** 6) - 0.02); })), BELLY);
  for (let y = 1.5; y < 5.4; y += 0.56) { plate(y, 0.44, 0.62); c.loft([[-0.03, 0], [0.16, 0]].map(([k]) => Array.from({ length: 9 }, (_, i): P3 => { const q = i / 4 - 1; return skin(PI / 2 + q * -0.378, y + 0.12 * q * q, k * (1 - q ** 6) - 0.02); })), DEEP, { both: true }); }
  // Spots, bigger the higher they are.
  for (const [a, y, r] of [[0.2, 4.9, 0.36], [-0.5, 4.1, 0.3], [0.35, 3.3, 0.26], [-0.25, 2.5, 0.25], [2.95, 4.6, 0.34], [3.5, 3.6, 0.3], [2.8, 2.9, 0.24], [3.3, 2, 0.26], [-0.95, 5.2, 0.28], [4, 5, 0.32], [0.1, 1.2, 0.27], [3.1, 0.95, 0.24], [-0.75, 1.5, 0.25], [4, 2.7, 0.22]]) c.placed(skin(a, y, -0.02), [0, -a, 0], () => c.ball(0.13, r * 2.2, r * 1.8, DEEP, 0, 0, 0, [0, 0, (y - 3.3) * -0.07], 9));
  // Down the back of it, plates that will go on up a long way, and a spur on its heel.
  for (const [y, s] of [[5.05, 0.62], [4.1, 0.56], [3.2, 0.5], [2.35, 0.44]]) { const p = skin(-PI / 2, y); c.board([[-0.12, -s * 0.75], [0.12, -s * 0.72], [s * 0.72, -s * 0.1], [s * 0.86, s * 0.55], [s * 0.3, s * 0.4], [-0.12, s * 0.62]], 0.2, DEEP, p, [0, PI / 2, 0]); }
  c.tube([[MX, 0.75, MZ - 1.75], [MX, 0.62, MZ - 2.15], [MX, 0.2, MZ - 2.45]], [0.32, 0.22, 0.03], CREAM, { sides: 9, steps: 3 });
  // Its toes, fat, with a wrinkle at each knuckle, and claws that touch the ground.
  for (const i of [-1, 0, 1]) {
    const x = MX + i * 1.35, z = MZ + 2.7 - Math.abs(i) * 0.5, out = i * 0.06;
    c.tube([[MX + i * 0.85, 0.85, z - 1.5], [x - out, 0.86, z - 0.75], [x, 0.76, z + 0.05], [x + out, 0.62, z + 0.72]], [[0.6, 0.6], [0.63, 0.64], [0.62, 0.6], [0.6, 0.56]], GREEN, { sides: 14, steps: 3 });
    for (const [q, y, r] of [[-0.5, 0.82, 0.645], [-0.12, 0.79, 0.64], [0.26, 0.73, 0.625]]) c.placed([x, y, z + q], [PI / 2 + 0.16, 0, 0], () => c.lathe([[r - 0.02, -0.07], [r + 0.045, -0.02], [r + 0.045, 0.02], [r - 0.02, 0.07]], DEEP, 0, 0, 0, { sides: 10, from: PI + 0.35, to: 2 * PI - 0.35 }));
    c.tube([[x + out, 0.72, z + 0.95], [x + out, 0.68, z + 1.45], [x + out * 1.4, 0.4, z + 1.9], [x + out * 1.8, 0.07, z + 2.18]], [[0.4, 0.36], [0.33, 0.3], [0.2, 0.19], [0.03, 0.03]], CREAM, { sides: 10, steps: 2 });
    c.placed([x + out, 0.7, z + 1.12], [PI / 2 + 0.1, 0, 0], () => c.lathe([[0.36, -0.16], [0.5, -0.12], [0.49, 0], [0.36, 0.08]], DEEP, 0, 0, 0, { sides: 16 }));
  }
  // Loops for the crane's hook.
  for (const s of sides) c.placed([MX + s * 1.1, 5.86, MZ - 0.6], [PI / 2, 0, 0], () => c.ring(0.13, 0.06, IRON, 0, 0, 0, undefined, 6));
  wheel(c, [MX + 2.7, 0.5, MZ + 1.5], [0, PI / 2, 0], 0.5, DARK, PLANK, 0.12);
}
/** Two people, or most of them, and a horse. */
function horse(c: Clay) {
  const B = '#a86b3c', M = '#5a3a26', x = 1.3, z = -0.9;
  /** Half of its barrel from the cut, going toward `way`, with the lining to be seen in it. */
  const half = (X: number, y: number, way: number) => c.placed([X, y, z], [0, 0, -way * PI / 2], () => { c.lathe([[0.36, 0], [0.385, 0.04], [0.4, 0.3], [0.39, 0.55], [0.31, 0.78], [0.17, 0.9], [0, 0.94]], B, 0, 0, 0, { sides: 20 }); c.lathe([[0.39, 0.05], [0.38, -0.01], [0.31, -0.01], [0.29, 0.07], [0, 0.07]], (_, j) => j < 2 ? WHITE : PINK, 0, 0, 0, { sides: 20, both: true }); });
  const boot = (X: number, s: number) => { c.ball(0.5, 0.24, 0.27, RED, X, 0.11, z + s, undefined, 10); c.can(0.13, 0.13, 0.1, RED, X + 0.12, 0.22, z + s, undefined, 10); };
  half(x + 0.45, 1.4, -1);
  for (const s of sides) { c.tube([[x - 0.12, 1.15, z + s * 0.19], [x - 0.16, 0.68, z + s * 0.2], [x - 0.12, 0.16, z + s * 0.2]], [0.17, 0.13, 0.12], B, { sides: 9, steps: 2 }); c.ball(0.2, 0.2, 0.09, M, x - 0.24, 0.68, z + s * 0.2, undefined, 8); boot(x - 0.24, s * 0.2); }
  // Its neck and its head, which is pleased with itself.
  c.tube([[x - 0.1, 1.5, z], [x - 0.42, 1.8, z], [x - 0.62, 2.18, z], [x - 0.72, 2.4, z]], [0.34, 0.27, 0.23, 0.2], B, { sides: 10, steps: 2 });
  c.tube([[x - 0.62, 2.42, z], [x - 0.95, 2.36, z], [x - 1.24, 2.26, z]], [[0.23, 0.27], [0.2, 0.22], [0.2, 0.2]], B, { sides: 10, steps: 2 }); c.ball(0.36, 0.42, 0.46, CREAM, x - 1.32, 2.23, z, [0, 0, 0.2], 14);
  for (const s of sides) { c.ball(0.05, 0.08, 0.07, M, x - 1.49, 2.3, z + s * 0.09, undefined, 7); c.ball(0.2, 0.24, 0.12, WHITE, x - 0.9, 2.5, z + s * 0.18, undefined, 10); c.ball(0.1, 0.13, 0.08, INK, x - 0.94, 2.51, z + s * 0.23, undefined, 8); c.tube([[x - 0.62, 2.58, z + s * 0.13], [x - 0.6, 2.76, z + s * 0.18], [x - 0.64, 2.92, z + s * 0.17]], [0.06, 0.08, 0.015], B, { sides: 7, steps: 2 }); }
  c.tube([[x - 1.5, 2.14, z - 0.12], [x - 1.54, 2.09, z], [x - 1.5, 2.14, z + 0.12]], [0.018, 0.022, 0.018], M, { sides: 5, steps: 2 });
  for (const [a, b, r] of [[-0.78, 2.7, 0.2], [-0.56, 2.64, 0.24], [-0.4, 2.42, 0.25], [-0.27, 2.18, 0.25], [-0.13, 1.95, 0.24], [0.04, 1.8, 0.2]]) c.ball(r * 1.3, r * 1.4, 0.2, M, x + a, b, z, [0, 0, 0.6], 9);
  // The rest of it, on a crate, with its tea.
  const q = 3.6; half(q - 0.45, 0.92, 1);
  for (const s of sides) { c.tube([[q - 0.2, 0.62, z + s * 0.21], [q - 0.62, 0.6, z + s * 0.23], [q - 0.8, 0.44, z + s * 0.23], [q - 0.82, 0.16, z + s * 0.23]], [0.17, 0.14, 0.13, 0.12], B, { sides: 9, steps: 2 }); c.ball(0.2, 0.2, 0.09, M, q - 0.74, 0.6, z + s * 0.23, undefined, 8); boot(q - 0.92, s * 0.23); }
  c.tube([[q + 0.38, 1.02, z], [q + 0.6, 0.98, z], [q + 0.68, 0.7, z], [q + 0.62, 0.38, z]], [0.05, 0.09, 0.12, 0.03], M, { sides: 7, steps: 2 });
  c.lathe([[0.19, 0], [0.2, 0.03], [0.06, 0.04], [0.09, 0.06], [0.13, 0.2], [0.11, 0.2], [0.1, 0.17], [0, 0.17]], (_, j) => j > 5 ? '#8a5a34' : WHITE, q - 0.6, 0.72, z + 0.5, { sides: 14 }); c.placed([q - 0.44, 0.84, z + 0.5], [PI / 2, 0, 0], () => c.ring(0.05, 0.025, WHITE, 0, 0, 0, undefined, 5)); c.ball(0.2, 0.16, 0.2, B, q - 0.6, 0.65, z + 0.42, undefined, 8);
}
const FZ = -4.6, TX = 9.1, TZ = -3.4, LIGHTS = [[-1.6, 8.6, 0.5], [7.7, 3, -0.7]] as const;
function props(c: Clay) {
  for (const [x, z] of [[-5.4, -2.2], [4.7, -2.3]]) barrel(c, x, 0, z, 0.4, 1, '#a96f38', IRON);
  // Bags of sand on the feet of the props.
  for (let i = 0; i < 6; i++) { const x = -10.2 + i * 2.76, bag = (y: number, w: number, z: number, col: string) => { c.tube([[x - w / 2 + 0.17, y, z], [x, y + 0.02, z], [x + w / 2 - 0.17, y, z]], [[0.2, 0.12], [0.26, 0.17], [0.2, 0.12]], col, { sides: 8, steps: 1 }); for (const s of sides) c.box(0.07, 0.05, 0.3, col, x + s * (w / 2 - 0.065), y, z); }; if (i % 2) { bag(0.15, 0.95, FZ - 3.5, '#c9b385'); bag(0.42, 0.72, FZ - 3.48, '#b8a274'); } else bag(0.15, 0.66, FZ - 3.4, '#c9b385'); }
  // Sawn from ply: a cactus, painted on one side.
  const lobe = (x: number, y0: number, y1: number, r: number): Pt[] => [[x - r, y0], [x + r, y0], ...Array.from({ length: 9 }, (_, i): Pt => [x + cos(i / 8 * PI) * r, y1 - r + sin(i / 8 * PI) * r])], X = -10.2;
  c.board(lobe(0, 0, 2.65, 0.32), 0.1, '#4e9a58', [X, 0, -1.6]); for (const s of sides) { const y = 1.1 + s * 0.15; c.board([[0, y], [s * 0.62, y], [s * 0.78, y + 0.07], [s * 0.83, y + 0.2], ...Array.from({ length: 7 }, (_, i): Pt => [s * (0.65 + cos(i / 6 * PI) * 0.18), y + 0.85 + sin(i / 6 * PI) * 0.18]), [s * 0.47, y + 0.36], [0, y + 0.36]], 0.1, '#4e9a58', [X, 0, -1.6]); c.box(0.035, 0.5, 0.02, DEEP, X + s * 0.65, y + 0.6, -1.54); }
  for (const q of [-0.14, 0.14]) c.box(0.035, 2.1, 0.02, DEEP, X + q, 1.15, -1.54); for (let i = 0; i < 5; i++) c.ball(0.16, 0.16, 0.1, PINK, X + cos(i * 1.257) * 0.1, 2.68 + sin(i * 1.257) * 0.1, -1.6, undefined, 7); c.ball(0.1, 0.1, 0.14, GOLD, X, 2.68, -1.6, undefined, 7);
  // The trailer's wheels, its star, the rope either side of the carpet, and flowers from everyone.
  for (const s of sides) for (const z of [-0.9, -1.9]) wheel(c, [TX + s * 1.5, 0.42, TZ + z], [0, PI / 2, 0], 0.42, INK, STEEL, 0.18, 3);
  c.board(Array.from({ length: 10 }, (_, i): Pt => { const a = PI / 2 + i / 10 * 2 * PI, r = i % 2 ? 0.29 : 0.64; return [cos(a) * r, sin(a) * r]; }), 0.08, GOLD, [TX - 1.52, 1.98, TZ + 2.65], [0, -PI / 2, 0]);
  for (const z of [0.1, 1.7]) { for (const x of [-2.6, -4.6]) { c.lathe([[0.17, 0], [0.16, 0.04], [0.05, 0.08], [0.04, 0.86], [0.08, 0.9], [0, 0.92]], GOLD, TX + x, 0, TZ + z, { sides: 10 }); c.ball(0.16, 0.16, 0.16, GOLD, TX + x, 0.96, TZ + z, undefined, 9); } c.tube([[TX - 2.6, 0.82, TZ + z], [TX - 3.1, 0.6, TZ + z], [TX - 3.6, 0.52, TZ + z], [TX - 4.1, 0.6, TZ + z], [TX - 4.6, 0.82, TZ + z]], Array(5).fill(0.045), '#b23a48', { sides: 6, steps: 2 }); }
  for (const [x, z, col] of [[1, 2.9, PINK], [0.6, 3.05, GOLD], [0.2, 3, WHITE], [1.1, 2.4, RED]] as const) { const X = TX + x, Z = TZ + z; c.lathe([[0.08, 0], [0.13, 0.12], [0.07, 0.24], [0.11, 0.3]], TEAL, X, 0.45, Z, { sides: 10, both: true }); stick(c, [X, 0.7, Z], [X, 1, Z], 0.02, 0.02, '#3f9148', 5); for (let i = 0; i < 5; i++) c.ball(0.2, 0.18, 0.2, col, X + cos(i * 1.257) * 0.11, 1.03, Z + sin(i * 1.257) * 0.11, undefined, 6); c.ball(0.14, 0.16, 0.14, col === GOLD ? RED : GOLD, X, 1.09, Z, undefined, 7); }
  // The truck the camera's crane is on.
  for (const s of sides) for (const e of sides) c.can(0.19, 0.19, 0.14, STEEL, 4.2 + s * 0.6, 0.2, 5.6 + e * 0.62, [PI / 2, 0, 0], 14); c.lathe([[0.34, 0], [0.34, 0.12], [0.25, 0.2], [0.23, 1.5], [0.42, 1.56], [0.44, 1.8], [0.38, 1.86], [0, 1.86]], (_, j) => j > 3 ? RED : IRON, 4.2, 0.55, 5.6, { sides: 16 });
  // Lamps on three legs.
  for (const [x, z, ry] of LIGHTS) {
    stick(c, [x, 0.4, z], [x, 3.2, z], 0.06, 0.05, IRON); c.can(0.1, 0.1, 0.14, INK, x, 0.85, z, undefined, 10); c.can(0.09, 0.09, 0.14, INK, x, 1.9, z, undefined, 10); for (const a of [0, 2.09, 4.19]) stick(c, [x, 0.85, z], [x + cos(a) * 0.8, 0.02, z + sin(a) * 0.8], 0.04, 0.04, IRON, 6);
    c.placed([x, 3.6, z], [0, ry, 0], () => c.placed([0, 0, 0], [-PI / 2, 0, 0], () => { c.lathe([[0, -0.52], [0.24, -0.5], [0.4, -0.36], [0.46, -0.12], [0.5, 0.3], [0.56, 0.32], [0.56, 0.42], [0.47, 0.42], [0.4, 0.3]], (_, j) => j > 3 && j < 6 ? STEEL : INK, 0, 0, 0, { sides: 22, both: true }); for (const y of [-0.3, -0.16]) c.lathe([[0.4 + (y + 0.3) * 0.25, -0.03], [0.46 + (y + 0.3) * 0.25, 0], [0.4 + (y + 0.3) * 0.25, 0.03]], IRON, 0, y, 0, { sides: 18 }); }));
    c.placed([x, 3.6, z], [0, ry, 0], () => c.tube([[-0.6, 0.05, 0], [-0.56, -0.42, 0], [0, -0.62, 0], [0.56, -0.42, 0], [0.6, 0.05, 0]], Array(5).fill(0.04), IRON, { sides: 5, steps: 2 }));
  }
}

export const film: Record<string, Sculpt> = {
  film(c) { foot(c); horse(c); props(c); },
  // What is lit: the lamps, the bulb on the star's star, and those round her mirror.
  'film-lamps'(c) {
    for (const [x, z, ry] of LIGHTS) c.ball(0.86, 0.86, 0.2, '#fff6d8', x - sin(ry) * 0.36, 3.6, z - cos(ry) * 0.36, [0, ry, 0], 18);
    c.ball(0.2, 0.36, 0.36, BULB, TX - 1.57, 1.98, TZ + 2.65, undefined, 12); for (let i = 0; i < 5; i++) c.ball(0.15, 0.15, 0.15, BULB, TX + 1.24, 2.44, TZ - 0.3 + i * 0.35, undefined, 8);
  },
};
