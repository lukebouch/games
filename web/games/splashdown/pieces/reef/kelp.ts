// A forest of kelp.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { home } from '../homes.ts';
import { piece } from '../piece.ts';
import { anemone, LOOKS, lump, pick, type Place, shell, starfish, stick, tuft, urchin } from '../reef.ts';

/** Where a plant is rooted, how high it is, and chance of its own. */
type Plant = { x: number; z: number; g: number; h: number; r: (n: number) => number };
const KELP = ['#b9bf43', '#d3c44e', '#98b244', '#e3bb52', '#a9a63a'];
const STEM = '#8f8c3a';
/** How many blades a plant has, how far its stem bends and which way they all stream. */
type Sway = { blades: number; bend: number; flow: number };

/**
 * The blades grow to one side and the other, and all stream off the way the water goes: narrow where each leaves its
 * bladder, widest in the middle, and bowing over to a thin tip. Longest half way up.
 */
function blade(k: Kit, { blades, bend, flow }: Sway, i: number, p: Plant, h: number) {
  const up = (i + 0.5) / blades;
  const angle = flow + (i % 2 ? 1 : -1) * (0.35 + 0.95 * p.r(i + 4));
  const long = (0.95 + 0.75 * Math.sin(Math.PI * Math.min(1, up * 0.85 + 0.1))) * (1 + 0.03 * h);
  const x = p.x + bend * up;
  const colour = pick(KELP, p.r(i + 20));
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  let lean = 0.45 + 0.4 * p.r(i + 30);
  let out = 0.05;
  let y = p.g + p.h * up;
  if (i % 2) k.deco(0.17, 0.2, 0.17, '#f0d56a', x + dx * 0.12, y - 0.1, p.z + dz * 0.12, { ry: angle });
  for (const [share, wide] of [
    [0.34, 0.17],
    [0.62, 0.3],
    [0.56, 0.15],
  ]) {
    const length = long * share;
    const middle = out + (Math.sin(lean) * length) / 2;
    k.deco(
      wide * 0.2,
      length + 0.03,
      wide,
      colour,
      x + dx * middle,
      y + (Math.cos(lean) * length) / 2 - length / 2,
      p.z + dz * middle,
      {
        ry: -angle,
        rz: -lean,
      },
    );
    out += Math.sin(lean) * length;
    y += Math.cos(lean) * length;
    lean += 0.5;
  }
}

function frond(k: Kit, small: boolean, p: Plant, seed: number, h: number) {
  const blades = Math.max(3, Math.min(small ? 9 : 7, Math.round(p.h / 0.95)));
  const bend = 0.5 * (p.r(1) - 0.5);
  const flow = seed * 1.7 + 0.5 * (p.r(3) - 0.5);
  const sway: Sway = { blades, bend, flow };
  // The stem follows the same line as the roots of the blades, right to the crown.
  const length = Math.hypot(p.h, bend) + 0.2;
  k.deco(0.13, length, 0.13, STEM, p.x + bend / 2, p.g + (p.h - length) / 2, p.z, {
    rz: -Math.atan2(bend, p.h),
  });
  for (let i = 0; i < blades; i++) {
    blade(k, sway, i, p, h);
  }
  // A crown spread out flat, as it is under the surface.
  for (let i = 0; i < 3; i++) {
    const angle = flow + (i - 1) * 0.8;
    k.deco(
      1.3,
      0.05,
      0.26,
      pick(KELP, p.r(i + 40)),
      p.x + bend + 0.55 * Math.cos(angle),
      p.g + p.h - 0.13 + i * 0.045,
      p.z + 0.55 * Math.sin(angle),
      { ry: -angle, rz: -0.15 },
    );
  }
}

/** Under it, short weed along the lanes. */
function lowWeed(k: Kit, w: number, d: number, roll: (i: number, n: number) => number) {
  for (let i = 0; i < Math.min(50, (w * d) / 10); i++) {
    const x = (roll(i, 30) - 0.5) * w;
    const z = (roll(i, 31) - 0.5) * d;
    tuft(
      k,
      { x, z, g: k.surface(x, z, 'point'), s: 0.7 + 0.5 * roll(i, 32), c: ['', ''], r: n => roll(i * 32 + n, 33) },
      ['#7d9a3c', '#9db14a', '#5f8f52'],
    );
  }
}

/** In each clearing a rock with something on it. */
function inClearings(k: Kit, clearings: [number, number, number][], roll: (i: number, n: number) => number) {
  clearings.forEach(([x, z], i) => {
    const ground = k.surface(x, z, 'point');
    const place: Place = {
      x,
      z,
      g: ground + 0.55,
      s: 1,
      c: pick(LOOKS.bright.coral, roll(i, 40)),
      r: n => roll(n + i * 50, 41),
    };
    lump(k, 1.7, 1, 1.4, x, ground - 0.45, z, LOOKS.bright.rock[1], LOOKS.bright.crust[i]);
    k.deco(1.1, 0.5, 1.7, LOOKS.bright.rock[0], x + 0.3, ground - 0.25, z, { ry: 0.5 });
    if (i) {
      starfish(k, x - 0.3, ground + 0.6, z, 0.9, place.c, 1);
      urchin(k, { ...place, x: x + 0.5, z: z + 0.3 }, '#3a2a4e');
    } else {
      anemone(k, place, {});
      home(k, 'anemone', 1, 0.8, 1, x, ground + 1, z);
    }
    for (let n = 0; n < 3; n++) {
      const angle = n * 2.1 + i;
      const spot = { ...place, x: x + 1.7 * Math.cos(angle), z: z + 1.7 * Math.sin(angle) };
      shell(
        k,
        { ...spot, g: k.surface(spot.x, spot.z, 'point'), r: m => roll(m + n * 9, 42) },
        pick(LOOKS.bright.coral, roll(n, 43)),
      );
    }
  });
}

/**
 * Kelp in rows with lanes between, up to `h` metres high, to hide in. The swell rocks each row a little after the last.
 * A clearing or two in it, with something lying there.
 */
piece(
  'Nature and rock',
  'ground',
  'Kelp forest',
  { w: num(20, 6, 60, 1), d: num(20, 6, 60, 1), h: num(8, 2, 14, 0.5), seed: num(1, 0, 99, 1) },
  (k, { w, d, h, seed }) => {
    // However big it is there are at most two hundred or so plants, farther apart in a big one.
    const roll = (i: number, n: number) => hash(i, n + seed * 13, 221);
    const apart = Math.max(1.75, Math.sqrt((w * d) / 190 / 1.9));
    const rows = Math.max(2, Math.round(d / Math.max(3.4, apart * 1.5)));
    const gap = d / rows;
    const small = w * d < 900;
    const clearings: [number, number, number][] = Array.from(
      { length: w * d > 700 ? 2 : w * d > 150 ? 1 : 0 },
      (_, i) => [(roll(i, 1) - 0.5) * w * 0.5, (roll(i, 2) - 0.5) * d * 0.5, 2.7 + roll(i, 3)],
    );
    // One lane crosses all the others.
    const lane = (roll(0, 4) - 0.5) * w * 0.4;
    for (let j = 0; j < rows; j++) {
      const z0 = (j + 0.5) * gap - d / 2;
      const plants: Plant[] = [];
      for (let i = 0; i < Math.floor(w / apart); i++) {
        const own = (n: number) => roll(i + j * 97, n);
        const x = (i + 0.5) * apart - w / 2 + (own(5) - 0.5) * apart * 0.7;
        const z = z0 + (own(6) - 0.5) * 1.2;
        if (
          own(7) < 0.08 ||
          Math.abs(x - lane + Math.sin(z * 0.4)) < 1.3 ||
          clearings.some(([a, b, c]) => Math.hypot(x - a, z - b) < c)
        )
          continue;
        plants.push({ x, z, g: k.surface(x, z, 'point'), h: h * (0.7 + 0.3 * own(8)), r: n => own(n + 10) });
      }
      if (!plants.length) continue;
      // Robots see no farther into it than people do.
      for (const p of plants) {
        k.veil(1.2, p.h * 0.94, 1.2, KELP[0], p.x, p.g, p.z, { hide: true });
        for (let i = 0; i < 3; i++) stick(k, p.x, p.g + 0.25, p.z, i * 2.1 + p.x, Math.PI - 1, 0.55, 0.13, '#5b5a2c');
      }
      k.moving(
        {
          kind: 'rock',
          axis: 'along',
          x: 0,
          y: plants.reduce((a, p) => a + p.g, 0) / plants.length,
          z: z0,
          yaw: 0,
          swing: Math.min(0.08, 0.5 / h),
          rate: 0.62,
          phase: j * 0.55,
        },
        () => {
          for (const p of plants) {
            frond(k, small, p, seed, h);
          }
        },
      );
    }
    lowWeed(k, w, d, roll);
    inClearings(k, clearings, roll);
    home(k, 'kelp', w, h, d);
  },
);
