// What the thread with the connections (connections.ts) and one with rooms (host.ts) say to each other. They may be the
// same thread, so nothing here can be more than plain data. Each side hears the other's messages in the order they were
// sent.
import type { Diagnostics, Incident, ServerPoint } from '../monitor.ts';
import type { Relay, Settings } from '../protocol.ts';
import type { Fields, Log } from './log.ts';
import type { Operations } from './operations.ts';
import type { QuickState } from './quick.ts';
import type { SavedRoom } from './player.ts';

/** How someone comes into a room. A connection that enters another room, as a TV can, gets another id for it. */
export type Entrance = {
  code: string;
  /** What they said to come in, if they did. It counts as the room's traffic. */
  said: string;
  /** A hash of their address, for the logs. */
  who: string;
  ua: string;
} & (
  | { as: 'player'; name: string; token: string; back: boolean; admin: boolean; created: boolean }
  | { as: 'quick'; token: string }
  | { as: 'spectator'; tv: boolean }
);

export type ToRooms =
  | { t: 'open'; code: string; quick?: true; text?: string; keepOpenUntil?: SavedRoom['keepOpenUntil'] }
  | { t: 'restore'; rooms: SavedRoom[] }
  | { t: 'enter'; id: number; how: Entrance }
  | { t: 'said'; id: number; text: string }
  /** They are no longer there: their connection `dropped`, or shows another room now. */
  | { t: 'gone'; id: number; dropped: boolean }
  | { t: 'rtt'; id: number; ms: number }
  /** The game code they gave is right. */
  | { t: 'unlock'; id: number; code: string }
  /** Where a Quick Play group that asked can go, if anywhere. */
  | { t: 'regroup'; code: string; to?: string }
  | { t: 'relay'; relay: Relay; until: number }
  /** The page served now. */
  | { t: 'build'; build: string };

export type FromRooms =
  /** Something for a browser to hear. By far the most there is, so it is kept small. */
  | [id: number, text: string]
  | { t: 'entered'; id: number }
  /** Not let in, and why, or without a reason if the room had just closed. */
  | { t: 'refused'; id: number; why?: string }
  /** Their part in the room is over, and with it the connection. Without a code it is cut off at once. */
  | { t: 'close'; id: number; code?: number; reason?: string }
  /** The room is over for a spectator, or a TV was told to stop. The connection stays. */
  | { t: 'released'; id: number }
  /** They asked to show their room on a TV. */
  | { t: 'cast'; id: number; tv: string }
  /** They gave a game code. `runs` is whether they run their room. */
  | { t: 'unlock'; id: number; code: string; runs: boolean }
  /** A room closed. `facts` are for the log, if nothing went wrong. */
  | { t: 'closed'; code: string; facts?: Fields }
  | { t: 'quick'; code: string; state: QuickState }
  /** A Quick Play group between matches, all still connected, could fill up another match that is `next` for them. */
  | { t: 'regroup'; code: string; population: number; next: Settings }
  | { t: 'moved'; id: number; to: string }
  | { t: 'log'; line: Parameters<Log> }
  | { t: 'journal'; id: string; game: string; text: string; details?: Diagnostics }
  | { t: 'issue'; issue: Incident }
  | { t: 'sampled'; point: ServerPoint };

export type Asked = keyof Operations;
export type Answer<K extends Asked> = Awaited<ReturnType<Operations[K]>>;
/** A thread with rooms, from the one with the connections. */
export interface Link {
  /** Its number, from 1. */
  readonly n: number;
  /** How much of the last second it was busy, from 0 to 1. */
  readonly busy: number;
  post(message: ToRooms): void;
  /** Nothing if the thread broke, or takes too long. */
  ask<K extends Asked>(what: K, ...args: Parameters<Operations[K]>): Promise<Answer<K> | undefined>;
}
