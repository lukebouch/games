import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_SIGNAL, SMALL, type ServerMsg } from '../protocol.ts';
import { signedInAs } from './adminLogin.ts';
import { Connection } from './connection.ts';
import type { Coordinator } from './coordinator.ts';
import type { Directory } from './directory.ts';
import { MOST } from './guest.ts';
import { LIMITS, Window, trespassing, visitor } from './limits.ts';
import type { FromRooms, Link } from './link.ts';
import { who, type Log } from './log.ts';
import { Screens } from './screens.ts';
import type { Site } from './site.ts';

type Options = {
  rooms: Directory;
  site: Site;
  log: Log;
  /** What opens the locked games. */
  gameCodes?: string[];
  adminPassword?: string;
  /** How many connections may be compressed at once. */
  compressed?: number;
  coordinator?: Pick<Coordinator, 'refuses'>;
};

/** Every browser connected, and what is kept across them all: where each one is, and how often each visitor tries. */
export class Connections {
  readonly rooms: Directory;
  readonly site: Site;
  readonly log: Log;
  readonly gameCodes: string[];
  readonly screens = new Screens();
  readonly badCodes = new Window(LIMITS.badCodesPerMin, 60_000);
  private adminPassword?: string;
  private compressed: number;
  private coordinator?: Options['coordinator'];
  private server?: WebSocketServer;
  private open = new Set<Connection>();
  /** Whose each place in a room is, by its id. */
  private places = new Map<number, Connection>();
  private lastId = 0;
  /** How many connections each address has open. */
  private online = new Map<string, number>();
  private connects = new Window(LIMITS.connectsPerMin, 60_000);

  constructor({ rooms, site, log, gameCodes = [], adminPassword, compressed = 0, coordinator }: Options) {
    this.rooms = rooms;
    this.site = site;
    this.log = log;
    this.gameCodes = gameCodes;
    this.adminPassword = adminPassword;
    this.compressed = compressed;
    this.coordinator = coordinator;
  }

  listen(http: Server) {
    this.server = new WebSocketServer({
      server: http,
      // Also the most a message may unpack to.
      maxPayload: MAX_SIGNAL + MOST,
      // Left at ws's own settings, as Safari and Firefox don't offer to change the window, and ws turns away whoever
      // doesn't if it is given a size.
      perMessageDeflate: this.compressed > 0,
    });
    this.server.shouldHandle = req => {
      // Before ws looks at what is offered.
      if (!this.shrinks(req)) delete req.headers['sec-websocket-extensions'];
      const path = req.url?.split('?')[0];
      // Pages loaded before the switch reconnect at /.
      if ((path !== '/ws' && path !== '/') || trespassing(req)) return false;
      if (!this.coordinator?.refuses(req)) return true;
      this.log('warn', 'misassigned');
      return false;
    };
    this.server.on('connection', (ws, req) => this.admit(ws, req));
  }

  /**
   * Whether to compress a connection that is being made. Views are then about a third of the size, so a slow link keeps
   * up with them. But it costs several times the work, both ways, and half a megabyte, so only pages that have fallen
   * behind ask for it, and only so many get it. The others stay on the connection they have.
   */
  private shrinks(req: IncomingMessage) {
    if (req.url?.split('&')[0] !== SMALL) return false; // the room may come after it
    const ip = visitor(req);
    const { clients } = this.server!;
    if (clients.size >= LIMITS.connections || (this.online.get(ip) ?? 0) >= LIMITS.perIp || this.connects.full(ip))
      return false; // it is about to be refused
    let n = 0;
    for (const c of clients) if (c.extensions) n++;
    return n < this.compressed;
  }

  private admit(ws: WebSocket, req: IncomingMessage) {
    const ip = visitor(req);
    const open = this.online.get(ip) ?? 0;
    const admin = signedInAs(this.adminPassword, req);
    const userAgent = String(req.headers['user-agent'] ?? '').slice(0, 200);
    if (this.server!.clients.size > LIMITS.connections)
      return this.refuse(ws, ip, 'The server is full. Try again soon.');
    if (open >= LIMITS.perIp || !this.connects.take(ip))
      return this.refuse(ws, ip, 'Too many connections from your network. Try again in a minute.');
    this.online.set(ip, open + 1);
    const connection = new Connection(this, ws, { ip, admin, userAgent });
    this.open.add(connection);
    ws.on('close', () => this.open.delete(connection));
  }

  private refuse(ws: WebSocket, ip: string, text: string) {
    this.log('warn', 'refused', { why: text, who: who(ip) });
    ws.on('error', () => ws.terminate());
    ws.send(JSON.stringify({ t: 'error', text, later: true } satisfies ServerMsg));
    ws.close(1013);
    setTimeout(() => ws.terminate(), 2000);
  }

  /** A connection from there closed. */
  left(ip: string) {
    const remaining = this.online.get(ip)! - 1;
    if (remaining) this.online.set(ip, remaining);
    else this.online.delete(ip);
  }

  get players() {
    let n = 0;
    for (const c of this.open) if (c.plays) n++;
    return n;
  }

  /** An id for a new place of theirs. */
  expect(connection: Connection) {
    this.places.set(++this.lastId, connection);
    return this.lastId;
  }
  forget(id: number) {
    this.places.delete(id);
  }
  /** Bytes waiting to go out to them. */
  queued(id: number) {
    return this.places.get(id)?.queued ?? 0;
  }
  /** Something for a browser to hear, unless it is elsewhere by now. Gives how much is still waiting to go out to it. */
  hear(id: number, text: string) {
    return this.places.get(id)?.hear(text) ?? 0;
  }

  /** Something from a thread with rooms that is about them or who is in them. */
  told(link: Link, m: Exclude<FromRooms, [number, string]>) {
    const { rooms } = this;
    switch (m.t) {
      case 'closed':
        rooms.closed(m.code, m.facts);
        break;
      case 'quick': {
        const room = rooms.get(m.code);
        if (room) room.quick = m.state;
        break;
      }
      case 'regroup':
        link.post({ t: 'regroup', code: m.code, to: rooms.regroup(m.code, m)?.code });
        break;
      case 'journal':
      case 'log':
      case 'issue':
      case 'sampled':
        break; // main.ts has those
      default:
        this.places.get(m.id)?.told(m);
    }
  }

  /** A thread broke. Everyone in its rooms is let go, and the others carry on. Gives the codes of its rooms. */
  lost(link: Link) {
    const codes = this.rooms.lost(link);
    for (const c of [...this.open]) c.lost(link);
    return codes;
  }

  sweep() {
    this.connects.sweep();
    this.badCodes.sweep();
    this.rooms.sweep();
  }

  closeAll(code: number, reason: string) {
    for (const ws of this.server?.clients ?? []) ws.close(code, reason);
  }
}
