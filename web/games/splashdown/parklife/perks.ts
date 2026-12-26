// What good things in the park do whoever has used them, for a while: a marshmallow steadies their aim, a soak lets the
// next paint slide off, and lemonade makes them quicker on their feet.
import { TICK } from '../../../shared/protocol.ts';
import { ticks } from '../fight/numbers.ts';
import { jumper, type Host } from '../parts.ts';
import { CLEAN, QUICKER, STEADY, ZIP } from './stand.ts';

/** Until when each of them has it, by id. */
type Till = Map<number, number>;

export class Perks {
  readonly steady: Till = new Map();
  readonly clean: Till = new Map();
  readonly zip: Till = new Map();
  private readonly host: Host;
  constructor(host: Host) {
    this.host = host;
  }
  toasted(id: number) {
    this.steady.set(id, this.host.ticks + ticks(STEADY));
  }
  soaked(id: number) {
    this.clean.set(id, this.host.ticks + ticks(CLEAN));
  }
  drank(id: number) {
    this.zip.set(id, this.host.ticks + ticks(ZIP));
  }
  tick() {
    for (const all of [this.steady, this.clean, this.zip]) {
      for (const [id, till] of all) {
        if (this.host.ticks >= till) all.delete(id);
      }
    }
  }
  /** Lightens whoever has had lemonade. match.ts has just worked out what they carry. */
  quicken() {
    for (const id of this.zip.keys()) {
      const p = this.host.find(id);
      if (p) jumper(p).pack = (jumper(p).pack ?? 0) - QUICKER;
    }
  }
  /** Whole seconds of it that they have left, or undefined if they haven't got it. */
  left(all: Till, id: number) {
    const till = all.get(id);
    return till === undefined ? undefined : Math.ceil((till - this.host.ticks) * TICK);
  }
  forget(id: number) {
    for (const all of [this.steady, this.clean, this.zip]) all.delete(id);
  }
}
