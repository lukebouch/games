// The server's side of whoever wears a bush, and is one as long as they keep still.
import { JUMP, type Control } from '../../../engine/control.ts';
import { FIRE, GADGET, USE } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host } from '../parts.ts';
import { BUSH } from './rules.ts';

export class Bushes {
  /** Two numbers each: their id, and 1 while they are being one or 0. */
  told: number[] = [];
  private readonly host: Host;
  /** How long each who wears one has kept still, in ticks. */
  private readonly still = new Map<number, number>();
  constructor(host: Host) {
    this.host = host;
  }
  private is(p: Player) {
    return (this.still.get(p.id) ?? 0) >= BUSH.still;
  }
  moved(p: Player, k: Control) {
    const b = jumper(p);
    if (b.bush) this.still.set(p.id, stirs(b, k) ? 0 : (this.still.get(p.id) ?? 0) + 1);
  }
  tick() {
    const now: number[] = [];
    for (const p of this.host.players) {
      if (p.alive && jumper(p).bush) now.push(p.id, +this.is(p));
    }
    if (now.join() !== this.told.join()) this.told = now;
  }
  out(p: Player) {
    this.still.delete(p.id);
  }
  /** Whether `o` can't be told from a bush by `p`. */
  hides(o: Player, p: Player) {
    return !!jumper(o).bush && this.is(o) && Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) > BUSH.near;
  }
}
/** Whether they do anything that a bush doesn't. */
function stirs(b: Jumper, k: Control) {
  const carried = !b.ground || b.drive || b.seat || b.mount || b.rail || b.swim;
  return !!(carried || k.side || k.fwd || k.b & (FIRE | USE | JUMP | GADGET));
}
