import { TICK, type Person } from '../../shared/protocol.ts';

/** How long someone whose connection drops is waited for, and how long in all between one `start` and the next. */
export const GRACE = 5, MOST = 2 * GRACE;

/** Who a match should wait for. Robots are never waited for, nor is anyone who has left for good. */
export class Away {
  private room: { players: () => readonly Person[] };
  private gone = new Map<number, number>();
  private spent = new Map<number, number>();
  constructor(room: { players: () => readonly Person[] }) { this.room = room; }
  /** A new race or hole. Nobody's waiting counts against them any more, but whoever is already gone stays so. */
  start() { this.spent.clear(); }
  /** Every tick of the match but those it holds still for. */
  tick() {
    for (const { id, connected } of this.room.players()) {
      const gone = this.gone.get(id) ?? 0;
      if (connected) this.gone.delete(id);
      else if (gone < GRACE) { this.gone.set(id, gone + TICK); this.spent.set(id, (this.spent.get(id) ?? 0) + TICK); }
    }
  }
  /** They are here, or may yet be back in time. */
  waits(id: number) {
    const p = this.room.players().find(q => q.id === id);
    return !!p && (p.connected || ((this.gone.get(id) ?? 0) < GRACE && (this.spent.get(id) ?? 0) < MOST));
  }
  /** There are people in the room, and not one is connected. It can't last: the room removes them. */
  get nobody() { const all = this.room.players(); return all.length > 0 && !all.some(p => p.connected); }
}
