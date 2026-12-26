// What only Paintball's maps have, besides what engine/pieces/park.ts has for any.
import type { Kit } from '../../../engine/kit.ts';
import { both, candy, cream, glow, gold, marquee, navy, teal } from '../../../engine/pieces/park.ts';
import { choice, colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/** The gate mascot wears the same propeller cap as the little duck hidden in
 * the park. Both sides greet you, including on the walk back to the plaza. */
function welcome(k: Kit, r: number, c: string) {
  const yellow = '#ffcd3b';
  const bill = '#ff7922';
  const blue = '#2075c6';
  const sea = '#1bb898';
  for (const s of both) {
    const x = s * r;
    // The tops of the candy-striped pillars turn into little tent roofs.
    k.deco(2.65, 0.28, 2.65, cream, x, 8.38, 0);
    for (let i = 0; i < 4; i++) {
      const width = 2.38 - 0.5 * i;
      const y = 8.66 + 0.389 * i;
      k.deco(width, 0.39, width, c, x, y, 0);
      k.deco(width + 0.05, 0.384, width * 0.29, cream, x, y + 0.003, 0);
      k.deco(width * 0.29, 0.384, width + 0.05, cream, x, y + 0.003, 0);
    }
    k.deco(0.59, 0.28, 0.59, gold, x, 10.214, 0);
    k.deco(0.14, 2.41, 0.14, navy, x, 10.38, 0);
    k.deco(0.36, 0.37, 0.36, gold, x, 12.74, 0, glow);
    k.deco(1.72, 1.2, 0.1, c, x + s * 0.88, 11.32, 0, { breeze: 0.43 });
    for (const a of both) k.deco(0.88, 0.38, 0.105, c, x + s * 2.15, a > 0 ? 12.14 : 11.32, 0, { breeze: 0.75 });
    // A pair of gilded wings climbing in steps behind the mascot.
    for (let i = 0; i < 3; i++) {
      const length = 5.3 - i * 0.89;
      const centre = s * (1.3 + length / 2);
      k.deco(length, 0.365, 0.68, gold, centre, 7.68 + 0.352 * i, 0);
      k.deco(length - 0.15, 0.14, 0.72, cream, centre, 7.816 + 0.352 * i, 0);
    }
  }
  k.deco(3.74, 0.61, 2.47, c, 0, 7.64, 0);
  for (const s of both) {
    // The wing tips curl over the top edge, well above the lettering.
    k.deco(1.27, 0.66, 2.15, yellow, s * 2.085, 7.73, 0);
    for (const j of [-1, 0, 1])
      k.deco(0.328, j ? 0.44 : 0.54, 2.26, '#ffe16c', s * 2.09 + j * 0.386, j ? 7.54 : 7.44, 0);
  }
  // The head looks from side to side under a free-spinning propeller.
  k.moving({ kind: 'rock', x: 0, y: 8.25, z: 0, yaw: 0, axis: 'up', swing: 0.17, rate: 0.72, lit: true }, () => {
    k.deco(3.49, 2.33, 2.32, yellow, 0, 8.25, 0);
    k.deco(1.99, 0.22, 3.65, '#de512b', 0, 8.41, 0);
    k.deco(2.25, 0.438, 3.92, bill, 0, 8.62, 0);
    for (const s of both) {
      k.deco(0.491, 0.616, 2.479, navy, s * 0.91, 9.344, 0);
      k.deco(0.17, 0.16, 2.511, cream, s * 0.91 - 0.09, 9.68, 0);
      k.deco(0.425, 0.23, 2.39, '#ff834f', s * 1.387, 9.118, 0);
    }
    k.deco(3.89, 0.332, 3.187, blue, 0, 10.58, 0);
    for (const s of both) k.deco(1.643, 0.797, 2.128, s < 0 ? c : sea, 0.8215 * s, 10.912, 0);
    k.deco(2.271, 0.41, 1.87, gold, 0, 11.709, 0);
  });
  k.deco(0.33, 0.61, 0.33, navy, 0, 12.119, 0);
  k.moving({ kind: 'carousel', x: 0, y: 12.69, z: 0, yaw: 0, bob: 0, lit: true }, () => {
    k.deco(0.64, 0.57, 0.64, c, 0, 12.414, 0);
    for (const s of both) {
      k.deco(2.146, 0.28, 0.796, s < 0 ? blue : bill, s * 1.364, 12.554, 0, { rx: 0.24 * s });
      k.deco(0.38, 0.29, 0.808, cream, s * 2.555, 12.55, 0, { rx: 0.24 * s });
    }
  });
}

piece(
  'Landmarks',
  'ground',
  'Park arch',
  { sign: choice('ISLAND', 'ISLAND', 'CANYON', 'CARNIVAL', 'SPLASH', 'HOLLOW', 'ADVENTURE ISLAND'), c: colour(teal) },
  (k, { sign, c }) => {
    const size = sign.length > 10 ? 0.33 : 0.4;
    const r = size * 2 * sign.length;
    for (const s of both) {
      k.off(1.35, 7.8, 1.35, c, s * r, 0, 0);
      for (let j = 0; j < 5; j++) k.deco(1.55, 0.38, 1.55, cream, s * r, j * 1.1, 0);
      k.deco(1.8, 0.68, 1.8, gold, s * r, 7.8, 0);
      if (sign !== 'ADVENTURE ISLAND') {
        k.deco(0.14, 3, 0.14, navy, s * r, 8.4, 0);
        k.deco(2.45, 1.3, 0.1, c, s * (r + 1.25), 10, 0, { breeze: 0.57 });
      }
      k.bracket(s * r, 3.6, 0.675, 's');
    }
    k.deco(r * 2, 0.48, 1, gold, 0, 4.7, 0);
    // Both faces of the sign stand proud of the pillars, including the end letters.
    marquee(k, sign, 5.55, 0, size, c, 1.5);
    if (sign === 'ADVENTURE ISLAND') welcome(k, r, c);
  },
);

/** The gardens in three of the park's quarters, each in a check of two colours: grass and two kinds of sand. */
const GRASS = ['#688e68', '#638c69'];
const SAND = ['#eab474', '#e8ad6c'];
const PEACH = ['#f6c799', '#efb68b'];
/** The paving, in a check, and its border. */
const PAVING = ['#ffe4ae', '#f7dca5'];
const KERB = '#c57c58';
/** How far from the middle the plaza reaches. */
const PLAZA = 25;

/** What a garden at x, z is planted with, if there is one. */
function garden(x: number, z: number) {
  if (z > 0) return x < 0 ? GRASS : undefined;
  return x < 0 ? SAND : PEACH;
}

/** The compass in the middle of the plaza: a star of eight points in a gold ring. */
function compass(a: number, b: number, r: number) {
  if (r > 15) return gold;
  const star = Math.min(a, b) + 0.27 * Math.max(a, b) < 4 || Math.abs(a - b) + r * 0.3 < 4;
  return star ? '#ea7660' : cream;
}

/** The colour of the pavement on the square metre at x, z, or none for bare ground. */
function pavement(x: number, z: number) {
  const a = Math.abs(x + 0.5);
  const b = Math.abs(z + 0.5);
  const r = Math.hypot(a, b);
  if (r < 16) return compass(a, b, r);
  if (r < 24 && (Math.floor(r) === 22 || Math.floor(r) === 17)) return teal;
  const check = ((x >> 1) + (z >> 1)) & 1;
  /** How far it is from the middle of the nearest path: four that cross, and two round the midway. */
  const lane = Math.min(a, b, Math.abs(a - b) * 0.71, Math.abs(a - 75), Math.abs(b - 69));
  if (lane < 5 || r < PLAZA) return lane > 4 && r > PLAZA ? KERB : PAVING[check];
  if (a > 93 || b > 79) return '#f8db97';
  if (a > 15 && b > 16 && a < 73 && b < 75) return garden(x, z)?.[check];
  return undefined;
}

// A tiled compass pavement, with radial paths leading out to the midway.
piece('Terrain and water', 'ground', 'Promenade', {}, k => {
  for (let z = -94; z < 94; z++) {
    for (let x = -108; x < 108; x++) {
      const c = pavement(x, z);
      if (c) k.tint(x, z, x + 1, z + 1, c);
    }
  }
});

piece('Terrain and water', 'ground', 'Lazy river', {}, k => {
  // Joined wading pools inside an undulating loop. One water strip per run, even at the bends.
  for (let z = -31; z < 33; z++) {
    let start: number | undefined;
    for (let x = -40; x <= 40; x++) {
      const a = x + 0.5;
      const b = z + 0.5;
      const angle = Math.atan2(b, a);
      const bank = Math.abs(Math.hypot(a * 0.8, b) - 24 - 2 * Math.sin(4 * angle)) - 3.4;
      const pool = Math.min(Math.hypot(a, b + 3) - 10, Math.hypot(a - 8, b - 5) - 8);
      const edge = Math.min(bank, pool);
      if (edge < 2) k.tint(x, z, x + 1, z + 1, edge > 0.75 ? '#61c9cd' : cream);
      const depth = Math.min(1.25, Math.max(0, -edge * 0.44));
      if (depth) k.dig(x, z, x + 1, z + 1, -depth, '#68c7d4');
      if (depth > 0.44 && start === undefined) start = x;
      if (depth <= 0.44 && start !== undefined) {
        k.water(start, z, x, z + 1, -0.44, pool < bank ? undefined : [-Math.sin(angle), Math.cos(angle), 0]);
        start = undefined;
      }
    }
  }
});

piece('Getting about', 'ground', 'Garden terrace', { c: colour(teal) }, (k, { c }) => {
  const end = 7.8;
  k.box(8, 0.46, 18, cream, 0, 3.54, 0);
  for (const s of both) {
    k.stairs(0, 0, s * 14.25, 4, 8, s > 0 ? 'n' : 's', '#dc9861', 0.5, 0.7);
    k.rail('z', s * 3.9, 4, 0, 18, [], 0.85, c, 0.26);
    for (const t of both) {
      // Frame the promenade with pairs of piers. Keep the route from the arch to the flag open.
      for (const z of [3.6, 7.9]) {
        k.off(1.1, 3.54, 1.1, c, 3.25 * s, 0, z * t);
        k.off(1.4, 1, 1.4, cream, 3.25 * s, 0, z * t);
      }
      k.post(3.2 * s, end * t, t > 0 ? 's' : 'n', 4);
    }
    k.hang(0, 3.54, 4 * s);
  }
  const n = 11;
  const step = (2 * end) / n;
  const h = (i: number) => 5.6 + 1.05 * ((2 * i) / n - 1) ** 2;
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5) * step - end;
    const dy = h(i + 1) - h(i);
    const y = h(i) + dy / 2;
    const rx = -Math.atan2(dy, step);
    k.deco(0.08, 0.08, Math.hypot(step, dy) + 0.04, navy, 3.2, y - 0.04, z, { rx });
    // Centre the flag's top edge on the cord and limit sway so gusts can't pull it free.
    const half = 0.315;
    k.deco(0.09, 2 * half, 0.8, candy[i % candy.length], 3.2, y - half * (1 + Math.cos(rx)), z - half * Math.sin(rx), {
      rx,
      breeze: 0.2,
    });
  }
});

piece('Landmarks', 'ground', 'Canyon tunnel', {}, k => {
  // A pedestrian mine under the track, and a separate opening for the coaster above.
  const stone = ['#a64b3e', '#d96b43', '#f5a458', '#ba5235', '#e7824c'];
  for (const s of both) {
    for (let i = 0; i < 6; i++) {
      const d = 9 - i * 0.55;
      k.off(23 - i, 2.25, d, stone[i % 5], 0, i * 2.25, s * (3 + d / 2));
    }
    for (const t of both) {
      k.off(1.1, 5, 1.1, '#713c31', s * 11.6, 0, t * 2.7);
      k.deco(1.1, 5, 1.1, '#713c31', s * 9, 8.1, t * 2.9);
      k.bracket(s * 11.6, 2.75, t * 3.25, t > 0 ? 's' : 'n');
    }
    k.off(1.25, 0.8, 8, '#713c31', s * 11.6, 4.25, 0);
    k.deco(1.25, 0.8, 8, '#713c31', s * 9, 13, 0);
  }
  k.off(22, 4, 6, stone[1], 0, 4.2, 0);
  for (let i = 0; i < 5; i++) k.off(18 - i * 2.2, 2.15, 17 - i * 2, stone[(i + 2) % 5], i * 0.6, 13.5 + i * 2.15, 0);
  // Broken pinnacles and ledges around the two portals.
  for (const [x, z, width, height] of [
    [-6, 6, 6, 13],
    [6, 6, 5, 7],
    [-2, -6, 6, 10],
    [5, -5, 6, 16],
  ]) {
    for (let i = 0; i < height; i += 2) {
      const size = width - i * 0.24;
      k.off(size, 2, size, stone[(i / 2 + 1) % 5], x, 13.5 + i, z);
    }
  }
  for (const s of both) {
    for (const t of both) {
      for (let j = 0; j < 6; j++) {
        const h = 1.6 + j * 1.8;
        k.deco(
          1.9 + (j % 3),
          0.6,
          0.58,
          stone[(j + 1) % 5],
          s * (j % 2 ? 6 : 3),
          h,
          t * (11.9 - Math.floor(h / 2.25) * 0.55),
        );
      }
    }
  }
  for (const x of [-7, 0, 7]) k.lamp(x, 4, 0, 8);
});

piece('Landmarks', 'ground', 'Show beacon', {}, k => {
  k.off(2, 8.5, 2, navy, 0, 0, 0);
  for (const y of [0, 3, 6, 8]) k.deco(2.2, 0.4, 2.2, gold, 0, y, 0);
  k.deco(1.5, 0.6, 1.5, '#a4faff', 0, 8.5, 0, { glow: true, emit: 'show' });
  k.bracket(0, 3.6, 1, 's');
});

piece('Lights', 'ground', 'Festival lights', { w: num(16, 8, 30) }, (k, { w }) => {
  for (const s of both) {
    k.off(0.29, 5.35, 0.29, navy, (s * w) / 2, 0, 0);
    k.deco(0.54, 0.54, 0.54, gold, (s * w) / 2, 5.35, 0, glow);
    k.bracket((s * w) / 2, 3.1, 0.145, 's');
  }
  const n = Math.ceil(w / 0.9);
  const h = (i: number) => 4 + 1.3 * ((2 * i) / n - 1) ** 2;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * w) / n - w / 2;
    const dy = h(i + 1) - h(i);
    k.deco(Math.hypot(w / n, dy) + 0.05, 0.07, 0.07, navy, x, h(i) + dy / 2, 0, { rz: Math.atan2(dy, w / n) });
    k.deco(0.29, 0.38, 0.29, candy[i % 5], x, h(i) + dy / 2 - 0.36, 0, glow);
  }
});
