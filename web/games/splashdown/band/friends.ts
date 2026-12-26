// Who has sat or played side by side with whom for long enough to be friends.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../../engine/numbers.ts';
import { jumper, type Host } from '../parts.ts';

/** Seconds that takes, how near each other it is, in metres, and ticks between two looks. */
const FRIENDS = 5;
const BESIDE = 3.4;
const LOOK = 12;
const key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);

export class Friends {
  private readonly host: Host;
  /** Ticks each two have been side by side. */
  private readonly beside = new Map<string, number>();
  private readonly pals = new Set<string>();
  constructor(host: Host) {
    this.host = host;
  }
  tick() {
    if (this.host.ticks % LOOK) return;
    const all = this.host.players.filter(p => p.alive && !isRobot(p.id) && jumper(p).perch);
    const now = new Set<string>();
    for (const [n, { id, body: a }] of all.entries()) {
      for (const { id: other, body: b } of all.slice(n + 1)) {
        if (Math.hypot(a.x - b.x, a.z - b.z) >= BESIDE || Math.abs(a.y - b.y) >= 1.5) continue;
        const both = key(id, other);
        const t = (this.beside.get(both) ?? 0) + LOOK;
        now.add(both);
        this.beside.set(both, t);
        if (t > ticks(FRIENDS)) this.pals.add(both);
      }
    }
    for (const both of this.beside.keys()) {
      if (!now.has(both)) this.beside.delete(both);
    }
  }
  /** Two ids each. */
  told() {
    return [...this.pals].flatMap(both => both.split(',').map(Number));
  }
}
