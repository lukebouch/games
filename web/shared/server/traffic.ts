import type { RawData, WebSocket } from 'ws';
import type { Player, Room } from './room.ts';

/** WebSocket message payloads, from the server's point of view. Times of activity are Unix milliseconds. */
const empty = {
  bytesIn: 0,
  bytesOut: 0,
  messagesIn: 0,
  messagesOut: 0,
  bytesInPerSecond: 0,
  bytesOutPerSecond: 0,
  messagesInPerSecond: 0,
  messagesOutPerSecond: 0,
  inputs: 0,
  lastInputAt: null as number | null,
  lastReceivedAt: null as number | null,
  resyncRequests: 0,
  blockedViews: 0,
  slowSends: 0,
  disconnections: 0,
  reconnections: 0,
};
type Counts = typeof empty;
export type PlayerTraffic = Counts & { queuedBytes: number; rttMs: number | null };
/** Includes spectators and TVs. RTT is over the open connections that have answered a ping. */
export type RoomTraffic = Counts & {
  queuedBytes: number;
  avgRttMs: number | null;
  maxRttMs: number | null;
  rttSamples: number;
};

class Meter {
  readonly counts = { ...empty };
  private previous = { bytesIn: 0, bytesOut: 0, messagesIn: 0, messagesOut: 0 };

  sample(seconds: number) {
    const c = this.counts;
    const p = this.previous;
    c.bytesInPerSecond = (c.bytesIn - p.bytesIn) / seconds;
    c.bytesOutPerSecond = (c.bytesOut - p.bytesOut) / seconds;
    c.messagesInPerSecond = (c.messagesIn - p.messagesIn) / seconds;
    c.messagesOutPerSecond = (c.messagesOut - p.messagesOut) / seconds;
    p.bytesIn = c.bytesIn;
    p.bytesOut = c.bytesOut;
    p.messagesIn = c.messagesIn;
    p.messagesOut = c.messagesOut;
  }
}

type Socket = Pick<WebSocket, 'OPEN' | 'readyState' | 'bufferedAmount'>;
class PlayerMeter extends Meter {
  current?: Connection;
}
class RoomMeter extends Meter {
  readonly players = new WeakMap<Player, PlayerMeter>();
  readonly live = new Set<Connection>();
}
type Connection = {
  ws: Socket;
  room: RoomMeter;
  player?: PlayerMeter;
  counts: Counts[];
  pingAt?: number;
  rttMs?: number;
  blockedAt?: number;
};
// ws includes writes discarded after close in bufferedAmount.
const open = (c?: Connection) => (c && c.ws.readyState === c.ws.OPEN ? c : undefined);

/** Room and player totals survive a change of socket, never a reuse of their code or id. Only live sockets are kept. */
export class Traffic {
  private rooms = new WeakMap<Room, RoomMeter>();
  private sockets = new WeakMap<Socket, Connection>();
  private now: () => number;
  private sampled: number;
  private tick = 0;
  constructor(now: () => number = () => performance.timeOrigin + performance.now()) {
    this.now = now;
    this.sampled = now();
  }

  /** A successful join or watch. A TV can change rooms, and Quick Play can move a player on the same socket. */
  join(ws: Socket, room: Room, who?: Player) {
    this.leave(ws);
    let r = this.rooms.get(room);
    if (!r) this.rooms.set(room, (r = new RoomMeter()));
    const c: Connection = { ws, room: r, counts: [r.counts] };
    if (who) {
      let player = r.players.get(who);
      if (!player) {
        r.players.set(who, (player = new PlayerMeter()));
      } else {
        // The old socket may still have a close, a pong or a message on its way.
        if (player.current) this.leave(player.current.ws);
        r.counts.reconnections++;
        player.counts.reconnections++;
      }
      c.player = player;
      player.current = c;
      c.counts.push(player.counts);
    }
    r.live.add(c);
    this.sockets.set(ws, c);
  }

  /** Only an unexpected close counts as a disconnection. Leaving, moving and opening another tab don't. */
  leave(ws: Socket, disconnected = false) {
    const c = this.sockets.get(ws);
    if (!c) return;
    if (disconnected) {
      for (const n of c.counts) n.disconnections++;
    }
    if (c.player) c.player.current = undefined;
    c.room.live.delete(c);
    this.sockets.delete(ws);
  }
  close(room: Room) {
    const r = this.rooms.get(room);
    if (r) {
      for (const c of r.live) this.leave(c.ws);
    }
    this.rooms.delete(room);
  }

  received(ws: Socket, data: RawData) {
    const c = this.sockets.get(ws);
    if (!c) return;
    const bytes = Array.isArray(data) ? data.reduce((sum, b) => sum + b.byteLength, 0) : data.byteLength;
    const at = Math.round(this.now());
    for (const n of c.counts) {
      n.bytesIn += bytes;
      n.messagesIn++;
      n.lastReceivedAt = at;
    }
  }
  sent(ws: Socket, data: string, slow: boolean) {
    const c = open(this.sockets.get(ws));
    if (!c) return;
    const bytes = Buffer.byteLength(data);
    for (const n of c.counts) {
      n.bytesOut += bytes;
      n.messagesOut++;
      if (slow) n.slowSends++;
    }
  }
  /** An input message reached the room. Only its game knows whether it caused any action. */
  input(ws: Socket) {
    const c = this.sockets.get(ws);
    if (c?.player) {
      for (const n of c.counts) {
        n.inputs++;
        n.lastInputAt = n.lastReceivedAt;
      }
    }
  }
  resync(ws: Socket) {
    const c = this.sockets.get(ws);
    if (c) {
      for (const n of c.counts) n.resyncRequests++;
    }
  }

  // Room can check the same connection several times while preparing one broadcast.
  nextTick() {
    this.tick++;
  }
  blocked(ws: Socket) {
    const c = open(this.sockets.get(ws));
    if (!c || c.blockedAt === this.tick) return;
    c.blockedAt = this.tick;
    for (const n of c.counts) n.blockedViews++;
  }
  ping(ws: Socket) {
    const c = this.sockets.get(ws);
    if (c) c.pingAt = this.now();
  }
  pong(ws: Socket) {
    const c = this.sockets.get(ws);
    if (c?.pingAt === undefined) return;
    c.rttMs = Math.round(this.now() - c.pingAt);
    c.pingAt = undefined;
  }

  /** Once per interval for everyone. Reading a room or player never advances the interval. */
  sample(rooms: Iterable<Room>) {
    const now = this.now();
    const seconds = (now - this.sampled) / 1000;
    if (seconds <= 0) return;
    this.sampled = now;
    for (const room of rooms) {
      const r = this.rooms.get(room);
      if (!r) continue;
      r.sample(seconds);
      for (const p of room.players) r.players.get(p)?.sample(seconds);
    }
  }
  room(room: Room): RoomTraffic {
    const r = this.rooms.get(room);
    let queuedBytes = 0;
    let sum = 0;
    let max = 0;
    let rttSamples = 0;
    if (r) {
      for (const c of r.live) {
        if (!open(c)) continue;
        queuedBytes += c.ws.bufferedAmount;
        if (c.rttMs === undefined) continue;
        sum += c.rttMs;
        max = Math.max(max, c.rttMs);
        rttSamples++;
      }
    }
    return {
      ...(r?.counts ?? empty),
      queuedBytes,
      avgRttMs: rttSamples ? sum / rttSamples : null,
      maxRttMs: rttSamples ? max : null,
      rttSamples,
    };
  }
  player(room: Room, who: Player): PlayerTraffic {
    const p = this.rooms.get(room)?.players.get(who);
    const c = open(p?.current);
    return { ...(p?.counts ?? empty), queuedBytes: c?.ws.bufferedAmount ?? 0, rttMs: c?.rttMs ?? null };
  }
}
