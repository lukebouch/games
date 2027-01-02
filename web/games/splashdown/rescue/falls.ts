// What going down, getting up again and running out of time do to somebody's match, with sides.
import { isRobot } from '../../../kit/robots.ts';
import { BLUE, RED } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import type { Splashdown } from '../match.ts';
import type { Opened } from '../opening.ts';
import { jumper } from '../parts.ts';
import { LANDED, SAVED } from '../rules.ts';
import { DAMP } from './rules.ts';

export class Falls {
  private readonly m: Splashdown;
  private readonly opened: Pick<Opened, 'help' | 'soak'>;
  constructor(m: Splashdown, opened: Pick<Opened, 'help' | 'soak'>) {
    this.m = m;
    this.opened = opened;
  }
  /**
   * Soaked through by `by`, but with a friend still up they only go down. False if they are out, as there is nobody to
   * help them, or they were down already.
   */
  floors(p: Player, by: number): boolean {
    const { m } = this;
    const { help, soak } = this.opened;
    const b = jumper(p);
    if (m.infects || b.floored || !help.hasFriend(p)) return false;
    const q = m.find(by);
    if (q && isRobot(p.id)) m.crew?.warn(p, q);
    p.by = by;
    p.streak = 0;
    p.shield = SAVED;
    p.near.clear();
    for (const o of m.having('floored')) o.floored(p);
    delete b.glide;
    help.floor(p);
    soak.leave(p.id, DAMP);
    m.diary.fell(p);
    m.tell('down', by, p.id);
    return true;
  }
  /** Dried off, and up again with all they had, though still damp. */
  helpUp(p: Player, by: Player) {
    const { m } = this;
    this.opened.soak.leave(p.id, DAMP);
    p.shield = LANDED;
    m.diary.raised(p, by);
    m.tell('up', by.id, p.id);
    for (const q of m.having('helped')) q.helped(by);
  }
  /** Out after going down: their time was up, or nobody is left to come. */
  sink(p: Player, isSlow: boolean) {
    this.m.putOut(p, p.by, 'splat', isSlow ? { by: p.id, on: p.id, slow: 1 } : { by: p.by, on: p.id });
  }
  /** Whoever is down on a side with nobody left up is out, as nobody will come. */
  abandon() {
    const { m } = this;
    if (!m.teams || m.infects) return;
    for (const team of [RED, BLUE]) {
      const here = m.players.filter(p => p.team === team && !p.fate);
      if (here.every(p => jumper(p).floored)) for (const p of here) this.sink(p, false);
    }
  }
}
