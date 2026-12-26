// What a season puts about the island by hand or by weather: icicles along the eaves and pumpkins under the lanterns.
// All of it is small, only drawn, and out of the way of where paint matters.
import { hash } from '../../../engine/kit.ts';
import type { Box, World } from '../../../engine/world.ts';
import type { Day } from './days.ts';

/** The most of each. */
const ICE = 1400;
const PUMPKINS = 110;
const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, glow?: boolean): Box => ({
  x0: x - w / 2,
  x1: x + w / 2,
  y0: y,
  y1: y + h,
  z0: z - d / 2,
  z1: z + d / 2,
  c,
  deco: true,
  ...(glow ? { glow } : {}),
});

/** From the edges of `eaves`, wherever there is a drop under them. `top` is the highest thing over each metre. */
function icicles(w: World, eaves: readonly Box[], top: Float32Array): Box[] {
  const out: Box[] = [];
  const at = (x: number, z: number) =>
    top[
      Math.min(w.d - 1, Math.max(0, Math.floor(z + w.d / 2))) * w.w +
        Math.min(w.w - 1, Math.max(0, Math.floor(x + w.w / 2)))
    ];
  for (const [i, b] of eaves.entries()) {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = dx > 0 ? b.x1 : b.x0;
      const z = dz > 0 ? b.z1 : b.z0;
      const long = dx ? b.z1 - b.z0 : b.x1 - b.x0;
      if (at(dx ? x + dx * 0.8 : (b.x0 + b.x1) / 2, dz ? z + dz * 0.8 : (b.z0 + b.z1) / 2) > b.y1 - 1.8) continue;
      for (let s = 0.2, n = 0; s < long - 0.1; n++) {
        const roll = hash(i, n, 451 + dx + 2 * dz);
        const tall = 0.12 + 0.5 * hash(i, n, 455 + dx + 2 * dz) ** 2;
        const wide = 0.05 + 0.03 * roll;
        if (roll < 0.62)
          out.push(
            box(
              dx ? x - dx * 0.05 : b.x0 + s,
              b.y0 + 0.03 - tall,
              dz ? z - dz * 0.05 : b.z0 + s,
              wide,
              tall,
              wide,
              roll < 0.3 ? '#dcefff' : '#c3e0f8',
            ),
          );
        s += 0.22 + 0.5 * hash(i, n, 459);
      }
    }
  }
  // An even share of them, if there are too many.
  return out.length > ICE ? out.filter((_, i) => (i * ICE) % out.length < ICE) : out;
}

/** One or two under many of the lanterns, with a candle in them after dark. */
function pumpkins(w: World, top: Float32Array, dark: boolean): Box[] {
  const out: Box[] = [];
  let n = 0;
  for (const [i, l] of w.lamps.entries()) {
    if (n >= PUMPKINS || hash(i, 1, 461) > 0.7) continue;
    for (let k = 0; k < 2; k++) {
      const a = hash(i, k, 462) * 6.28;
      const x = l.x + Math.cos(a) * 0.9;
      const z = l.z + Math.sin(a) * 0.9;
      const j = Math.floor(z + w.d / 2) * w.w + Math.floor(x + w.w / 2);
      const y = w.terrain.h[j];
      if (y === undefined || y < 0.5 || top[j] > y + 0.05 || l.y - y > 4.5 || hash(i, k, 463) > 0.75) continue;
      const s = 0.34 + 0.2 * hash(i, k, 464);
      const c = hash(i, k, 465) < 0.5 ? '#e8781e' : '#d9651a';
      const [fx, fz] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ][Math.floor(hash(i, k, 466) * 4)];
      n++;
      out.push(
        box(x, y, z, s, s * 0.78, s * 0.84, c),
        box(x, y + 0.02, z, s * 0.84, s * 0.72, s, '#f08c2c'),
        box(x, y + s * 0.78, z, 0.07, 0.1, 0.07, '#5f7a2c'),
      );
      // A face: two eyes and a mouth.
      const face = (across: number, up: number, wide: number, high: number) =>
        out.push(
          box(
            x + fx * s * 0.5 + (fz ? across * s : 0),
            y + up * s,
            z + fz * s * 0.5 + (fx ? across * s : 0),
            fx ? 0.02 : wide * s,
            high * s,
            fz ? 0.02 : wide * s,
            dark ? '#ffd45e' : '#4a2410',
            dark,
          ),
        );
      face(-0.2, 0.44, 0.16, 0.14);
      face(0.2, 0.44, 0.16, 0.14);
      face(0, 0.18, 0.5, 0.12);
      if (hash(i, 9, 467) < 0.5) break;
    }
  }
  return out;
}

/** What to put about `w` on `day`. `eaves` is the snow that lies on its roofs. */
export function trim(w: World, day: Day, eaves: readonly Box[], top: Float32Array): Box[] {
  if (day.season === 'winter' && (day.white ?? 0) > 0.8) return icicles(w, eaves, top);
  return day.season === 'autumn' ? pumpkins(w, top, day.hour === 'night' || day.hour === 'dusk') : [];
}
