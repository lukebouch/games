// The marks that water has left on the island and that still show, so that whoever joins isn't sent any hidden under
// newer ones.
import { decoNear, gridOf } from '../../../engine/bake.ts';
import { Cover, type Entry } from '../../../engine/cover.ts';
import { PAINT_KEPT } from '../../../engine/numbers.ts';
import { splash } from '../../../engine/splat.ts';
import { waterOnFace, type World } from '../../../engine/world.ts';
import type { Paint } from './messages.ts';

export class Marks {
  /** Oldest first. */
  all: Paint[] = [];
  private readonly w: World;
  /** How many have come since everyone was last told. */
  private fresh = 0;
  private cover = new Cover<Paint>(false);
  private covers = new Map<Paint, Entry<Paint>>();
  private readonly deco: ReturnType<typeof decoNear>;
  /**
   * Works out all that water lands on, now rather than when the first ball does, which would stop the match for
   * everyone.
   */
  constructor(w: World) {
    this.w = w;
    gridOf(w);
    this.deco = decoNear(w);
  }

  add(mark: Paint) {
    // One on water reaches everyone now, but leaves nothing for someone joining later.
    if (waterOnFace(this.w, mark.at, mark.n) !== undefined) return;
    this.all.push(mark);
    this.fresh++;
    // Flecks are too small to hide anything, and stay until their turn to go.
    if (!mark.gun) {
      const { tiles, drips } = splash(this.w, this.deco, mark.b, mark.at, mark.n);
      const { entry, buried } = this.cover.add(mark, { tiles, at: mark.at, n: mark.n, seed: mark.b, drips });
      if (entry) this.covers.set(mark, entry);
      this.drop(buried);
    }
    if (this.all.length > PAINT_KEPT) this.forget(this.all.shift()!);
  }
  /** Washes off those where `wet` says. */
  wash(wet: (x: number, y: number, z: number) => boolean) {
    this.drop(this.all.filter(m => wet(...m.at)));
  }
  /** Those everyone has been told of already. */
  told() {
    return this.all.slice(0, Math.max(0, this.all.length - this.fresh));
  }
  /** Everyone has now been told of them all. */
  tell() {
    this.fresh = 0;
  }

  private forget(m: Paint) {
    const entry = this.covers.get(m);
    if (entry) this.cover.drop(entry);
    this.covers.delete(m);
  }
  private drop(marks: readonly Paint[]) {
    if (!marks.length) return;
    const gone = new Set(marks);
    this.fresh -= this.all.slice(this.all.length - this.fresh).filter(m => gone.has(m)).length;
    this.all = this.all.filter(m => !gone.has(m));
    for (const m of marks) this.forget(m);
  }
}
