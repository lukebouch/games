// Getting the world of a match ready: ahead of it, while the lobby is up, and for the match itself.
import { build } from './island.ts';
import { World } from './scene.ts';

/** How much of the way the island is, from 0 to 1. The rest is what it is drawn with. */
const BUILT = 0.4;
/** How many milliseconds of it are done at a time in the lobby. */
const TINY = 6;

/** A world being got ready, which can be left partway and gone back to. */
export class Readying {
  readonly world: World;
  /** How far it has got, from 0 to 1. */
  at = 0;
  private done = false;
  private readonly work: Generator<number | null, void>;
  /** Throws if there is no WebGL to draw with. */
  constructor() {
    const canvas = document.createElement('canvas');
    canvas.tabIndex = -1;
    canvas.setAttribute('aria-label', 'Planes over an island');
    this.world = new World(canvas);
    this.work = steps(this.world);
  }
  /** Goes on for a good `ms` milliseconds, or until there is something to wait for. True once it is done. */
  run(ms: number) {
    for (const from = performance.now(); !this.done && performance.now() - from <= ms;) {
      const step = this.work.next();
      if (step.done) this.done = true;
      else if (step.value === null) break;
      else this.at = step.value;
    }
    return this.done;
  }
}
function* steps(world: World): Generator<number | null, void> {
  const building = build();
  let step = building.next();
  for (; !step.done; step = building.next()) yield step.value * BUILT;
  for (const _ of world.setLand(step.value)) yield BUILT;
  for (const at of world.ready()) yield at === null ? null : BUILT + at * (1 - BUILT);
}

/** The one the lobby has begun, for the match to go on with. */
let spare: Readying | null = null;
/** Hands it over however far it has got, or a new one. Whoever takes it disposes of it. */
export function take() {
  const mine = spare;
  spare = null;
  if (mine && !mine.world.lost) return mine;
  mine?.world.dispose();
  return new Readying();
}
/** Nobody waits for a match here any more. */
export function drop() {
  spare?.world.dispose();
  spare = null;
}
/**
 * Gets one ready in tiny slices, so that the page stays smooth. `turn` waits until there may be another, and says
 * whether to go on.
 */
export async function prepare(turn: () => Promise<boolean>) {
  const mine = (spare ??= new Readying());
  mine.world.told = drop;
  while ((await turn()) && spare === mine && !mine.run(TINY));
}
