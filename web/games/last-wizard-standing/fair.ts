// The battle played fairly over slow connections: when someone strikes or shoots, everyone else is briefly put back
// where that player saw them, so what looked like a hit is a hit.
import { Sim, type Command, type Fighter } from './engine.ts';
import { TICK } from '../../shared/protocol.ts';

/** Ticks: the longest delay a shot is corrected for, and how much of the past is kept for it. */
const REWIND = 18;
const KEPT = 24;
/** Ticks of silence before someone is taken to have let go of everything. */
const SILENCE = 15;

export type Seat = {
  /** The person's id in the room. */
  id: number;
  seat: number;
  queue: (Command & { seq: number; seen: number })[];
  /** The last of their controls that was used, and that arrived. */
  ack: number;
  last: number;
  credit: number;
  quiet: number;
  /** A robot is fighting for them. */
  resting: boolean;
  /** Ticks since anything of theirs arrived. */
  silent: number;
};
type Spot = [x: number, y: number, z: number];

export class FairSim extends Sim {
  /** By seat. */
  seats: (Seat | null)[] = [];
  lag: number[] = [];
  time60 = 0;
  private past: Spot[][] = [];
  private born: number[] = [];

  spawn(p: Fighter) {
    super.spawn(p);
    // The first ones come back while the parent is still being made.
    if (this.born) this.born[p.id] = this.time60;
  }
  private remember() {
    this.past.push(this.players.map((p): Spot => [p.x, p.y, p.z]));
    if (this.past.length > KEPT) this.past.shift();
  }
  private rewind(back: number, p: Fighter, run: () => void) {
    const then = back > 0 ? this.past[this.past.length - back] : undefined;
    if (!then) return run();
    const now = this.players.map((o): Spot => [o.x, o.y, o.z]);
    for (const o of this.players)
      if (o !== p && (this.born[o.id] ?? 0) <= this.time60 - back) [o.x, o.y, o.z] = then[o.id];
    run();
    this.players.forEach((o, i) => {
      [o.x, o.y, o.z] = now[i];
    });
  }
  private late = (p: Fighter) => this.lag[p.id] ?? 0;
  strike(p: Fighter) {
    this.rewind(this.late(p), p, () => super.strike(p));
  }
  push(p: Fighter, bash?: boolean, right?: boolean) {
    this.rewind(this.late(p), p, () => super.push(p, bash, right));
  }
  /** They see a shot arrive this much later than it does here, so their bash comes later too. The rules ask for it. */
  grace(p: Fighter) {
    return this.late(p) * TICK;
  }
  /** One fired late has already been flying on the shooter's own screen, so it catches up through the recent past. */
  shoot(p: Fighter, kind: string, charge: number) {
    super.shoot(p, kind, charge);
    const back = this.late(p);
    if (!back || this.over) return;
    const shot = this.shots.pop()!;
    const rest = this.shots;
    for (let k = back; k > 0 && !shot.dead && !this.over; k--) {
      this.shots = [shot];
      this.rewind(k, p, () => this.fly(TICK));
    }
    if (!this.over) this.shots = shot.dead ? rest : [...rest, shot];
  }
  /** People are moved by the controls they send, in order, each once, so their own screen and this stay in step. */
  turn(p: Fighter, dt: number) {
    const s = this.seats[p.id];
    if (!s || s.resting) return super.turn(p, dt);
    s.credit = Math.min(12, s.credit + 1);
    const most = s.queue.length > 3 ? 2 : 1;
    let n = 0;
    while (s.queue.length && s.credit >= 1 && n < most) {
      const c = s.queue.shift()!;
      s.credit--;
      s.ack = c.seq;
      s.quiet = 0;
      n++;
      this.cmd[p.id] = c;
      this.lag[p.id] = Math.max(0, Math.min(REWIND, Math.round(this.time60 - c.seen)));
      super.turn(p, dt);
      if (!p.alive) break;
    }
    if (n || ++s.quiet <= SILENCE) return;
    Object.assign(this.cmd[p.id], { fwd: 0, right: 0, jump: false, primary: false, secondary: false });
    s.credit = 0;
    super.turn(p, dt);
  }
  step() {
    this.time60++;
    for (const s of this.seats)
      if (s && !s.resting && !this.players[s.seat].alive) while (s.queue.length > 1) s.ack = s.queue.shift()!.seq;
    super.step();
    this.remember();
  }
}
