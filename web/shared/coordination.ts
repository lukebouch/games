// What a game server and the coordinator on Cloudflare (web/edge/coordinator.ts) say to each other. Types alone: neither
// has the other's files.

/** A room code, and which opening of it this is. A code used again gets a new claim, so an old one can't free it. */
export type Held = [code: string, claim: string];

/**
 * Who is asking. `boot` is one run of the server's process. `seq` counts everything that run has asked, so that what
 * arrives out of order can be told.
 */
type From = { server: string; boot: string; seq: number };

/** How a server is, and every room code it holds. The first from a boot registers it. */
export type Report = From & {
  /** When this boot started, in ms. A later one takes over from an earlier one, never the other way round. */
  started: number;
  /** It opens no new rooms. */
  draining: boolean;
  /** It is about to stop. The codes in `rooms` are kept for the next boot. */
  stopping: boolean;
  rooms: Held[];
  load: { rooms: number; capacity: number; players: number };
};
/** `epoch` counts the server's boots. `conflicts` are codes that another server holds. */
export type Reported = { ok: true; epoch: number; conflicts: string[] } | { ok: false; why: 'replaced' };

/** `unknown` is that this boot has to report before anything else. */
export type Claim = From & { code: string; claim: string };
export type Claimed = { ok: true } | { ok: false; why: 'taken' | 'unknown' };

export type Release = Claim;
export type Released = { ok: true };

/** Where a visitor should go. Null when no server is known to be able to take them. */
export type Routed = { server: string; epoch: number } | null;
