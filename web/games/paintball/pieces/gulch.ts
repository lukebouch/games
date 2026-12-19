// Gold Rush Gulch: the red-rock ravine, the landmarks at its two ends and on its bridge, and what lives along it.
import { OUT, hash, spin, type Axis, type Kit, type Side } from '../kit.ts';
import type { TrackPoint } from '../world.ts';
import { BOARD, BRASS, DARK, GOLD, INK, IRON, K1, K2, K3, SEAM, TIMBER, WHITE, both, write } from './parts.ts';
import { choice, colour, gaps, num, piece, yes } from './piece.ts';

type Flags = Parameters<Kit['deco']>[7];
const ROCK = '#c9683c', SAGE = '#9fb08a', FERN = '#7cc267', CANVAS = '#efe3c2', TRIM = '#cbb98e';
const SNAG = '#8a7a68', WATER = '#52dfe0', FOAM = '#f2ffff', SPRAY = '#f4fdff', BARN = '#c8402f', DIRT = '#a8603c', TIN = '#d5dae0';
const STRATA = [K1, '#a8553a', K3, K2, '#f0bd8c', SEAM, ROCK], BEDS = STRATA.length, TAU = Math.PI * 2, lit = { glow: true };
// Chance here is `hash`, never `k.rnd()`: these pieces have twins.

/** A timber from a to b: along an axis, or leaning in one upright plane, so that it still fits when its piece is turned. */
function beam(k: Kit, [x0, y0, z0]: TrackPoint, [x1, y1, z1]: TrackPoint, t: number, c: string, f: Flags = {}, w = t) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) + t / 2, x = (x0 + x1) / 2, y = (y0 + y1 - t) / 2, z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { ...(dy ? { rz: Math.atan2(dy, dx) } : { ry: Math.atan2(-dz, dx) }), ...f });
}
/** A rim of `n` timbers with spokes, standing across the axis its axle lies along. */
function hoop(k: Kit, ax: Axis, x: number, y: number, z: number, r: number, n: number, t: number, c: string, spokes = 2, w = t) {
  const at = (a: number, q = r): TrackPoint => ax === 'x' ? [x, y + q * Math.sin(a), z + q * Math.cos(a)] : [x + q * Math.cos(a), y + q * Math.sin(a), z];
  for (let i = 0; i < n; i++) beam(k, at(i * TAU / n), at((i + 1) * TAU / n), t, c, {}, w);
  for (let i = 0; i < spokes; i++) beam(k, at(i * Math.PI / spokes, -r), at(i * Math.PI / spokes), t * 0.7, c, {}, w * 0.7);
}
/** What is left of a to b once the stretches in `cut` are out of it. */
function runs(a: number, b: number, cut: [number, number][]) {
  const out: [number, number][] = [];
  for (const [p, q] of [...cut].sort((i, j) => i[0] - j[0]).concat([[b, b]])) { if (Math.min(p, b) - a > 0.5) out.push([a, Math.min(p, b)]); a = Math.max(a, q); }
  return out;
}

/**
 * Strata on a rock face that runs from a to b along an axis at `v` across it and looks `out` (1 or -1), `h` high from y0.
 * Decoration: thin where heads pass, so no eye gets inside it, and deep at the foot and under the rim, where it throws shadows.
 */
function cliff(k: Kit, ax: Axis, v: number, a: number, b: number, y0: number, h: number, out: number, seed: number, lip = 0, gaps: [number, number][] = []) {
  let n = 0;
  const r = () => hash(seed, n++), tall = h > 3.4;
  const put = (u: number, l: number, y: number, t: number, p: number, c: string, f: Flags = {}) => {
    const q = v + out * p, lo = Math.min(v, q), hi = Math.max(v, q);
    return ax === 'x' ? k.span(u, y0 + y, lo, u + l, y0 + y + t, hi, c, { deco: true, ...f }) : k.span(lo, y0 + y, u, hi, y0 + y + t, u + l, c, { deco: true, ...f });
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
        } else put(u, l, y, t, p, c);
      }
      u += l;
    }
  };
  for (let y = 0, i = Math.floor(r() * BEDS); y < h - 0.3; i += 1 + Math.floor(r() * 3)) {
    const t = h - y < 1.4 ? h - y - 0.28 : y ? 0.45 + 0.7 * r() : 0.4 + 0.35 * r();
    bed(y, t, !y ? 0.6 : tall && y > 2.9 ? 0.5 : 0.22, STRATA[i % BEDS]);
    y += t;
  }
  // Ledges over everyone's head, sage clinging to some, and a pale rim that overhangs.
  if (tall) for (let j = 0; j < (b - a) / 7; j++) {
    const l = Math.min(b - a, 1.5 + 3 * r()), u = a + (b - a - l) * r(), y = 3 + (h - 3.6) * r();
    put(u, l, y, 0.16, 0.5 + 0.35 * r(), K3);
    if (r() < 0.6) put(u + l * 0.3, 0.7, y + 0.16, 0.34, 0.62, SAGE, { breeze: 0.2 });
  }
  bed(h - 0.28, 0.28 + lip, tall ? 0.55 : 0.24, K3, 3.2, 0.2);
}
/** A flat-topped rock to walk on, its sides straight for bridges and stairs, with strata all round but where a side is `bare`, for a ladder. */
function crag(k: Kit, w: number, d: number, h: number, seed: number, bare: [Side, number, number][] = []) {
  for (let y = 0; y < h; y++) k.box(w, Math.min(1, h - y), d, y + 1 < h ? STRATA[(y + seed) % BEDS] : K3, 0, y, 0, y + 1 < h ? { off: true } : {});
  (['n', 's', 'e', 'w'] as const).forEach((s, i) => {
    const [dx, dz] = OUT[s], half = (dx ? d : w) / 2 + 0.25;
    for (const [p, q] of runs(-half, half, bare.filter(g => g[0] === s).map(g => [g[1] - g[2] / 2, g[1] + g[2] / 2])))
      cliff(k, dx ? 'z' : 'x', (dx || dz) * (dx ? w : d) / 2, p, q, 0, h, dx || dz, seed * 8 + i * 2 + (p > -half ? 1 : 0), -0.04);
  });
}
/** A boulder: one solid block nobody stands on, and loose stone on it. */
function boulder(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c = K2) {
  k.off(w, h, d, c, x, y, z);
  k.deco(w + 0.1, 0.12, d + 0.1, STRATA[1], x, y + h * 0.3, z);
  k.deco(w * 0.4, h * 0.55, d * 0.7, K1, x - w * 0.44, y, z + d * 0.22); k.deco(w * 0.5, h * 0.3, d * 0.5, K3, x + w * 0.4, y, z - d * 0.34);
  k.deco(w * 0.7, 0.3, d * 0.7, K3, x + w * 0.08, y + h, z - d * 0.05);
  k.deco(w * 0.35, 0.22, d * 0.4, c, x + w * 0.12, y + h + 0.3, z);
}
/** A plank trough of water from a to b along an axis, its near edge at `v` across it and its floor at `y`: on brackets from the wall behind it, or on legs. */
function trough(k: Kit, a: number, b: number, y: number, v: number, ax: Axis = 'x', legs = 0) {
  const at = (u: number, y: number, s: number): TrackPoint => ax === 'x' ? [u, y, v + s] : [v + s, y, u];
  const put = (l: number, h: number, w: number, c: string, u: number, y: number, s: number) => ax === 'x' ? k.deco(l, h, w, c, u, y, v + s) : k.deco(w, h, l, c, v + s, y, u);
  put(b - a, 0.08, 0.7, BOARD, (a + b) / 2, y, 0.45);
  for (const s of [0.12, 0.78]) put(b - a, 0.42, 0.08, TIMBER, (a + b) / 2, y, s);
  put(b - a, 0.05, 0.6, WATER, (a + b) / 2, y + 0.26, 0.45);
  for (let u = a + 0.7; u < b - 0.2; u += 2.4) {
    put(0.14, 0.14, 0.9, DARK, u, y - 0.14, 0.45);
    put(0.1, 0.08, 0.86, DARK, u, y + 0.42, 0.45);
    for (const s of legs ? [0.1, 0.8] : []) put(0.14, legs, 0.14, TIMBER, u, y - legs, s);
    beam(k, at(u, y - (legs || 0.8), 0.06), at(u, y - 0.14, 0.8), 0.12, DARK);
    if (u + 1.25 <= b) put(0.3, 0.04, 0.16, FOAM, u + 1.1, y + 0.28, 0.35 + (Math.abs(u * 7) % 3) * 0.1);
  }
}

/** Main Street over the gulch. Its zero is the top of the deck. The same turned half round, and nothing below head height under it but its posts. */
piece('Getting about', 'ground', 'Trestle bridge', { l: num(20, 8, 30, 2), w: num(10, 4, 12, 2), h: num(4, 2, 6, 0.5), clock: yes(false) }, (k, { l, w, h, clock }) => {
  const end = l / 2 - 1, xs = end > 7 ? [-end, -5, 5, end] : [-end, end], z = w / 2 - 0.6, low = Math.min(-1.4, 1.95 - h);
  k.box(l, 0.4, w, BOARD, 0, -0.4, 0);
  for (let x = 1 - l / 2; x < l / 2; x++) k.deco(0.05, 0.02, w - 0.4, DARK, x, -0.01, 0);
  for (const x of xs) {
    for (const s of both) { k.off(0.4, h - 0.4, 0.4, TIMBER, x, -h, s * z); k.deco(0.7, 0.3, 0.7, '#b9a48e', x, -h, s * z); beam(k, [x, low, s * z], [x, -0.7, 0], 0.16, DARK); }
    k.deco(0.44, 0.3, w, DARK, x, -0.7, 0); k.deco(0.2, 0.2, z * 2, DARK, x, low, 0);
  }
  for (const s of both) {
    // A deep truss under each edge, crossed between its posts.
    k.deco(end * 2, 0.22, 0.22, DARK, 0, low, s * z);
    for (let i = 1; i < xs.length; i++) for (let n = Math.ceil((xs[i] - xs[i - 1]) / 4), j = 0; j < n; j++) {
      const a = xs[i - 1] + (xs[i] - xs[i - 1]) * j / n, b = a + (xs[i] - xs[i - 1]) / n;
      beam(k, [a, low + 0.1, s * z], [b, -0.5, s * z], 0.16, TIMBER); beam(k, [a, -0.5, s * z], [b, low + 0.1, s * z], 0.16, TIMBER);
      if (j) k.deco(0.18, -0.4 - low, 0.18, DARK, a, low, s * z);
    }
    // The parapet is solid cover. Its braces are only drawn on.
    k.off(l, 1, 0.2, TIMBER, 0, 0, s * (w / 2 - 0.1));
    k.deco(l + 0.1, 0.1, 0.36, BOARD, 0, 1, s * (w / 2 - 0.1));
    for (let x = -l / 2; x < l / 2 - 0.1; x += 2) {
      k.deco(0.22, 1, 0.3, DARK, x + 0.11, 0, s * (w / 2 - 0.1));
      for (const t of both) beam(k, [x + 0.2, 0.5 - t * 0.38, s * (w / 2 + 0.01)], [x + 2, 0.5 + t * 0.38, s * (w / 2 + 0.01)], 0.1, BOARD, {}, 0.06);
    }
    for (const t of both) { k.deco(0.22, 2.7, 0.3, DARK, t * (l / 2 - 0.11), 0, s * (w / 2 - 0.1)); k.bracket(t * (l / 2 - 0.11), 2.3, s * (w / 2 - 0.25), s < 0 ? 's' : 'n'); }
  }
  if (!clock) return;
  // The town clock. The pendulum swings but it's always five to noon.
  const enamel = '#166263', dark = '#203946';
  k.off(.8, 4.2, .8, enamel, 0, 0, 0);
  k.deco(1.1, .4, 1.1, dark, 0, 0, 0);
  k.deco(.96, .12, .96, dark, 0, 3.2, 0);
  for (const y of [.41, .57, 2.53, 3.14, 3.87]) k.deco(.92, .092, .92, BRASS, 0, y, 0);
  k.off(1.6, 1.6, 1.6, dark, 0, 4.2, 0);
  for (const y of [4.14, 5.76]) {
    k.deco(1.91, .16, 1.91, dark, 0, y, 0);
    k.deco(1.96, .066, 1.96, BRASS, 0, y + .07, 0);
  }
  for (let i = 0; i < 3; i++) k.deco(1.7 - i * .55, .3, 1.7 - i * .55, enamel, 0, 5.9 + i * .3, 0);
  k.deco(0.12, 0.5, 0.12, BRASS, 0, 6.8, 0); k.deco(0.26, 0.26, 0.26, BRASS, 0, 7.2, 0, lit);
  for (const s of both) {
    k.deco(.45, 1.66, .049, dark, 0, .77, s * .412);
    k.deco(.049, 1.66, .45, dark, s * .412, .77, 0);
    k.deco(.24, .24, .055, GOLD, 0, 1.5, s * .445, { rz: Math.PI / 4 });
    k.deco(.055, .24, .24, GOLD, s * .445, 1.5, 0, { rx: Math.PI / 4 });
    k.deco(1.36, 1.36, .042, BRASS, 0, 4.32, s * .798);
    k.deco(.042, 1.36, 1.36, BRASS, s * .798, 4.32, 0);
    k.deco(1.2, 1.2, 0.06, '#fffaf0', 0, 4.4, s * 0.81, lit); k.deco(0.06, 1.2, 1.2, '#fffaf0', s * 0.81, 4.4, 0, lit);
    for (const [a, len, t] of [[-0.52, 0.5, 0.07], [-0.05, 0.34, 0.1]]) {
      const u = s * Math.sin(a) * len, up = Math.cos(a) * len;
      beam(k, [0, 5, s * 0.86], [u, 5 + up, s * 0.86], t, INK, {}, 0.03); beam(k, [s * 0.86, 5, 0], [s * 0.86, 5 + up, -u], t, INK, {}, 0.03);
    }
    k.deco(.12, .12, .057, BARN, 0, 4.94, s * .88);
    k.deco(.057, .12, .12, BARN, s * .88, 4.94, 0);
    for (const [a, b] of [[0, 0.5], [0, -0.5], [0.5, 0], [-0.5, 0]]) { k.deco(0.1, 0.1, 0.03, INK, a, 4.95 + b, s * 0.85); k.deco(0.03, 0.1, 0.1, INK, s * 0.85, 4.95 + b, a); }
    k.bracket(s * 0.4, 3.5, 0, s < 0 ? 'w' : 'e');
  }
  k.moving({ kind: 'rock', x: 0, y: 4.1, z: 0, yaw: 0, axis: 'across', swing: 0.3, rate: 3 }, () => {
    for (const s of both) { k.deco(0.05, 0.9, 0.04, INK, 0, 3.2, s * 0.46); k.deco(0.26, 0.26, 0.06, BRASS, 0, 3.0, s * 0.46); }
  });
});

/** The high lane's rock, to walk along the top of. Keep `gaps` clear of strata wherever a ladder climbs a side. */
piece('Nature and rock', 'ground', 'Mesa', { w: num(24, 6, 30), d: num(12, 6, 24), h: num(5, 3, 8, 0.5), seed: num(1, 0, 99, 1), gaps: gaps() }, (k, { w, d, h, seed, gaps }) => {
  crag(k, w, d, h, seed, gaps);
  for (const s of both) boulder(k, s * w / 4, h, 0, 1.6, 1.2, 1.2, s < 0 ? K2 : K1);
  // Life on top that trips nobody: slabs of bare rock, sage, dry grass, a bleached log and somebody's cairn.
  for (let i = 0; i < w * d / 16; i++) {
    const r = (n: number) => hash(seed * 31 + i, n), x = (r(0) - 0.5) * (w - 1.8), z = (r(1) - 0.5) * (d - 1.8);
    if (i % 5 < 2) k.deco(1.5 + 1.8 * r(2), 0.04 + 0.05 * (i % 2), 0.9 + 1.2 * r(3), [K1, '#edb07c', K2][i % 3], x, h, z);
    else if (i % 5 === 2) { k.deco(0.7, 0.3, 0.6, i % 2 ? SAGE : '#b4c49c', x, h, z, { breeze: 0.3 }); k.deco(0.36, 0.16, 0.3, '#c3d0ab', x + 0.1, h + 0.3, z - 0.05, { breeze: 0.5 }); }
    else for (let j = 0; j < 3; j++) k.deco(0.14 + 0.1 * r(4 + j), 0.2 + 0.3 * r(7 + j), 0.14, j % 2 ? '#f0d58c' : '#d9b871', x + (j - 1) * 0.2, h, z + (r(10 + j) - 0.5) * 0.4, { breeze: 0.5 });
  }
  const lx = (hash(seed, 70) - 0.5) * (w - 5), lz = (hash(seed, 71) < 0.5 ? -1 : 1) * (d / 2 - 1.4);
  k.deco(1.9, 0.2, 0.22, '#e2d6c0', lx, h, lz, { ry: hash(seed, 72) * 3 }); k.deco(0.6, 0.12, 0.12, '#d3c5ac', lx, h + 0.05, lz, { ry: hash(seed, 72) * 3 + 1 });
  [[0.52, 0.2, K2], [0.38, 0.18, K1], [0.22, 0.16, '#f0bd8c']].forEach(([a, t, c], i) => k.deco(+a, +t, +a * 0.9, String(c), -lx * 0.8, h + i * 0.19, -lz * 0.7, { ry: i * 0.5 }));
});

/**
 * The rock at each end of the gulch: the waterfall at its head, the stamp mill at its foot. It stands on the rim with its front 1 m
 * back from the pit's end wall, which it dresses itself, 26 m across. The cavern under it opens through that wall at x -2 to 2.
 */
piece('Landmarks', 'ground', 'Falls head', { look: choice('falls', 'falls', 'mill') }, (k, { look }) => {
  const mill = look === 'mill';
  crag(k, 24, 10, 5, mill ? 6 : 2, [['e', 0, 2.4]]);
  for (const s of both) {
    cliff(k, 'x', 6, s < 0 ? -13.25 : 2.3, s < 0 ? -2.3 : 13.25, -4, 4, 1, 40 + s + (mill ? 5 : 0), 0.06);
    k.off(10.5, 0.6, 0.5, mill ? TIMBER : K2, s * 6.75, 5, 4.75);
    if (mill) { k.off(2, 1.2, 1.5, s < 0 ? IRON : BOARD, s * 6, 5, -2); k.deco(2.1, 0.14, 1.6, DARK, s * 6, 6.06, -2); }
    else boulder(k, s * 6, 5, -2, 2, 1.2, 1.5, s < 0 ? K1 : K2);
  }
  k.off(1, 4.5, 5, mill ? '#3d2c22' : K2, 5.5, -4, 8.5);
  // Five lanterns in the same places on both rocks, so that neither's crossing is the better lit at night. Each look finds its own things to hang them from.
  const lanterns = () => {
    k.hang(4, 10.2, 0, 2.2); k.hang(-5, 9.25, -1.1, 1.4); for (const x of [-1, 9]) k.bracket(x, 7.6, 4.87, 's');
    k.deco(0.12, 2.4, 0.12, DARK, 5.5, 0.5, 10.5); k.bracket(5.5, 2.5, 10.54, 's');
  };
  if (mill) {
    const tin = ['#5d7686', '#718c9b'], wy = -1.25, R = 3.4;
    k.deco(4.9, 0.36, 0.3, DARK, 0, -0.36, 6.12); k.deco(5.5, 0.16, 0.4, TIMBER, 0, 0, 6.14);
    for (const s of both) { k.deco(0.3, 3.7, 0.3, DARK, s * 2.25, -4, 6.16); beam(k, [s * 2.1, -1.3, 6.3], [s * 1.3, -0.4, 6.3], 0.14, TIMBER); }
    // The stamp house: a tall gabled shed on thin posts, boarded only above everyone's head, and open under its north gable where the battery pounds.
    for (const x of [-1, 9]) {
      for (const z of [-4.7, 0, 4.75]) k.deco(0.26, 3.4, 0.26, TIMBER, x, 5, z);
      k.deco(0.12, 2, 9.6, BOARD, x, 8.2, 0.05);
      for (let z = -4.4; z < 5; z += 0.8) k.deco(0.2, 2, 0.1, TIMBER, x, 8.2, z);
    }
    for (const s of both) {
      const z = s < 0 ? -4.8 : 4.9, y = s < 0 ? 8.2 : 8.8;
      k.deco(10, 10.2 - y, 0.12, BOARD, 4, y, z);
      for (let x = -0.6; x < 9; x += 0.8) k.deco(0.1, 10.7 - y + 0.5 * Math.min(7, Math.floor((5 - Math.abs(x - 4)) / 0.625)), 0.2, TIMBER, x, y, z);
    }
    for (let j = 0; j < 8; j++) {
      const c = 5 - j * 0.625, y = 10.2 + j * 0.5;
      k.deco(c * 2, 0.5, 9.7, BOARD, 4, y, 0.05);
      for (const s of both) k.deco(0.98, 0.44, 10.9, tin[j % 2], 4 + s * (c - 0.165), y + 0.18, 0.05);
    }
    k.deco(1.5, 0.3, 11.1, tin[0], 4, 14.05, 0.05);
    for (const z of [-2.4, 2.4]) k.deco(10, 0.2, 0.2, DARK, 4, 10, z);
    k.deco(4.9, 1.9, 0.08, WHITE, 4, 10.35, 5.06); for (const y of [10.21, 12.25]) k.deco(5.1, 0.14, 0.12, DARK, 4, y, 5.06);
    write(k, [[5, [17, 27, 21, 17, 17]], [3, [7, 2, 2, 2, 7]], [3, [4, 4, 4, 4, 7]], [3, [4, 4, 4, 4, 7]]], 4, 10.7, 5.11, 0.24);
    // The hoist out of the gable, its bucket swinging.
    k.deco(0.22, 0.22, 3.4, DARK, 4, 13.5, 5.9); beam(k, [4, 12.5, 5.2], [4, 13.5, 6.9], 0.14, DARK); k.deco(0.3, 0.3, 0.2, IRON, 4, 13.3, 7.3);
    k.moving({ kind: 'rock', x: 4, y: 13.4, z: 7.3, yaw: 0, axis: 'across', swing: 0.05, rate: 1 }, () => {
      k.deco(0.05, 10.7, 0.05, INK, 4, 2.7, 7.3); k.deco(0.7, 0.6, 0.7, IRON, 4, 2.2, 7.3); k.deco(0.5, 0.2, 0.5, SEAM, 4, 2.8, 7.3); k.deco(0.16, 0.14, 0.16, GOLD, 4.1, 3, 7.3, lit);
    });
    // One block is the ore bin and the other the boiler, under a lean-to, whose stack is the tallest thing in the gulch.
    k.deco(1.5, 0.3, 1.1, SEAM, 6, 6.2, -2); k.deco(0.3, 0.2, 0.3, GOLD, 6.3, 6.45, -1.8, lit); k.deco(0.6, 0.45, 0.06, '#ff8a3a', -6, 5.3, -1.24, lit);
    k.deco(0.7, 10.6, 0.7, IRON, -6, 6.2, -2); for (const y of [9.9, 13.2, 16.3]) k.deco(0.86, 0.2, 0.86, INK, -6, y, -2);
    k.deco(1, 0.3, 1, INK, -6, 16.8, -2); k.deco(0.5, 0.04, 0.5, INK, -6, 17.1, -2, { emit: 'smoke' });
    for (let i = 0; i < 3; i++) k.deco(3, 0.3, 7.6, tin[i % 2], -2.4 - i * 2.7, 9.7 - i * 0.45, -1.1);
    for (const z of [-4.7, 2.5]) { k.deco(0.26, 3.6, 0.26, TIMBER, -9, 5, z); beam(k, [-9.3, 8.7, z], [-1, 9.6, z], 0.2, DARK); }
    // The battery: five stamps over a mortar box, lifted out of step by the cam shaft behind them, which a belt turns from the wheel's pier.
    k.deco(4.7, 0.76, 0.8, IRON, 4.1, 5, 4.75);
    for (const x of [1.85, 6.35]) k.deco(0.3, 3.4, 0.3, TIMBER, x, 5.6, 4.75);
    for (const y of [6, 7, 8]) for (const s of both) k.deco(4.9, 0.16, 0.12, DARK, 4.1, y, 4.75 + s * 0.2);
    for (let i = 0; i < 5; i++) k.moving({ kind: 'rock', x: 2.5 + i * 0.8, y: 5.8, z: 4.75, yaw: 0, axis: 'lift', swing: 0.6, rate: 2.4, phase: i * 2 % 5 * TAU / 5 }, () => {
      const x = 2.5 + i * 0.8;
      k.deco(0.2, 2, 0.2, '#e6d3ae', x, 6.1, 4.75); k.deco(0.44, 0.5, 0.26, IRON, x, 5.78, 4.75); k.deco(0.34, 0.16, 0.26, BRASS, x, 7.1, 4.75);
    });
    k.moving({ kind: 'wheel', x: 4.4, y: 7.3, z: 4.3, yaw: 0, r: 0.4 }, () => {
      k.deco(6.2, 0.2, 0.2, IRON, 4.4, 7.2, 4.3);
      for (let i = 0; i < 5; i++) k.deco(0.2, 0.44, 0.16, BRASS, 2.5 + i * 0.8, 7.23, 4.3, { rx: i * TAU / 5 });
      hoop(k, 'x', 7.42, 7.3, 4.3, 0.42, 8, 0.12, DARK, 2, 0.22);
    });
    k.deco(2.6, 0.16, 0.16, IRON, 6.4, 1.22, 8.6); k.deco(0.5, 0.8, 0.6, TIMBER, 5.5, 0.5, 8.6); hoop(k, 'x', 7.42, 1.3, 8.6, 0.6, 8, 0.14, DARK, 2, 0.22);
    for (const s of both) beam(k, [7.42, 1.3 + s * 0.35, 8.6 + s * 0.49], [7.42, 7.3 + s * 0.245, 4.3 + s * 0.34], 0.07, INK, {}, 0.2);
    // The wheel's pier is trestle timber over a dark core, standing in the pond.
    k.deco(1.4, 0.12, 5.2, BOARD, 5.5, 0.5, 8.5); k.deco(0.9, 0.8, 0.3, IRON, 5.5, wy - 0.4, 11.12);
    for (const s of both) {
      for (const y of [-3.9, -1.8, 0.24]) k.deco(0.14, 0.24, 5.2, DARK, 5.5 + s * 0.57, y, 8.5);
      for (let i = 0; i < 4; i++) {
        const z = 6.25 + i * 1.53;
        k.deco(0.2, 5.5, 0.26, TIMBER, 5.5 + s * 0.6, -4.9, z);
        if (i) for (const t of [0, 1]) beam(k, [5.5 + s * 0.56, t ? -1.6 : -3.7, z - ((i + t) % 2 ? 1.53 : 0)], [5.5 + s * 0.56, t ? 0.2 : -1.9, z - ((i + t) % 2 ? 0 : 1.53)], 0.14, TIMBER, {}, 0.1);
      }
    }
    // The wheel stands proud of the pier's end, facing up the gulch. The flume comes round to it on legs and spills on its falling side.
    k.moving({ kind: 'wheel', x: 5.5, y: wy, z: 11.85, yaw: -Math.PI / 2, r: R }, () => {
      for (const s of both) { hoop(k, 'z', 5.5, wy, 11.85 + s * 0.45, R - 0.15, 16, 0.3, TIMBER, 4, 0.14); hoop(k, 'z', 5.5, wy, 11.85 + s * 0.45, R * 0.5, 8, 0.14, DARK, 0, 0.1); }
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16; k.deco(0.6, 0.1, 0.96, '#d9a066', 5.5 + Math.cos(a) * (R - 0.3), wy + Math.sin(a) * (R - 0.3) - 0.05, 11.85, { rz: a }); }
      k.deco(0.5, 0.5, 1.5, IRON, 5.5, wy - 0.25, 11.75);
    });
    trough(k, 9.7, 13.25, -1.5, 6); trough(k, 6.1, 12.5, -1.5, 9, 'z', 2.5);
    k.deco(0.74, 0.42, 0.08, TIMBER, 9.45, -1.5, 12.5); k.deco(0.22, 1.1, 0.8, WATER, 8.97, -2.4, 11.85, { breeze: 0.3 }); k.deco(0.26, 0.4, 0.6, SPRAY, 8.95, -2.5, 11.85, { breeze: 0.5 }); k.deco(0.3, 0.06, 0.8, WATER, 9.05, -1.26, 11.85);
    for (let i = 0; i < 10; i++) k.deco(0.6 - i * 0.04, 0.08, 0.4 - i * 0.02, i % 3 ? SPRAY : '#c8f6f6', 4.8 - i * 0.6 + hash(i, 3) * 0.5, -4.62, 11.5 + i * 0.35 + hash(i, 4) * 1.1, { breeze: 0.6 });
    // The ore chute: from a hopper on the brink, down across the rock on stilts, to a heap by the pond.
    k.deco(1.3, 1, 1.5, TIMBER, -2.3, 5.6, 5.7); k.deco(1.5, 0.14, 1.7, DARK, -2.3, 6.6, 5.7);
    beam(k, [-2.6, 5.5, 6.55], [-8.6, -0.9, 6.55], 0.1, BOARD, {}, 0.8);
    for (const s of both) beam(k, [-2.6, 5.72, 6.55 + s * 0.42], [-8.6, -0.68, 6.55 + s * 0.42], 0.4, TIMBER, {}, 0.08);
    for (const x of [-4, -5.6, -7.2]) { const y = 5.4 + (x + 2.6) * 6.4 / 6; k.deco(0.16, y + 4, 0.16, DARK, x, -4, 6.55); k.deco(0.12, 0.12, 0.7, DARK, x, y - 0.6, 6.2); }
    beam(k, [-4, -1.5, 6.55], [-5.6, 1.6, 6.55], 0.12, DARK); beam(k, [-5.6, -1.5, 6.55], [-7.2, 0.1, 6.55], 0.12, DARK);
    k.deco(1.8, 0.4, 1.4, K2, -9.3, -4, 6.9); k.deco(1.1, 0.35, 0.9, SEAM, -9.2, -3.6, 6.85); k.deco(0.5, 0.25, 0.5, K1, -9.1, -3.25, 6.8); k.deco(0.16, 0.14, 0.16, GOLD, -8.8, -3.2, 7.1, lit);
    k.deco(0.2, 0.2, 0.2, K2, -8.9, -3.25, 7.2); k.deco(0.2, 0.2, 0.2, SEAM, -9.1, -3, 6.9);
    lanterns();
    return;
  }
  // Two dead snags by the spring and two poles on the brink carry the lanterns here.
  for (const [x, z, h, s] of [[5, 0.1, 10.6, -1], [-5.95, -1, 9.7, 1]]) {
    k.deco(0.26, h - 5, 0.26, SNAG, x, 5, z); k.deco(0.14, 0.7, 0.14, SNAG, x, h, z);
    beam(k, [x, h - 1.1, z - 0.1], [x + s * 1.3, h - 0.32, z - 0.1], 0.16, SNAG); beam(k, [x, h - 2.4, z], [x - s * 0.8, h - 1.7, z], 0.12, SNAG);
  }
  for (const x of [-1, 9]) k.deco(0.14, 3.1, 0.14, DARK, x, 5, 4.83);
  lanterns();
  // A spring on top, a channel to the lip, and the water leaping clear of the rock: there is a ledge to walk behind it.
  k.deco(9.8, 0.05, 3.2, WATER, -0.4, 5, -1.4); k.deco(1.7, 0.05, 6.9, WATER, 0, 5, 2.85); k.deco(1.7, 0.07, 0.5, FOAM, 0, 5, 6.05);
  k.deco(2.6, 0.5, 1.4, K2, 0, 4.5, 5.6);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.4; k.deco(0.6, 0.22 + i % 3 * 0.08, 0.5, STRATA[i % 4], -0.4 + Math.cos(a) * 5.1, 5, -1.4 + Math.sin(a) * 1.8, { ry: a }); }
  for (const s of both) { k.deco(0.5, 0.3, 4.4, K2, s * 1.1, 5, 2.4); k.deco(0.12, 0.9, 0.12, FERN, s * 2.2, 5, -2.6, { breeze: 0.5 }); k.deco(0.14, 0.2, 0.14, '#8a5a36', s * 2.2, 5.9, -2.6, { breeze: 0.5 }); }
  k.moving({ kind: 'rock', x: 0, y: 5, z: -1.4, yaw: 0, axis: 'lift', swing: 0.14, rate: 4 }, () => { for (const [x, z] of [[0, 0], [0.3, 0.2], [-0.25, 0.25]]) k.deco(0.3, 0.1, 0.3, FOAM, x, 5, z - 1.4); });
  // Strands, with the gulch showing between them, swaying as one from the lip: on an axle they keep their own colours by day, whatever
  // the rock throws back at them, and go dark at night, but for the streaks that fall down them.
  k.moving({ kind: 'rock', x: 0, y: 5, z: 6.2, yaw: 0, axis: 'along', swing: 0.008, rate: 1.7 }, () => {
    for (let x = -2.2, i = 0; x < 2.1; i++) { const w = 0.1 + 0.16 * hash(i, 7); k.deco(w, 9.65, 0.06, ['#3fd0ff', SPRAY, '#8fe6ff'][i % 3], x + w / 2, -4.6, 6.16 + i % 2 * 0.07); x += w + 0.06 + 0.12 * hash(i, 8); }
    k.deco(4.4, 0.4, 0.08, SPRAY, 0, 4.66, 6.34);
    for (let i = 0; i < 24; i++) k.deco(0.06, 0.3 + 0.7 * hash(i, 11), 0.03, i % 2 ? '#e8ffff' : '#7ff2ff', (hash(i, 12) - 0.5) * 4.2, -4.2 + 8 * hash(i, 13), 6.31, lit);
  });
  // A thin fall either side: the west one drops into the flume's trough.
  for (const [x, w, y] of [[-4.5, 1.05, -1.3], [3.7, 0.7, -4.6]]) {
    k.deco(w, 0.05, 6.7, WATER, x, 5, 3.2); k.deco(w + 0.5, 0.4, 1.7, K2, x, 4.6, 5.8);
    for (let i = 0; i < 3; i++) k.deco(w / 5, 5 - y, 0.06, i % 2 ? '#3fd0ff' : SPRAY, x + (i - 1) * w / 3, y, 6.5, { breeze: 0.25 });
  }
  for (const s of both) cliff(k, 'z', 5.5 + s * 0.5, 6, 11.2, -4, 4.5, s, 50 + s);
  // Streaks falling down it, each strip of them the same upside down, as it is for a moment each time round. White water shows at night, as a ride's lights do.
  const fall: TrackPoint[] = [], times = [0];
  for (let i = 0; i < 12; i++) { fall.push([0, 3.9 - i * 0.9, 6.32]); times.push(times[i] + 0.9 / (4 + i * 0.45)); }
  for (let c = 0; c < 4; c++) {
    const points = [...fall.slice(c * 3), ...fall.slice(0, c * 3)], t = [0];
    for (let i = 0; i < 12; i++) t.push(t[i] + ((i + c * 3) % 12 === 11 ? 0.004 : times[(i + c * 3) % 12 + 1] - times[(i + c * 3) % 12]));
    const [x, y, z] = points[0];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track: { points, times: t, step: 0.9 }, offset: 0, lit: true }, () => {
      for (let i = 0; i < 3; i++) for (const s of both) {
        const l = 0.3 + hash(c, i) * 0.45, at = s * (0.15 + hash(i, c + 9) * (1.3 - l)), side = s * (hash(c + 5, i) * 2 - 0.05);
        k.deco(l, 0.07 + hash(i, c) * 0.07, 0.05, SPRAY, x + at + s * l / 2, y + side, z);
      }
    });
  }
  // Foam and spray where it lands, a rainbow in the mist, and green things that like the wet.
  k.deco(0.5, 0.3, 0.5, FOAM, 0, -4.6, 7.2, { hide: true, emit: 'spray' });
  for (let i = 0; i < 6; i++) k.deco(0.7, 0.34, 0.5, i % 2 ? SPRAY : '#c8f6f6', (i - 2.5) * 0.8, -4.2 + i % 3 * 0.06, 6.6 + i % 2 * 0.4, { breeze: 0.6 });
  ['#ff6b6b', '#ffb84d', '#fff06b', '#7be08a', '#6bc5ff'].forEach((c, i) => { for (let j = 0; j < 11; j++) { const at = (a: number): TrackPoint => [Math.cos(a) * (4.3 - i * 0.14), -4.6 + Math.sin(a) * (4.3 - i * 0.14), 9.6]; beam(k, at(j * Math.PI / 11), at((j + 1) * Math.PI / 11), 0.14, c, {}, 0.05 + i * 0.01); } });
  for (const [x, y, z, h] of [[-2.6, 0, 6.1, 0.9], [2.7, -1.2, 6.1, 1.5], [-3.2, -2.2, 6.2, 0.7], [2.5, 2.4, 5.2, 1.1], [-2.7, 3.3, 5.2, 0.8], [3.4, -4, 6.5, 0.6], [-2.5, -4, 6.6, 0.8], [-4.4, 1, 5.2, 0.6]]) {
    k.deco(0.5, h, 0.3, FERN, x, y, z, { breeze: 0.4 }); k.deco(0.3, h * 0.6, 0.34, '#a6d977', x + 0.2, y + h * 0.2, z, { breeze: 0.5 });
  }
  trough(k, -13.25, -2.4, -1.5, 6);
});

/** Stacked beds of rock, nobody's to stand on. Twins want the same seed. */
piece('Nature and rock', 'ground', 'Rock outcrop', { w: num(8, 3, 16), d: num(6, 3, 16), h: num(3, 1.5, 8), seed: num(1, 0, 9, 1) }, (k, { w, d, h, seed }) => {
  let n = 0, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  const r = () => hash(seed + 100, n++), less = (l: number) => r() * Math.min(0.9, (l - 1.4) / 2);
  for (let y = 0, i = seed; y < h - 0.01; i++) {
    const t = h - y < 2 ? h - y : y ? 0.7 + 0.8 * r() : 1.3 + 0.5 * r();
    k.span(x0, y, z0, x1, y + t, z1, STRATA[i % BEDS], { off: true });
    if (y) k.span(x0 - 0.08, y + t * 0.5, z0 - 0.08, x1 + 0.08, y + t * 0.5 + 0.15, z1 + 0.08, STRATA[(i + 2) % BEDS], { deco: true });
    else for (const s of both) { cliff(k, 'x', s * d / 2, x0, x1, 0, t, s, seed * 4 + s); cliff(k, 'z', s * w / 2, z0, z1, 0, t, s, seed * 4 + s + 50); }
    if (y) k.deco(0.6, 0.3, 0.5, i % 2 ? SAGE : K1, x0 + (x1 - x0) * r(), y, i % 2 ? z1 + 0.2 : z0 - 0.2, { breeze: i % 2 ? 0.3 : 0 });
    y += t; x0 += less(x1 - x0); x1 -= less(x1 - x0); z0 += less(z1 - z0); z1 -= less(z1 - z0);
  }
  k.deco(0.9, 0.4, 0.7, K2, (x0 + x1) / 2, h, (z0 + z1) / 2);
  for (const s of both) k.deco(0.8, 0.35, 0.7, s < 0 ? SEAM : K3, s * (w / 2 + 0.2), 0, s * (d / 2 - 1) * r());
});

/**
 * Strata on a pit's wall. It stands on the gulch floor with the wall along x behind it and its face to the south: give `y`, since the
 * ground under a wall's line is the floor on one bank and the rim on the other. Nothing touches it, so it narrows nothing.
 */
piece('Nature and rock', 'ground', 'Gulch wall', { l: num(10, 2, 30, 1), h: num(4, 1, 6, 0.5), seed: num(1, 0, 99, 1), gaps: gaps() }, (k, { l, h, seed, gaps }) => {
  // Leave the rim clear at stairs and bridge ends, keeping the layered rock underneath.
  const clear = gaps.map(([, at, w]): [number, number] => [at - w / 2, at + w / 2]);
  cliff(k, 'x', 0, -l / 2 - 0.25, l / 2 + 0.25, 0, h, 1, seed + 200, 0.06, clear);
  for (let i = 0; i < l / 6; i++) {
    const x = (hash(seed, 90 + i) - 0.5) * (l - 1.2), s = 0.45 + 0.4 * hash(seed, 95 + i);
    if (!clear.some(([a, b]) => x + s / 2 > a && x - s / 2 < b))
      k.deco(s, s * 0.7, s * 0.8, STRATA[(seed + i) % 4], x, h, -s * 0.45);
    k.deco(s * 0.8, s * 0.45, s * 0.7, STRATA[(seed + i + 2) % 4], -x * 0.9, 0, 0.55 + s * 0.2);
  }
});

/** Water from the falls to the mill, to run along the gulch's walls 1.5 m under the rim: the wall is along x behind it. `y` is its floor. */
piece('Landmarks', 'ground', 'Flume', { l: num(12, 4, 30) }, (k, { l }) => {
  trough(k, -l / 2, l / 2, 0, 0);
  k.deco(0.06, 0.9, 0.06, WATER, l / 5, -0.9, 0.3, { breeze: 0.7 });
}, -1.5);

/** Dressing for the ladder shaft on Boot Hill: its four solid things stand where a mine lift's posts do. Somebody climbed out. */
piece('Cover and props', 'ground', 'Open grave', {}, k => {
  k.off(0.35, 1.6, 0.35, TIMBER, -1.4, 0, -1.5); k.off(0.35, 2.7, 0.35, TIMBER, -1.4, 0, 1.5);
  for (const z of [-1.5, 1.5]) { k.off(0.35, 0.5, 0.35, DIRT, 1.4, 0, z); k.deco(1.1, 0.4, 1, DIRT, 1.7, 0, z); }
  k.deco(0.9, 0.3, 3, DIRT, 1.85, 0, 0); k.deco(0.6, 0.26, 2.2, '#bd7447', 1.9, 0.3, 0.1); k.deco(0.36, 0.2, 1.2, DIRT, 1.95, 0.56, -0.1); k.deco(0.5, 0.22, 0.5, K2, 2.5, 0, 1.1);
  beam(k, [1.9, 0.5, -0.5], [2.25, 1.75, -0.5], 0.07, BOARD); k.deco(0.3, 0.07, 0.07, BOARD, 2.27, 1.74, -0.5, { rz: -0.27 }); k.deco(0.3, 0.4, 0.05, IRON, 1.84, 0.34, -0.5, { rz: -0.27 });
  // The board, lettered on both sides, with his hat left on it.
  for (const s of both) { k.deco(1.5, 0.85, 0.05, WHITE, -1.4, 0.95, -1.5 + s * 0.2); k.deco(1, 0.14, 0.05, WHITE, -1.4, 1.8, -1.5 + s * 0.2); }
  for (const s of both) write(k, [[3, [6, 5, 6, 5, 5]], [3, [7, 2, 2, 2, 7]], [3, [6, 5, 6, 4, 4]]], -1.4, 1.08, -1.5 + s * 0.235, 0.11, s);
  k.deco(0.62, 0.05, 0.55, '#8a5a36', -1.9, 1.94, -1.5, { rz: 0.3 }); k.deco(0.3, 0.2, 0.3, '#8a5a36', -1.93, 1.96, -1.5, { rz: 0.3 }); k.deco(0.32, 0.06, 0.32, BARN, -1.92, 1.98, -1.5, { rz: 0.3 });
  for (const [x, c] of [[-0.9, '#f08ab0'], [-0.7, '#fff06b'], [-0.8, WHITE]] as const) { k.deco(0.05, 0.3, 0.05, FERN, x, 0, -1.9, { breeze: 0.5 }); k.deco(0.14, 0.12, 0.14, c, x, 0.3, -1.9, { breeze: 0.5 }); }
  k.bracket(-1.23, 2.3, 1.5, 'e');
});

/** A sheave turning on an A-frame, to stand on the roof of a mine lift's headframe. */
piece('Landmarks', 'ground', 'Winding wheel', { r: num(1.2, 0.6, 2) }, (k, { r }) => {
  const y = r + 0.8;
  for (const s of both) {
    for (const t of both) beam(k, [s * 0.4, 0.25, t * (r * 0.6 + 0.5)], [s * 0.4, y, 0], 0.18, TIMBER);
    k.deco(0.2, 0.2, r * 1.2 + 1.2, DARK, s * 0.4, 0.25, 0); k.deco(0.3, 0.3, 0.3, IRON, s * 0.4, y - 0.15, 0);
  }
  k.deco(0.05, y - 0.25, 0.05, INK, 0, 0.25, r); k.deco(0.05, y - 0.25, 0.05, INK, 0, 0.25, -r);
  k.moving({ kind: 'wheel', x: 0, y, z: 0, yaw: 0, r }, () => { hoop(k, 'x', 0, y, 0, r, 10, 0.14, IRON, 3, 0.2); k.deco(0.9, 0.3, 0.3, DARK, 0, y - 0.15, 0); });
}, 5.6);

/** A lookout on four legs, its ladder to the south: a ranch's wind pump, or a prospector's claim. The two play the same. */
piece('Landmarks', 'ground', 'Windmill pump', { h: num(5, 4, 8, 0.5), look: choice('windmill', 'windmill', 'claim') }, (k, { h, look }) => {
  for (const i of both) for (const j of both) k.off(0.3, h + 2.4, 0.3, TIMBER, i * 1.66, 0, j * 1.66);
  k.box(3.6, 0.3, 3.6, BOARD, 0, h, 0);
  k.railing([-1.8, -1.8, 1.8, 1.8], h + 0.3, [['s', 0, 1.4]], 0.7, TIMBER);
  k.ladder(0, 1.8, 0, h + 0.3, 's');
  for (const s of both) { beam(k, [s * 1.66, 2.1, -1.66], [s * 1.66, h, 1.66], 0.14, DARK); beam(k, [s * 1.66, h, -1.66], [s * 1.66, 2.1, 1.66], 0.14, DARK); k.deco(3.5, 0.2, 0.2, DARK, 0, h + 2.2, s * 1.66); }
  k.deco(0.2, 0.2, 3.5, DARK, 0, h + 2.2, 0);
  k.hang(0, h + 2.2, 0, 0.4);
  if (look === 'claim') {
    // A patched awning, the claim's pennant, and the day's pan and pick left on the rail.
    for (let i = -3; i <= 3; i++) { k.deco(0.64, 0.12, 4.5, i % 2 ? CANVAS : TRIM, i * 0.64, h + 2.4, 0); k.deco(0.64, 0.3, 0.06, i % 2 ? CANVAS : TRIM, i * 0.64, h + 2.12, 2.25, { breeze: 0.5 }); }
    k.deco(0.1, 2, 0.1, DARK, 1.66, h + 2.4, -1.66); k.deco(1.2, 0.6, 0.05, GOLD, 2.3, h + 3.7, -1.66, { breeze: 0.7 }); k.deco(0.5, 0.3, 0.06, WHITE, 2.1, h + 3.85, -1.66, { breeze: 0.7 });
    k.deco(0.5, 0.06, 0.5, IRON, -1.1, h + 1, -1.76); beam(k, [1.76, h + 0.3, -1], [1.76, h + 1.2, -0.3], 0.06, BOARD); k.deco(0.09, 0.1, 0.5, IRON, 1.76, h + 1.15, -0.3);
    return;
  }
  // The fan looks east, down the wind, and the rod under it works the pump.
  const y = h + 3.95;
  k.deco(0.2, 1.7, 0.2, DARK, 0, h + 2.4, 0);
  for (const s of both) beam(k, [0, h + 2.4, s * 1.3], [0, h + 3.5, 0], 0.12, DARK);
  k.deco(0.72, 0.36, 0.36, IRON, 0.19, y - 0.18, 0); k.deco(2.3, 0.08, 0.08, DARK, -1.3, y - 0.04, 0); k.deco(1.1, 0.8, 0.06, BARN, -2.6, y - 0.4, 0); k.deco(0.3, 0.8, 0.07, WHITE, -2.25, y - 0.4, 0);
  k.moving({ kind: 'wheel', x: 0.62, y, z: 0, yaw: 0, r: 1.6 }, () => {
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; k.deco(0.05, 1.05, 0.26, i % 3 ? TIN : WHITE, 0.62, y + Math.sin(a) * 1.02 - 0.525, Math.cos(a) * 1.02, { rx: Math.PI / 2 - a }); }
    hoop(k, 'x', 0.66, y, 0, 1.52, 12, 0.07, IRON, 0); hoop(k, 'x', 0.66, y, 0, 0.6, 8, 0.07, IRON); k.deco(0.2, 0.3, 0.3, BARN, 0.62, y - 0.15, 0);
  });
  k.moving({ kind: 'rock', x: 0, y: 0, z: 0, yaw: 0, axis: 'lift', swing: 0.3, rate: 1.9 }, () => k.deco(0.07, h - 1.1, 0.07, IRON, 0, 0.9, 0));
  k.deco(0.34, 1, 0.34, IRON, 0, 0, 0); k.deco(0.5, 0.1, 0.12, IRON, 0.4, 0.7, 0); k.deco(0.08, 0.1, 0.6, IRON, 0, 0.9, 0.3, { rx: 0.4 });
});

/** A wagon along x, its tongue to the east. Tall loads are full cover, low ones are not: put like opposite like across the banks. */
piece('Cover and props', 'ground', 'Wagon', { load: choice('canvas', 'canvas', 'coach', 'hay', 'open', 'ore') }, (k, { load }) => {
  const coach = load === 'coach', body = coach ? '#2f7f78' : BOARD, gear = coach ? '#f2c14a' : TIMBER;
  k.off(3.4, 1.5, 1.7, '#3d2c22', 0, 0, 0);
  for (const s of both) {
    k.deco(3.5, 0.72, 0.08, body, 0, 0.8, s * 0.86); k.deco(0.08, 0.72, 1.8, body, s * 1.72, 0.8, 0);
    k.deco(3.56, 0.1, 0.12, coach ? BRASS : DARK, 0, 1.46, s * 0.88);
    for (const [x, r] of [[1.15, .56], [-1.05, .74]]) {
      hoop(k, 'z', x, r, s, r, 8, .12, gear, 4, .1);
      k.deco(.24, .24, .2, DARK, x, r - .12, s);
      k.deco(.15, .15, .07, GOLD, x, r - .075, s * 1.11, { rz: Math.PI / 4 });
    }
    beam(k, [1.7, 0.75, s * 0.3], [3.9, 0.3, s * 0.3], 0.09, gear);
  }
  k.deco(0.1, 0.1, 1.3, gear, 3.5, 0.34, 0);
  if (load === 'open' || load === 'ore') {
    k.deco(3.3, 0.06, 1.6, DARK, 0, 1.5, 0); k.deco(0.5, 0.1, 1.5, BOARD, 1.4, 1.75, 0);
    for (const s of both) k.deco(0.34, 0.19, 0.1, TIMBER, 1.4, 1.56, s * 0.6);
    if (load === 'open') { k.deco(0.8, 0.5, 0.7, '#e2d3ae', -1, 1.56, 0.2); k.deco(0.6, 0.6, 0.6, '#b07a44', 0, 1.56, -0.3); k.deco(0.7, 0.4, 0.6, '#e2d3ae', -0.3, 1.56, 0.4); }
    else for (let i = 0; i < 7; i++) {
      const x = -1.2 + i * 0.36, z = (i % 3 - 1) * 0.3, h = 0.3 + i % 2 * 0.2 + (i % 3 === 1 ? 0.2 : 0);
      k.deco(0.9 - i % 3 * 0.2, h, 0.8, STRATA[i % 5], x, 1.56, z);
      if (i % 2) k.deco(0.16, 0.14, 0.16, GOLD, x, 1.56 + h, z, lit);
    }
    return;
  }
  const top = load === 'canvas' ? CANVAS : coach ? body : '#e3b94a';
  k.off(3, 1.3, 1.6, top, 0, 1.5, 0);
  if (load === 'canvas') {
    // A prairie schooner: hoops under a bonnet, puckered round a dark opening at each end.
    k.deco(3.1, 0.26, 1.1, CANVAS, 0, 2.8, 0);
    for (let x = -1.4; x < 1.5; x += 0.7) { k.deco(0.1, 1.34, 1.66, TRIM, x, 1.5, 0); k.deco(0.1, 0.3, 1.16, TRIM, x, 2.8, 0); }
    // An enamel sunset over two mesas, the mark of the stage line.
    for (const s of both) {
      const blue = '#226474';
      k.deco(3.01, .16, .079, BARN, 0, 1.62, s * .816);
      k.deco(2.19, .89, .07, blue, 0, 1.84, s * .834);
      k.deco(2.05, .74, .06, '#ffbe42', 0, 1.915, s * .86);
      k.deco(.44, .44, .05, '#fff6cf', s * .375, 2.146, s * .887, { rz: Math.PI / 4 });
      k.deco(2.08, .2, .052, BARN, 0, 1.89, s * .91);
      k.deco(.87, .23, .051, BARN, s * -.31, 2.071, s * .918);
      k.deco(.49, .22, .048, BARN, s * -.37, 2.258, s * .923);
      k.deco(.19, .37, .05, BARN, s * .72, 2.057, s * .924);
    }
    for (const s of both) { k.deco(0.05, 0.95, 1, INK, s * 1.5, 1.6, 0); k.deco(0.12, 0.36, 0.5, CANVAS, s * 1.56, 2.4, 0, { breeze: 0.4 }); }
    k.deco(0.5, 0.1, 1.5, BOARD, 1.75, 1.55, 0);
  } else if (coach) {
    // A stagecoach: doors and windows, the driver's box, trunks on the roof and a lamp each side.
    k.deco(3.2, 0.12, 1.8, BRASS, 0, 2.8, 0);
    for (const s of both) {
      for (const x of [-0.95, 0, 0.95]) { k.deco(0.6, 0.5, 0.05, x ? '#fffaf0' : BRASS, x, 2.05, s * 0.8); k.deco(0.46, 0.38, 0.06, INK, x, 2.11, s * 0.81); }
      k.deco(0.8, 1.4, 0.04, BARN, 0, 0.9, s * 0.9); k.lantern(1.3, 2.3, s * 0.95, 3);
      k.deco(3.2, 0.2, 0.06, DARK, 0, 3, s * 0.85);
    }
    k.deco(0.7, 0.5, 1.5, DARK, 1.85, 1.5, 0); k.deco(0.5, 0.12, 1.4, BARN, 1.9, 2, 0); k.deco(0.6, 0.9, 1.5, DARK, -1.95, 0.9, 0);
    k.deco(1, 0.45, 0.7, '#8a5a36', -0.6, 2.92, 0.2); k.deco(0.7, 0.35, 0.6, BARN, 0.5, 2.92, -0.25); k.deco(0.5, 0.3, 0.5, TRIM, -0.5, 3.37, 0.1);
  } else {
    // Bundles of straw, held by two turns of twine per bale.
    k.deco(3.035, .064, 1.64, '#ba7b2a', 0, 2.055, 0);
    k.deco(.048, 1.2, 1.62, '#ba7b2a', 0, 1.51, 0);
    for (const side of both) {
      for (const x of [.38, 1.1]) k.deco(.064, 1.31, 1.67, '#936132', x * side, 1.5, 0);
      for (let i = 0; i < 12; i++) {
        const x = ((i * 7) % 12 - 5.5) * .242, y = 1.62 + .22 * (i % 5);
        k.deco(.13 + .073 * (i % 3), .058, .039, i % 3 ? '#ffdd71' : '#ce9034', x, y, side * .804);
      }
    }
    for (let i = 0; i < 6; i++) k.deco(1.1, 0.3, 1.7 - i % 2 * 0.3, i % 2 ? '#f0cf6a' : '#d9a93e', -1.2 + i * 0.5, 2.7 + i % 3 * 0.12, 0, { breeze: 0.15 });
    for (const x of both) for (const z of both) k.deco(0.1, 1.5, 0.1, DARK, x * 1.5, 1.5, z * 0.82);
    beam(k, [0.4, 2.6, 0], [0.9, 3.9, 0], 0.06, BOARD); k.deco(0.06, 0.3, 0.4, IRON, 0.36, 2.5, 0, { rz: -0.37 });
  }
});

/** Posts and two rails. Jump it, or shoot through it. A gate is 2 m of nothing under a high beam. */
piece('Walls and forts', 'ground', 'Corral fence', { l: num(8, 2, 30), gate: yes(false) }, (k, { l, gate }) => {
  const open = gate && l >= 5, n = Math.max(1, Math.round(l / 2.6));
  for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * l; if (!open || Math.abs(x) > 1.3) k.off(0.2, 1.3, 0.2, TIMBER, x, 0, 0); }
  for (const s of open ? both : [0]) {
    const a = open ? l / 2 - 1 : l, x = s * (l / 4 + 0.5);
    for (const y of [0.45, 0.95]) k.deco(a, 0.13, 0.08, BOARD, x, y, y > 0.5 ? 0.02 : -0.02);
    k.barrier(a, 1.1, 0.12, x, 0, 0);
    if (!s) continue;
    k.off(0.26, 3, 0.26, TIMBER, s * 1.13, 0, 0);
    // The gate itself is swung right back against the fence.
    if (s > 0) { for (const y of [0.3, 0.7, 1.1]) k.deco(1.9, 0.1, 0.06, WHITE, 2.2, y, 0.16); beam(k, [1.3, 0.3, 0.16], [3.1, 1.15, 0.16], 0.1, WHITE, {}, 0.06); }
  }
  if (open) { k.deco(3, 0.22, 0.22, DARK, 0, 2.8, 0); k.deco(1.2, 0.4, 0.06, BOARD, 0, 2.3, 0, { breeze: 0.3 }); for (const s of both) k.deco(0.04, 0.14, 0.04, INK, s * 0.5, 2.68, 0); k.deco(0.5, 0.16, 0.08, BRASS, 0, 2.42, 0, { breeze: 0.3 }); }
});

/** Canvas over a ridge pole, open at both ends: walk through it from south to north. A lantern hangs inside. */
piece('Buildings', 'ground', 'Prospector tent', { c: colour(CANVAS) }, (k, { c }) => {
  for (const s of both) {
    k.off(0.3, 0.9, 3.4, c, s * 1.35, 0, 0); k.off(0.35, 0.9, 3.4, c, s * 1.025, 0.9, 0); k.off(0.4, 0.5, 3.4, c, s * 0.65, 1.8, 0);
    for (const y of [0.88, 1.78]) k.deco(0.05, 0.06, 3.44, TRIM, s * (y < 1 ? 1.22 : 0.87), y, 0);
    beam(k, [-1.7, 0, s * 1.76], [0.2, 2.85, s * 1.76], 0.1, DARK); beam(k, [1.7, 0, s * 1.76], [-0.2, 2.85, s * 1.76], 0.1, DARK);
    for (const t of both) { k.deco(0.26, 1.7, 0.04, c, t * 1.02, 0, s * 1.72, { breeze: 0.3 }); k.deco(0.1, 0.2, 0.1, DARK, t * 1.9, 0, s * 1.2); }
  }
  k.off(0.9, 0.3, 3.4, c, 0, 2.3, 0); k.deco(0.12, 0.12, 4, DARK, 0, 2.6, 0);
  k.deco(0.04, 0.4, 0.5, TRIM, 1.5, 0.3, 0.5); k.deco(0.04, 0.3, 0.3, BARN, -1.2, 1.2, -0.8);
  k.hang(0, 2.3, 0, 0.32);
});

/** A long trough on legs where the creek's gravel is washed. Low cover. */
piece('Cover and props', 'ground', 'Sluice box', {}, k => {
  k.off(4, 0.8, 0.9, TIMBER, 0, 0, 0);
  for (const s of both) { k.deco(4.1, 0.3, 0.1, BOARD, 0, 0.7, s * 0.45); for (const x of [-1.8, 0, 1.8]) k.deco(0.16, 0.86, 0.16, DARK, x, 0, s * 0.46); }
  k.deco(3.9, 0.05, 0.76, WATER, 0, 0.82, 0);
  for (let x = -1.6; x < 1.9; x += 0.5) { k.deco(0.07, 0.1, 0.78, DARK, x, 0.8, 0); if (x * 4 % 3) k.deco(0.07, 0.05, 0.07, GOLD, x + 0.12, 0.84, x % 0.3, lit); }
  k.deco(0.9, 0.3, 0.8, '#b9a48e', 2.5, 0, 0.1); k.deco(0.5, 0.2, 0.5, '#9a8a78', 2.6, 0.3, 0); k.deco(0.5, 0.08, 0.5, IRON, -2.5, 0, 0.3); k.deco(0.24, 0.05, 0.24, GOLD, -2.5, 0.08, 0.3, lit);
});

/** Bars and coins that shine in the dark. Half size or less is a few dropped ones, with nothing solid. */
piece('Cover and props', 'ground', 'Gold pile', { n: num(1, 0.5, 2) }, (k, { n }) => {
  const core = n > 0.5, bar = (x: number, y: number, z: number, i: number, f: Flags = {}) => k.deco(0.44 * n, 0.15 * n, 0.2 * n, [GOLD, '#ffd766', '#e3a92f'][i % 3], x * n, y * n, z * n, { glow: true, ...f });
  if (core) {
    k.off(1.2 * n, 0.6 * n, 0.9 * n, '#e3a92f', 0, 0, 0, lit);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { bar(-0.47 + i * 0.47, j * 0.15, 0.36, i + j); bar(-0.47 + i * 0.47, j * 0.15, -0.36, i + j + 1); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) for (const z of [-0.12, 0.12]) if (z < 0 || j < 2) bar((i - (2 - j) / 2) * 0.47, 0.6 + j * 0.15, j < 2 ? z : 0, i + j * 2 + (z > 0 ? 1 : 0));
    k.lamps.push({ x: 0, y: 1.2 * n, z: 0.5 * n, i: 3 * n });
  }
  for (let i = 0; i < (core ? 12 : 5); i++) {
    const a = i * 2.4, d = (core ? 0.93 : 0.3) + hash(i, 3) * 0.5;
    if (i % 4 === 3 || !core && i < 3) bar(Math.cos(a) * d, 0, Math.sin(a) * d * 0.9, i, { ry: a * 3 });
    else k.deco(0.13 * n, 0.04 * n, 0.13 * n, '#ffe27a', Math.cos(a) * d * n, 0, Math.sin(a) * d * 0.9 * n, { ry: a, glow: true });
  }
  if (core) for (let i = 0; i < 3; i++) k.deco(0.07, 0.07, 0.07, '#fffbe0', (i - 1) * 0.4 * n, (1.06 - Math.abs(i - 1) * 0.3) * n, 0.1 * n, { glow: true, breeze: 1 });
});

piece('Furniture', 'ground', 'Bedroll', {}, k => {
  k.deco(0.8, 0.08, 1.8, '#b5553a', 0, 0, 0); for (const z of [-0.5, 0, 0.5]) k.deco(0.82, 0.09, 0.12, CANVAS, 0, 0, z);
  k.deco(0.8, 0.22, 0.3, '#8a5a36', 0, 0, -0.95); k.deco(0.84, 0.24, 0.06, INK, 0, 0, -0.95);
  k.deco(0.22, 0.28, 0.22, '#3d6ea8', 0.8, 0, -0.3); k.deco(0.26, 0.04, 0.26, '#2c4f7c', 0.8, 0.28, -0.3); k.deco(0.06, 0.12, 0.14, '#3d6ea8', 0.8, 0.14, -0.13, { rx: -0.6 }); k.deco(0.07, 0.07, 0.07, INK, 0.8, 0.32, -0.3);
  k.deco(0.12, 0.11, 0.12, TIN, 0.6, 0, 0.1); k.deco(0.34, 0.03, 0.34, TIN, 0.9, 0, 0.3);
});

/** Spoil from somebody's digging, and what it was dug with. For the sides of rooms: never across a tunnel. */
piece('Mine and sewer dressing', 'underground', 'Dig heap', {}, k => {
  k.off(1.2, 0.5, 0.8, DIRT, 0, 0, 0); k.deco(0.75, 0.22, 0.5, '#bd7447', -0.1, 0.5, 0); k.deco(0.4, 0.16, 0.3, DIRT, 0.7, 0, 0.3); k.deco(0.2, 0.12, 0.2, K2, -0.75, 0, -0.2);
  beam(k, [0.15, 0.6, 0], [0.34, 1.05, 0], 0.05, TIN); k.deco(0.14, 0.2, 0.04, TIN, 0.37, 1.02, 0, { rz: 1.17 - Math.PI / 2 });
});

/** Boards across an opening `w` wide, broken through from inside: everything in the way of a walker is gone. */
piece('Mine and sewer dressing', 'underground', 'Boarded drift', { w: num(2, 2, 6) }, (k, { w }) => {
  for (const s of both) {
    k.off(0.25, 2.65, 0.25, DARK, s * (w / 2 + 0.13), 0, 0);
    for (const [y, l, tilt] of [[0.62, 0.5, 0.2], [1.1, 0.36, -0.15], [1.55, 0.56, 0.1]]) {
      const length = l + s * 0.08;
      k.deco(length, 0.2, 0.06, s * y > 1 ? TIMBER : BOARD, s * (w / 2 + 0.04 - length / 2), y + s * 0.07, s * 0.02, { rz: s * tilt });
    }
  }
  k.deco(w + 0.5, 0.22, 0.07, BOARD, 0, 2.3, 0.02, { rz: 0.03 }); k.deco(w + 0.4, 0.22, 0.07, TIMBER, 0, 1.98, 0, { rz: -0.04 }); k.deco(w + 0.4, 0.2, 0.07, BOARD, 0, 0.12, 0.02, { rz: 0.03 });
  k.deco(0.7, 0.3, 0.03, WHITE, 0, 2.12, 0.07, { rz: -0.06 }); for (const x of [-0.2, 0, 0.2]) k.deco(0.1, 0.12, 0.03, BARN, x, 2.21, 0.09);
  k.deco(1.3, 0.06, 0.22, BOARD, w / 2 - 0.5, 0, 0.6, { ry: 0.5 }); k.deco(1, 0.06, 0.22, TIMBER, -w / 2 + 0.3, 0, 0.8, { ry: -0.9 }); k.deco(0.6, 0.06, 0.2, BOARD, 0.1, 0, 1.2, { ry: 0.2 });
  k.lamp(w / 2 + 0.13, 2.4, 0.3, 4);
});

/** A tramway overhead along x. Its cart goes out, waits, and comes back. Nothing here is solid. */
piece('Landmarks', 'ground', 'Ore tram', { l: num(16, 6, 40, 2), h: num(2.8, 2.4, 5) }, (k, { l, h }) => {
  const bents = Math.round(l / 4), m = l - 3, x0 = 1.5 - l / 2, points: TrackPoint[] = [], times = [0];
  for (let i = 0; i <= bents; i++) {
    const x = (i / bents - 0.5) * (l - 0.6);
    for (const s of both) { k.deco(0.22, h - 0.2, 0.22, TIMBER, x, 0, s * 0.7); if (i) beam(k, [x - 1, h - 0.3, s * 0.7], [x, h - 1.2, s * 0.7], 0.12, DARK); }
    k.deco(0.26, 0.2, 1.9, DARK, x, h - 0.4, 0);
  }
  for (const s of both) { k.deco(l, 0.2, 0.2, TIMBER, 0, h - 0.2, s * 0.6); k.deco(l, 0.08, 0.08, IRON, 0, h + 0.06, s * 0.45); k.deco(0.3, 0.6, 1.4, DARK, s * (l / 2 - 0.15), h + 0.06, 0); }
  for (let x = 0.5 - l / 2; x < l / 2; x++) k.deco(0.2, 0.06, 1.5, DARK, x, h, 0);
  for (let i = 0; i <= 2 * m + 1; i++) { const u = i <= m ? i : 2 * m + 1 - i; points.push([x0 + u, h + 0.14, 0]); times.push(times[i] + (i === m || i === 2 * m + 1 ? 4 : 0.5)); }
  k.moving({ kind: 'train', x: x0, y: h + 0.14, z: 0, yaw: 0, track: { points, times, step: 1 }, offset: 0 }, () => {
    k.deco(1.3, 0.7, 0.9, IRON, x0, h + 0.4, 0); k.deco(1.4, 0.1, 1, INK, x0, h + 1.06, 0); k.deco(1, 0.26, 0.7, K2, x0, h + 1.1, 0); k.deco(0.5, 0.2, 0.4, SEAM, x0 - 0.1, h + 1.36, 0.05);
    k.deco(0.18, 0.16, 0.18, GOLD, x0 + 0.3, h + 1.36, -0.1, lit);
    for (const s of both) for (const t of both) k.deco(0.32, 0.32, 0.1, INK, x0 + s * 0.4, h + 0.14, t * 0.45);
  });
});

piece('Nature and rock', 'ground', 'Sagebrush', { k: num(1, 0.5, 2) }, (k, { k: s }) => {
  k.off(1.5 * s, 0.6 * s, 1.2 * s, SAGE, 0, 0, 0, { breeze: 0.06 }); k.off(0.9 * s, 0.3 * s, 0.8 * s, '#b4c49c', 0.1 * s, 0.6 * s, -0.05 * s, { breeze: 0.24 });
  for (const [x, z] of [[-0.5, 0.3], [0.45, -0.3], [0.1, 0.4]]) k.deco(0.3 * s, 0.26 * s, 0.3 * s, x > 0.2 ? '#e6d36a' : '#8a9c78', x * s, 0.56 * s, z * s, { breeze: 0.4 });
});
/** Dry grass in tufts, no two alike: `seed` picks which. It stops nothing. */
piece('Nature and rock', 'ground', 'Bunch grass', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  for (let i = 0; i < 7; i++) {
    const a = (seed * 37 + i * 61) % 100 / 100, b = (seed * 53 + i * 29) % 100 / 100, h = 0.22 + a * 0.3;
    k.deco(0.3 + b * 0.24, h, 0.26 + a * 0.2, i % 3 ? '#d9b871' : '#c9a25e', (a - 0.5) * 3.4, 0, (b - 0.5) * 2.6);
    k.deco(0.22 + b * 0.16, 0.16, 0.2, i % 2 ? '#f0d58c' : '#e6c67a', (a - 0.5) * 3.4, h, (b - 0.5) * 2.6, { breeze: 0.4 });
  }
});
/** Pale and broad, for the creek's banks. It sheds leaves by day, and at night there are fireflies under it. */
piece('Nature and rock', 'ground', 'Cottonwood', { k: num(1.2, 0.6, 2) }, (k, { k: s }) => {
  k.off(0.6 * s, 2.6 * s, 0.6 * s, '#a58a6a', 0, 0, 0);
  beam(k, [0, 1.6 * s, 0], [1.3 * s, 2.9 * s, 0], 0.3 * s, '#a58a6a');
  k.off(3.4 * s, 1.4 * s, 3 * s, '#b5cc5a', 0.2 * s, 2.2 * s, 0, { breeze: 0.16 }); k.off(2.4 * s, 1.2 * s, 2.2 * s, '#c9d86a', -0.2 * s, 3.5 * s, 0.1 * s, { breeze: 0.48 });
  k.off(1.1 * s, 0.8 * s, 1.1 * s, '#dbe37c', -0.1 * s, 4.6 * s, 0, { breeze: 1, emit: 'leaves' });
  k.deco(1.6 * s, 1 * s, 1.5 * s, '#c9d86a', 1.6 * s, 2.7 * s, 0.3 * s, { breeze: 0.4 });
});

/** Hunched on whatever it is set on, watching, or wheeling `r` out from where it is put, 14 m up unless `y` says. Give a perched one its perch's height. */
piece('Nature and rock', 'ground', 'Vulture', { mode: choice('perched', 'perched', 'circling'), r: num(8, 3, 16) }, (k, { mode, r }) => {
  const coat = '#3a3340', wing = '#2b2630', bald = '#e0705c', bone = '#f0e0b0';
  if (mode === 'circling') return k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0.6 }, () => {
    k.deco(0.34, 0.24, 0.9, coat, r, 0, 0); k.deco(0.16, 0.14, 0.2, bald, r, 0.06, -0.55); k.deco(0.08, 0.07, 0.12, bone, r, 0.08, -0.7); k.deco(0.3, 0.08, 0.1, bone, r, 0.1, -0.42); k.deco(0.5, 0.06, 0.4, wing, r, 0.08, 0.6);
    for (const s of both) {
      k.deco(1.1, 0.07, 0.55, coat, r + s * 0.7, 0.2, 0, { rz: s * 0.2 }); k.deco(0.9, 0.06, 0.46, wing, r + s * 1.6, 0.44, 0, { rz: s * 0.32 });
      for (const z of [-0.16, 0, 0.16]) k.deco(0.34, 0.04, 0.1, wing, r + s * 2.15, 0.64, z, { rz: s * 0.4 });
    }
  });
  const s = 1.4, b = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) => k.deco(w * s, h * s, d * s, c, x * s, y * s, z * s, f);
  b(0.34, 0.42, 0.3, coat, 0, 0.06, -0.05, { rx: 0.25 }); b(0.22, 0.3, 0.1, wing, 0, -0.14, -0.26, { rx: -0.2 }); b(0.28, 0.1, 0.26, bone, 0, 0.42, 0.05);
  for (const i of both) { b(0.15, 0.52, 0.36, wing, i * 0.2, 0.12, -0.1, { rx: 0.2 }); b(0.08, 0.06, 0.16, '#e0b040', i * 0.09, 0, 0.04); }
  // Its head turns slowly from side to side and back, whoever is about.
  k.moving({ kind: 'rock', x: 0, y: 0.5 * s, z: 0.06 * s, yaw: 0, axis: 'up', swing: 0.7, rate: 0.6 }, () => {
    b(0.1, 0.12, 0.12, bald, 0, 0.44, 0.1); b(0.16, 0.15, 0.2, bald, 0, 0.4, 0.2); b(0.07, 0.07, 0.13, bone, 0, 0.42, 0.35); b(0.07, 0.07, 0.05, bone, 0, 0.36, 0.4);
    for (const i of both) b(0.03, 0.04, 0.04, INK, i * 0.075, 0.48, 0.26);
  });
}, 14);

/** Three hens pecking. They are pitched by whole quarter turns only, so they come out right however the piece is turned. */
piece('Nature and rock', 'ground', 'Chickens', {}, k => {
  [[0, 0, 0, WHITE], [0.9, 0.5, 1, '#b5693f'], [-0.5, 0.9, 3, '#6b6570']].forEach(([px, pz, d, c], i) => {
    const x = +px, z = +pz, q = 0.35, tip = +d % 2 ? { rx: +d === 1 ? q : -q } : { rz: d ? q : -q };
    const part = (l: number, h: number, w: number, col: string, u: number, y: number, side = 0, f: Flags = tip) => {
      const [a, b] = spin(u * Math.cos(q) + (y + h / 2) * Math.sin(q), side, +d), up = -u * Math.sin(q) + (y + h / 2) * Math.cos(q) - h / 2;
      k.deco((+d % 2 ? w : l) * 1.3, h * 1.3, (+d % 2 ? l : w) * 1.3, col, x + a * 1.3, up * 1.3, z + b * 1.3, f);
    };
    k.moving({ kind: 'rock', x, y: 0.1, z, yaw: -d * Math.PI / 2, axis: 'across', swing: 0.4, rate: 2.6 + i * 0.5, phase: i * 2.1 }, () => {
      part(0.3, 0.2, 0.2, String(c), 0, 0.14); part(0.08, 0.18, 0.14, String(c), -0.18, 0.26); part(0.1, 0.2, 0.12, String(c), 0.17, 0.3);
      part(0.06, 0.05, 0.04, BARN, 0.17, 0.5); part(0.07, 0.04, 0.05, '#f0a030', 0.25, 0.4); part(0.03, 0.06, 0.04, BARN, 0.22, 0.33);
      for (const s of both) part(0.18, 0.1, 0.03, i ? DARK : TRIM, -0.02, 0.2, s * 0.11);
    });
    for (const s of both) part(0.03, 0.14, 0.03, '#f0a030', 0, -0.06, s * 0.05, {});
    for (let j = 0; j < 3; j++) k.deco(0.04, 0.02, 0.04, '#f0cf6a', x + (hash(i, j) - 0.5) * 0.9, 0, z + (hash(j, i + 4) - 0.5) * 0.9);
  });
});

/** A brass rooster on an arrow, for a roof's ridge. It turns steadily rather than veering. */
piece('Building parts', 'ground', 'Weather vane', {}, k => {
  k.deco(0.07, 1, 0.07, IRON, 0, 0, 0); k.deco(0.8, 0.04, 0.04, IRON, 0, 0.5, 0); k.deco(0.04, 0.04, 0.8, IRON, 0, 0.5, 0);
  for (const s of both) { k.deco(0.1, 0.1, 0.1, BRASS, s * 0.4, 0.47, 0); k.deco(0.1, 0.1, 0.1, BRASS, 0, 0.47, s * 0.4); }
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0 }, () => {
    k.deco(1.2, 0.05, 0.04, INK, 0, 1, 0); k.deco(0.18, 0.18, 0.04, INK, 0.6, 0.935, 0, { rz: Math.PI / 4 }); k.deco(0.24, 0.24, 0.03, INK, -0.55, 0.9, 0);
    k.deco(0.34, 0.2, 0.05, BRASS, 0, 1.15, 0); k.deco(0.1, 0.24, 0.05, BRASS, 0.15, 1.28, 0); k.deco(0.1, 0.06, 0.05, BARN, 0.15, 1.52, 0); k.deco(0.07, 0.04, 0.05, BRASS, 0.24, 1.42, 0);
    k.deco(0.12, 0.32, 0.05, BRASS, -0.2, 1.2, 0, { rz: 0.5 }); k.deco(0.04, 0.11, 0.04, BRASS, 0, 1.05, 0);
  });
});

/** Still rocking, with a hat on the seat. Its front is to the south. Nothing stops you walking through it. */
piece('Furniture', 'ground', 'Rocking chair', {}, k => {
  const c = '#8a5a36';
  k.moving({ kind: 'rock', x: 0, y: 0.04, z: 0, yaw: Math.PI / 2, axis: 'across', swing: 0.12, rate: 1.6 }, () => {
    for (const s of both) {
      k.deco(0.05, 0.05, 0.84, c, s * 0.27, 0, 0); for (const t of both) k.deco(0.05, 0.05, 0.22, c, s * 0.27, 0.035, t * 0.5, { rx: -t * 0.4 });
      for (const z of [-0.24, 0.22]) k.deco(0.05, z < 0 ? 1.1 : 0.62, 0.05, c, s * 0.27, 0.05, z);
      k.deco(0.07, 0.04, 0.56, c, s * 0.27, 0.66, 0);
    }
    k.deco(0.6, 0.06, 0.54, BOARD, 0, 0.4, 0); k.deco(0.6, 0.12, 0.05, c, 0, 1.08, -0.24);
    for (const x of [-0.14, 0, 0.14]) k.deco(0.08, 0.62, 0.03, BOARD, x, 0.46, -0.24);
    k.deco(0.36, 0.04, 0.36, INK, 0.03, 0.46, 0.04); k.deco(0.2, 0.12, 0.2, INK, 0.03, 0.5, 0.04);
  });
});

/** Firelight for night games, with nothing to see by day: set it on a campfire. */
piece('Lights', 'ground', 'Camp light', {}, k => { k.lamps.push({ x: 0, y: 0, z: 0, i: 7, night: true }); }, 0.8);
