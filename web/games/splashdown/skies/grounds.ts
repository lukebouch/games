// The ground on its day: the season's colours, what has come down from the trees, snow, and the wet of a rainy day.
import { hash } from '../../../engine/kit.ts';
import { lumps } from '../../../engine/undergrowth.ts';
import type { World } from '../../../engine/world.ts';
import { SNOW, blend, shaded } from './colours.ts';
import { guiseOf, type Day, type Guise } from './days.ts';
import type { Litter } from './litter.ts';

/**
 * What grows on each kind of ground in each season, by its habitat in undergrowth.ts: the colour the ground takes, and
 * what grows there then. A kind left out keeps its own.
 */
type Kinds = Readonly<Record<string, readonly [colour: string, grows: string]>>;
const GROUNDS: Record<Guise, Kinds> = {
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

/** Below this, in metres, the ground is under the sea, and up to this it is washed by it. */
const SUNK = -0.3;
const WASHED = 0.35;
/** Hard ground, where leaves are swept up and rain stands in puddles. */
const HARD = new Set(['path', 'stones', 'pads']);
const SWEPT = new Set(['pads', 'stones', 'lawn']);

/** It has been raining since before they came. */
export const isRainy = (day: Day) => (day.look.rain ?? 0) >= 0.5;

/** The colour of what is cut through under the grass, which all but summer change. */
function turfOf(guise: Guise, white: number): string | undefined {
  switch (guise) {
    case 'winter':
      return blend('#8c8468', '#dfe7f0', white);
    case 'autumn':
      return '#a88a44';
    case 'parched':
      return '#bfa858';
    case 'spring':
      return '#76b84c';
    case 'summer':
      return undefined;
  }
}

/**
 * The ground of `w` in its season's colours. What the level says grows where still does, on ground of another colour.
 * `roof` is the highest thing over each metre (roofs), if any snow has to know.
 */
export function groundsOf(
  w: World,
  day: Day,
  litter: Litter,
  roof: Float32Array | null,
): Pick<World, 'terrain' | 'undergrowth'> {
  const { terrain } = w;
  const grounds = new Grounds(w, day, litter, roof);
  const dried = terrain.cap.map((c, i) => grounds.turned(c, i));
  const cap = isRainy(day) ? dried.map((c, i) => grounds.damp(c, i)) : dried;
  const turf = turfed(terrain.turf, turfOf(guiseOf(day), day.white ?? 0));
  return { terrain: { ...terrain, cap, ...(turf ? { turf } : {}) }, undergrowth: grounds.undergrowth };
}
function turfed(turf: World['terrain']['turf'], to: string | undefined): World['terrain']['turf'] {
  if (!turf || !to) return turf;
  const known = new Map<string, string>([['', '']]);
  return turf.map(c => {
    let t = known.get(c);
    if (t === undefined) known.set(c, (t = blend(c, to, 0.8)));
    return t;
  });
}

class Grounds {
  /** What grows on ground of each colour, with those made up here. */
  readonly undergrowth: Record<string, string>;
  private readonly w: World;
  private readonly season: Day['season'];
  private readonly white: number;
  private readonly kinds: Kinds;
  private readonly litter: Litter;
  private readonly roof: Float32Array | null;
  private readonly puddle: string;
  /** What each colour of the level's has become, dry and wet. */
  private readonly plain = new Map<string, string>();
  private readonly soaked = new Map<string, string>();

  constructor(w: World, day: Day, litter: Litter, roof: Float32Array | null) {
    this.w = w;
    this.season = day.season;
    this.white = day.white ?? 0;
    this.kinds = GROUNDS[guiseOf(day)];
    this.litter = litter;
    this.roof = roof;
    this.puddle = blend(day.look.air, day.look.high, 0.35);
    this.undergrowth = { ...w.undergrowth };
  }

  /** What kind of ground the level paints that colour, if any grows anything. */
  private habitat(c: string): string | undefined {
    const { undergrowth, backdrop } = this.w;
    return undergrowth?.[c] ?? (backdrop.ground.includes(c) ? undergrowth?.[''] : undefined);
  }

  /** The metre `i`, which the level paints `c`, on this day. */
  turned(c: string, i: number): string {
    const y = this.w.terrain.h[i];
    if (y < SUNK) return c;
    const kind = this.habitat(c);
    if (this.season === 'winter') return !kind && y < 0.5 ? c : this.snowed(c, i, kind);
    const fallen = this.litter.on(i);
    return fallen && kind && !SWEPT.has(kind) ? this.strewn(fallen, i) : this.inSeason(c);
  }
  private inSeason(c: string): string {
    let to = this.plain.get(c);
    if (to === undefined) {
      const kind = this.habitat(c);
      const g = kind && this.kinds[kind];
      to = g ? shaded(g[0], c, MIDDLE[kind] ?? 0.6, 0.16) : c;
      this.plain.set(c, to);
      if (g) this.undergrowth[to] = g[1];
    }
    return to;
  }
  /** White, unless something keeps the snow off or it lies too thinly there. */
  private snowed(c: string, i: number, kind: string | undefined): string {
    const { white, roof } = this;
    const W = this.w.w;
    const x = i % W;
    const z = (i / W) | 0;
    const y = this.w.terrain.h[i];
    const settles = (SETTLES[kind ?? 'path'] ?? 1) * white;
    const drift = 0.55 * lumps(x, z, 11, 431) + 0.25 * lumps(x, z, 3.5, 432) + 0.2 * hash(x, z, 433);
    const covered = !!roof && roof[i] > y + 1.8;
    if (y < WASHED || covered || drift > settles * 1.12 + (white === 1 ? 0.06 : -0.06)) return this.inSeason(c);
    const fleck = hash(x, z, 435) < 0.5;
    // Trodden flat where visitors set up, with no lumps to come up through their floors.
    if (kind === 'lawn') return fleck ? '#e4ecf5' : '#eaf0f8';
    const dull = fleck ? '#e8eff8' : '#edf3fb';
    const to = lumps(x, z, 6, 434) > 0.5 ? SNOW : dull;
    this.undergrowth[to] = 'snow';
    return to;
  }
  /** Under a tree that has shed leaves or petals of the colour `fallen`. */
  private strewn(fallen: string, i: number): string {
    const W = this.w.w;
    const grey = hash(i % W, (i / W) | 0, 436) < 0.5 ? '#808080' : '#909090';
    const to = shaded(fallen, grey, 0.55, 0.12);
    this.undergrowth[to] = this.season === 'autumn' ? 'fallen' : 'bloom';
    return to;
  }

  /** `c` after hours of rain: darker, and with puddles where the ground is hard. */
  damp(c: string, i: number): string {
    const { h } = this.w.terrain;
    if (h[i] < 0.3) return c;
    const kind = this.undergrowth[c] ?? this.habitat(c);
    if ((!kind || HARD.has(kind)) && this.isPuddle(i)) return blend(c, this.puddle, 0.5);
    let to = this.soaked.get(c);
    if (to === undefined) {
      this.soaked.set(c, (to = blend(c, '#2a323c', 0.17)));
      if (kind) this.undergrowth[to] = kind;
    }
    return to;
  }
  private isPuddle(i: number): boolean {
    const { w: W, terrain } = this.w;
    const { h } = terrain;
    if (h[i - 1] !== h[i] || h[i + 1] !== h[i]) return false;
    const x = i % W;
    const z = (i / W) | 0;
    return lumps(x, z, 5, 441) + 0.25 * lumps(x, z, 1.7, 442) > 0.86;
  }
}
