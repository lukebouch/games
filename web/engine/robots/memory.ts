// What a robot thinks it knows: where it last saw, heard or felt the other side, what put it out, and whom it is wary
// of.
import { ticks } from '../numbers.ts';
import { apart, spotOf, type Spot } from './spots.ts';

/** Someone seen and lost, or only felt: where, which way they seemed to be going, and how sure of it they still are. */
export type Trace = Spot & {
  id: number;
  vx: number;
  vz: number;
  /** The tick they were lost on. */
  at: number;
  sure: number;
  /** Ticks to stay and watch the spot before doing anything else about it. */
  hold: number;
  chased: boolean;
  /** Nobody was seen: paint came from about there. */
  felt?: boolean;
};
/** Where they went out and what they were about, and who did it, or 0, from where. */
export type Death<Kind> = Spot & { kind: Kind | null; by: number; from: Spot | null; far: number; met?: boolean };

/** How many places where the other side was, and how many ends of their own, they keep in mind. */
const INTEL = 6;
const DEATHS = 4;
/** Seconds that somewhere the other side was is worth going by. */
const FRESH = 25;
/** Metres past which going out was being picked off from afar, and between two ends in one place. */
const NEST = 40;
const SAME = 10;

export class Memory<Kind> {
  trace: Trace | null = null;
  /** Where they expect someone, so anyone there is seen sooner. */
  watch: Spot | null = null;
  /** Somewhere that they heard someone, or of someone, worth going to see about. */
  rumour: Spot | null = null;
  /** Where they last saw or heard the other side, latest last. */
  readonly intel: (Spot & { at: number })[] = [];
  readonly deaths: Death<Kind>[] = [];
  /** How often each of the other side has put them out: someone to be wary of, or out for. */
  private readonly grudge = new Map<number, number>();
  /** Who they last lost, and how long they had been on them. */
  lost: { id: number; seen: number; at: number } | null = null;
  /** A fight walked away from, not to be taken up again soon unless pressed. */
  shy = { id: 0, until: 0 };

  note(s: Spot, now: number) {
    this.intel.push({ ...spotOf(s), at: now });
    if (this.intel.length > INTEL) this.intel.shift();
  }
  /** Places the other side was lately, latest last. */
  fresh(now: number) {
    return this.intel.filter(s => now - s.at < ticks(FRESH));
  }
  died(d: Death<Kind>) {
    this.deaths.push(d);
    if (this.deaths.length > DEATHS) this.deaths.shift();
  }
  blame(id: number) {
    this.grudge.set(id, this.owed(id) + 1);
  }
  owed(id: number) {
    return this.grudge.get(id) ?? 0;
  }
  /** What they were about the last two times they went out, if that was twice in one place. */
  get burnt(): Kind | null {
    const [before, last] = this.deaths.slice(-2);
    return last && apart(last, before) < SAME ? last.kind : null;
  }
  /** Where the one who last picked them off from afar was. */
  get sniper(): Spot | null {
    const last = this.deaths.at(-1);
    return last && last.far > NEST ? last.from : null;
  }
  /** The last end of theirs, if the same one picked them off twice from afar and they haven't yet gone to see to it. */
  get nest(): Death<Kind> | null {
    const [before, last] = this.deaths.slice(-2);
    if (!last?.by || last.by !== before.by || last.met) return null;
    return last.far > NEST && before.far > NEST ? last : null;
  }
}
