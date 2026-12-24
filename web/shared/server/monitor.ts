// A short memory of what just happened, even if nobody had the admin page open yet.
// No game views or connection objects go over this interface.
import { randomBytes } from 'node:crypto';
import type { Change, Diagnostics, Incident, Mark, Person, Place, Reading, RoomDetail, RoomPoint, RoomSummary, ServerPoint, Update } from '../monitor.ts';
import { highLatency, slowFrames } from '../monitor.ts';
import type { Log } from './log.ts';
import type { Room } from './room.ts';
import type { Traffic } from './traffic.ts';

const HISTORY = 120, ISSUES = 200;
const key = () => randomBytes(8).toString('hex');
const trim = <T>(list: T[], item: T, limit = HISTORY) => {
  list.push(item);
  if (list.length > limit) list.shift();
};
const rates = (n: { bytesInPerSecond: number; bytesOutPerSecond: number }) => ({
  incoming: Math.round(n.bytesInPerSecond), outgoing: Math.round(n.bytesOutPerSecond),
});
// This runs while handling room crashes too. A broken game must not break error reporting.
function lengthOf(r: Room) {
  try { return r.match?.journalPage?.(Number.MAX_SAFE_INTEGER)?.total ?? 0; }
  catch { return 0; }
}
function scoreboard(r: Room) {
  try { return r.match?.monitor?.(); }
  catch { return undefined; }
}
const person = ({ id, name }: Person) => ({ id, name });

class Seen {
  readonly instance = key();
  readonly samples: RoomPoint[] = [];
  readonly changes: Change[] = [];
  readonly names = new Map<number, string>();
  readonly issues: Incident[] = [];
  readonly warningAt = new Map<string, number>();
  players: Reading[] = [];
  match = 0;
  peak = 0;
  phase = '';
  game = '';
  host = 0;
  place(room: Room): Place { return { room: room.code, instance: this.instance, match: room.match ? room.matches : 0 }; }
  start(room: Room) {
    if (this.match === room.matches) return;
    this.names.clear(); this.warningAt.clear();
    this.match = room.matches;
  }
  remember(room: Room) {
    this.start(room);
    if (room.match) for (const p of room.players) {
      if (room.reading(p).seated && this.names.size < 100) this.names.set(p.id, p.name);
    }
  }
}

/** Record a change once, when a measurement first crosses the threshold. A cap or battery saver is intentional. */
function warnings(p: Reading, before: Reading | undefined, warn: (event: string, text: string) => void) {
  const net = p.net, was = before?.net;
  if (net.disconnections > (was?.disconnections ?? 0)) warn('connection.lost', 'Connection dropped');
  if (!p.connected) return;
  if (net.blockedViews > (was?.blockedViews ?? 0)) warn('connection.slow', `${net.blockedViews - (was?.blockedViews ?? 0)} game updates skipped while the connection was backed up`);
  if (net.resyncRequests - (was?.resyncRequests ?? 0) >= 3) warn('connection.resync', 'Repeated requests for a full game update');
  if (highLatency(p) && (!before || !highLatency(before))) warn('connection.delay', `Round trip took ${net.rttMs} ms`);
  if (slowFrames(p) && (!before || !slowFrames(before))) warn('frames.low', `Averaged ${p.fps!.avg} FPS over five seconds`);
}

export class Monitor {
  private rooms: Map<string, Room>;
  private traffic: Traffic;
  private build: string;
  private now: () => number;
  private seen = new WeakMap<Room, Seen>();
  private history: ServerPoint[] = [];
  private cpu = process.cpuUsage();
  private last: number;
  private ticks = 0;
  private peak = 0;
  private incidents: Incident[] = [];
  constructor(rooms: Map<string, Room>, traffic: Traffic, build: string, now: () => number = Date.now) {
    this.rooms = rooms; this.traffic = traffic; this.build = build; this.now = now; this.last = now();
  }

  private state(room: Room) {
    let seen = this.seen.get(room);
    if (!seen) { seen = new Seen(); this.seen.set(room, seen); }
    return seen;
  }

  private issue(info: Omit<Incident, 'id' | 'at'>, room?: Room) {
    const item: Incident = { ...info, id: key(), at: this.now() };
    if (room) {
      const seen = this.state(room);
      item.place = seen.place(room);
      item.game = room.game?.info.id;
      if (room.match) {
        item.seconds ??= Math.round(room.seconds);
        if (item.event !== 'admin.mark') item.line = lengthOf(room) || undefined;
      }
      trim(seen.issues, item, 60);
    }
    trim(this.incidents, item, ISSUES);
    return item;
  }

  /** The event and play clock are frozen when the admin opens the note, before they type. */
  mark(code: string, mark: Mark) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'match' || this.instance(room) !== mark.instance || mark.match !== room.matches) return null;
    if (mark.player !== undefined && !room.players.some(p => p.id === mark.player)) return null;
    if (mark.line > lengthOf(room) || mark.seconds > Math.ceil(room.seconds)) return null;
    return this.issue({
      event: 'admin.mark', level: 'warn', message: mark.note.trim() || 'Marked for review',
      player: mark.player, seconds: mark.seconds, line: mark.line || undefined,
    }, room);
  }

  /** Only the error itself and the parts that help locate it. No addresses, identity hashes, signalling or credentials. */
  notice: Log = (level, event, fields = {}) => {
    const r = typeof fields.room === 'string' ? this.rooms.get(fields.room) : undefined;
    if (r && event === 'match.start') this.state(r).remember(r);
    if (level === 'info') return;
    const { error, text, why, reason, where, stack, page, stale, player, detail } = fields;
    const message = String(error || text || why || reason || event).slice(0, 600);
    this.issue({
      event, level, message, ...(typeof player === 'number' && { player }),
      ...(typeof where === 'string' && { where }), ...(typeof stack === 'string' && { stack: stack.slice(0, 3000) }),
      ...(typeof page === 'string' && { build: page }), ...(stale === true && { stale }),
      ...(event === 'voice' && detail && typeof detail === 'object' ? { detail: Object.fromEntries(Object.entries(detail)
        .filter(([k]) => ['outcome', 'after', 'mine', 'theirs', 'state', 'retried', 'via'].includes(k))) } : {}),
    }, r);
  };

  /** Timings around real simulation ticks, including the cost of broadcasting. */
  step(ms: number) { this.ticks++; this.peak = Math.max(this.peak, ms); }
  roomStep(room: Room, ms: number) { const s = this.state(room); s.peak = Math.max(s.peak, ms); }

  private players(r: Room): Reading[] {
    return r.players.map(p => ({
      ...person(p), connected: p.connected, voice: !!p.voice, muted: !!p.muted,
      ...r.reading(p), net: this.traffic.player(r, p),
    }));
  }

  /** Once a second, independent of the number of panels looking. */
  sample() {
    const at = this.now(), ms = at - this.last;
    this.last = at;
    if (ms <= 0) return;
    this.traffic.sample(this.rooms.values());
    const cpu = process.cpuUsage(), used = cpu.user - this.cpu.user + cpu.system - this.cpu.system;
    this.cpu = cpu;
    const current: ServerPoint = {
      at, ticks: Math.round(this.ticks * 1000 / ms), peakMs: Math.round(this.peak * 10) / 10,
      memory: process.memoryUsage.rss(), cpu: Math.round(used / (ms * 10)), incoming: 0, outgoing: 0,
    };
    this.ticks = this.peak = 0;
    for (const r of this.rooms.values()) {
      const s = this.state(r), players = this.players(r), game = r.game?.info.id ?? '';
      const change = (text: string, p?: Person) => trim(s.changes, { at, text, player: p && person(p), game, match: r.match ? r.matches : 0 }, 40);
      if (r.matches !== s.match || s.phase !== r.phase || s.game !== game) {
        change(r.phase === 'match' ? 'Match started' : r.phase === 'ended' ? 'Match finished' : r.phase === 'setup' ? 'In the lobby' : 'Picking a game');
      }
      s.remember(r);
      for (const p of players) {
        const previous = s.players.find(v => v.id === p.id);
        if (!previous) change(p.connected ? 'Joined' : 'Away', p);
        else if (previous.connected !== p.connected) change(p.connected ? 'Reconnected' : 'Disconnected', p);
        if (s.host !== r.host && p.id === r.host && s.host) change('Became host', p);
        if (p.voice !== !!previous?.voice) change(p.voice ? 'Joined the call' : 'Left the call', p);
        warnings(p, previous, (event, message) => {
          // A single struggling connection shouldn't push every other issue out of the list.
          const name = p.id + event;
          if (at - (s.warningAt.get(name) ?? -Infinity) < 15_000) return;
          s.warningAt.set(name, at);
          this.issue({ event, message, level: 'warn', player: p.id }, r);
        });
      }
      for (const p of s.players) if (!players.some(v => v.id === p.id)) change('Left', p);
      for (const [name, time] of s.warningAt) if (at - time >= 15_000) s.warningAt.delete(name);
      s.players = players; s.phase = r.phase; s.game = game; s.host = r.host;
      const net = rates(this.traffic.room(r));
      current.incoming += net.incoming; current.outgoing += net.outgoing;
      trim(s.samples, {
        at, ...net, ticks: current.ticks, peakMs: Math.round(s.peak * 10) / 10, match: r.phase === 'match' ? r.matches : 0,
        line: r.phase === 'match' ? lengthOf(r) || undefined : undefined,
        players: players.filter(p => p.connected).map(({ id, net, fps }) => ({ id, ...rates(net), fps: fps?.avg, rtt: net.rttMs ?? undefined })),
      });
      s.peak = 0;
    }
    const last = this.history.at(-1);
    if (this.rooms.size && current.ticks < 55 && last && last.ticks >= 55) {
      this.issue({ event: 'server.slow', level: 'warn', message: `Server ran ${current.ticks} of 60 ticks per second` });
    }
    trim(this.history, current);
  }

  archive(r: Room, reason?: string): Diagnostics {
    const s = this.state(r);
    s.remember(r);
    return {
      place: s.place(r), build: this.build, result: reason ?? r.match?.result ?? 'Match over', seconds: Math.round(r.seconds),
      players: [...s.names].map(([id, name]) => ({ id, name })),
      samples: s.samples.filter(p => p.match === r.matches),
      issues: s.issues.filter(i => i.place?.match === r.matches),
    };
  }

  instance(room: Room) { return this.state(room).instance; }

  summaries(): RoomSummary[] {
    return [...this.rooms.values()].reverse().map(r => {
      const s = this.state(r);
      return {
        code: r.code, instance: s.instance, game: r.game?.info.id ?? '', phase: r.phase,
        host: r.host, spectators: r.spectators.size, match: r.matches, seconds: r.match ? Math.round(r.seconds) : undefined,
        players: r.players.map(p => ({ ...person(p), connected: p.connected })),
        issues: s.issues.filter(i => i.place?.match === (r.match ? r.matches : 0)).length,
        journal: r.lastJournal ?? undefined, ...rates(this.traffic.room(r)),
      };
    });
  }

  page(code: string, instance: string, match: number, from?: number) {
    const r = this.rooms.get(code);
    return r && this.state(r).instance === instance && r.matches === match ? r.match?.journalPage?.(from) ?? null : null;
  }

  private detail(r: Room, at: number): RoomDetail {
    const s = this.state(r), settings: Record<string, string> = {};
    for (const [key, value] of Object.entries(r.settings)) {
      const setting = r.game?.info.settings[key];
      settings[setting?.label ?? key] = setting?.options.find(o => o[0] === value)?.[1] ?? String(value);
    }
    return {
      code: r.code, instance: s.instance, players: this.players(r), settings, stats: scoreboard(r),
      result: r.match?.result ?? undefined, changes: s.changes, net: this.traffic.room(r),
      sample: s.samples.at(-1) ?? { at, ticks: 0, peakMs: 0, incoming: 0, outgoing: 0, match: 0, players: [] },
      lines: lengthOf(r),
    };
  }

  update(code: string, saved: number, first: boolean, lastIssue?: string): Update {
    const r = this.rooms.get(code), server = this.history.at(-1) ?? {
      at: this.now(), ticks: 0, peakMs: 0, incoming: 0, outgoing: 0, memory: process.memoryUsage.rss(), cpu: 0,
    };
    const changed = first || this.incidents.at(-1)?.id !== lastIssue;
    const since = changed && !first ? this.incidents.findLastIndex(i => i.id === lastIssue) + 1 : 0;
    return {
      server, build: this.build, uptime: Math.floor(process.uptime()), saved, rooms: this.summaries(),
      detail: r && this.detail(r, server.at),
      issues: changed ? this.incidents.slice(since) : undefined,
      previous: first ? { server: this.history.slice(0, -1), room: r ? this.state(r).samples.slice(0, -1) : [] } : undefined,
    };
  }
}
