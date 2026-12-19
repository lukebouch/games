// Old Town's market, the lanes leading to it and the gardens behind their walls.
import { hash } from '../kit.ts';
import { both, BRASS, GOLD, INK } from './parts.ts';
import { choice, colour, num, piece } from './piece.ts';

const LIME = '#e1d5bd', TILE = '#99543d', SEA = '#536b67', LEAF = '#39844b';
const GLAZE = '#168b83', DEEP = '#12565a', CREAM = '#fff7da', ORANGE = '#ff8518';

// The kerbs follow the ground steps. Leave the ends open where lanes meet.
piece('Terrain and water', 'ground', 'Limestone lane', { w: num(8, 4, 16, 2), l: num(24, 4, 160, 2) }, (k, { w, l }) => {
  const stone = ['#c9bea7', '#c2b69e', '#cec3ac', '#c7bda7'];
  for (let x = -w / 2; x < w / 2; x++) for (let z = -l / 2; z < l / 2; z++) {
    const edge = Math.abs(x + 0.5) === w / 2 - 0.5;
    const c = edge ? (z % 4 ? '#ded3bc' : '#b2a38a') : stone[Math.floor(hash(x, z, 17) * stone.length)];
    k.tint(x, z, x + 1, z + 1, c);
  }
});

// A tiled diamond around the well. A gold centre in each of its four tips faces an incoming lane.
piece('Terrain and water', 'ground', 'Market mosaic', {}, k => {
  for (let x = -16; x < 16; x++) for (let z = -15; z < 15; z++) {
    const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5), r = a + b;
    const edge = Math.min(15.5 - a, 14.5 - b);
    let c = ((x >> 1) + (z >> 1)) & 1 ? '#d6cbb5' : '#d0c5b0';
    if (edge === 0 && Math.min(a, b) > 4) c = '#a6957f';
    if (edge === 1 && Math.min(a, b) > 4) c = LIME;
    if (r === 9 || r === 11) c = CREAM;
    if (r === 10) c = '#639d8c';
    const tip = Math.min(a, b) + Math.abs(Math.max(a, b) - 10);
    if (tip <= 2) c = tip === 1 ? GOLD : GLAZE;
    k.tint(x, z, x + 1, z + 1, c);
  }
});

// Stand on the plaza tower's parapet, clear of the two stair openings and corner lamps.
piece('Landmarks', 'ground', 'Market belfry', {}, k => {
  // Leave room under the eaves for the hill flag on its 4.6 m pole.
  for (const i of both) for (const j of both) {
    const x = i * 3, z = j * 3.85;
    k.off(0.38, 4.6, 0.3, LIME, x, 0, z);
    for (const y of [0, 4.15]) k.deco(0.58, 0.36, 0.58, DEEP, x, y, z);
    k.deco(0.46, 0.13, 0.46, GOLD, x, 0.36, z);
    k.deco(1.55, 0.22, 0.3, LIME, x - i * 0.52, 4, z, { rz: -i * 0.64 });
    k.deco(0.3, 0.22, 1.55, LIME, x, 4, z - j * 0.52, { rx: j * 0.64 });
  }
  for (const s of both) {
    k.deco(8.6, 0.35, 0.4, LIME, 0, 4.4, s * 3.85);
    k.deco(0.4, 0.35, 8.4, LIME, s * 3, 4.4, 0);
    k.hang(s * 3, 4.4, 0, 0.75);
  }
  // Glazed tiles against the terracotta rooftops. Leave the lowest tread clear for the pigeons.
  const roost = k.boxes.length;
  k.off(9.2, 0.24, 9.2, DEEP, 0, 4.7, 0, { roost });
  k.deco(9.54, 0.15, 9.54, GOLD, 0, 4.8, 0);
  for (let i = 0; i < 6; i++) {
    const w = 9.6 - i * 1.14;
    k.off(w, 0.37, w, i % 2 ? '#28a59a' : GLAZE, 0, 4.94 + i * 0.37, 0, { roost, emit: i ? undefined : 'pigeons' });
  }
  for (const x of both) for (const z of both) k.off(0.36, 2.7, 0.36, LIME, x * 1.14, 7.16, z * 1.14, { roost });
  k.off(0.26, 0.46, 0.26, INK, 0, 9.4, 0, { roost });
  k.off(2.6, 0.24, 0.3, INK, 0, 9.42, 0, { roost });
  k.off(1.12, 1.32, 1.12, BRASS, 0, 8.1, 0, { voice: 'bell', roost });
  k.off(1.54, 0.26, 1.54, GOLD, 0, 7.94, 0, { voice: 'bell', roost });
  k.deco(1.25, 0.16, 1.25, GOLD, 0, 9.08, 0);
  k.deco(0.38, 0.4, 0.38, INK, 0, 7.56, 0);
  k.off(3.5, 0.32, 3.5, GOLD, 0, 9.86, 0, { roost });
  for (let i = 0; i < 4; i++) k.off(3.8 - i * 0.92, 0.42, 3.8 - i * 0.92, i % 2 ? GLAZE : DEEP, 0, 10.18 + i * 0.42, 0, { roost });
  // An orange, with two leaves, crowns the citrus market.
  k.deco(1.24, 1.59, 1.24, '#ffb12d', 0, 11.83, 0);
  k.deco(1.84, 1.04, 1.84, ORANGE, 0, 12.1, 0);
  k.deco(0.21, 0.45, 0.21, INK, 0, 13.36, 0);
  k.deco(1.18, 0.34, 0.69, '#58b443', 0.51, 13.68, 0, { rz: 0.42 });
  k.deco(0.83, 0.3, 0.62, '#208353', -0.36, 13.55, 0.12, { rz: -0.28 });
}, 6.3);

// The same footprint and height as the original cover, with glazed tiles on both faces.
piece('Walls and forts', 'ground', 'Garden wall', { w: num(3, 2, 10), h: num(1.3, 1, 3), c: colour(SEA) }, (k, { w, h, c }) => {
  k.off(w, h, 0.8, LIME, 0, 0, 0);
  k.deco(w + 0.12, 0.14, 0.92, TILE, 0, h - 0.02, 0);
  k.deco(w, 0.34, 0.84, c, 0, h - 0.48, 0);
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) k.deco(0.16, 0.16, 0.86, LIME, w * ((i + 0.5) / n - 0.5), h - 0.39, 0, { rz: Math.PI / 4 });
});

// Train the flowers along the eaves, with a longer spray at the corner.
piece('Building parts', 'ground', 'Bougainvillea', { w: num(3, 1, 8), c: colour('#e83e79') }, (k, { w, c }) => {
  const n = Math.ceil(w / 0.45);
  for (let i = 0; i < n; i++) {
    const x = w * ((i + 0.5) / n - 0.5), h = i === 0 ? 1.85 : 0.32 + hash(i, n, 3) * 0.64;
    k.deco(w / n, h, 0.32, i % 2 ? LEAF : '#53973e', x, -h, 0);
    for (let j = 0; j < h * 3; j++) k.deco(0.31, 0.24, 0.28, j % 2 ? c : '#ff7893', x + (j % 2 ? 0.09 : -0.09), -0.23 - j * 0.31, 0.15, { breeze: 0.18 });
  }
}, 2.9);

const LEMON = '#ffdc35', PINE = '#195f50', OAK = '#8a4929';

// Tall spires along the lanes. Keep the trunks bare at eye level and the lines tied
// to the trees inside the foliage, even where the street steps down.
piece('Nature and rock', 'ground', 'Italian cypress', { h: num(8, 6, 12) }, (k, { h }) => {
  k.off(0.68, 3.5, 0.68, OAK, 0, -0.5, 0);
  const crown = h - 2.4;
  for (const [y, w, l, c] of [[0, 1.2, 0.35, PINE], [0.12, 1.68, 0.38, '#206a4a'], [0.46, 1.32, 0.28, '#287951'], [0.72, 0.88, 0.2, '#308759'], [0.9, 0.4, 0.1, '#549c56']] as const) {
    k.off(w, l * crown, w, c, 0, 2.4 + y * crown, 0, { breeze: y * 0.45 });
    if (y < 0.9) k.deco(w * 0.55, l * crown, w + 0.32, c, 0.09, 2.54 + y * crown, 0, { breeze: y * 0.45 });
  }
});

// Stone pines spread out like parasols over the market.
piece('Nature and rock', 'ground', 'Stone pine', { h: num(7, 5, 10) }, (k, { h }) => {
  // Root the trunk a full terrain step down, except above the thin sewer roof.
  const depth = k.height(0, 0) < -2 ? 0.2 : 0.5;
  k.off(0.68, h + depth, 0.68, '#8b5039', 0, -depth, 0);
  for (const s of both) {
    k.deco(0.39, 3.3, 0.42, OAK, s * 1.02, h - 2.62, 0, { rz: -s * 0.78 });
    k.deco(0.34, 2.7, 0.34, OAK, 0, h - 2.18, s * 0.9, { rx: s * 0.84 });
  }
  k.off(4.9, 1, 3.6, PINE, 0, h - 0.42, 0, { breeze: 0.12 });
  for (const [x, z, w, y] of [[-2, 0.35, 2.7, 0], [1.8, -0.3, 2.9, 0.16], [-0.3, -1.6, 2.6, 0.23], [0.6, 1.6, 2.5, 0.1], [-0.3, 0, 3.2, 0.72]]) {
    k.deco(w, 0.94, w * 0.87, '#328154', x, h + y, z, { breeze: 0.24 });
    k.deco(w * 0.8, 0.44, w * 0.7, '#6aaa48', x, h + y + 0.91, z, { breeze: 0.4 });
  }
});

piece('Nature and rock', 'ground', 'Citrus tree', { k: num(1.2, 1, 1.6), fruit: colour(ORANGE) }, (k, { k: s, fruit }) => {
  k.off(0.5 * s, 2.6 * s + 0.1, 0.5 * s, OAK, 0, -0.5, 0);
  // Limewash at the roots and a low fork with fruit hanging in pairs.
  k.deco(0.54 * s, 1.35, 0.54 * s, LIME, 0, -0.5, 0);
  for (const i of both) k.deco(0.29, 1.65 * s, 0.31, OAK, i * 0.51 * s, 1.06 * s, 0, { rz: -i * 0.76 });
  k.off(2.6 * s, 1.55 * s, 2.4 * s, '#247141', 0, 2 * s, 0, { breeze: 0.15 });
  k.off(1.6 * s, 0.72 * s, 1.6 * s, '#77b63e', -0.22 * s, 3.5 * s, 0, { breeze: 0.52, emit: 'leaves' });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = Math.cos(a), z = Math.sin(a), y = 1.91 + 0.34 * hash(i, 4);
    k.deco(1.44 * s, 1.37 * s, 1.4 * s, i % 2 ? '#498e32' : '#36873b', x * s, y * s, z * s, { breeze: 0.18 });
    k.deco(1.1 * s, 0.54 * s, 1.14 * s, '#69aa36', x * s, (y + 1.33) * s, z * s, { breeze: 0.27 });
    for (const j of both) {
      const r = j < 0 ? 1.24 : 1.76;
      k.deco(0.34, 0.36, 0.34, fruit, (x * r - z * 0.19 * j) * s, (y + j * 0.28 + 0.17) * s, (z * r + x * 0.19 * j) * s, { breeze: 0.18 });
    }
  }
});

// The leading edge of each cart faces south. Both trades have the same counter,
// with a canvas shade over the ice and a copper pot over the marmalade.
piece('Buildings', 'ground', 'Citrus cart', { trade: choice('ice', 'ice', 'marmalade'), c: colour(SEA) }, (k, { trade, c }) => {
  k.off(3, 1.1, 1.2, c, 0, 0, 0, { emit: 'citrus' });
  k.deco(3.18, 0.14, 1.38, CREAM, 0, 1, 0);
  for (const i of both) {
    k.deco(0.76, 0.76, 1.38, INK, i, 0.02, 0);
    k.deco(0.56, 0.56, 1.42, LIME, i, 0.12, 0);
    k.deco(0.22, 0.22, 1.46, BRASS, i, 0.29, 0);
    k.deco(0.73, 0.1, 0.1, OAK, -1.78, 0.81, i * 0.42);
    // A tray on each end, with a lemon between two oranges.
    k.deco(0.36, 0.08, 0.94, OAK, i * 1.43, 1.14, 0.09);
    for (const j of [-1, 0, 1]) k.deco(0.26, 0.25, 0.26, j ? ORANGE : LEMON, i * 1.43, 1.22, 0.09 + j * 0.3);
    k.deco(0.18, 0.06, 0.1, LEAF, i * 1.4, 1.46, 0.38, { rz: -i * 0.38 });
  }
  k.deco(0.44, 0.44, 1.25, CREAM, 0, 0.35, 0, { rz: Math.PI / 4 });
  k.deco(0.32, 0.32, 1.28, ORANGE, 0, 0.41, 0);
  k.deco(0.16, 0.08, 1.3, LEAF, 0.08, 0.73, 0, { rz: 0.4 });
  if (trade === 'ice') {
    k.off(0.14, 1.94, 0.14, OAK, 0, 1.1, -0.41);
    k.deco(3.16, 0.13, 0.16, OAK, 0, 2.96, -0.41);
    const stripe = 3.36 / 5;
    for (let i = -2; i <= 2; i++) {
      const cloth = i % 2 ? CREAM : c;
      k.deco(stripe, 0.12, 2.12, cloth, i * stripe, 2.98, 0, { rx: 0.18 });
      k.deco(stripe, 0.22, 0.1, cloth, i * stripe, 2.65, 1.02);
    }
    for (const i of [-1, 0, 1]) {
      k.deco(0.74, 0.24, 0.73, '#b5dbd9', i * 0.86, 1.14, 0.1);
      for (const s of both) k.deco(0.3, 0.18, 0.58, [LEMON, '#ff9caa', '#acf1a4'][i + 1], i * 0.86 + s * 0.16, 1.38, 0.1);
    }
  } else {
    k.off(1, 0.68, 0.98, '#bd5d32', -0.78, 1.1, 0);
    k.deco(1.08, 0.11, 1.06, BRASS, -0.78, 1.74, 0);
    k.deco(0.88, 0.06, 0.86, ORANGE, -0.78, 1.84, 0);
    k.deco(0.09, 0.78, 0.09, OAK, -0.54, 1.82, 0, { rz: -0.42 });
    for (const i of [0, 1, 2]) for (const s of both) {
      const x = 0.11 + i * 0.47, z = s * 0.25;
      k.deco(0.35, 0.43, 0.35, i % 2 ? GOLD : ORANGE, x, 1.14, z);
      k.deco(0.36, 0.14, 0.36, CREAM, x, 1.26, z);
      k.deco(0.38, 0.07, 0.38, c, x, 1.57, z);
    }
    k.off(0.15, 1.88, 0.15, OAK, 1.35, 1.1, -0.5);
    k.deco(1.38, 0.13, 0.16, OAK, 0.76, 2.87, -0.5);
    k.hang(0.25, 2.87, -0.5, 0.43);
    k.hang(0.82, 2.87, -0.5, 0.63);
  }
});

// Stacks of slatted shipping crates, stepped like the cover they replace.
piece('Cover and props', 'ground', 'Packing bench', { c: colour(SEA) }, (k, { c }) => {
  for (const j of [0, 1]) {
    const d = j ? 1.65 : 2.5, y = j * 0.8;
    k.off(5, 0.8, d, '#99512f', 0, y, 0, j ? { emit: 'citrus' } : {});
    for (const i of [-2, -1, 0, 1, 2]) {
      for (const h of [0.04, 0.31, 0.58]) k.deco(0.97, 0.22, d + 0.04, (i + j) % 2 ? '#d9954e' : '#efb864', i, y + h, 0);
      k.deco(0.12, 0.78, d + 0.07, c, i - 0.39, y, 0);
      k.deco(0.33, 0.25, d + 0.08, CREAM, i + 0.14, y + 0.28, 0);
    }
  }
  for (const s of both) k.deco(5, 0.17, 0.1, OAK, 0, 1.6, s * 0.79);
  for (let i = -6; i <= 6; i++) for (const j of [-1, 0, 1]) {
    const x = i * 0.37, z = j * 0.39;
    k.deco(0.32, 0.31, 0.32, Math.abs(i) === 4 || Math.abs(i) === 5 ? LEMON : ORANGE, x, 1.6, z, { ry: hash(i, j) });
    if ((i + j) % 4 === 0) k.deco(0.2, 0.06, 0.12, LEAF, x + 0.06, 1.9, z, { rz: 0.24 });
  }
});

// Citrus trained flat against crossed chestnut laths, in long terracotta planters.
piece('Nature and rock', 'ground', 'Orchard trellis', { w: num(6, 3, 10, 1), h: num(2, 1.6, 2.6) }, (k, { w, h }) => {
  k.off(w, h, 1, '#276a42', 0, 0, 0);
  k.deco(w + 0.04, 0.73, 1.05, '#bd5e3d', 0, 0, 0);
  k.deco(w + 0.1, 0.14, 1.14, '#ef985d', 0, 0.72, 0);
  for (const i of both) k.deco(0.15, h + 0.28, 1.13, OAK, i * (w / 2 - 0.08), 0, 0);
  for (let i = 0; i < w; i++) {
    const x = i + 0.5 - w / 2;
    for (const s of both) {
      k.deco(0.08, 1.37, 1.08 + s * 0.02, '#d49b5b', x, 0.72, 0, { rz: s * 0.72 });
      k.deco(0.22, 0.23, 0.22, i % 3 ? LEMON : ORANGE, x + s * 0.28, h - 0.27, s * 0.57);
    }
    const y = h - 0.42 + hash(i, w) * 0.22;
    k.deco(1, 0.57, 1.15, i % 2 ? '#44833d' : '#528f38', x, y, 0);
    k.deco(0.72, 0.21, 0.88, '#81ae38', x - 0.07, y + 0.54, 0, { breeze: 0.18 });
  }
});
