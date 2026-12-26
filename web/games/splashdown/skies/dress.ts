// The island as it looks on its day: what grows, what lies on the ground and the roofs, which windows are lit and where
// the sun stands.
// Everything that can be touched stays exactly where it is. Boxes keep their places and only change colour, so the
// world the browser draws still plays as the server's does.
import { hash } from '../../../engine/kit.ts';
import { LEAVES } from '../../../engine/lamps.ts';
import { lumps } from '../../../engine/undergrowth.ts';
import type { Heavens } from '../../../engine/heavens.ts';
import type { Box, World } from '../../../engine/world.ts';
import type { Day } from './days.ts';
import { trim } from './trim.ts';

type Rgb = readonly [number, number, number];
const parsed = new Map<string, Rgb>();
/** Red, green and blue as painted, 0 to 1. */
const rgb = (c: string): Rgb => {
  let v = parsed.get(c);
  if (!v) {
    const n = parseInt(c.length === 4 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1), 16);
    parsed.set(c, (v = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]));
  }
  return v;
};
const hex = (r: number, g: number, b: number) =>
  '#' +
  [r, g, b]
    .map(v =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const blend = (a: string, b: string, t: number) => {
  const p = rgb(a);
  const q = rgb(b);
  return hex(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
};
const tone = (c: string) => {
  const [r, g, b] = rgb(c);
  return 0.35 * r + 0.5 * g + 0.15 * b;
};
/**
 * `to`, as much lighter or darker as `c` was than `middle`. So a tree keeps its light crown and its dark foot, and a
 * check its two shades.
 */
const shaded = (to: string, c: string, middle: number, most = 0.3) => {
  const k = 1 + Math.min(most, Math.max(-most, (tone(c) - middle) / middle)) * 0.85;
  const [r, g, b] = rgb(to);
  return hex(r * k, g * k, b * k);
};
function hue(c: string) {
  const [r, g, b] = rgb(c);
  const hi = Math.max(r, g, b);
  const d = hi - Math.min(r, g, b);
  return {
    h: d ? 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0,
    s: hi ? d / hi : 0,
  };
}

/** Firs, pines, cypresses, palms and the like, which are green all year. */
const EVER = new Set([
  '#2a5f45',
  '#2f6b46',
  '#387a4c',
  '#43875a',
  '#42855a',
  '#195f50',
  '#206a4a',
  '#287951',
  '#308759',
  '#549c56',
  '#477a45',
  '#2d5638',
  '#35633f',
  '#3d6b3e',
  '#328154',
  '#6aaa48',
  '#6aa056',
  '#2a5035',
  '#8db85e',
  '#21915c',
  '#59ba48',
  '#308b47',
  '#80c742',
  '#9fb08a',
  '#b4c49c',
  '#8a9c78',
]);
const BIRCH = new Set(['#97cc58', '#b4de72', '#7fb84a', '#b5cc5a', '#c9d86a', '#dbe37c']);
const LARCH = new Set([
  '#93c050',
  '#a3cb5a',
  '#b2d465',
  '#c0dc72',
  '#cfe582',
  '#acce68',
  '#b7d66f',
  '#c2dc77',
  '#cbe280',
  '#d6e88b',
]);
const MAPLE = new Set(['#55a14c', '#74bb58', '#3f8a45', '#d3472f', '#b5342a', '#e9683f', '#e5822c', '#cf6420']);
/** Ivy, moss and clipped hedges, which grow on what is hard and don't stir. */
const IVY = new Set(['#6aa84a', '#4f8f3c', '#3f7a3a', '#7fb552', '#4f8f3f', '#5fa24a', '#3f7d3a']);
const MOSS = new Set(['#6f9a45', '#5f8a3f', '#7fae4e', '#6f9a4f', '#659136', '#7cc267', '#5fa84a']);
const HEDGE = new Set(['#5aa953', '#5fb158', '#65bc45', '#36965a', '#378544', '#3c7a3e']);
const CHERRY = new Set(['#f6b3c6', '#f9c8d6', '#fde4ec', '#ee93b0']);
/** Cloth that stirs in the wind as leaves do. */
const CLOTH = new Set([
  '#3fa7a0',
  '#7fb069',
  '#e4572e',
  '#e44236',
  '#3f63d8',
  '#fbf6ea',
  '#e6a13e',
  '#a4d4ee',
  '#28263e',
  '#604671',
  '#905292',
  '#c9a23f',
  '#fff06b',
  '#e9fbff',
  '#e8f8ff',
  '#9a7ed6',
  '#f4fdff',
]);

/** Autumn from its reddest to its greenest. */
const TURNED = [
  '#a82a26',
  '#c23a26',
  '#d9512a',
  '#e56d2b',
  '#ee8a30',
  '#f3a437',
  '#f3bb42',
  '#eccb4e',
  '#cdbf4c',
  '#a9b04a',
];
const ramp = (l: readonly string[], t: number) => {
  const x = Math.min(0.9999, Math.max(0, t)) * (l.length - 1);
  const i = Math.floor(x);
  return blend(l[i], l[i + 1], x - i);
};
/**
 * Colours made up here for leaves have the finish of leaves: a glow from behind and a soft edge. In steps, as each is
 * kept for good.
 */
const leaf = (c: string) => {
  const [r, g, b] = rgb(c);
  const s = (v: number) => Math.round(v * 24) / 24;
  const q = hex(s(r), s(g), s(b));
  LEAVES.add(q);
  return q;
};

const NEW = ['#8fd350', '#a6e066', '#7cc64a'];
const BLOOM = ['#f7a8c4', '#fbc4d6', '#ffdde8', '#fff0f4'];
const WHITE = ['#fff6f6', '#ffffff', '#f6ece8'];
const SNOW = '#f3f7fd';
const TWIGS = '#a08a86';
const RIME = '#cfdbe6';

/**
 * What grows on each kind of ground in each season, by its habitat in undergrowth.ts: the colour the ground takes, and
 * what grows there then. A kind left out keeps its own.
 */
type Grounds = Readonly<Record<string, readonly [colour: string, grows: string]>>;
const GROUNDS: Record<string, Grounds> = {
  spring: {
    meadow: ['#93d957', 'bloom'],
    lush: ['#78c84e', 'bloom'],
    woods: ['#74b24c', 'lush'],
    heath: ['#a3c468', 'heath'],
  },
  summer: {},
  parched: {
    meadow: ['#d9c26a', 'dry'],
    lush: ['#b4bb5c', 'dry'],
    woods: ['#98a050', 'woods'],
    heath: ['#c9ac62', 'heath'],
    dune: ['#dccb86', 'dune'],
    dry: ['#e0c474', 'dry'],
    pads: ['#b4a878', 'pads'],
  },
  autumn: {
    meadow: ['#c2b250', 'fallen'],
    lush: ['#aaa648', 'fallen'],
    woods: ['#a5713a', 'fallen'],
    needles: ['#8d6440', 'needles'],
    heath: ['#a3744e', 'heath'],
    dune: ['#cdb870', 'dune'],
    dry: ['#cba65a', 'dry'],
  },
  winter: {
    meadow: ['#a9a274', 'frost'],
    lush: ['#969a6a', 'frost'],
    woods: ['#8d7a5e', 'frost'],
    needles: ['#80664c', 'needles'],
    heath: ['#97846c', 'frost'],
    dune: ['#c6bc94', 'frost'],
    dry: ['#bcab78', 'frost'],
    sand: ['#e2d6b8', 'sand'],
    path: ['#b8a384', 'path'],
    pads: ['#a09c84', 'pads'],
    lawn: ['#a3ab72', 'lawn'],
  },
};
/** How bright each kind of ground is as the level paints it, which its lighter and darker metres are measured from. */
const MIDDLE: Readonly<Record<string, number>> = {
  meadow: 0.68,
  lush: 0.59,
  woods: 0.52,
  needles: 0.46,
  heath: 0.61,
  dune: 0.7,
  dry: 0.7,
  sand: 0.87,
  path: 0.66,
  pads: 0.62,
};
/** How readily snow settles on each. */
const SETTLES: Readonly<Record<string, number>> = {
  sand: 0.62,
  path: 0.5,
  desert: 0.72,
  stones: 0.8,
  pads: 0.75,
  needles: 0.7,
  woods: 0.95,
};

/** The highest thing over each metre of ground, leaves aside. */
export function roofs(w: World) {
  const top = Float32Array.from(w.terrain.h);
  for (const b of w.boxes) {
    if (b.hide || b.axle || b.breeze || b.x1 - b.x0 < 0.6 || b.z1 - b.z0 < 0.6 || LEAVES.has(b.c)) continue;
    const x0 = Math.max(0, Math.round(b.x0) + w.w / 2);
    const x1 = Math.min(w.w, Math.round(b.x1) + w.w / 2);
    const z0 = Math.max(0, Math.round(b.z0) + w.d / 2);
    const z1 = Math.min(w.d, Math.round(b.z1) + w.d / 2);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const i = z * w.w + x;
        if (b.y1 > top[i]) top[i] = b.y1;
      }
    }
  }
  return top;
}
/** Glass: a thin upright sheet of pale or dark blue. */
function glass(b: Box) {
  const x = b.x1 - b.x0;
  const y = b.y1 - b.y0;
  const z = b.z1 - b.z0;
  if (b.glow || b.axle || Math.min(x, z) > 0.16 || Math.max(x, z) < 0.25 || Math.max(x, z) > 2.4 || y < 0.45 || y > 2.8)
    return false;
  const { h, s } = hue(b.c);
  return h > 184 && h < 222 && s > 0.1 && s < 0.62;
}

/** Colours that depend on no place: undergrowth, and all there is beyond the shore. */
function tintOf(day: Day): Heavens['tint'] {
  const known = new Map<string, string>();
  const { season, white = 0, parched } = day;
  if (season === 'summer' && !parched) return undefined;
  const work = (c: string) => {
    const { h, s } = hue(c);
    const plant = h > 52 && h < 165 && s > 0.2;
    if (season === 'winter')
      return plant
        ? EVER.has(c)
          ? blend(c, '#dfe9f2', 0.25 * white)
          : shaded(blend('#b0a27c', RIME, 0.45 * white), c, 0.5)
        : s > 0.45
          ? blend(c, RIME, 0.6)
          : c;
    if (!plant || EVER.has(c)) return c;
    if (parched) return shaded('#cdb45c', c, 0.55);
    return season === 'spring' ? shaded('#7fcb48', c, 0.5) : shaded('#c69a44', c, 0.55);
  };
  return c => {
    let t = known.get(c);
    if (t === undefined) known.set(c, (t = work(c)));
    return t;
  };
}

/** What a day makes of what grows, by where it stands. */
function plants(day: Day) {
  const { season, white = 0, parched } = day;
  /** Which way a tree has gone, 0 to 1: the same all over one, and much the same in the ones next to it. */
  const goes = (x: number, z: number) => 0.62 * lumps(x, z, 21, 401) + 0.38 * lumps(x, z, 9, 402);
  return (b: Box, x: number, z: number): string => {
    const c = b.c;
    const tree = LEAVES.has(c);
    if (EVER.has(c))
      return season === 'winter' ? (tree ? leaf(blend(c, '#24463f', 0.35)) : blend(c, RIME, 0.3 * white)) : c;
    if (season === 'autumn') {
      if (LARCH.has(c)) return leaf(shaded('#eeb93e', c, 0.75));
      if (tree) {
        const t = goes(x, z);
        const at = BIRCH.has(c) ? 0.58 + 0.3 * t : MAPLE.has(c) ? 0.02 + 0.6 * t : 0.1 + 0.95 * t;
        return leaf(shaded(ramp(TURNED, at), c, BIRCH.has(c) ? 0.72 : 0.5));
      }
      if (IVY.has(c)) return shaded(ramp(TURNED, 0.75 * goes(x, z)), c, 0.48);
      if (MOSS.has(c)) return blend(c, '#8a7a3c', 0.5);
    }
    if (season === 'spring') {
      if (CHERRY.has(c)) return c;
      if (tree) {
        const t = goes(x, z);
        if (MAPLE.has(c) && t > 0.56) return leaf(shaded(WHITE[1], c, 0.56, 0.12));
        if (!MAPLE.has(c) && !BIRCH.has(c) && !LARCH.has(c) && t > 0.36)
          return leaf(shaded(ramp(BLOOM, (t - 0.36) * 1.9), c, 0.52, 0.14));
        return leaf(shaded(NEW[Math.floor(t * 9) % 3], c, BIRCH.has(c) || LARCH.has(c) ? 0.74 : 0.5));
      }
    }
    if (season === 'winter') {
      if (tree)
        return leaf(
          shaded(
            blend(TWIGS, RIME, 0.42 * white + 0.25 * goes(x, z)),
            c,
            BIRCH.has(c) || LARCH.has(c) ? 0.74 : 0.5,
            0.2,
          ),
        );
      if (CHERRY.has(c)) return blend(RIME, SNOW, goes(x, z));
      if (IVY.has(c) || HEDGE.has(c)) return blend(c, '#4c5f50', 0.5);
      if (MOSS.has(c)) return blend(c, '#7c8078', 0.6);
    }
    if (parched && tree) return leaf(blend(c, '#a8a848', 0.3));
    if (!b.breeze || b.glow || CLOTH.has(c)) return c;
    const { h, s } = hue(c);
    const green = h > 58 && h < 165 && s > 0.2;
    if (season === 'winter')
      return green ? shaded(blend('#a8976c', RIME, 0.55 * white), c, 0.55) : s > 0.4 ? blend(c, RIME, 0.62) : c;
    if (!green) return c;
    if (season === 'autumn') return shaded(ramp(['#a5502a', '#bf7432', '#c99a40', '#b3a548'], goes(x, z)), c, 0.55);
    if (parched) return shaded('#c9ab58', c, 0.55);
    return season === 'spring' ? shaded('#82cc4c', c, 0.55) : c;
  };
}

/** The island as it is on `day`. `w` is left as it was. */
/** Whether it is in a cave, whose walls are sheets as thin and as blue as any window. */
function inCave({ terrain: { w, d, h, lie } }: World, b: Box) {
  const c = Math.floor((b.z0 + b.z1) / 2 + d / 2) * w + Math.floor((b.x0 + b.x1) / 2 + w / 2);
  return !!lie && lie[c] - h[c] > 1 && b.y1 < lie[c] + 0.6;
}
export function dress(w: World, day: Day): World {
  const { season, white = 0 } = day;
  const winter = season === 'winter';
  const night = day.hour === 'night';
  const plant = plants(day);
  const changed = season !== 'summer' || !!day.parched;
  const W = w.w;
  const D = w.d;
  const roof = winter || season === 'autumn' ? roofs(w) : null;
  const lit = day.windows ?? 0;
  const dark = night || day.hour === 'dusk' ? (roof ?? roofs(w)) : null;
  /** What has come down from the trees over each metre, or 0: one more than its place in `fell`. */
  const under = new Uint16Array(W * D);
  const fell: string[] = [];
  const fellAt = new Map<string, number>();
  const strew = (b: Box, c: string, wide: number) => {
    let n = fellAt.get(c);
    if (!n) {
      fell.push(c);
      fellAt.set(c, (n = fell.length));
    }
    for (let z = Math.max(0, Math.floor(b.z0 - wide + D / 2)); z < Math.min(D, b.z1 + wide + D / 2); z++) {
      for (let x = Math.max(0, Math.floor(b.x0 - wide + W / 2)); x < Math.min(W, b.x1 + wide + W / 2); x++) {
        const i = z * W + x;
        if (b.y0 - w.terrain.h[i] < 9 && b.y0 > w.terrain.h[i] && hash(x, z, 411) < 0.72) under[i] = n;
      }
    }
  };
  /**
   * What snow lies thick on: it hangs over the edges, where it shows from below. It comes after all the rest, so that
   * every box keeps its number.
   */
  const heaped: Box[] = [];
  const boxes = w.boxes.map((b, i): Box => {
    let q = b;
    if (b.hide) return b;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    if (changed && !b.glow) {
      const c = plant(b, x, z);
      if (c !== b.c) {
        q = { ...b, c };
        if (
          LEAVES.has(b.c) &&
          !EVER.has(b.c) &&
          b.x1 - b.x0 > 1.2 &&
          (season === 'autumn' || (season === 'spring' && rgb(c)[2] > 0.75))
        )
          strew(b, c, season === 'autumn' ? 1.6 : 0.9);
      }
    }
    // The same windows are lit in every match on this day, a house at a time more than one by one.
    if (
      lit &&
      glass(b) &&
      !inCave(w, b) &&
      0.45 * hash(Math.floor(x / 7), Math.floor(z / 7), 421) + 0.55 * hash(i, 7, 422) < lit
    )
      q = { ...b, c: hash(i, 3, 423) < 0.75 ? '#ffcf73' : '#ffb95a', glow: true };
    if (winter && roof && !b.glow && !b.axle && !q.top) {
      const wide = b.x1 - b.x0;
      const deep = b.z1 - b.z0;
      const tree = !!b.breeze;
      const open = (x: number, z: number) =>
        b.y1 >=
        roof[
          Math.min(D - 1, Math.max(0, Math.floor(z + D / 2))) * W + Math.min(W - 1, Math.max(0, Math.floor(x + W / 2)))
        ] -
          0.12;
      // A tier of leaves under a smaller one has its middle covered, and still catches snow all round.
      const shoulder = () =>
        tree &&
        wide > 2 &&
        deep > 2 &&
        +open(b.x0 + 0.4, z) + +open(b.x1 - 0.4, z) + +open(x, b.z0 + 0.4) + +open(x, b.z1 - 0.4) > 1;
      // In a thin snowfall only what is high up or well out in the open is white.
      if (
        Math.min(wide, deep) > 0.07 &&
        b.y1 > 0.35 &&
        hash(i, 5, 424) < 0.35 + 0.75 * white &&
        (open(x, z) || shoulder())
      ) {
        q = { ...q, top: hash(Math.floor(x / 5), Math.floor(z / 5), 425) < 0.5 ? SNOW : '#e9f0f9' };
        // Only on treetops and roofs that nobody can stand on, so it hides no paint.
        if (b.off && !b.rx && !b.ry && !b.rz && Math.min(wide, deep) > (tree ? 0.7 : 1.2)) {
          const out = tree ? 0.13 : 0.07;
          const thick = (tree ? 0.12 : 0.1) + 0.1 * white;
          const sway = typeof b.breeze === 'object' ? b.breeze[1] : b.breeze;
          heaped.push({
            x0: b.x0 - out,
            x1: b.x1 + out,
            z0: b.z0 - out,
            z1: b.z1 + out,
            y0: b.y1 - 0.05,
            y1: b.y1 + thick,
            c: q.top!,
            deco: true,
            ...(sway ? { breeze: sway } : {}),
          });
        }
      }
    }
    if (
      (winter && (b.emit === 'leaves' || b.emit === 'petals' || b.emit === 'blossom')) ||
      (season === 'autumn' && b.emit === 'petals')
    ) {
      q = { ...q };
      delete q.emit;
    } else if (season === 'spring' && b.emit === 'leaves' && rgb(q.c)[2] > 0.75) q = { ...q, emit: 'petals' };
    return q;
  });
  for (const b of heaped) boxes.push(b);
  if (roof) {
    for (const b of trim(
      w,
      day,
      heaped.filter(q => !q.breeze),
      roof,
    ))
      boxes.push(b);
  }
  const terrain = changed || rainy(day) ? grounds(w, day, under, fell, roof) : null;
  const tint = tintOf(day);
  const land = w.backdrop.land;
  const { from, up, c, size } = day.sun;
  const a = (from * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  return {
    ...w,
    boxes,
    ...(terrain ? { terrain: terrain.terrain, undergrowth: terrain.undergrowth } : {}),
    // Lanterns hang unlit in broad daylight. After dark rooms are bright enough, ceilings too, for their windows to
    // show from the street.
    lamps: !dark
      ? w.lamps.filter(l => !l.night)
      : w.lamps.map(l => {
          const under =
            dark[
              Math.min(D - 1, Math.max(0, Math.floor(l.z + D / 2))) * W +
                Math.min(W - 1, Math.max(0, Math.floor(l.x + W / 2)))
            ] >
            l.y + 0.2;
          return under ? { ...l, y: l.y - 0.5, i: l.i * 5.5 } : { ...l, i: l.i * 1.45 };
        }),
    sun: [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)],
    palette: {
      ...w.palette,
      sky: day.look.high,
      fog: day.look.air,
      sun: c,
      hemiSky: day.sky.up,
      hemiGround: day.sky.down,
      azimuth: from,
      elevation: up,
      deep: day.sea[0],
      shallow: day.sea[1],
      disc: size ?? w.palette.disc,
    },
    backdrop:
      land && tint
        ? {
            ...w.backdrop,
            land: {
              ...land,
              grass: land.grass.map(g =>
                winter && white > 0.5 ? shaded('#e6edf6', g, 0.5, 0.1) : tint(g),
              ) as typeof land.grass,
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
          }
        : w.backdrop,
    heavens: {
      light: [day.sky.k, day.sun.k],
      ...(night ? { moon: true } : {}),
      ...(day.polar ? { polar: true } : {}),
      banks: day.banks ?? 28,
      ...(tint ? { tint } : {}),
    },
  };
}

/** The ground in its season's colours. What the level says grows where still does, on ground of another colour. */
function grounds(w: World, day: Day, under: Uint16Array, fell: readonly string[], roof: Float32Array | null) {
  const { terrain, w: W } = w;
  const { season, white = 0, parched } = day;
  const kinds = GROUNDS[parched ? 'parched' : season];
  const undergrowth: Record<string, string> = { ...w.undergrowth };
  const habitat = (c: string) =>
    w.undergrowth?.[c] ?? (w.backdrop.ground.includes(c) ? w.undergrowth?.[''] : undefined);
  const plain = new Map<string, string>();
  const of = (c: string) => {
    let to = plain.get(c);
    if (to === undefined) {
      const kind = habitat(c);
      const g = kind && kinds[kind];
      to = g ? shaded(g[0], c, MIDDLE[kind] ?? 0.6, 0.16) : c;
      plain.set(c, to);
      if (g) undergrowth[to] = g[1];
    }
    return to;
  };
  const wet = (i: number) => terrain.h[i] < 0.35;
  const puddle = blend(day.look.air, day.look.high, 0.35);
  const soaked = new Map<string, string>();
  /** Darker, and with puddles where the ground is hard. */
  const damp = (c: string, i: number) => {
    const x = i % W;
    const z = (i / W) | 0;
    const y = terrain.h[i];
    const kind = undergrowth[c] ?? habitat(c);
    if (y < 0.3) return c;
    if (
      (!kind || kind === 'path' || kind === 'stones' || kind === 'pads') &&
      terrain.h[i - 1] === y &&
      terrain.h[i + 1] === y &&
      lumps(x, z, 5, 441) + 0.25 * lumps(x, z, 1.7, 442) > 0.86
    )
      return blend(c, puddle, 0.5);
    let to = soaked.get(c);
    if (to === undefined) {
      soaked.set(c, (to = blend(c, '#2a323c', 0.17)));
      if (kind) undergrowth[to] = kind;
    }
    return to;
  };
  const dried = terrain.cap.map((c, i) => {
    const x = i % W;
    const z = (i / W) | 0;
    const y = terrain.h[i];
    const kind = habitat(c);
    if (y < -0.3) return c;
    if (season === 'winter') {
      if (!kind && y < 0.5) return c;
      const settles = (SETTLES[kind ?? 'path'] ?? 1) * white;
      const drift = 0.55 * lumps(x, z, 11, 431) + 0.25 * lumps(x, z, 3.5, 432) + 0.2 * hash(x, z, 433);
      const covered = !!roof && roof[i] > y + 1.8;
      if (wet(i) || covered || drift > settles * 1.12 + (white === 1 ? 0.06 : -0.06)) return of(c);
      // Trodden flat where visitors set up, with no lumps to come up through their floors.
      if (kind === 'lawn') return hash(x, z, 435) < 0.5 ? '#e4ecf5' : '#eaf0f8';
      const to = lumps(x, z, 6, 434) > 0.5 ? SNOW : hash(x, z, 435) < 0.5 ? '#e8eff8' : '#edf3fb';
      undergrowth[to] = 'snow';
      return to;
    }
    if (under[i] && kind && kind !== 'pads' && kind !== 'stones' && kind !== 'lawn') {
      const to = shaded(fell[under[i] - 1], hash(x, z, 436) < 0.5 ? '#808080' : '#909090', 0.55, 0.12);
      undergrowth[to] = season === 'autumn' ? 'fallen' : 'bloom';
      return to;
    }
    return of(c);
  });
  const cap = rainy(day) ? dried.map(damp) : dried;
  const side = terrain.turf && winterTurf(season, white, parched);
  const turfs = new Map<string, string>([['', '']]);
  const turf = side
    ? terrain.turf!.map(c => {
        let t = turfs.get(c);
        if (t === undefined) turfs.set(c, (t = blend(c, side, 0.8)));
        return t;
      })
    : terrain.turf;
  return { terrain: { ...terrain, cap, ...(turf ? { turf } : {}) }, undergrowth };
}
/** It has been raining since before they came. */
const rainy = (day: Day) => (day.look.rain ?? 0) >= 0.5;
const winterTurf = (season: Day['season'], white: number, parched?: boolean) =>
  season === 'winter'
    ? blend('#8c8468', '#dfe7f0', white)
    : season === 'autumn'
      ? '#a88a44'
      : parched
        ? '#bfa858'
        : season === 'spring'
          ? '#76b84c'
          : undefined;
