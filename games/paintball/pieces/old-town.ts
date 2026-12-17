// Old Town's market, the lanes leading to it and the gardens behind their walls.
import { hash } from '../kit.ts';
import { both, BRASS, GOLD, INK } from './parts.ts';
import { colour, num, piece } from './piece.ts';

const LIME = '#ffedce', TILE = '#c65332', SEA = '#198d91', LEAF = '#39844b';

// The kerbs follow the ground steps. Leave the ends open where lanes meet.
piece('Terrain and water', 'ground', 'Limestone lane', { w: num(8, 4, 16, 2), l: num(24, 4, 160, 2) }, (k, { w, l }) => {
  const stone = ['#e5c99b', '#debf90', '#e8cea3', '#e4c695'];
  for (let x = -w / 2; x < w / 2; x++) for (let z = -l / 2; z < l / 2; z++) {
    const edge = Math.abs(x + 0.5) === w / 2 - 0.5;
    const c = edge ? (z % 4 ? '#f5dfb5' : '#d69a69') : stone[Math.floor(hash(x, z, 17) * stone.length)];
    k.tint(x, z, x + 1, z + 1, c);
  }
});

// A tiled diamond around the well, with a broken border at the four approaches.
piece('Terrain and water', 'ground', 'Market mosaic', {}, k => {
  for (let x = -16; x < 16; x++) for (let z = -15; z < 15; z++) {
    const a = Math.abs(x + 0.5), b = Math.abs(z + 0.5), r = a + b;
    const edge = Math.min(15.5 - a, 14.5 - b);
    let c = ((x >> 1) + (z >> 1)) & 1 ? '#edd8af' : '#e6cfa5';
    if (edge === 0 && Math.min(a, b) > 4) c = '#c47854';
    if (edge === 1 && Math.min(a, b) > 4) c = r % 3 ? LIME : SEA;
    if (r === 9 || r === 11) c = LIME;
    if (r === 10) c = Math.min(a, b) < 2 ? GOLD : SEA;
    k.tint(x, z, x + 1, z + 1, c);
  }
});

// Stand on the plaza tower's parapet, clear of the two stair openings and corner lamps.
piece('Landmarks', 'ground', 'Market belfry', {}, k => {
  for (const i of both) for (const j of both) {
    const x = i * 3, z = j * 3.82;
    k.off(0.38, 3.6, 0.38, LIME, x, 0, z);
    for (const y of [0, 3.15]) k.deco(0.58, 0.36, 0.58, SEA, x, y, z);
    k.deco(1.55, 0.22, 0.3, LIME, x - i * 0.52, 3, z, { rz: -i * 0.64 });
    k.deco(0.3, 0.22, 1.55, LIME, x, 3, z - j * 0.52, { rx: j * 0.64 });
  }
  for (const s of both) {
    k.deco(8.6, 0.35, 0.4, LIME, 0, 3.4, s * 3.82);
    k.deco(0.4, 0.35, 8.4, LIME, s * 3, 3.4, 0);
    k.hang(s * 3, 3.4, 0, 0.75);
  }
  k.off(9.2, 0.24, 9.2, INK, 0, 3.7, 0);
  for (let i = 0; i < 6; i++) {
    const w = 9.6 - i * 1.14;
    k.off(w, 0.37, w, i % 2 ? '#da6038' : TILE, 0, 3.94 + i * 0.37, 0);
  }
  for (const x of both) for (const z of both) k.off(0.36, 2.7, 0.36, LIME, x * 1.14, 6.16, z * 1.14);
  k.off(2.6, 0.24, 0.3, INK, 0, 8.42, 0);
  k.off(1.12, 1.32, 1.12, BRASS, 0, 7.1, 0, { voice: 'bell' });
  k.off(1.54, 0.26, 1.54, GOLD, 0, 6.94, 0, { voice: 'bell' });
  k.deco(0.38, 0.4, 0.38, INK, 0, 6.56, 0);
  k.off(3.5, 0.32, 3.5, LIME, 0, 8.86, 0);
  for (let i = 0; i < 4; i++) k.off(3.8 - i * 0.92, 0.42, 3.8 - i * 0.92, SEA, 0, 9.18 + i * 0.42, 0);
  k.deco(0.28, 1.2, 0.28, GOLD, 0, 10.86, 0);
  k.deco(1.75, 0.8, 0.1, '#ffaf24', 0.96, 11.2, 0, { breeze: 1 });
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
    k.deco(w / n + 0.06, h, 0.32, i % 2 ? LEAF : '#53973e', x, -h, 0);
    for (let j = 0; j < h * 3; j++) k.deco(0.31, 0.24, 0.28, j % 2 ? c : '#ff7893', x + (j % 2 ? 0.09 : -0.09), -0.23 - j * 0.31, 0.15, { breeze: 0.18 });
  }
}, 2.9);
