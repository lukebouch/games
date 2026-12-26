// Where a match's sketches lead: which of the places worth one (views.ts) will do in this match, and what has been dug
// up of each.
import type { Player } from '../fight/players.ts';
import type { World } from '../../../engine/world.ts';
import { standsOf } from '../parklife/stand.ts';
import type { Host } from '../parts.ts';
import type { Land } from '../wildlife/land.ts';
import type { Leg } from './clues.ts';
import { choose } from './lie.ts';
import { DIGS, REACH } from './told.ts';
import { stands, viewsOf, type View } from './views.ts';

/**
 * Where there is something to dig up. `leg` is 1 where a second sketch leads, `dug` how many spadefuls are out, `at`
 * the tick of the last, `what` its place in FINDS once it is up, and `yaw` the way from it to whoever dug last.
 */
export type Cache = { id: number; view: View; leg: Leg; dug: number; at: number; what: number; yaw: number };
/** Something put about on the island for this match, and how much room it takes. */
export type Taken = { x: number; z: number; room: number };
/** Views to have before anybody is sent to one, unless there are no more to come. */
const ENOUGH = 14;

export class Caches {
  readonly all: Cache[] = [];
  /** As browsers are told of those somebody has begun on, in a new list whenever anything in it is. */
  told: number[] = [];
  /** Where nobody can dig in this match. */
  readonly taken: readonly Taken[];
  /** The views asked about so far, and whether each will do with what has been put up on the island for this match. */
  private readonly asked = new Map<View, boolean>();
  private next = 0;
  private readonly host: Host;
  private readonly island: World;
  private readonly land: Land;
  private readonly rnd: () => number;
  private readonly nextId: () => number;
  constructor(
    host: Host,
    /** As it was built, which is what the views were found on. */ island: World,
    land: Land,
    about: readonly Taken[],
    rnd: () => number,
    nextId: () => number,
  ) {
    this.host = host;
    this.island = island;
    this.land = land;
    this.rnd = rnd;
    this.nextId = nextId;
    this.taken = [
      ...about,
      ...(host.world.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
      ...standsOf(host.world).flatMap(s => (s ? [{ x: s.x, z: s.z, room: 2 }] : [])),
    ];
  }

  get views() {
    return viewsOf(this.island);
  }
  /** Whether there are places enough to choose from without looking for more. */
  get plenty() {
    return this.views.length >= ENOUGH;
  }
  tell() {
    this.told = this.all.flatMap(c => {
      const { cross } = c.view;
      return c.dug ? [c.id, cross.x, cross.y, cross.z, c.dug, c.at, c.what + 1, Math.round(c.yaw * 100)] : [];
    });
  }

  private willDo(v: View) {
    let ok = this.asked.get(v);
    if (ok === undefined) {
      ok = stands(this.host.world, this.land, v);
      this.asked.set(v, ok);
    }
    return ok;
  }
  /**
   * Asks of one more view whether it will do. Done once a tick, so that whoever finds the first clue doesn't have every
   * one of them asked at once.
   */
  askOne() {
    const { views } = this;
    if (this.next < views.length) this.willDo(views[this.next++]);
  }
  /** Whether nobody can dig there in this match, or one like it has been drawn already. */
  private isSpoken(v: View) {
    const { cross } = v;
    return (
      this.all.some(c => c.view.of === v.of || Math.hypot(c.view.cross.x - cross.x, c.view.cross.z - cross.z) < 12) ||
      this.taken.some(o => Math.hypot(o.x - cross.x, o.z - cross.z) < o.room + 2.2) ||
      !this.willDo(v)
    );
  }
  /** Somewhere new for a sketch come by at `from` to lead, or null if nowhere will do. */
  drawFrom(from: { x: number; z: number }, leg: Leg, robot: boolean): Cache | null {
    const view = choose(this.views, from, this.host.inside, this.rnd, v => this.isSpoken(v), robot);
    if (!view) return null;
    const c: Cache = { id: this.nextId(), view, leg, dug: 0, at: 0, what: -1, yaw: 0 };
    this.all.push(c);
    return c;
  }
  /** Whether it is still worth going to. */
  isOpen(c: Cache) {
    return c.dug < DIGS && this.host.inside(c.view.cross.x, c.view.cross.z, 30);
  }
  /** The nearest they could dig at from where they stand. */
  under({ body }: Player): Cache | null {
    let best: Cache | null = null;
    let near = REACH;
    for (const c of this.all) {
      const { cross } = c.view;
      const d = Math.hypot(cross.x - body.x, cross.z - body.z);
      if (c.dug < DIGS && d < near && Math.abs(cross.y - body.y) < 1.1) {
        near = d;
        best = c;
      }
    }
    return best;
  }
}
