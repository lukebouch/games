import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { INACTIVE, MAX_SIGNAL } from '../protocol.ts';
import { signedInAs } from './adminLogin.ts';
import { Connection, MOST } from './connection.ts';
import type { Coordinator } from './coordinator.ts';
import { LIMITS, Window, trespassing, visitor } from './limits.ts';
import { who, type Log } from './log.ts';
import type { Player, Room } from './room.ts';
import type { RoomManager } from './rooms.ts';
import { Screens } from './screens.ts';
import type { Site } from './site.ts';
import type { Traffic } from './traffic.ts';

type Options = {
  rooms: RoomManager;
  site: Site;
  log: Log;
  traffic?: Traffic;
  adminPassword?: string;
  coordinator?: Pick<Coordinator, 'refuses'>;
};

/** Every browser connected, and what is kept across them all: who plays on which, and how often each visitor tries. */
export class Connections {
  readonly rooms: RoomManager;
  readonly site: Site;
  readonly log: Log;
  readonly traffic?: Traffic;
  readonly screens = new Screens();
  readonly badCodes = new Window(LIMITS.badCodesPerMin, 60_000);
  /** What each player is connected by now. One opened in another tab has taken the place of the one before. */
  readonly sockets = new Map<Player, WebSocket>();
  /** How to move someone in Quick Play to another room. */
  readonly transfers = new WeakMap<Player, (target: Room) => void>();
  private adminPassword?: string;
  private coordinator?: Options['coordinator'];
  private server?: WebSocketServer;
  /** How many connections each address has open. */
  private online = new Map<string, number>();
  private connects = new Window(LIMITS.connectsPerMin, 60_000);

  constructor({ rooms, site, log, traffic, adminPassword, coordinator }: Options) {
    this.rooms = rooms;
    this.site = site;
    this.log = log;
    this.traffic = traffic;
    this.adminPassword = adminPassword;
    this.coordinator = coordinator;
  }

  listen(http: Server) {
    this.server = new WebSocketServer({ server: http, maxPayload: MAX_SIGNAL + MOST });
    this.server.shouldHandle = req => {
      const path = req.url?.split('?')[0];
      // Pages loaded before the switch reconnect at /.
      if ((path !== '/ws' && path !== '/') || trespassing(req)) return false;
      if (!this.coordinator?.refuses(req)) return true;
      this.log('warn', 'misassigned');
      return false;
    };
    this.server.on('connection', (ws, req) => this.admit(ws, req));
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
    new Connection(this, ws, { ip, admin, userAgent });
  }

  private refuse(ws: WebSocket, ip: string, text: string) {
    this.log('warn', 'refused', { why: text, who: who(ip) });
    ws.on('error', () => ws.terminate());
    ws.send(JSON.stringify({ t: 'error', text }));
    ws.close(1013);
    setTimeout(() => ws.terminate(), 2000);
  }

  /** A connection from there closed. */
  left(ip: string) {
    const remaining = this.online.get(ip)! - 1;
    if (remaining) this.online.set(ip, remaining);
    else this.online.delete(ip);
  }

  /** Closes a room whose game broke, so the others carry on. */
  shut(room: Room, why: unknown) {
    this.rooms.crash(room, why);
    for (const p of room.players) {
      const ws = this.sockets.get(p);
      this.sockets.delete(p); // first, so closing doesn't call back into the broken room
      ws?.close(1011);
    }
  }

  /** Lets someone go: as they have done nothing in their room for too long, unless said otherwise. */
  dismiss(room: Room, player: Player, code = INACTIVE, reason = 'inactive') {
    const ws = this.sockets.get(player);
    this.sockets.delete(player);
    if (ws) this.traffic?.leave(ws);
    room.leave(player, true);
    ws?.close(code, reason);
  }

  sweep() {
    this.connects.sweep();
    this.badCodes.sweep();
  }

  closeAll(code: number, reason: string) {
    for (const ws of this.server?.clients ?? []) ws.close(code, reason);
  }
}
