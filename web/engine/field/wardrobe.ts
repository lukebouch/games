// The materials the map and the country round it wear: plainer ones on Low, and others in and under the sea.
import type { Color, Material, Mesh, Points } from 'three';
import type { loadDaylight } from '../daylight-file.ts';
import { dayLowMat, dayStaticMat } from '../shading/day.ts';
import { nightLowMat, nightStaticMat } from '../shading/night.ts';
import type { GroundUniforms } from '../shading/surface.ts';
import type { Parts } from './parts.ts';

export type Daylight = Awaited<ReturnType<typeof loadDaylight>>;
type Outfit = { full: Material; low: Material };

/** What a material for part of the map must do. Those for beyond the fence do less. */
type Cut = {
  /** Inside the fence, where there is paint and light off what is near. */
  field: boolean;
  /** Where the sun casts shadows. */
  shadows: boolean;
  ground?: GroundUniforms;
};

export class Wardrobe {
  map?: Outfit;
  ground?: Outfit;
  vistaNear?: Outfit;
  vistaFar?: Outfit;
  /**
   * What is wholly above the sea is drawn as on any map, by materials that know nothing of water. These are their twins
   * that do, for what is in it, and for everything while the eye is under it or near enough to dip in.
   */
  private wetOf = new Map<Material, Material>();
  private dryOf = new Map<Material, Material>();
  /** Whether everything wears the wet ones now, if that is known. */
  private wading?: boolean;
  private readonly night: boolean;
  private readonly highLights: boolean;
  private readonly sky: Color;
  private readonly sea?: number;

  /**
   * `highLights` is whether light shows reach high over the field, `sky` the colour of the top of the sky, and `sea`
   * how high that is, on a map with one.
   */
  constructor(o: { night?: boolean; highLights?: boolean; sky: Color; sea?: number }) {
    this.night = !!o.night;
    this.highLights = !!o.highLights;
    this.sky = o.sky;
    this.sea = o.sea;
  }

  /** There is a sea to know of. */
  get deep() {
    return this.sea !== undefined;
  }

  /** What a part of the map wears on High and Medium. */
  full({ field, shadows, ground }: Cut) {
    return this.twofold(sea =>
      this.night
        ? nightStaticMat({ highLights: field && !ground && this.highLights, shadows, field, ground, sea })
        : dayStaticMat({ bounce: field, shadows, field, ground, sea }),
    );
  }

  low({ field, shadows, ground }: Cut) {
    return this.twofold(sea =>
      this.night
        ? nightLowMat({ highLights: field && !ground && this.highLights, ground, sea })
        : dayLowMat({ hasDir: shadows && !ground, ground, sky: this.sky, sea }),
    );
  }

  outfit(cut: Cut): Outfit {
    return { full: this.full(cut), low: this.low(cut) };
  }

  /** Puts the map in the materials of Low, or of what is above it, with the daylight traced for it if there is any. */
  clothe(parts: Parts, low: boolean, traced?: Daylight) {
    const wear = (all: readonly Mesh[], material?: Material) => {
      if (!material) return;
      for (const m of all) {
        m.material = material;
        m.receiveShadow = !low;
      }
    };
    const pick = (outfit?: Outfit) => (low ? outfit?.low : outfit?.full);
    const map = traced?.solid ?? pick(this.map);
    wear(parts.solid, map);
    wear(parts.detailNear, map);
    wear(parts.detailMid, map);
    wear(parts.ground, traced?.floor ?? pick(this.ground));
    wear(parts.vistaNear, pick(this.vistaNear));
    // Shadows never reach these.
    const far = pick(this.vistaFar);
    if (far) for (const m of parts.vistaMid) m.material = far;
  }

  /** A material for dry land, whose twin knows of the sea if there is one. */
  private twofold(make: (sea: boolean) => Material) {
    const dry = make(false);
    if (this.deep) this.pair(dry, make(true));
    return dry;
  }

  pair(dry: Material, wet: Material) {
    this.wetOf.set(dry, wet);
    this.dryOf.set(wet, dry);
  }

  /** Puts every part of the field in the one of the two it needs. Only when that changes. */
  dress(parts: Parts, wading: boolean) {
    const { sea } = this;
    if (sea === undefined || this.wading === wading) return;
    this.wading = wading;
    const wear = (m: Mesh | Points, wet: boolean) => {
      const now = m.material as Material;
      const dry = this.dryOf.get(now) ?? now;
      m.material = wet ? (this.wetOf.get(dry) ?? dry) : dry;
    };
    for (const list of [parts.land, parts.detailNear, parts.detailMid]) {
      for (const m of list) wear(m, wading || m.geometry.boundingBox!.min.y < sea - 0.02);
    }
    for (const list of [parts.vistaNear, parts.vistaMid, parts.vistaFar, parts.vistaTrees, parts.distant]) {
      for (const m of list) wear(m, wading);
    }
  }

  /** They have been given others since. */
  undress() {
    this.wading = undefined;
  }

  /** Whatever `borrow` puts them in, they are back in what they wore after. */
  lend(parts: Parts, sea: Mesh | undefined, borrow: () => void) {
    const worn = [...parts.clothed(), ...(sea ? [sea] : [])].map(m => [m, m.material, m.receiveShadow] as const);
    const { wading } = this;
    this.wading = undefined;
    try {
      borrow();
    } finally {
      for (const [m, material, shaded] of worn) {
        m.material = material;
        m.receiveShadow = shaded;
      }
      this.wading = wading;
    }
  }

  /** All of them, worn or not. */
  *materials() {
    for (const outfit of [this.map, this.ground, this.vistaNear, this.vistaFar]) {
      if (outfit) yield* [outfit.full, outfit.low];
    }
    for (const [dry, wet] of this.wetOf) yield* [dry, wet];
  }
}
