// Castles, rocks and what floats: the country's sights.
import type { Kind } from './features.ts';
import { CORNERS, ROUND, STRATA, type Box, type Site } from './site.ts';

/** One of the level's own. */
export function landmark(f: Kind<'landmark'>, { box, models }: Site) {
  const k = f.scale ?? 1;
  for (const [x, y, z, w, h, d, c, glow] of models![f.model].blocks)
    box(w * k, h * k, d * k, c, x * k, y * k + (f.y ?? 0), z * k, glow);
}

const PALE = '#aaa59a';
const DARK = '#969187';
function turret(box: Box, x: number, z: number, h: number) {
  box(7, h + 5, 7, PALE, x, -5, z);
  box(8, 1.4, 8, DARK, x, h, z);
  for (const [i, j] of ROUND) box(1.6, 1.4, 1.6, PALE, x + i * 3.1, h + 1.4, z + j * 3.1);
  for (const s of [-1, 1]) {
    box(0.8, 2.4, 0.2, '#3a3f4c', x, h * 0.6, z + s * 3.5);
    box(0.2, 2.4, 0.8, '#3a3f4c', x + s * 3.5, h * 0.6, z);
  }
}
export function castle(_: Kind<'castle'>, { box }: Site) {
  turret(box, -13, -13, 15);
  turret(box, 13, -13, 19);
  turret(box, 13, 13, 14);
  turret(box, -13, 13, 7);
  // The walls between them, one of them fallen in, and their battlements.
  for (const [w, d, x, z, h] of [
    [20, 3, 0, -13, 10],
    [3, 20, 13, 0, 10],
    [3, 11, -13, -5, 9],
    [3, 6, -13, 6, 4],
    [7, 3, -6.5, 13, 8],
    [7, 3, 6.5, 13, 9],
  ]) {
    box(w, h + 5, d, DARK, x, -5, z);
    if (h <= 5) continue;
    const half = Math.max(w, d) / 2;
    for (let i = -half + 1; i < half; i += 2.4) {
      if (w > d) box(1.3, 1.2, d, PALE, x + i, h, z);
      else box(d, 1.2, 1.3, PALE, x, h, z + i);
    }
  }
  // The gate, the keep and its flag.
  box(6, 2, 3, DARK, 0, 7, 13);
  box(11, 22, 11, PALE, 2, -3, -3);
  box(12, 1.6, 12, DARK, 2, 19, -3);
  for (const [i, j] of ROUND) box(2, 1.6, 2, PALE, 2 + i * 5, 20.6, -3 + j * 5);
  box(0.4, 7, 0.4, '#6b4a2f', 2, 20, -3);
  box(4, 2, 0.2, '#f0503c', 4.2, 24.6, -3);
}

export function arch({ k }: Kind<'arch'>, { box }: Site) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      box(
        (8 - i * 0.7) * k,
        (i ? 3.2 : 9.2) * k,
        (9 - i * 0.6) * k,
        STRATA[i % 6],
        s * (11 - i) * k,
        (i ? i * 3.2 : -6) * k,
        0,
      );
  }
  box(26 * k, 3.4 * k, 7 * k, STRATA[1], 0, 18.8 * k, 0);
  box(22 * k, 2.6 * k, 6.4 * k, STRATA[3], 0, 22.2 * k, 0);
  box(12 * k, 1.8 * k, 5.4 * k, STRATA[0], 2 * k, 24.8 * k, 0);
  for (const s of [-1, 1]) box(4 * k, 3 * k, 6 * k, STRATA[2], s * 5 * k, 16.6 * k, 0);
}

export function rocks({ n, k, c }: Kind<'rocks'>, { box, at, ground }: Site) {
  for (let i = 0; i < n; i++) {
    const x = (at(i) - 0.5) * 9 * k * Math.sqrt(n);
    const z = (at(i + 40) - 0.5) * 9 * k * Math.sqrt(n);
    const s = (0.5 + at(i + 80)) * k;
    const y = ground(x, z);
    box(5 * s, 8 * s, 4.4 * s, c, x, y - 4 * s, z);
    box(3.6 * s, 3 * s, 3.4 * s, c, x + 0.3 * s, y + 4 * s, z);
    if (at(i + 9) > 0.5) box(2 * s, 2.6 * s, 2 * s, c, x, y + 7 * s, z);
  }
}

export function boat({ k, c }: Kind<'boat'>, { box, moves }: Site) {
  moves({ kind: 'boat' });
  box(3 * k, 1.3 * k, 8 * k, c, 0, -0.4 * k, 0);
  box(2 * k, 1.1 * k, 2 * k, c, 0, -0.2 * k, 4.6 * k);
  box(2.4 * k, 0.2 * k, 7.4 * k, '#c98d4d', 0, 0.9 * k, 0);
  box(0.35 * k, 11 * k, 0.35 * k, '#6b4a2f', 0, 0.8 * k, 0.6 * k);
  // The mainsail and, not as tall, the jib.
  for (let i = 0; i < 8; i++) {
    const y = (2 + i * 1.1) * k;
    const main = 4.2 - i * 0.5;
    box(0.18 * k, 1.1 * k, main * k, '#fff6e0', 0, y, (0.3 - main / 2) * k);
    const jib = 2.8 - i * 0.42;
    if (i < 6) box(0.18 * k, 1.1 * k, jib * k, '#ffcf3f', 0, y, (1 + jib / 2) * k);
  }
}

export function balloon({ c, h: y }: Kind<'balloon'>, { box, moves }: Site) {
  moves({ kind: 'balloon' });
  [4, 8, 11, 12, 12, 10.5, 7.5, 4].forEach((s, i) => box(s, 2.1, s, i % 2 ? '#fff6e0' : c, 0, y + 6 + i * 2, 0));
  box(2.6, 2, 2.6, '#a06a40', 0, y, 0);
  for (const [i, j] of CORNERS) box(0.15, 4.2, 0.15, '#6b4a2f', i * 1.1, y + 2, j * 1.1);
}
