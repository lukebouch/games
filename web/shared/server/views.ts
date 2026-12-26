import { Tracker } from '../delta.ts';
import { SPECTATOR, type Wire } from '../protocol.ts';
import type { Match } from './match.ts';
import type { Player, Spectator } from './room.ts';

/** How often a browser's resync is honoured at most, in broadcasts: once a second. */
const RESYNC = 30;

/** What one browser has been sent of a match. */
class Seen {
  /**
   * The count of the last view it was sent. Only if that was the one before is it sent a change; -1 sends the next
   * whole.
   */
  private at = -1;
  /** Whether it was sent a change since its last whole view: only then can it be out of step. */
  private changed = false;
  /** When a resync of its was last honoured, and whether another waits for a second to have passed since. */
  private asked = -RESYNC;
  private waits = false;
  /** Views were left out while its connection was slow, and with them their events: the next must carry everything. */
  missed = false;

  /** Whether it is sent view `count` whole, a resync that has waited long enough included. */
  behind(count: number) {
    if (this.waits && count - this.asked >= RESYNC) this.honour(count);
    return this.at !== count - 1;
  }
  /** It is on another socket now, so it has nothing to build on. */
  restart() {
    this.at = -1;
  }
  private honour(count: number) {
    this.asked = count;
    this.at = -1;
    this.waits = false;
  }
  /** Asks for the next view, `count`, whole. */
  resync(count: number) {
    if (!this.changed || this.at < 0) return;
    if (count - this.asked >= RESYNC) this.honour(count);
    else this.waits = true;
  }
  /** Leaves a view out, so the next is sent whole. */
  skip() {
    this.at = -1;
    this.changed = false;
    this.waits = false;
    this.missed = true;
  }
  /** To be called before sending, so that a resync it brings about stands. */
  take(count: number, whole: boolean) {
    this.missed = false;
    this.at = count;
    this.changed = !whole;
    if (whole) this.waits = false;
  }
}
class PlayerSeen extends Seen {
  readonly own = new Tracker();
}

type Viewer = { slow?: () => boolean };
const caughtUp = (seen: Seen | undefined, viewer: Viewer) => !!seen?.missed && !viewer.slow?.();

/**
 * What one match has sent: the view as it was last (in its game's wire shape, if it has one), each player's own (one
 * for all spectators, who are sent the same), and what each has been sent. Only someone sent the one before gets a
 * change: everyone else gets everything.
 */
export class MatchViews {
  readonly match: Match;
  /** Its game's, if its views travel in another shape. */
  private wire: Wire | undefined;
  private count = 0;
  private view = new Tracker();
  private players = new WeakMap<Player, PlayerSeen>();
  private spectatorsOwn = new Tracker();
  private spectators = new WeakMap<Spectator, Seen>();
  constructor(match: Match, wire: Wire | undefined) {
    this.match = match;
    this.wire = wire;
  }

  restart(player: Player) {
    this.players.get(player)?.restart();
  }

  /**
   * Their browser lost track of the views, so the next is sent whole: unless it can't have, never having been sent a
   * change since its last whole view, and at most once a second, a later one waiting for its turn. Asking costs a whole
   * view.
   */
  resync(who: Player | Spectator) {
    const seen = this.players.get(who as Player) ?? this.spectators.get(who as Spectator);
    seen?.resync(this.count + 1);
  }

  /** Sends everyone the match as it is now. `seated` are the ids of those who play it. */
  send(players: Player[], spectators: ReadonlySet<Spectator>, seated: ReadonlySet<number>) {
    const { match } = this;
    // Anyone whose views were left out while they were slow lost those views' events too, so this one carries
    // everything.
    if (this.anyoneCaughtUp(players, spectators)) match.watch?.();
    this.count++;
    const n = this.count % 10;
    const made = match.view();
    const view = this.wire ? this.wire.pack(made) : made;
    // Anyone sent it whole has it as it is now, before any viewFor, which may change what it holds.
    const whole = this.anyoneBehind(players, spectators)
      ? `{"t":"view","n":${n},"view":${JSON.stringify(view) ?? 'null'},"own":`
      : '';
    // The change is written once, and put together for each.
    const changed = this.view.update(view);
    const change = `{"t":"v","n":${n}` + (changed === undefined ? '' : `,"d":${changed}`);
    for (const p of players) {
      if (p.send)
        this.sendPlayer(p, p.send, match.viewFor?.(seated.has(p.id) ? p.id : SPECTATOR) ?? null, whole, change);
    }
    if (spectators.size) this.sendSpectators(spectators, match.viewFor?.(SPECTATOR) ?? null, whole, change);
  }

  private anyoneCaughtUp(players: Player[], spectators: ReadonlySet<Spectator>) {
    for (const p of players) {
      if (p.send && caughtUp(this.players.get(p), p)) return true;
    }
    for (const s of spectators) {
      if (caughtUp(this.spectators.get(s), s)) return true;
    }
    return false;
  }

  /** Whether anyone is to be sent this view whole. */
  private anyoneBehind(players: Player[], spectators: ReadonlySet<Spectator>) {
    for (const p of players) {
      if (p.send && !p.slow?.() && (this.players.get(p)?.behind(this.count) ?? true)) return true;
    }
    for (const s of spectators) {
      if (!s.slow?.() && (this.spectators.get(s)?.behind(this.count) ?? true)) return true;
    }
    return false;
  }

  private sendPlayer(p: Player, send: (text: string) => void, own: unknown, whole: string, change: string) {
    let seen = this.players.get(p);
    if (!seen) this.players.set(p, (seen = new PlayerSeen()));
    const behind = seen.behind(this.count);
    const ownChange = seen.own.update(own);
    // A slow connection is sent nothing rather than more to wait behind, and the next it is sent is whole and as things
    // are then.
    if (p.slow?.()) return seen.skip();
    seen.take(this.count, behind);
    send(behind ? wholeWith(whole, own) : changeWith(change, ownChange));
  }

  private sendSpectators(spectators: ReadonlySet<Spectator>, own: unknown, whole: string, change: string) {
    const changeForAll = changeWith(change, this.spectatorsOwn.update(own));
    let wholeForAll = '';
    for (const s of spectators) {
      let seen = this.spectators.get(s);
      if (!seen) this.spectators.set(s, (seen = new Seen()));
      const behind = seen.behind(this.count);
      if (s.slow?.()) {
        seen.skip();
        continue;
      }
      seen.take(this.count, behind);
      s.send(behind ? (wholeForAll ||= wholeWith(whole, own)) : changeForAll);
    }
  }
}

const wholeWith = (whole: string, own: unknown) => whole + (JSON.stringify(own) ?? 'null') + '}';
const changeWith = (change: string, own: string | undefined) =>
  own === undefined ? change + '}' : `${change},"o":${own}}`;
