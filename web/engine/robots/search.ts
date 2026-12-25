// Ways for a crew of robots, found a little each tick, one robot's after another's, so that a match never waits.
import type { Body } from '../body.ts';
import { nodeAt, pathSteps, scratch, type Guide, type Scratch, type Way } from '../nav.ts';
import { isLarge, type World } from '../world.ts';
import type { Feet } from './feet.ts';

/** Milliseconds of a tick that may go on finding ways, and the most places one search looks through before giving up. */
const SEEK = 1;
const MOST = 60000;

type Someone = { readonly id: number; alive: boolean; life: number; body: Body };
/** Ways keep inside a circle where they can. */
export type Within = { x: number; z: number; r: number } | null;
/** Whoever the ways are for. */
export type Seekers<P extends Someone> = {
  readonly m: { find(id: number): P | undefined; readonly seats: { readonly robots: readonly P[] } };
  feetOf(p: P): Feet | null;
  /** Where ways should keep, asked as each search begins. */
  within(): Within;
};

export class Search<P extends Someone> {
  private readonly guide: Guide;
  private readonly large: boolean;
  private readonly space: Scratch;
  private at: { steps: Generator<void, Way[] | null>; id: number; feet: Feet; node: number; life: number } | null =
    null;
  private turn = 0;
  constructor(guide: Guide, w: World) {
    this.guide = guide;
    this.large = isLarge(w);
    this.space = scratch(guide.nav);
  }
  tick(crew: Seekers<P>) {
    const end = performance.now() + SEEK;
    let left = this.large ? 60 : 12;
    do {
      if (!this.at) {
        const next = this.nextOf(crew);
        if (!next) return;
        this.begin(next, crew.feetOf(next)!, crew);
        if (!this.at) continue;
      }
      const { steps, id, feet, node, life }: NonNullable<typeof this.at> = this.at;
      const found = steps.next();
      if (!found.done) continue;
      // Whoever has come in anew since they asked wants to be somewhere else by now.
      const p = crew.m.find(id);
      if (p && p.life === life) feet.found(p.body, node, found.value);
      this.at = null;
    } while (--left > 0 && performance.now() < end);
  }
  /** The next in turn who wants a way. */
  private nextOf(crew: Seekers<P>) {
    const list = crew.m.seats.robots.filter(p => p.alive);
    for (let i = 0; i < list.length; i++) {
      const p = list[++this.turn % list.length];
      const feet = crew.feetOf(p);
      if (feet && feet.wanted >= 0) return p;
    }
    return null;
  }
  private begin({ id, body: b, life }: P, feet: Feet, crew: Seekers<P>) {
    const { nav, good } = this.guide;
    const node = feet.wanted;
    // Nowhere to stand, as halfway up a ladder, they look from somewhere a little further off they can be sent.
    // Somewhere that can't be got to and back from isn't looked for.
    let from = nodeAt(nav, b.x, b.y, b.z);
    if (from < 0) from = nodeAt(nav, b.x, b.y, b.z, 2.5, good);
    if (from < 0 || !good[node]) {
      feet.found(b, node, null);
      return;
    }
    this.at = { steps: pathSteps(nav, from, node, this.space, b.side, MOST, crew.within()), id, feet, node, life };
  }
}
