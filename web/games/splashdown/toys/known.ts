// What each player has been told or shown by the toys, and nobody else is: the server's side of ToldOwn.
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import type { Host, Spot } from '../parts.ts';
import { cents, type ToldOwn } from './toy.ts';

export class Known {
  private readonly host: Host;
  /** By player: the tick until which everyone shows on their map, and until which others by themselves do. */
  private readonly sweeps = new Map<number, number>();
  private readonly spied = new Map<number, Map<number, number>>();
  /** Where their old map says to dig, and the secrets they have found out. */
  private readonly crosses = new Map<number, [number, number]>();
  private readonly secrets = new Map<number, string[]>();
  constructor(host: Host) {
    this.host = host;
  }
  /** Them and whoever is on their side. */
  private side(p: Player) {
    const { players, teams } = this.host;
    return players.filter(q => q === p || (teams && q.team === p.team));
  }
  private until(seconds: number) {
    return this.host.ticks + Math.round(seconds / TICK);
  }
  reveal(p: Player, seconds: number) {
    for (const q of this.side(p)) this.sweeps.set(q.id, this.until(seconds));
  }
  spot(p: Player, whom: Player, seconds: number) {
    for (const q of this.side(p)) {
      const seen = this.spied.get(q.id) ?? new Map<number, number>();
      seen.set(whom.id, this.until(seconds));
      this.spied.set(q.id, seen);
    }
  }
  learnt(p: Player, name: string) {
    const had = this.secrets.get(p.id) ?? [];
    if (!had.includes(name)) this.secrets.set(p.id, [...had, name]);
  }
  cross(p: Player, at: Spot) {
    for (const q of this.side(p)) this.crosses.set(q.id, [cents(at.x), cents(at.z)]);
  }
  dug(at: Spot) {
    for (const [id, [x, z]] of this.crosses) {
      if (x === cents(at.x) && z === cents(at.z)) this.crosses.delete(id);
    }
  }
  /** Someone out needs no map, but still knows what they have found out. */
  out(p: Player) {
    this.sweeps.delete(p.id);
    this.spied.delete(p.id);
    this.crosses.delete(p.id);
  }
  own(id: number): ToldOwn {
    const { ticks } = this.host;
    const sweep = this.sweeps.get(id);
    const cross = this.crosses.get(id);
    const learnt = this.secrets.get(id);
    const spied = [...(this.spied.get(id) ?? [])].filter(([, until]) => until > ticks).map(([q]) => q);
    return {
      ...(spied.length ? { spied } : {}),
      ...(sweep && sweep > ticks ? { sweep } : {}),
      ...(cross ? { cross } : {}),
      ...(learnt ? { learnt } : {}),
    };
  }
}
