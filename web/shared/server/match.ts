import type { GameInfo, Person, Settings, Wire } from '../protocol.ts';
import type { JournalPage } from '../monitor.ts';
import type { Music } from './music.ts';

export type MatchContext = {
  /** Everyone in the room right now, including anyone briefly disconnected. */
  players: () => readonly Person[];
  settings: Settings;
  /** In Quick Play the playlist keeps this many seats filled throughout the match. */
  capacity?: number;
  active?: (id: number) => void;
  music: Music;
  /** Whether that player is signed in to the admin page, so may do what only admins may in a game. */
  admin?: (id: number) => boolean;
  /** What `ServerGame.ahead` dealt for this match, for a game that has it. */
  ahead?: unknown;
  /** Writes down that something made ready for the match was no good, and that it does without. */
  failed?: (e: unknown) => void;
};
/** A small scoreboard for the admin page. Labels and values are ready to show. */
export type MatchStats = {
  facts: Record<string, string | number>;
  players?: { id: number; name: string; stats: Record<string, string | number> }[];
};
/** One play-through of a game. The room makes a new one for every start and rematch. */
export interface Match {
  /** Runs every TICK until there is a result. */
  tick(): void;
  /** False while a newcomer would have to sit out or miss most of the finish. */
  accepting?(): boolean;
  /** Untrusted data from a player's browser. */
  input(id: number, data: unknown): void;
  /**
   * Someone arrived late or reconnected, so the next view must carry everything. `was` is the id they had in this match
   * if they were removed from it and are back in the same browser, for games that give back what they had.
   */
  join(id: number, color: number, was?: number): void;
  /** Their connection dropped. They may be back. */
  leave(id: number): void;
  /** They are gone for good. */
  remove(id: number): void;
  /** The host changed `live` settings partway through. Without this, the match keeps those it started with. */
  configure?(settings: Settings): void;
  /** A spectator arrived, so the next view must carry everything. Only for games that don't always send it all. */
  watch?(): void;
  /**
   * What everyone sees, and anything extra for one player. Spectators get the extra for SPECTATOR, which must give no
   * secrets away.
   */
  view(): unknown;
  viewFor?(id: number): unknown;
  /** The headline once the match is over. */
  readonly result: string | null;
  /** Public match facts, without taking events or changing the next view. */
  monitor?(): MatchStats;
  /**
   * Raw journal lines for admins, including details hidden from players. Returns up to 100 starting at `from`
   * (0 for the header), or the latest 100 if omitted. `total` counts kept lines.
   */
  journalPage?(from?: number): JournalPage | null;
  /**
   * Everything that happened, as JSON lines, to work out afterwards how it went. Asked for once, when it ends or is
   * ended.
   */
  journal?(): string | null;
}
export type Playlist = {
  capacity: number;
  next(): { settings: Settings; label: string };
};
/**
 * `parse` turns untrusted input into what the match takes, or null to drop it. `wire` is how its views travel, if not
 * as they are.
 */
/**
 * `prepare` is called each tick a room has the game chosen but no match playing, with its settings and whatever `ahead`
 * dealt for the match they make, to get slow work for it out of the way. `spent` is the milliseconds that the thread has
 * put into this tick already. If it breaks, that is written down once and the room goes on.
 */
export type ServerGame = {
  playlist?: () => Playlist;
  info: GameInfo;
  start(ctx: MatchContext): Match;
  parse?: (data: unknown) => unknown;
  wire?: Wire;
  prepare?(settings: Settings, ahead?: unknown, spent?: number): void;
  /**
   * What of a match is dealt while the room still waits to start it, so that browsers, which are told, can get ready
   * (ClientGame.prepare). It is dealt afresh for each match, and again when one of the settings in `by` changes. `room`
   * is the same for all of a room's matches. It is only used if that match starts, so it must leave nothing behind.
   */
  ahead?: { by: readonly string[]; deal(settings: Settings, room: object): unknown };
};
