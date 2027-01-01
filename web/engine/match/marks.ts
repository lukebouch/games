// The marks left on a field that still show, so that whoever joins isn't sent any hidden under newer ones.
import { decoInSteps, decoNear, gridInSteps, type DecoNear } from '../bake.ts';
import { Cover, type Entry } from '../cover.ts';
import { finish } from '../../kit/steps.ts';
import { PAINT_KEPT } from '../numbers.ts';
import { splash } from '../splat.ts';
import { waterOnFace, type World } from '../world.ts';
import type { Paint } from './events.ts';

/** Works out all that a ball can land on in a world, a little at a time. */
export function* landingsOn(w: World): Generator<void, DecoNear> {
  yield* gridInSteps(w);
  return yield* decoInSteps(w);
}

export class Marks<Mark extends Paint<number>> {
  /** Oldest first. */
  all: Mark[] = [];
  private readonly world: World;
  /** How many have come since everyone was last told. */
  private fresh = 0;
  private readonly cover = new Cover<Mark>(false);
  private readonly covers = new Map<Mark, Entry<Mark>>();
  private deco?: DecoNear;
  constructor(world: World) {
    this.world = world;
  }
  /**
   * Has all that a ball can land on worked out now, unless it was before, rather than when the first does, which would
   * stop the match for everyone.
   */
  prepare(landings = finish(landingsOn(this.world))) {
    this.deco = landings;
  }

  add(mark: Mark) {
    // One on water reaches everyone now, but leaves nothing for someone joining later.
    if (waterOnFace(this.world, mark.at, mark.n) !== undefined) return;
    this.all.push(mark);
    this.fresh++;
    // Flecks are too small to hide anything, and stay until their turn to go.
    if (mark.gun === undefined) this.hideUnder(mark);
    if (this.all.length > PAINT_KEPT) this.forget(this.all.shift()!);
  }
  private hideUnder(mark: Mark) {
    const { b: seed, at, n } = mark;
    this.deco ??= decoNear(this.world);
    const { tiles, drips } = splash(this.world, this.deco, seed, at, n);
    const { entry, buried } = this.cover.add(mark, { tiles, at, n, seed, drips });
    if (entry) this.covers.set(mark, entry);
    this.drop(buried);
  }
  /** Washes off those where `wet` says. */
  wash(wet: (x: number, y: number, z: number) => boolean) {
    this.drop(this.all.filter(mark => wet(...mark.at)));
  }
  /** Those everyone has been told of already. */
  told() {
    return this.all.slice(0, Math.max(0, this.all.length - this.fresh));
  }
  /** Everyone has now been told of them all. */
  tell() {
    this.fresh = 0;
  }

  private forget(mark: Mark) {
    const entry = this.covers.get(mark);
    if (entry) this.cover.drop(entry);
    this.covers.delete(mark);
  }
  private drop(marks: readonly Mark[]) {
    if (!marks.length) return;
    const gone = new Set(marks);
    this.fresh -= this.all.slice(this.all.length - this.fresh).filter(mark => gone.has(mark)).length;
    this.all = this.all.filter(mark => !gone.has(mark));
    for (const mark of marks) this.forget(mark);
  }
}
