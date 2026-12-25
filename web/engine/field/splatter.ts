// Where a shot leaves paint, and what colour and how wet it is.
import { lightAt, decoNear, rgb } from '../bake.ts';
import { still } from '../../kit/canvas/motion.ts';
import { type Country, countryOf } from '../land.ts';
import { DRY, type Paintwork, SETTLED, WET_FOR } from '../paintwork.ts';
import { seedOf, splash, vary } from '../splat.ts';
import type { Box, World } from '../world.ts';

/** One shot that hit something: where, and which way that faces. */
export type Hit = {
  seed: number;
  at: readonly number[];
  n: readonly number[];
  colour: string;
  /** Just now, and not before a joiner came. */
  fresh: boolean;
  /** How wide it is if it is only a fleck, in metres, or 0. */
  fleck: number;
};

export class Splatter {
  private deco: (x: number, z: number) => Box[] = () => [];
  /** The land beyond the fence. */
  private country: Country | null = null;
  private readonly light = new Float32Array(4);
  private readonly paint: Paintwork;
  /** Leaves wet patches that dry, in place of paint. */
  private readonly watery: boolean;

  constructor(paint: Paintwork, watery: boolean) {
    this.paint = paint;
    this.watery = watery;
  }

  setWorld(w: World) {
    this.deco = decoNear(w);
    this.country = countryOf(w);
  }

  /** The same world with other things standing in it. */
  adapt(w: World) {
    this.deco = decoNear(w);
  }

  clear() {
    this.country = null;
  }

  /** Leaves paint on solid surfaces. Returns the waterline instead where there should be spray. */
  hit(w: World, { seed, at, n, colour, fresh, fleck }: Hit) {
    const [x, y, z] = at;
    // The server treats everything beyond the fence as level ground. Here it can be open sea.
    const land = this.country;
    if (land && land.out(x, z) > 0) {
      const top = land.block(Math.floor(x) + 0.5, Math.floor(z) + 0.5, 1);
      if (top < land.ground.water) return land.ground.water;
      if (top) return;
    }
    const { tiles, drips, water } = splash(w, this.deco, seed, at, n, fleck);
    if (!tiles.length) return water;
    lightAt(w, x + n[0] * 0.1, y + n[1] * 0.1, z + n[2] * 0.1, this.light);
    // Flecks all share seed 0, so tell them apart by where they land.
    const own = fleck ? Math.round(x * 100) * 7919 + Math.round(y * 100) * 104729 + Math.round(z * 100) : seedOf(seed);
    this.paint.add(tiles, at, n, seed, drips, fleck, vary(rgb(colour), own), this.light, this.born(seed, fresh));
  }

  /** When it landed by the paint's clock. What was there before a joiner came is well on its way to dry. */
  private born(seed: number, fresh: boolean) {
    const now = this.paint.elapsed.value;
    const settled = still();
    if (!this.watery) return fresh && !settled ? now : -DRY;
    if (!fresh) return now - WET_FOR * (0.5 + (seedOf(seed) % 16) / 64);
    return now - (settled ? SETTLED : 0);
  }
}
