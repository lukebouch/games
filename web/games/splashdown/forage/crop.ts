// What grows on the island as a browser has it: which of it is ripe, near by, or gone.
import type { World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { landOf } from '../wildlife/land.ts';
import { Bed } from './bed.ts';
import { SPORES } from './models.ts';
import { grown, type Grown } from './place.ts';
import { PUFFBALL, plantOf, type Id } from './plants.ts';

/** How far off what goes on round the plants themselves is bothered with, in metres, and seconds between two looks. */
const STIRS = 17;
const LOOK = 0.4;
/** How crisp each is to bite, 0 to 1, and what crumbs of it look like. */
export const BITES: Record<Id, readonly [crisp: number, c: string]> = {
  pepper: [0.8, '#f03a1e'],
  lantern: [0.1, '#24a59c'],
  clock: [0.2, '#ffffff'],
  garlic: [0.7, '#7cc255'],
  honey: [0.05, '#ffb52e'],
  grape: [0.5, '#7a5cff'],
  puffball: [0, SPORES],
  bean: [1, '#d98a3a'],
  jack: [0, '#a8642c'],
  ice: [1, '#bfeeff'],
  frogbit: [0.6, '#6fc93f'],
  goosegrass: [0.7, '#5fae44'],
  rosehip: [0.8, '#f0304a'],
  nameless: [0.4, '#ff7ac0'],
};

export class Crop {
  readonly bed: Bed;
  /** Those eaten or gone off, by number. */
  readonly gone = new Set<number>();
  plants: Grown[] = [];
  /** The ripe ones that can be eaten, and the full puffballs. */
  food: Grown[] = [];
  balls: Grown[] = [];
  /** The ripe ones close to the camera, as of the last look. */
  near: Grown[] = [];
  private readonly stage: Stage;
  private sown: number[] | null = null;
  private foraged: number[] | null = null;
  private from: World | null = null;
  private wait = 0;
  constructor(stage: Stage) {
    this.stage = stage;
    this.bed = new Bed(stage.field);
  }
  view(v: View) {
    const w = this.stage.world();
    // The island as it is with the day's visitors on it is another world, though nothing grows elsewhere for it.
    if (w && (this.sown !== v.forage || this.from !== w)) this.sow(w, v.forage);
    if (this.foraged !== v.foraged) this.pick(v.foraged);
  }
  private sow(w: World, sown: number[]) {
    this.sown = sown;
    this.from = w;
    this.plants = grown(landOf(w), sown);
    const ripe = this.plants.filter(g => g.ripe);
    this.food = ripe.filter(g => g.kind !== PUFFBALL);
    this.balls = ripe.filter(g => g.kind === PUFFBALL);
    this.bed.sow(this.plants);
    this.gone.clear();
    this.foraged = null;
    this.near = [];
  }
  /** Those that are gone, with crumbs of whichever have gone since it was last told. */
  private pick(foraged: number[]) {
    const crumbs = this.foraged !== null;
    this.foraged = foraged;
    for (const n of foraged) {
      if (this.gone.has(n)) continue;
      this.gone.add(n);
      this.bed.pick(n);
      const g = crumbs && this.find(n);
      if (g && g.kind !== PUFFBALL)
        this.stage.burst([g.x, g.y + 0.5, g.z], [0, 1, 0], BITES[plantOf(g.kind).id as Id][1], 6, 0.4, false);
    }
  }
  find(n: number) {
    return this.plants.find(g => g.n === n);
  }
  /** Looks again at what is near by, now and then, and says whether it did. */
  look(dt: number) {
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.wait = LOOK;
    const eye = this.stage.field.cam.position;
    this.near = this.plants.filter(
      g => g.ripe && !this.gone.has(g.n) && Math.hypot(g.x - eye.x, g.y - eye.y, g.z - eye.z) < STIRS,
    );
    return true;
  }
}
