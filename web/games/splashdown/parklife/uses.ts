// Who is at what in the park, as the browser has last been told.
import { TICK } from '../../../shared/protocol.ts';
import type { Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { BITE, USE, WAIT, type Doing } from './stand.ts';

/** Someone at something, as last told, and as drawn. */
export type Use = {
  id: number;
  /** Which of standsOf. */ n: number;
  what: Doing;
  /** The tick they began. */ at: number;
  /** Which of CATCHES they have, or -1. */ fish: number;
  yaw: number;
  pitch: number;
  /** Where the tip of their rod, or their end of a kite string, was last drawn. */ tip: Spot;
  /** The splash that this makes has been heard. */ heard: boolean;
};
/** What is told of someone who has begun something new, `was` being what they did just before, and who has left off. */
export type Changes = { begun(u: Use, was: Doing | null, justNow: boolean): void; ended(u: Use): void };

export class Uses {
  /** The tick others are drawn at, and how far into it. */
  clock = 0;
  private readonly all = new Map<number, Use>();
  private readonly changes: Changes;
  constructor(changes: Changes) {
    this.changes = changes;
  }
  get(id: number) {
    return this.all.get(id);
  }
  everyone() {
    return this.all.values();
  }
  /** Whoever is at that one, or null. */
  at(n: number): Use | null {
    for (const u of this.all.values()) {
      if (u.n === n) return u;
    }
    return null;
  }
  /** Seconds they have been doing it. */
  since(u: Use) {
    return (this.clock - u.at) * TICK;
  }
  read({ using, players, tick }: View) {
    const gone = new Set(this.all.keys());
    for (let i = 0; i < using.length; i += USE) {
      const [id, n, what, at, fish] = using.slice(i, i + USE) as [number, number, Doing, number, number];
      const was = this.all.get(id);
      gone.delete(id);
      if (was && was.n === n && was.what === what && was.at === at) continue;
      const u: Use = {
        id,
        n,
        what,
        at,
        fish,
        yaw: was?.yaw ?? players.find(p => p.id === id)?.p?.[3] ?? 0,
        pitch: was?.pitch ?? 0,
        tip: was?.tip ?? { x: 0, y: 0, z: 0 },
        heard: what === WAIT && was?.what === BITE,
      };
      this.all.set(id, u);
      this.changes.begun(u, was?.what ?? null, tick - at < 40);
    }
    for (const id of gone) {
      this.changes.ended(this.all.get(id)!);
      this.all.delete(id);
    }
  }
}
