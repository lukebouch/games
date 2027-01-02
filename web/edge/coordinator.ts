// Which game servers there are, and which of them has each room code. One Durable Object, named GLOBAL in worker.ts,
// keeps it for everyone. It takes part only as a browser connects and as a room opens or closes: the server alone
// decides who may do so, and what is played never comes through here.
//
// Nothing is kept in memory, as Cloudflare may stop it at any time. Nothing here waits, so each request is handled whole
// before the next.
import type { Claim, Claimed, Release, Released, Report, Reported, Routed } from '../shared/coordination.ts';

/** A server reports every 10 seconds. One that has missed three is sent nobody. */
export const STALE_MS = 35_000;
/**
 * One silent for this long has lost its rooms, and their codes are free. As long as a server that starts again still
 * opens the rooms of the one before (FRESH_MS in shared/server/restart.ts).
 */
export const LOST_MS = 5 * 60_000;

type Row = Record<string, string | number | null | ArrayBuffer>;
/** As much of a Durable Object's storage as is used. */
export type Storage = {
  sql: { exec(query: string, ...values: (string | number)[]): { toArray(): Row[] } };
  transactionSync<T>(run: () => T): T;
};
type Server = {
  boot: string;
  epoch: number;
  started: number;
  seq: number;
  seen: number;
  draining: number;
  stopping: number;
};

const ID = /^[a-z0-9-]{1,40}$/;
const CODE = /^[A-Z0-9]{3}$/;
const MOST_ROOMS = 1000;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
const isCode = (v: unknown): v is string => typeof v === 'string' && CODE.test(v);
const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

const isFrom = (o: any) => !!o && isId(o.server) && isId(o.boot) && isCount(o.seq);
const isClaim = (o: any): o is Claim => isFrom(o) && isCode(o.code) && isId(o.claim);
const isReport = (o: any): o is Report =>
  isFrom(o) &&
  isCount(o.started) &&
  typeof o.draining === 'boolean' &&
  typeof o.stopping === 'boolean' &&
  Array.isArray(o.rooms) &&
  o.rooms.length <= MOST_ROOMS &&
  o.rooms.every((r: unknown) => Array.isArray(r) && isCode(r[0]) && isId(r[1])) &&
  !!o.load &&
  [o.load.rooms, o.load.capacity, o.load.players].every(isCount);

export class Coordinator {
  private storage: Storage;

  constructor(state: { storage: Storage }) {
    this.storage = state.storage;
    this.rows(`CREATE TABLE IF NOT EXISTS servers (
      id TEXT PRIMARY KEY, boot TEXT NOT NULL, epoch INTEGER NOT NULL, started INTEGER NOT NULL, seq INTEGER NOT NULL,
      seen INTEGER NOT NULL, draining INTEGER NOT NULL, stopping INTEGER NOT NULL,
      rooms INTEGER NOT NULL, capacity INTEGER NOT NULL, players INTEGER NOT NULL)`);
    this.rows(`CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY, server TEXT NOT NULL, claim TEXT NOT NULL, seq INTEGER NOT NULL)`);
    this.rows('CREATE INDEX IF NOT EXISTS rooms_by_server ON rooms (server)');
  }

  /** Only worker.ts can ask, which has checked who is asking. */
  async fetch(request: Request): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === '/route') return Response.json(this.route(searchParams.get('code') ?? ''));
    if (pathname === '/status') return Response.json(this.status());
    const body: unknown = await request.json().catch(() => null);
    if (pathname === '/report' && isReport(body)) return Response.json(this.report(body));
    if (pathname === '/claim' && isClaim(body)) return Response.json(this.claim(body));
    if (pathname === '/release' && isClaim(body)) return Response.json(this.release(body));
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }

  /** Registers a server's new boot, or hears how one it knows is getting on. */
  report(r: Report, now = Date.now()): Reported {
    return this.storage.transactionSync(() => {
      this.sweep(now);
      const was = this.server(r.server);
      const known = was?.boot === r.boot;
      if (was && !known && !was.stopping && now - was.seen < STALE_MS && was.started >= r.started)
        return { ok: false, why: 'replaced' };
      const epoch = known ? was.epoch : (was?.epoch ?? 0) + 1;
      // Whatever a boot before held is gone, but for the rooms that this one has opened again.
      if (!known) this.rows('DELETE FROM rooms WHERE server = ?', r.server);
      if (known && r.seq <= was.seq) {
        // Overtaken by something it said later. It is alive, but what it holds is out of date.
        this.rows('UPDATE servers SET seen = ? WHERE id = ?', now, r.server);
        return { ok: true, epoch, conflicts: [] };
      }
      this.rows(
        'INSERT OR REPLACE INTO servers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ...[r.server, r.boot, epoch, r.started, r.seq, now, Number(r.draining), Number(r.stopping)],
        ...[r.load.rooms, r.load.capacity, r.load.players],
      );
      return { ok: true, epoch, conflicts: this.hold(r) };
    });
  }

  /** Makes what a server holds what it says it does. Gives back the codes it can't have. */
  private hold({ server, seq, rooms }: Report) {
    const conflicts: string[] = [];
    const listed = new Map(rooms);
    for (const row of this.rows('SELECT code, seq FROM rooms WHERE server = ?', server)) {
      // One claimed after the report was made isn't in it.
      if (!listed.has(String(row.code)) && Number(row.seq) < seq)
        this.rows('DELETE FROM rooms WHERE code = ?', String(row.code));
    }
    for (const [code, claim] of listed) if (!this.take({ server, seq, code, claim })) conflicts.push(code);
    return conflicts;
  }

  /** Gives a server a code for a room it wants to open, if nobody has it. */
  claim(c: Claim, now = Date.now()): Claimed {
    return this.storage.transactionSync(() => {
      this.sweep(now);
      if (this.server(c.server)?.boot !== c.boot) return { ok: false, why: 'unknown' };
      return this.take(c) ? { ok: true } : { ok: false, why: 'taken' };
    });
  }

  /** A server's own codes are its own to use again, unless this was overtaken by a later use. */
  private take({ server, seq, code, claim }: Omit<Claim, 'boot'>) {
    const [held] = this.rows('SELECT server, claim, seq FROM rooms WHERE code = ?', code);
    if (held && held.server !== server) return false;
    if (held?.claim === claim) return true;
    if (held && Number(held.seq) >= seq) return false;
    this.rows('INSERT OR REPLACE INTO rooms VALUES (?, ?, ?, ?)', code, server, claim, seq);
    return true;
  }

  /** Frees a code, if it is still held by the same claim of the same boot. */
  release({ server, boot, seq, code, claim }: Release): Released {
    return this.storage.transactionSync(() => {
      if (this.server(server)?.boot === boot) {
        this.rows('DELETE FROM rooms WHERE code = ? AND server = ? AND claim = ?', code, server, claim);
        // So that a report from before this, still on its way, doesn't hold it again.
        this.rows('UPDATE servers SET seq = max(seq, ?) WHERE id = ?', seq, server);
      }
      return { ok: true };
    });
  }

  /** The server with that room, or for a code nobody has, or none, the emptiest that opens new rooms. */
  route(code: string, now = Date.now()): Routed {
    const live = 'seen > ? AND NOT stopping';
    const [held] = this.rows('SELECT server FROM rooms WHERE code = ?', code);
    const [to] = held
      ? this.rows(`SELECT id, epoch FROM servers WHERE id = ? AND ${live}`, String(held.server), now - STALE_MS)
      : this.rows(
          `SELECT id, epoch FROM servers WHERE ${live} AND NOT draining AND rooms < capacity ORDER BY rooms LIMIT 1`,
          now - STALE_MS,
        );
    return to ? { server: String(to.id), epoch: Number(to.epoch) } : null;
  }

  /** For whoever runs it. */
  status(now = Date.now()) {
    const servers = this.rows(
      `SELECT id, epoch, seen, draining, stopping, rooms, capacity, players,
        (SELECT count(*) FROM rooms WHERE server = id) AS codes FROM servers`,
    );
    return {
      servers: servers.map(({ id, codes, seen, draining, stopping, ...s }) => ({
        ...{ id, codes },
        ...s,
        state: stopping ? 'stopping' : now - Number(seen) >= STALE_MS ? 'stale' : draining ? 'draining' : 'live',
        silentFor: Math.round((now - Number(seen)) / 1000),
      })),
    };
  }

  private sweep(now: number) {
    this.rows('DELETE FROM rooms WHERE server IN (SELECT id FROM servers WHERE seen <= ?)', now - LOST_MS);
  }

  private server(id: string) {
    return this.rows('SELECT * FROM servers WHERE id = ?', id)[0] as unknown as Server | undefined;
  }

  private rows(query: string, ...values: (string | number)[]) {
    return this.storage.sql.exec(query, ...values).toArray();
  }
}
