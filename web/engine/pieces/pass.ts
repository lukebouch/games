// Alpine Pass moving and watery things: the cableway, becks and falls.
import { hash } from '../kit.ts';
import { num, piece, yes } from './piece.ts';

const WATER = '#52dfe0';
export const POUR = '#9eeaf5';
export const FOAM = '#f2ffff';
export const SPRAY = '#f4fdff';
export const PEBBLE = '#b9b4a8';
export const BED = '#8e929c';

const fall = { h: num(12, 4, 40, 0.5), w: num(4, 2, 8, 0.5), mist: yes() };

/**
 * Water pouring `h` down a rock face that looks south, `w` across. x, z is the middle of the foot of the face and y
 * where the water lands:
 * stand it at a pond's surface. Nothing in it is solid, so people and paint go through it and anything behind it can be
 * walked into, but
 * robots see through it. The sheet stands 0.2 to 0.5 m out from the face and the foam 2 m out from it.
 */
piece('Landmarks', 'ground', 'Waterfall', fall, (k, { h, w, mist }) => {
  // Over the lip: the stream on top, and a roll of white water where it leaves the rock.
  k.deco(w, 0.06, 1.6, WATER, 0, h, -0.8);
  k.deco(w + 0.1, 0.24, 0.36, SPRAY, 0, h - 0.14, 0.2);
  // Strands with the rock showing between them, swaying as one from the lip. On an axle they keep their own colours by
  // day, and go dark at night but for the streaks.
  k.moving({ kind: 'rock', x: 0, y: h, z: 0.35, yaw: 0, axis: 'along', swing: 0.005, rate: 1.7 }, () => {
    for (let x = -w / 2, i = 0; x < w / 2 - 0.05; i++) {
      const s = Math.min(0.12 + 0.2 * hash(i, 7), w / 2 - x);
      k.deco(s, h, 0.06, ['#3fd0ff', '#bdf4ff', '#7fe3ff', SPRAY][i % 4], x + s / 2, 0, 0.26 + (i % 2) * 0.08);
      x += s + 0.02 + 0.06 * hash(i, 8);
    }
  });
  // Streaks pour down it. They lie every `P` metres the same, so sliding them down `P` and back in an instant looks
  // like falling for ever. White water shows at night, as a ride's lights do.
  const P = 2;
  const fast = Math.min(9, 4 + h * 0.15);
  const bands = Math.ceil(h / P);
  const across = Math.max(3, Math.round(w * 1.6));
  k.moving(
    {
      kind: 'train',
      x: 0,
      y: h,
      z: 0.5,
      yaw: 0,
      track: {
        points: [
          [0, h, 0.5],
          [0, h - P / 2, 0.5],
          [0, h - P, 0.5],
        ],
        times: [0, P / 2 / fast, P / fast, P / fast + 0.004],
        step: P / 2,
      },
      offset: 0,
      upright: true,
      lit: true,
    },
    () => {
      for (let b = 0; b < bands; b++) {
        for (let i = 0; i < across; i++) {
          const l = 0.5 + 0.8 * hash(b, i, 3);
          const top = h - b * P - P * hash(b, i, 4);
          const x = ((i + 0.15 + 0.7 * hash(b, i, 5)) / across) * (w - 0.3) - w / 2 + 0.15;
          if (top - l > 0) k.deco(0.06 + 0.08 * hash(i, b, 6), l, 0.04, i % 2 ? '#e8ffff' : SPRAY, x, top - l, 0.5);
        }
      }
    },
  );
  // A boil of foam where it lands, mist hanging over it, spray, and the sound of it.
  const n = Math.round(w * 1.6) + 3;
  for (let i = 0; i < n; i++) {
    const r = hash(i, 9);
    const d = 0.5 + 0.7 * hash(i, 10);
    const x = (i / (n - 1) - 0.5) * (w + 1.2);
    k.deco(0.7 + 0.6 * r, 0.12 + 0.22 * r, d, i % 2 ? SPRAY : FOAM, x, -0.06, 0.45 + d / 2 + 0.5 * hash(i, 11), {
      breeze: 0.6,
    });
    if (i % 2) k.deco(0.8 + 0.6 * r, 0.06, 0.9, FOAM, x * 1.15, 0.02, 1.6 + 1.2 * hash(i, 12));
  }
  for (let i = 0; mist && i < 4; i++) {
    const r = hash(i, 13);
    k.deco(
      0.7 + 0.6 * r,
      0.3 + 0.2 * r,
      0.5,
      i % 2 ? '#e9fbff' : SPRAY,
      ((i - 1.5) / 3) * w,
      0.4 + 1.2 * hash(i, 14),
      0.8 + 0.5 * r,
      { breeze: 0.9 },
    );
  }
  k.deco(w + 1, 0.1, 1.8, FOAM, 0, -0.06, 1.3);
  k.deco(0.5, 0.2, 0.5, FOAM, 0, -0.2, 1.1, { hide: true, emit: 'spray' });
  k.deco(1, 1, 1, '#fff', 0, 0.5, 1.2, { hide: true, voice: 'falls' });
  // Wet green things either side of it.
  for (const s of [-1, 1]) {
    for (let i = 0; i < Math.ceil(h / 5); i++) {
      const y = (h * (i + 0.3 * hash(i, s + 20))) / Math.ceil(h / 5);
      const q = 0.4 + 0.5 * hash(i, s + 22);
      k.deco(q, q * 0.7, 0.3, i % 2 ? '#5fa84a' : '#7cc267', s * (w / 2 + 0.3 + 0.4 * hash(i, s + 24)), y, 0.15, {
        breeze: 0.3,
      });
    }
  }
});
