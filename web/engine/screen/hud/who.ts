// People as they are written on the screen: their name in their colour, with their side's badge.
import { h } from '../../../kit/ui/parts.ts';
import type { Person } from '../../../shared/protocol.ts';

/** What can be told of a player from a view. A `team` below 0 is no side, and a robot brings its name as `bot`. */
export type Written = { id: number; team: number; color: number; bot?: string };
/** Someone as they were written, so a line stays as it was when they change or go. */
export type Who = { name: string; team: number; color: string };

/** Says what is dark enough that white is easier to read on it than ink. */
export const dark = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 165;
};
export const readableOn = (c: string) => (dark(c) ? '#fff' : '#20283a');
/** Light enough to read on the dark panels. */
export const tint = (c: string) => `color-mix(in srgb, ${c} 62%, #fff)`;

/** `cls` starts the names of a game's classes. */
export function whoParts(cls: string) {
  /** A side's badge, as on what they wear. */
  const Badge = ({ team }: { team: number }) => (team < 0 ? null : h('i', { class: `${cls}-badge t${team}` }));
  const Name = ({ name, team, color }: Who) => h('b', { style: { color: tint(color) } }, h(Badge, { team }), name);
  return { Badge, Name };
}

/** Everyone's names: the room's for people, and for robots what came with the view. */
export class Names {
  private people: () => readonly Person[];
  private robots = new Map<number, string>();
  private list: readonly Written[] | null = null;
  private room: readonly Person[] | null = null;
  private inRoom = new Map<number, string>();
  constructor(people: () => readonly Person[]) {
    this.people = people;
  }
  know(players: readonly Written[]) {
    if (this.list === players) return;
    this.list = players;
    for (const p of players) {
      if (p.bot) this.robots.set(p.id, p.bot);
    }
  }
  of(id: number) {
    const robot = this.robots.get(id);
    if (robot !== undefined) return robot;
    const people = this.people();
    if (people !== this.room) {
      this.room = people;
      this.inRoom.clear();
      for (const p of people) this.inRoom.set(p.id, p.name);
    }
    return this.inRoom.get(id) ?? 'Someone';
  }
}
