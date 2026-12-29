// A salt flat launch range. Warm lights lead along the road, blue ones follow the exhaust channel.
import type { Kit } from '../../../engine/kit.ts';
import { beam, both, glow, link, word } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const ink = '#29314d';
const tarmac = '#62647e';
const concrete = '#a5a5b9';
const steel = '#49516d';
const teal = '#008b90';
const mint = '#4fcec5';
const ice = '#83fff4';
const white = '#fff6df';
const orange = '#ff582a';
const gold = '#ffb629';

function beacon(k: Kit, x: number, y: number, z: number, c = gold) {
  k.deco(0.32, 0.2, 0.32, ink, x, y - 0.3, z);
  k.deco(0.24, 0.29, 0.24, c, x, y - 0.1, z, glow);
  k.lamps.push({ x, y, z, i: 8, night: true, halo: c });
}

function chevron(k: Kit, x: number, y: number, z: number, s: number, c: string) {
  for (const t of both) beam(k, [x - s * 0.2, y + t * 0.45, z], [x + s * 0.2, y, z], 0.22, c, glow, 0.05);
}

function arrows(k: Kit, x: number, y: number, z: number, c: string) {
  for (const s of both)
    for (const dz of [0, 0.72]) beam(k, [x + s, y, z + dz], [x, y, z + dz - 0.55], 0.02, c, {}, 0.32);
}

function crossing(k: Kit, z: number) {
  k.box(8, 0.55, 5, steel, 0, -0.55, z);
  for (let i = -6; i <= 6; i++) k.deco(0.48, 0.02, 4, tarmac, i * 0.61, 0, z);
  for (const s of both) {
    k.off(8, 0.86, 0.3, teal, 0, 0, z + s * 2.35);
    k.deco(8.1, 0.1, 0.35, mint, 0, 0.84, z + s * 2.35);
    k.deco(8, 0.14, 0.34, white, 0, 0.52, z + s * 2.35);
    k.deco(0.1, 0.15, 3.8, ice, s * 2.6, -0.65, z, glow);
    k.lamp(s * 2.6, -0.69, z, 8);
    for (const t of both) {
      k.deco(0.42, 0.97, 0.44, steel, t * 3.8, 0, z + s * 2.35);
      k.deco(0.25, 0.18, 0.46, gold, t * 3.8, 0.68, z + s * 2.35, glow);
    }
  }
}

// The two decks cross the channel at grade. A mechanic can come up on either side between them.
piece('Terrain and water', 'both', 'Flame trench', {}, k => {
  k.tint(-27, -30, -13, 49, tarmac);
  k.tint(-37, -19, 34, -8, tarmac);
  k.tint(-26, -41, 26, -8, '#85849b');
  k.tint(-11, -8, 11, 41, concrete);
  k.tint(-27, 23, 26, 28, '#8a8fa6');
  k.tint(-27, 2, 26, 7, '#8a8fa6');
  k.tint(13, -24, 25, 36, '#85849b');
  k.tint(-34, 37, 34, 50, '#9397af');
  k.dig(-4, -10, 4, 39, (_, z) => -0.5 * Math.min(9, z + 11, 39 - z), steel);
  k.dig(-8, 12, 8, 18, -4.5, steel);
  for (const z of [4, 25]) crossing(k, z);
  for (const z of [3, 14, 26]) arrows(k, 0, -4.48, z, ice);
  for (const z of [2, 15, 31]) arrows(k, -20, 0.02, z, gold);
  for (const s of both) {
    k.deco(0.28, 0.02, 65, gold, -20 + s * 6.5, 0, 14);
    for (let z = -11; z < 47; z += 4) k.deco(0.16, 0.02, 2, white, -20 + s * 3.4, 0, z);
    k.ladder(s * 8, 15, -4.5, 0, s < 0 ? 'e' : 'w', gold);
    for (const t of both) {
      k.deco(0.15, 4.5, 0.18, orange, s * 7.91, -4.5, 15 + t * 0.57);
      k.deco(3.8, 0.25, 0.17, mint, s * 6, -0.57, 15 + t * 2.94);
    }
    for (const z of [0, 9, 19, 28]) {
      k.deco(0.41, 0.44, 0.45, ink, s * 3.8, -1.96, z);
      beacon(k, s * 3.7, -1.3, z, ice);
    }
    for (const z of [11, 19]) beacon(k, s * 4.25, 0.32, z);
    for (const z of [5.5, 23.5]) {
      k.deco(0.24, 0.025, 13, orange, s * 4.2, 0, z);
      k.deco(0.13, 0.14, 13, mint, s * 3.98, -0.47, z);
      k.deco(0.16, 0.19, 13, concrete, s * 3.95, -3.9, z);
      for (let j = -6; j <= 6; j += 3) k.deco(0.22, 4.48, 0.31, steel, s * 3.96, -4.5, z + j);
    }
    for (let j = 0; j < 9; j++) {
      k.deco(0.45, 0.025, 1, mint, 2.9 * s, -0.49 - j / 2, 38.5 - j);
      k.deco(0.45, 0.025, 1, mint, 2.9 * s, -0.49 - j / 2, j - 9.5);
    }
    // Blast baffles at the last turn. Stay low until you come out beside the console.
    k.off(0.55, 2.8, 9.5, teal, s * 4.28, 0, -4.75);
    k.off(2.5, 2.3, 0.65, teal, s * 2.75, 0, -10.35);
    k.deco(0.61, 0.13, 9.54, white, s * 4.28, 2.56, -4.75);
    k.deco(2.6, 0.14, 0.75, gold, s * 2.75, 2.18, -10.35);
    chevron(k, s * 2.7, 1.25, -9.99, -s, ice);
    k.deco(0.18, 0.16, 4.7, ice, s * 3.31, 2.65, -2.5, glow);
    k.cover(s * 2.5, s > 0 ? 9 : 20, 3, 1.4, teal, 2.2, -4.5);
  }
  k.off(9.15, 0.35, 5, steel, 0, 2.8, -2.5);
  for (let i = -4; i <= 4; i++) k.deco(0.17, 0.17, 5, concrete, i, 3.15, -2.5);
  k.lamp(0, 2.4, -2.5, 9);
});

piece('Getting about', 'ground', 'Service gantry', {}, k => {
  k.stairs(0, 0, 29.5, 4, 10, 'n', teal, 0.5, 1);
  k.box(6, 0.48, 40, teal, 0, 4.52, 0);
  k.stairs(-12.5, 0, -14, 4, 10, 'e', teal, 0.5, 1);
  k.rail('z', -2.8, 5, 0, 40, [[-14, 4.2]], 0.9, steel, 0.4);
  k.rail('z', 2.8, 5, 0, 40, [], 0.9, steel, 0.4);
  k.rail('x', 0, 5, -19.8, 6, [], 1, steel, 0.4);
  for (let i = 0; i < 10; i++) {
    const y = (i + 1) / 2;
    k.deco(4, 0.02, 0.87, steel, 0, y, 29.46 - i);
    k.deco(0.87, 0.02, 4, steel, i - 12.46, y, -14);
    k.deco(4, 0.11, 0.03, gold, 0, y - 0.1, 30 - i);
    k.deco(0.03, 0.11, 4, gold, i - 13, y - 0.1, -14);
  }
  // An attacker can see the near edge, but must come down to fight for the far side of the pad.
  k.off(0.6, 2.65, 6.2, steel, -13.23, 2.45, -14);
  k.deco(0.65, 0.3, 6.24, orange, -13.23, 2.5, -14);
  k.deco(0.66, 0.12, 6.24, white, -13.23, 4.9, -14);
  for (const s of both) {
    k.off(0.6, 2.45, 0.46, teal, -13.23, 0, -14 + s * 2.34);
    for (const y of [3.14, 3.81]) beam(k, [-12.88, y, -14], [-12.88, y + 0.54, -14 + s * 1.09], 0.23, gold, glow, 0.06);
    k.deco(0.16, 0.025, 40, white, s * 2.35, 5, 0);
    beam(k, [s * 1.96, 0.35, 30], [s * 1.96, 5.19, 20.2], 0.18, gold);
    beam(k, [-13, 0.35, -14 + s * 1.96], [-3.2, 5.19, -14 + s * 1.96], 0.18, gold);
    for (const z of [-18, -9, 0, 9, 18]) {
      k.off(0.84, 4.52, 0.84, teal, s * 2.5, 0, z);
      k.off(1.4, 0.7, 1.4, steel, s * 2.5, 0, z);
      k.deco(0.9, 0.27, 0.9, gold, s * 2.5, 0.74, z);
      for (const t of both) beam(k, [s * 2.5, 3, z], [s * 2.5, 4.55, z + t * 1.8], 0.32, mint);
      beacon(k, s * 2.78, s < 0 && z === -9 ? 7.85 : 6.19, z, ice);
    }
    for (const z of s < 0 ? [-7, 5, 14] : [-13, -4, 13]) {
      k.off(0.4, 1.65, 5.7, teal, s * 2.8, 5.9, z);
      k.deco(0.47, 0.15, 5.76, white, s * 2.8, 7.25, z);
      for (const t of both) k.deco(0.47, 2.6, 0.25, ink, s * 2.8, 5, z + t * 2.72);
    }
    const z = s < 0 ? 0 : 11;
    k.off(2.9, 2.35, 0.9, steel, s * 1.15, 5, z);
    chevron(k, s * 1.15, 6.2, z + 0.49, -s, gold);
  }
  for (const z of [5, 17]) arrows(k, 0, 5.02, z, ice);
  for (let i = 0; i < 3; i++) chevron(k, i - 1, 5.51, -19.55, -1, ice);
});

piece('Buildings', 'ground', 'Range blockhouse', {}, k => {
  k.off(12, 4, 1.2, concrete, 0, 0, 4);
  k.off(14, 4, 1.2, concrete, 0, 0, -4);
  k.off(15, 0.5, 10, steel, 0, 4, 0);
  k.deco(15.15, 0.16, 10.15, white, 0, 4.31, 0);
  k.deco(14.9, 0.65, 9.7, teal, 0, 4.5, 0);
  k.deco(4, 1.35, 3, steel, 2, 5.15, -1);
  for (const s of both) {
    k.lamp(4.1 * s, 3.75, 0);
    k.deco(0.45, 0.14, 4, ice, 4.1 * s, 3.86, 0, glow);
    beacon(k, s * 6.5, 5.45, 0);
    k.deco(11.6, 1.3, 0.18, ink, 0, 2.41, s * 4.57);
    k.deco(11.2, 0.88, 0.26, '#318aa0', 0, 2.62, s * 4.57);
    k.deco(11.2, 0.19, 0.28, ice, 0, 3.31, s * 4.57, glow);
    for (let x = -5; x <= 5; x += 2) k.deco(0.17, 1.3, 0.37, ink, x, 2.41, s * 4.57);
    for (let i = 0; i < 4; i++) k.deco(3.7, 0.09, 0.12, ink, 2, 5.48 + i * 0.22, -1 + s * 1.5);
    for (const t of both) {
      k.deco(0.33, 4, 1.27, steel, t * (s > 0 ? 5.8 : 6.8), 0, s * 4);
      chevron(k, t * 4.9, 1.45, s * 3.36, t, gold);
      k.deco(0.37, 0.04, 6.76, gold, t * 5.64, 0, 0);
    }
  }
  k.deco(0.18, 4, 0.18, white, -4.5, 5.15, 0);
  k.deco(0.22, 2.3, 0.22, orange, -4.5, 5.15, 0);
  for (let i = 0; i < 3; i++) k.deco(2 - 0.45 * i, 0.12, 0.12, white, -4.5, 7.5 + i * 0.53, 0);
  beacon(k, -4.5, 9.45, 0, orange);
});

piece('Landmarks', 'ground', 'Orbital launch pad', {}, k => {
  k.off(14, 4, 12, steel, 0, 0, 0);
  k.deco(14.15, 0.55, 12.15, ink, 0, 0, 0);
  k.deco(14.15, 0.29, 12.15, gold, 0, 3.38, 0);
  for (const s of both) {
    k.deco(0.15, 2.8, 9, ink, 7 * s, 0.55, 0);
    for (let i = -4; i <= 4; i++) k.deco(0.32, 2.8, 0.27, concrete, 7 * s, 0.55, i);
    for (const t of both) {
      k.deco(3.2, 2.3, 0.1, ink, s * 4.92, 0.8, t * 6);
      for (let i = 0; i < 6; i++) k.deco(3, 0.19, 0.24, tarmac, s * 4.92, 0.99 + i * 0.35, t * 6, { rx: 0.4 * t });
      k.deco(0.45, 3.75, 0.5, concrete, s * 6.77, 0, t * 5.86);
      beacon(k, s * 5.6, 4.3, t * 5.6, orange);
    }
  }
  // Paint hits the rocket at rest. The actual flight, including the boarding arm, lives in screen/blast-off.ts.
  const hull = (x: number, y: number, h: number, d: number) => {
    k.off(d, h, 0.65 * d, white, x, y, 0, { hide: true });
    k.off(0.65 * d, h, d, white, x, y, 0, { hide: true });
  };
  hull(0, 4, 1.6, 3.5);
  hull(0, 5.6, 20.9, 5.4);
  for (let i = 0; i < 4; i++) hull(0, 26.5 + i * 1.26, 1.26, 5.1 - i * 1.16);
  for (const s of both) {
    hull(3.96 * s, 4.23, 13.15, 2.45);
    hull(3.96 * s, 17.38, 1.62, 1.45);
    k.off(1.68, 4.4, 0.54, orange, 5.98 * s, 4.95, 0, { hide: true });
  }

  // A braced tower with a lift shaft, a glass cabin and a pair of lightning rods.
  k.off(6, 5, 6, teal, 11, 0, 0);
  k.off(2.2, 20, 2.2, white, 11, 5, 0);
  k.deco(0.55, 20, 2.28, orange, 11, 5, 0);
  for (const s of both) {
    k.deco(0.45, 5, 6.1, mint, 11 + s * 2.47, 0, 0);
    k.deco(3.1, 3.5, 0.18, ink, 11, 0, s * 3);
    k.deco(2.73, 3.32, 0.23, steel, 11, 0, s * 3);
    k.deco(0.08, 3.32, 0.28, ink, 11, 0, s * 3);
    k.deco(3.14, 0.21, 0.21, ice, 11, 3.59, s * 3, glow);
    for (const t of both) {
      k.off(0.65, 21, 0.65, teal, 11 + s * 2.45, 5, t * 2.45);
      for (const y of [5, 10, 15, 20]) {
        beam(k, [11 + s * 2.45, y, t * 2.45], [11 - s * 2.45, y + 5, t * 2.45], 0.31, mint);
        beam(k, [11 + s * 2.45, y, t * 2.45], [11 + s * 2.45, y + 5, -t * 2.45], 0.31, teal);
      }
    }
  }
  for (const y of [5, 10, 15, 20, 25]) {
    k.off(6, 0.47, 6, steel, 11, y, 0);
    k.deco(6.1, 0.16, 6.1, gold, 11, y + 0.3, 0);
  }
  k.off(5.8, 2.3, 5.8, ink, 11, 25.47, 0);
  k.deco(6.1, 1.21, 6.1, '#2bbad1', 11, 26.15, 0);
  k.deco(6.14, 0.3, 6.14, ice, 11, 27.08, 0, glow);
  for (let i = -2; i <= 2; i += 2) k.deco(0.21, 1.62, 6.21, ink, 11 + i, 26.1, 0);
  k.deco(6.6, 0.43, 6.6, white, 11, 27.77, 0);
  for (const s of both) {
    const x = 11 + s * 2.4;
    k.deco(0.27, 3.35, 0.27, white, x, 28.2, -1.9);
    k.deco(0.29, 1.4, 0.29, orange, x, 29.1, -1.9);
    beacon(k, x, 31.85, -1.9, orange);
  }
});

piece('Landmarks', 'ground', 'Launch console', {}, k => {
  k.off(5.2, 1.05, 1.7, teal, 0, 0, -4);
  k.off(5.2, 1.28, 0.65, ink, 0, 1.05, -4.5);
  k.off(0.95, 2.5, 3.4, teal, -5, 0, 1.7);
  k.off(0.95, 1.28, 2.6, teal, 5, 0, -2.3);
  k.deco(1.06, 0.24, 3.5, white, -5, 2.14, 1.7);
  k.deco(1.06, 0.24, 2.7, white, 5, 0.92, -2.3);
  k.deco(5.28, 0.12, 1.75, ink, 0, 0.96, -4);
  k.deco(0.95, 0.12, 0.82, gold, 0, 1.08, -3.69);
  k.deco(0.72, 0.16, 0.59, '#e7101f', 0, 1.2, -3.69, glow);
  word(k, 'GO', 0, 1.76, -4.12, 0.16, ice, 1, glow);
  for (const s of both) {
    beacon(k, s * 2.42, 2.63, -4.5, orange);
    k.deco(1.48, 0.92, 0.09, '#144460', s * 1.61, 1.26, -4.15);
    for (let i = -3; i <= 3; i++) {
      const x = s * 1.61 + i * 0.18;
      k.deco(0.13, 0.25 + 0.37 * Math.cos(i * 0.77) ** 2, 0.08, mint, x, 1.36, -4.08, glow);
      k.deco(0.12, 0.06, 0.28, i === 2 ? orange : white, x, 1.08, -3.55);
    }
    k.deco(1.35, 0.52, 0.08, ink, s * 1.66, 0.21, -3.14);
    for (let j = -2; j <= 2; j++) k.deco(0.15, 0.47, 0.1, steel, s * 1.66 + j * 0.25, 0.23, -3.1);
  }
});

piece(
  'Cover and props',
  'ground',
  'Range barrier',
  { w: num(5, 2, 20), h: num(2.3, 1, 4), c: colour(teal) },
  (k, { w, h, c }) => {
    k.off(w, h, 1.2, c, 0, 0, 0);
    k.deco(w + 0.09, 0.23, 1.29, ink, 0, 0, 0);
    k.deco(w, 0.14, 1.27, white, 0, h - 0.32, 0);
    for (const s of both) {
      const x = s * (w / 2 - 0.28);
      k.deco(0.38, h + 0.02, 1.34, steel, x, 0, 0);
      k.deco(0.39, 0.28, 1.36, gold, x, h - 0.43, 0);
      k.deco(0.6, 0.34, 1.56, ink, x, 0, 0);
    }
  },
);

piece('Cover and props', 'ground', 'Pad directions', {}, k => {
  k.off(8, 2.6, 1.2, ink, 0, 0, 0);
  k.deco(8.12, 0.22, 1.26, gold, 0, 2.39, 0);
  k.deco(8.12, 0.22, 1.26, steel, 0, 0, 0);
  for (const s of both) {
    k.deco(0.19, 2.51, 1.34, steel, s * 3.89, 0, 0);
    k.deco(0.11, 0.48, 1.39, white, s * 3.89, 1.14, 0, glow);
    for (let i = 0; i < 3; i++) chevron(k, s * (2.17 + i * 0.56), 1.33, 0.65, s, s < 0 ? gold : ice);
    beacon(k, s * 3.88, 2.91, 0, s < 0 ? gold : ice);
  }
  word(k, 'PAD 07', 0, 1.34, 0.65, 0.14, white, 1, glow);
});

piece('Cover and props', 'ground', 'Fuel tanker', { c: colour(orange) }, (k, { c }) => {
  k.off(11, 1.45, 3.1, ink, 0, 0, 0);
  k.off(7.8, 2.7, 3, white, -1.6, 1.45, 0);
  k.off(2.6, 2, 3, c, 4.2, 1.45, 0);
  k.deco(7.85, 1.67, 3.35, white, -1.6, 1.97, 0);
  k.deco(7.85, 0.41, 3.39, c, -1.6, 2.57, 0);
  k.deco(7.85, 3.13, 1.86, white, -1.6, 1.22, 0);
  k.deco(1.25, 0.22, 1.25, steel, -1.6, 4.35, 0);
  k.deco(0.94, 0.18, 0.94, c, -1.6, 4.57, 0);
  k.deco(2.75, 0.2, 3.3, c, 4.2, 3.28, 0);
  k.deco(0.13, 0.95, 2.75, ink, 5.49, 2.18, 0);
  k.deco(0.14, 0.25, 2.73, ice, 5.5, 2.84, 0);
  k.deco(0.23, 0.38, 3.17, concrete, 5.52, 0.49, 0);
  for (let i = 0; i < 4; i++) k.deco(0.12, 0.12, 1.52, ink, 5.51, 1.13 + i * 0.21, 0);
  for (const s of both) {
    const band = -1.6 + s * 2.6;
    k.deco(0.31, 2.81, 3.12, steel, band, 1.45, 0);
    k.deco(0.31, 1.78, 3.43, steel, band, 1.91, 0);
    k.deco(0.31, 3.06, 1.99, steel, band, 1.36, 0);
    k.deco(0.18, 2.43, 0.18, steel, 2.58, 1.45, 1.26 * s);
    k.deco(0.23, 0.26, 0.23, ink, 2.58, 3.75, 1.26 * s);
    k.deco(1.78, 0.95, 0.12, ink, 4.35, 2.18, 1.49 * s);
    k.deco(1.78, 0.24, 0.16, '#62dcf5', 4.35, 2.84, 1.49 * s);
    k.deco(0.47, 0.12, 0.14, white, 3.57, 1.8, 1.52 * s);
    k.deco(0.13, 0.46, 0.46, white, 5.51, 1.3, s * 1.12, glow);
    k.deco(0.13, 0.41, 0.53, orange, -5.52, 1.01, s * 1.12, glow);
    for (const x of [-4.35, -2.55, 1.09, 4.13]) {
      k.deco(1.56, 1.04, 0.41, '#161c30', x, 0.24, s * 1.59);
      k.deco(1.04, 1.52, 0.41, '#161c30', x, 0, s * 1.59);
      k.deco(0.86, 0.86, 0.08, concrete, x, 0.33, s * 1.8);
      k.deco(0.45, 0.45, 0.1, steel, x, 0.54, s * 1.85);
    }
    beacon(k, 4.2, 3.78, s * 1.05);
  }
});

piece('Cover and props', 'ground', 'Cryogenic tank', { h: num(7, 5, 11) }, (k, { h }) => {
  k.off(6, h, 4, white, 0, 0, 0);
  k.off(4, h, 6, white, 0, 0, 0);
  for (const y of [0, 0.6, h - 1.56, h - 0.8]) {
    const c = y === 0 || y === h - 0.8 ? steel : teal;
    k.deco(6.13, 0.5, 4.13, c, 0, y, 0);
    k.deco(4.13, 0.5, 6.13, c, 0, y, 0);
  }
  k.deco(4.19, 0.44, 4.19, concrete, 0, h, 0);
  k.deco(2.53, 0.35, 2.53, steel, 0, h + 0.44, 0);
  k.deco(0.55, 0.5, 0.55, orange, 0, h + 0.79, 0);
  for (const s of both) {
    k.deco(0.39, h + 0.15, 0.39, gold, s * 2.14, 0, s * 2.14);
    k.deco(0.85, 0.85, 0.09, orange, 0, h / 2 - 0.44, s * 3, { rz: Math.PI / 4 });
    k.deco(0.27, 0.93, 0.12, white, 0, h / 2 - 0.48, s * 3, { rz: -0.43 });
    for (const t of both) k.deco(0.24, h - 1.1, 0.24, steel, 1.66 * t, 0.6, s * 3);
  }
  beacon(k, 0, h + 1.55, 0, orange);
});

// The dish is made of sloping panels around a tilted shaft. Its receiver hangs at the focus on four struts.
piece('Buildings', 'ground', 'Tracking station', {}, k => {
  k.off(10, 4.5, 8, steel, 0, 0, 0);
  k.off(10.5, 0.5, 8.5, white, 0, 4.5, 0);
  k.off(3.5, 2.3, 3, teal, 0, 5, 0);
  k.deco(5, 1.55, 2.7, ink, 0, 6.4, -0.78);
  k.deco(10.1, 1.5, 8.1, ink, 0, 2.55, 0);
  for (const s of both) {
    k.deco(9.4, 0.8, 0.14, '#32b4c0', 0, 2.98, s * 4.05);
    k.deco(9.4, 0.14, 0.16, ice, 0, 3.64, s * 4.05, glow);
    for (let i = -4; i <= 4; i += 2) k.deco(0.14, 1.29, 0.22, ink, i, 2.64, s * 4.05);
    k.deco(0.3, 4.51, 8.13, teal, 4.83 * s, 0, 0);
    k.deco(0.15, 0.85, 8.17, gold, 4.83 * s, 1.06, 0);
    beacon(k, s * 4.79, 5.3, 3.7, orange);
  }
  const panel = (u: number, v: number, depth: number) => [u, 8.4 + v * 0.78 + depth * 0.625, -v * 0.625 + depth * 0.78];
  for (let u = -4; u <= 4; u++) {
    for (let v = -4; v <= 4; v++) {
      const r = u * u + v * v;
      if (r > 21) continue;
      const [x, y, z] = panel(u, v, r / 10);
      k.deco(1.02, 1.02, 1.08, r > 16 ? concrete : white, x, y - 0.51, z, { rx: -0.675 });
    }
  }
  for (const s of both) {
    link(k, panel(s * 3, 0, 1), panel(0, 0, 6), 0.19, 0.19, ink);
    link(k, panel(0, s * 3, 1), panel(0, 0, 6), 0.19, 0.19, ink);
  }
  const [x, y, z] = panel(0, 0, 6);
  k.deco(1, 1, 1.45, orange, x, y - 0.5, z, { rx: -0.675 });
  beacon(k, x, y + 0.71, z, orange);
});

piece('Cover and props', 'ground', 'Salt outcrop', { h: num(3, 2, 6) }, (k, { h }) => {
  k.off(7, h, 4, '#c0909c', 0, 0, 0);
  k.off(4, 0.72 * h, 7, '#e3b4ad', -0.8, 0, 0);
  k.deco(7.22, 0.37, 4.22, '#e3b4ad', 0, 0.37 * h, 0);
  k.deco(7.15, 0.33, 4.15, '#fff1de', 0, h - 0.26, 0);
  k.deco(4.15, 0.33, 7.15, '#ffe1d3', -0.8, 0.72 * h - 0.26, 0);
  for (let i = -2; i <= 2; i++) {
    const l = h * (1.06 - Math.abs(i) / 3);
    k.deco(0.89, l, 0.91, i % 2 ? '#ffcbba' : '#fff1de', 0.96 * i, h - 0.4, i % 2, { rz: -0.23 * i });
  }
});
