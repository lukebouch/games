// The island as it looks on its day: what grows, what lies on the ground and the roofs, which windows are lit and where
// the sun stands.
// Everything that can be touched stays exactly where it is. Boxes keep their places and only change colour, so the
// world the browser draws still plays as the server's does.
import { LEAVES } from '../../../engine/lamps.ts';
import type { Heavens } from '../../../engine/heavens.ts';
import type { Box, World } from '../../../engine/world.ts';
import { finish } from '../../../kit/steps.ts';
import { SNOW, blend, rgb, shaded } from './colours.ts';
import { guiseOf, type Day } from './days.ts';
import { EVER, plants, tintOf } from './foliage.ts';
import { groundsOf, isRainy } from './grounds.ts';
import { lampsOf, litAs } from './lights.ts';
import { Litter } from './litter.ts';
import { roofs } from './roofs.ts';
import { Snow } from './snow.ts';
import { trim } from './trim.ts';

/** The banks of cloud round the horizon on a day that says nothing of them. */
const BANKS = 28;

/** The island as it is on `day`. `w` is left as it was. */
export const dress = (w: World, day: Day): World => finish(dressInSteps(w, day));
/** The same, in a few steps. */
export function* dressInSteps(w: World, day: Day): Generator<void, World> {
  const changed = guiseOf(day) !== 'summer';
  const roof = day.season === 'winter' || day.season === 'autumn' ? roofs(w) : null;
  // Before anything is recoloured, as what counts as leaves goes by colour.
  const overLamps = day.hour === 'night' || day.hour === 'dusk' ? (roof ?? roofs(w)) : null;
  const litter = new Litter(w);
  yield;
  const boxes = dressed(w, day, litter, roof);
  yield;
  const ground = changed || isRainy(day) ? groundsOf(w, day, litter, roof) : {};
  yield;
  const tint = tintOf(day);
  return {
    ...w,
    boxes,
    ...ground,
    lamps: lampsOf(w, overLamps),
    sun: sunOf(day),
    palette: paletteOf(w, day),
    backdrop: backdropOf(w, day, tint),
    heavens: {
      light: [day.sky.k, day.sun.k],
      ...(day.hour === 'night' ? { moon: true } : {}),
      ...(day.polar ? { polar: true } : {}),
      banks: day.banks ?? BANKS,
      ...(tint ? { tint } : {}),
    },
  };
}

/** Every box of the level's in its own place, and after them all that the day adds. */
function dressed(w: World, day: Day, litter: Litter, roof: Float32Array | null): Box[] {
  const { windows = 0 } = day;
  const changed = guiseOf(day) !== 'summer';
  const plant = plants(day);
  const snow = roof && day.season === 'winter' ? new Snow(w, day.white ?? 0, roof) : null;
  const boxes = w.boxes.map((b, i): Box => {
    if (b.hide) return b;
    let q = b;
    if (changed && !b.glow) {
      const c = plant(b, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
      if (c !== b.c) {
        q = { ...b, c };
        shed(litter, day, b, c);
      }
    }
    const lit = litAs(w, b, i, windows);
    if (lit) q = { ...b, c: lit, glow: true };
    if (snow) q = snow.settle(b, q, i);
    return blown(q, day);
  });
  const heaped = snow?.heaped ?? [];
  for (const b of heaped) boxes.push(b);
  if (roof) {
    const eaves = heaped.filter(q => !q.breeze);
    for (const b of trim(w, day, eaves, roof)) boxes.push(b);
  }
  return boxes;
}
/** What a tree that has turned the colour `c` drops round its foot: its leaves in autumn, and in spring white petals. */
function shed(litter: Litter, { season }: Day, b: Box, c: string) {
  if (!LEAVES.has(b.c) || EVER.has(b.c) || b.x1 - b.x0 <= 1.2) return;
  if (season === 'autumn') litter.strew(b, c, 1.6);
  else if (season === 'spring' && isPetal(c)) litter.strew(b, c, 0.9);
}
/** Blossom has much more blue in it than any leaf. */
const isPetal = (c: string) => rgb(c)[2] > 0.75;
/** `q` with what it lets go on the wind as the season has it: nothing from bare trees, and petals from those in bloom. */
function blown(q: Box, { season }: Day): Box {
  const { emit } = q;
  const bare = season === 'winter' && (emit === 'leaves' || emit === 'petals' || emit === 'blossom');
  if (bare || (season === 'autumn' && emit === 'petals')) {
    const { emit: _, ...rest } = q;
    return rest;
  }
  return season === 'spring' && emit === 'leaves' && isPetal(q.c) ? { ...q, emit: 'petals' } : q;
}

/** The way to the sun, or the moon. */
function sunOf({ sun: { from, up } }: Day): World['sun'] {
  const a = (from * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}
const paletteOf = (w: World, { look, sky, sun, sea }: Day): World['palette'] => ({
  ...w.palette,
  sky: look.high,
  fog: look.air,
  sun: sun.c,
  hemiSky: sky.up,
  hemiGround: sky.down,
  azimuth: sun.from,
  elevation: sun.up,
  deep: sea[0],
  shallow: sea[1],
  disc: sun.size ?? w.palette.disc,
});
/** What lies beyond the shore, in the same season. */
function backdropOf(w: World, { season, white = 0 }: Day, tint: Heavens['tint']): World['backdrop'] {
  const { land } = w.backdrop;
  if (!land || !tint) return w.backdrop;
  const winter = season === 'winter';
  const grass = (c: string) => (winter && white > 0.5 ? shaded('#e6edf6', c, 0.5, 0.1) : tint(c));
  return {
    ...w.backdrop,
    land: {
      ...land,
      grass: land.grass.map(grass) as typeof land.grass,
      ...(land.floor ? { floor: tint(land.floor) } : {}),
      ...(winter
        ? {
            shore: blend(land.shore, SNOW, 0.75 * white),
            rock: blend(land.rock, SNOW, 0.5 * white),
            rock2: blend(land.rock2, SNOW, 0.35 * white),
          }
        : {}),
      wild: season === 'autumn' && land.wild === 'leafy' ? 'autumn' : land.wild,
    },
  };
}
