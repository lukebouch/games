// Brings players into a match, and back into it, clear of the other side and of where anyone has just been.
import { TICK } from '../../shared/protocol.ts';
import { GUARD, RAID, REINFORCEMENT } from './maps/defense.ts';
import type { PaintballMatch } from './match.ts';
import type { Player } from './players.ts';
import { MEMORY, pickSpawn, type Past } from './spawns.ts';

type Spot = { x: number; y: number; z: number };
type Happened = Spot & { tick: number };

export class Spawner {
  private readonly m: PaintballMatch;
  private readonly rnd: () => number;
  /** Where people lately went out and came in. */
  private outs: Happened[] = [];
  private used: Happened[] = [];
  constructor(m: PaintballMatch, rnd: () => number) {
    this.m = m;
    this.rnd = rnd;
  }
  /** Somebody has gone out there. */
  out({ x, y, z }: Spot) {
    this.outs.push({ x, y, z, tick: this.m.ticks });
  }
  /** A new round, with nothing in it yet. */
  forget() {
    this.outs = [];
    this.used = [];
  }
  /** Where someone comes in now. */
  place(p: Player) {
    const { m } = this;
    const others = m.players.filter(q => q.alive && q !== p);
    const isMate = (q: Player) => m.teams && q.team === p.team;
    this.outs = this.recent(this.outs);
    this.used = this.recent(this.used);
    const place = pickSpawn(
      m.world,
      this.sideOf(p),
      {
        enemies: others.filter(q => !isMate(q) && !m.safe(q)).map(q => q.body),
        friends: others.filter(q => isMate(q) || m.safe(q)).map(q => q.body),
        outs: this.outs.map(o => this.past(o)),
        used: this.used.map(o => this.past(o)),
      },
      this.rnd,
    );
    this.used.push({ x: place.x, y: place.y, z: place.z, tick: m.ticks });
    return place;
  }
  /** Which side's spawns: in Attack & Defend each has its own, and those who defend come back from elsewhere. */
  private sideOf(p: Player) {
    const { m } = this;
    if (!m.round) return p.team;
    if (!m.defending(p)) return RAID;
    return m.phase.is('play') ? REINFORCEMENT : GUARD;
  }
  private past({ x, y, z, tick }: Happened): Past {
    return { x, y, z, ago: (this.m.ticks - tick) * TICK };
  }
  private recent(list: Happened[]) {
    return list.filter(o => this.past(o).ago < MEMORY);
  }
}
