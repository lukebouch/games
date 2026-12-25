// How a robot gets about: ways found a bit at a time, and noticing when it gets nowhere.
import type { Body } from '../body.ts';
import { Walker, type Way } from '../nav.ts';
import { ticks } from '../numbers.ts';
import type { Spot } from './spots.ts';

/** Finds ways a bit at a time, in turn with the rest of the crew. */
export class Feet extends Walker {
  /** The node a way is being looked for to, or -1. */
  wanted = -1;
  /** There was no way to the last one. */
  lost = false;
  override goTo(_: Body, node: number) {
    this.wanted = node;
    this.goal = -1;
    this.ways = [];
    return node >= 0;
  }
  stop() {
    this.wanted = this.goal = -1;
    this.ways = [];
  }
  /**
   * Somewhere else to go, walking on the way they were going until the way there is found, rather than stopping to
   * think.
   */
  redirect(node: number) {
    this.wanted = node;
    this.goal = -1;
    return node >= 0;
  }
  found(b: Body, node: number, ways: Way[] | null) {
    if (this.wanted !== node) return;
    this.wanted = -1;
    this.lost = !ways;
    this.set(b, node, ways);
  }
  get idle() {
    return this.wanted < 0 && !this.ways.length;
  }
  /** The way again to where they were going, from wherever they are now. */
  again(b: Body) {
    const { goal } = this;
    this.stop();
    if (goal >= 0) this.goTo(b, goal);
  }
}

/** Seconds that they wait for a way to be found, and walk between looks at whether they got anywhere, in metres. */
const PATIENCE = 3;
const STRIDE = 2.5;
const NOWHERE = 0.8;
/** Tells when they are stuck, by where they were a while ago. */
export class Progress {
  private was: Spot = { x: 0, y: 0, z: 0 };
  private walked = 0;
  private waited = 0;
  start(b: Spot) {
    this.walked = this.waited = 0;
    this.was = { ...b };
  }
  /** They stand where they are on purpose. */
  rest() {
    this.walked = 0;
  }
  /** They are busy with something else here, which counts as getting somewhere. */
  reset(b: Spot) {
    this.walked = 0;
    this.was = { ...b };
  }
  /** Whether they have waited too long for a way to where they are going. */
  waitsTooLong(feet: Feet) {
    this.waited = feet.wanted >= 0 ? this.waited + 1 : 0;
    if (this.waited <= ticks(PATIENCE)) return false;
    this.waited = 0;
    return true;
  }
  /** Whether they have been walking a while and got nowhere. */
  isStuck(b: Spot, feet: Feet) {
    if (!feet.ways.length || ++this.walked <= ticks(STRIDE)) return false;
    const went = Math.hypot(b.x - this.was.x, b.y - this.was.y, b.z - this.was.z);
    this.reset(b);
    return went < NOWHERE;
  }
}
