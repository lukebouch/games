// A short memory of what just happened, even if nobody had the admin page open yet.
// No game views or connection objects go over this interface.
import { randomBytes } from 'node:crypto';
import { edges, observe, type Band } from '../history.ts';
import type {
  Change,
  Diagnostics,
  Incident,
  IncidentSummary,
  Mark,
  Person,
  Place,
  Reading,
  RoomDetail,
  RoomPoint,
  RoomSummary,
  ServerPoint,
  Update,
} from '../monitor.ts';
import { highLatency, slowFrames } from '../monitor.ts';
import { ROOM_SETTINGS, applies, type Help, type Setting, type Settings } from '../protocol.ts';
import type { Fields, Log } from './log.ts';
import { Room } from './room.ts';
import type { Traffic } from './traffic.ts';

type Rooms = Pick<ReadonlyMap<string, Room>, 'get' | 'size' | 'values'>;

const HISTORY = 120;
export const ISSUES = 200;
/** Characters kept of what went wrong, and of where. */
const MESSAGE = 600;
const STACK = 3000;
/** What is kept of a call that failed. */
const VOICE = ['outcome', 'after', 'mine', 'theirs', 'state', 'retried', 'via'];
const only = (from: object, keys: string[]) =>
  Object.fromEntries(Object.entries(from).filter(([k]) => keys.includes(k)));
export const key = () => randomBytes(8).toString('hex');
export const trim = <T>(list: T[], item: T, limit = HISTORY) => {
  list.push(item);
  if (list.length > limit) list.shift();
};
const rates = (n: { bytesInPerSecond: number; bytesOutPerSecond: number }) => ({
  incoming: Math.round(n.bytesInPerSecond),
  outgoing: Math.round(n.bytesOutPerSecond),
});
// This runs while handling room crashes too. A broken game must not break error reporting.
function lengthOf(r: Room) {
  try {
    return r.match?.journalPage?.(Number.MAX_SAFE_INTEGER)?.total ?? 0;
  } catch {
    return 0;
  }
}
function scoreboard(r: Room) {
  try {
    return r.match?.monitor?.();
  } catch {
    return undefined;
  }
}
/** What a room can have set: of the game it chose, or `own` for its own. */
const settingsOf = (r: Room, own = false): Record<string, Setting> =>
  own ? ROOM_SETTINGS : (r.game?.info.settings ?? {});
const person = ({ id, name }: Person) => ({ id, name });
export function brief(item: Incident): IncidentSummary {
  const { stack, ...rest } = item;
  return stack ? { ...rest, hasStack: true } : rest;
}

/** From a line of the log. No addresses, identity hashes, signalling or credentials. */
export function issueOf(level: 'warn' | 'error', event: string, fields: Fields): Omit<Incident, 'id' | 'at'> {
  const { error, text, why, reason, where, stack, page, stale, player, detail } = fields;
  return {
    event,
    level,
    message: String(error || text || why || reason || event).slice(0, MESSAGE),
    ...(typeof player === 'number' && { player }),
    ...(typeof where === 'string' && { where }),
    ...(typeof stack === 'string' && { stack: stack.slice(0, STACK) }),
    ...(typeof page === 'string' && { build: page }),
    ...(stale === true && { stale }),
    ...(event === 'voice' && typeof detail === 'object' && detail !== null && { detail: only(detail, VOICE) }),
  };
}

function startProfile(net: { reconnections: number; blockedViews: number }) {
  return {
    bands: [] as Band[],
    net,
    simulationMs: 0,
    simulations: 0,
    roomMs: 0,
    histogram: Array<number>(edges.length + 1).fill(0),
  };
}

class Seen {
  profile?: ReturnType<typeof startProfile>;
  readonly instance = key();
  readonly samples: RoomPoint[] = [];
  readonly changes: Change[] = [];
  readonly names = new Map<number, string>();
  readonly issues: Incident[] = [];
  readonly warningAt = new Map<string, number>();
  players: Reading[] = [];
  match = 0;
  peak = 0;
  private stage = '';
  host = 0;
  place(room: Room): Place {
    return { room: room.code, instance: this.instance, match: room.match ? room.matches : 0 };
  }
  change(room: Room, at: number, text: string, player?: Person) {
    trim(
      this.changes,
      { at, text, player: player && person(player), game: room.game?.info.id, match: room.match ? room.matches : 0 },
      40,
    );
  }
  /**
   * The game can stop and restart between two samples. Keep both transitions, without repeating them on the next
   * sample.
   */
  transition(room: Room, at: number, stopped = false) {
    const phase = stopped ? 'ended' : room.phase;
    const stage = [room.game?.info.id, room.matches, phase].join('/');
    if (stage === this.stage) return;
    this.stage = stage;
    const label = {
      pick: 'Picking a game',
      setup: 'In the lobby',
      match: 'Match started',
      ended: stopped ? 'Match stopped early' : 'Match finished',
    };
    this.change(room, at, label[phase]);
  }
  start(room: Room) {
    if (this.match === room.matches) return;
    this.names.clear();
    this.warningAt.clear();
    this.match = room.matches;
  }
  remember(room: Room) {
    this.start(room);
    if (room.match) {
      for (const p of room.players) {
        if (room.reading(p).seated && this.names.size < 100) this.names.set(p.id, p.name);
      }
    }
  }
}

/** Record a change once, when a measurement first crosses the threshold. A cap or battery saver is intentional. */
function warnings(p: Reading, before: Reading | undefined, warn: (event: string, text: string) => void) {
  const net = p.net;
  const was = before?.net;
  if (net.disconnections > (was?.disconnections ?? 0)) warn('connection.lost', 'Connection dropped');
  if (!p.connected) return;
  if (net.blockedViews > (was?.blockedViews ?? 0))
    warn(
      'connection.slow',
      `${net.blockedViews - (was?.blockedViews ?? 0)} game updates skipped while the connection was backed up`,
    );
  if (net.resyncRequests - (was?.resyncRequests ?? 0) >= 3)
    warn('connection.resync', 'Repeated requests for a full game update');
  if (highLatency(p) && (!before || !highLatency(before))) warn('connection.delay', `Round trip took ${net.rttMs} ms`);
  if (slowFrames(p) && (!before || !slowFrames(before)))
    warn('frames.low', `Averaged ${p.fps!.avg} FPS over five seconds`);
}

export class Monitor {
  private rooms: Rooms;
  private traffic: Traffic;
  /** Which page is served now, and which server this is. */
  private version: () => { build: string; serverBuild?: string };
  private now: () => number;
  private seen = new WeakMap<Room, Seen>();
  private history: ServerPoint[] = [];
  private boot = key();
  private cpu = process.cpuUsage();
  private last: number;
  private ticks = 0;
  private spent = 0;
  private peak = 0;
  private incidents: Incident[] = [];
  /** Hears of each issue, once. */
  onIssue?: (issue: Incident) => void;
  /** Hears of each second. */
  onSample?: (point: ServerPoint) => void;
  constructor(
    rooms: Rooms,
    traffic: Traffic,
    version: () => { build: string; serverBuild?: string },
    now: () => number = Date.now,
  ) {
    this.rooms = rooms;
    this.traffic = traffic;
    this.version = version;
    this.now = now;
    this.last = now();
  }

  private state(room: Room) {
    let seen = this.seen.get(room);
    if (!seen) {
      seen = new Seen();
      this.seen.set(room, seen);
    }
    return seen;
  }

  follow(room: Room) {
    const s = this.state(room);
    for (const p of room.players) s.change(room, this.now(), p.connected ? 'Joined' : 'Away', p);
    // The logger can drop match.start during a burst. Always take a fresh baseline.
    room.onMatchStart = () => {
      s.profile = startProfile(this.traffic.room(room));
    };
    room.onSimulation = ms => {
      if (s.profile) {
        s.profile.simulationMs += ms;
        s.profile.simulations++;
      }
    };
    room.onPresence = (p, event) => {
      const text = { join: 'Joined', return: 'Reconnected', disconnect: 'Disconnected', leave: 'Left' };
      s.change(room, this.now(), text[event], p);
      if (event === 'join' || event === 'return') s.remember(room);
    };
  }

  private issue(info: Omit<Incident, 'id' | 'at'>, room?: Room) {
    const item: Incident = { ...info, id: key(), at: this.now() };
    if (room) {
      const seen = this.state(room);
      item.place = seen.place(room);
      item.game = room.game?.info.id;
      // A player can leave or change their name before an admin looks for the report.
      if (item.player != null) item.playerName = room.players.find(p => p.id === item.player)?.name;
      if (room.match) {
        item.seconds ??= Math.round(room.seconds);
        if (item.event !== 'admin.mark') item.line = lengthOf(room) || undefined;
      }
      trim(seen.issues, item, 60);
    }
    trim(this.incidents, item, ISSUES);
    this.onIssue?.(item);
    return item;
  }

  /** An admin did something for someone, for the room's activity. */
  helped(room: Room, p: Person, h: Exclude<Help, { do: 'trim' }>) {
    const did = {
      reload: 'Page reloaded by admin',
      ease: h.do === 'ease' && h.on ? 'Graphics lowered by admin' : 'Graphics put back by admin',
      mute: 'Muted by admin',
      unmute: 'Asked to unmute by admin',
      redial: 'Voice reconnected by admin',
      rename: 'Renamed by admin',
      say: 'Sent a message by admin',
      letin: 'Let into the call by admin',
      remove: 'Taken out by admin',
    };
    this.state(room).change(room, this.now(), did[h.do], p);
  }

  /** The event and play clock are frozen when the admin opens the note, before they type. */
  mark(code: string, mark: Mark) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'match' || this.instance(room) !== mark.instance || mark.match !== room.matches)
      return null;
    if (mark.player !== undefined && !room.players.some(p => p.id === mark.player)) return null;
    if (mark.line > lengthOf(room) || mark.seconds > Math.ceil(room.seconds)) return null;
    return this.issue(
      {
        event: 'admin.mark',
        level: 'warn',
        message: mark.note.trim() || 'Marked for review',
        player: mark.player,
        seconds: mark.seconds,
        line: mark.line || undefined,
      },
      room,
    );
  }

  /**
   * Only the error itself and the parts that help locate it: see issueOf.
   */
  notice: Log = (level, event, fields = {}) => {
    const r = typeof fields.room === 'string' ? this.rooms.get(fields.room) : undefined;
    if (r) this.keepUp(r, event, fields);
    if (level === 'info') return;
    this.issue(issueOf(level, event, fields), r);
  };

  /** Keeps up with what a room does: its matches, and the settings that are changed. */
  private keepUp(r: Room, event: string, fields: Fields) {
    if (event === 'match.start' || event === 'match.end') {
      const seen = this.state(r);
      seen.remember(r);
      seen.transition(r, this.now(), fields.early === true);
      return;
    }
    if ((event !== 'match.configure' && event !== 'room.configure') || typeof fields.key !== 'string') return;
    const info = settingsOf(r, event === 'room.configure')[fields.key];
    const value = info?.options.find(o => o[0] === fields.value)?.[1] ?? fields.value;
    const by = r.players.find(p => p.id === fields.player);
    this.state(r).change(r, this.now(), `${info?.label ?? fields.key} changed to ${value}`, by);
  }

  /** Timings around real simulation ticks, including the cost of broadcasting. */
  step(ms: number) {
    this.ticks++;
    this.spent += ms;
    this.peak = Math.max(this.peak, ms);
  }
  roomStep(room: Room, ms: number) {
    const s = this.state(room);
    s.peak = Math.max(s.peak, ms);
    if (room.phase !== 'match' || !s.profile) return;
    s.profile.roomMs += ms;
    const bucket = Math.ceil(4 * (Math.log2(ms) + 10));
    s.profile.histogram[Math.max(0, Math.min(edges.length, bucket))]++;
  }

  private players(r: Room): Reading[] {
    return r.players.map(p => ({
      ...person(p),
      connected: p.connected,
      voice: !!p.voice,
      muted: !!p.muted,
      ...r.reading(p),
      net: this.traffic.player(r, p),
    }));
  }

  /** Once a second, independent of the number of panels looking. */
  sample() {
    const at = this.now();
    const ms = at - this.last;
    this.last = at;
    if (ms <= 0) return;
    this.traffic.sample(this.rooms.values());
    const cpu = process.cpuUsage();
    const used = cpu.user - this.cpu.user + cpu.system - this.cpu.system;
    this.cpu = cpu;
    const current: ServerPoint = {
      at,
      ticks: Math.round((this.ticks * 1000) / ms),
      tickMs: this.ticks ? Math.round((this.spent / this.ticks) * 100) / 100 : undefined,
      peakMs: Math.round(this.peak * 10) / 10,
      memory: process.memoryUsage.rss(),
      cpu: Math.round(used / (ms * 10)),
      incoming: 0,
      outgoing: 0,
    };
    this.ticks = this.spent = this.peak = 0;
    for (const r of this.rooms.values()) {
      const s = this.state(r);
      const players = this.players(r);
      const change = (text: string, p?: Person) => s.change(r, at, text, p);
      s.transition(r, at);
      s.remember(r);
      for (const p of players) {
        const previous = s.players.find(v => v.id === p.id);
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
      for (const [name, time] of s.warningAt) {
        if (at - time >= 15_000) s.warningAt.delete(name);
      }
      s.players = players;
      s.host = r.host;
      const net = rates(this.traffic.room(r));
      const connected = players.filter(p => p.connected);
      if (s.profile && r.phase === 'match') observe(s.profile.bands, connected.length, net.outgoing);
      current.incoming += net.incoming;
      current.outgoing += net.outgoing;
      trim(s.samples, {
        at,
        ...net,
        ticks: current.ticks,
        tickMs: current.tickMs,
        peakMs: Math.round(s.peak * 10) / 10,
        match: r.phase === 'match' ? r.matches : 0,
        line: r.phase === 'match' ? lengthOf(r) || undefined : undefined,
        players: connected.map(({ id, net, fps, line, muted }) => ({
          id,
          ...rates(net),
          fps: fps?.avg,
          rtt: net.rttMs ?? undefined,
          said: muted ? undefined : line?.speech?.now,
          noise: muted ? undefined : line?.speech?.noise,
        })),
      });
      s.peak = 0;
    }
    const last = this.history.at(-1);
    if (this.rooms.size && current.ticks < 55 && last && last.ticks >= 55) {
      this.issue({
        event: 'server.slow',
        level: 'warn',
        message: `Server ran ${current.ticks} of 60 ticks per second`,
      });
    }
    trim(this.history, current);
    this.onSample?.(current);
  }

  archive(r: Room, reason?: string): Diagnostics {
    const s = this.state(r);
    s.remember(r);
    let profile;
    if (s.profile) {
      const { bands, net, ...work } = s.profile;
      const end = this.traffic.room(r);
      profile = {
        bands: bands.map(b => ({ ...b })),
        work: {
          ...work,
          histogram: [...work.histogram],
          reconnects: end.reconnections - net.reconnections,
          blocked: end.blockedViews - net.blockedViews,
        },
      };
    }
    return {
      profile,
      place: s.place(r),
      ...this.version(),
      result: reason ?? r.match?.result ?? 'Match over',
      seconds: Math.round(r.seconds),
      players: [...s.names].map(([id, name]) => ({ id, name })),
      samples: s.samples.filter(p => p.match === r.matches),
      issues: s.issues.filter(i => i.place?.match === r.matches),
    };
  }

  instance(room: Room) {
    return this.state(room).instance;
  }

  incident(id: string) {
    const recent = this.incidents.find(i => i.id === id);
    if (recent) return recent;
    for (const room of this.rooms.values()) {
      const local = this.seen.get(room)?.issues.find(i => i.id === id);
      if (local) return local;
    }
    return null;
  }

  summaries(): RoomSummary[] {
    return [...this.rooms.values()].reverse().map(r => {
      const s = this.state(r);
      return {
        code: r.code,
        instance: s.instance,
        keepOpenUntil: r.keepOpenUntil,
        game: r.game?.info.id ?? '',
        phase: r.phase,
        host: r.host,
        spectators: r.spectators.size,
        match: r.matches,
        seconds: r.match ? Math.round(r.seconds) : undefined,
        players: r.players.map(p => ({ ...person(p), connected: p.connected })),
        issues: s.issues.filter(i => i.place?.match === (r.match ? r.matches : 0)).length,
        journal: r.lastJournal ?? undefined,
        ...rates(this.traffic.room(r)),
      };
    });
  }

  private find({ room, instance, match }: Place) {
    const r = this.rooms.get(room);
    return r && this.instance(r) === instance && r.matches === match ? r : undefined;
  }

  page(place: Place, from?: number) {
    return this.find(place)?.match?.journalPage?.(from) ?? null;
  }
  snapshot(place: Place) {
    return this.find(place)?.snapshot() ?? null;
  }

  private detail(r: Room, at: number): RoomDetail {
    const s = this.state(r);
    const settings: Record<string, string> = {};
    for (const own of [false, true]) {
      const all = settingsOf(r, own);
      const now: Settings = own ? r.roomSettings : r.settings;
      for (const [key, { label, options }] of Object.entries(all)) {
        if (applies(all, now, key)) settings[label] = options.find(o => o[0] === now[key])?.[1] ?? String(now[key]);
      }
    }
    return {
      code: r.code,
      instance: s.instance,
      players: this.players(r),
      ...(r.lobbyMessage && { lobbyMessage: r.lobbyMessage }),
      settings,
      stats: scoreboard(r),
      result: r.match?.result ?? undefined,
      changes: s.changes,
      relay: !!Room.relay(),
      evened: !!r.roomSettings.leveling,
      net: this.traffic.room(r),
      sample: s.samples.at(-1) ?? { at, ticks: 0, peakMs: 0, incoming: 0, outgoing: 0, match: 0, players: [] },
      lines: lengthOf(r),
    };
  }

  /** The rooms open here, and more of the one with that code: with `first`, also what it has been through. */
  look(code: string, first: boolean): Look {
    const r = this.rooms.get(code);
    const seen = first && r && this.state(r);
    return {
      rooms: this.summaries(),
      ...(r && { detail: this.detail(r, this.history.at(-1)?.at ?? this.now()) }),
      ...(seen && { samples: seen.samples.slice(0, -1), issues: seen.issues }),
    };
  }

  update(code: string, saved: number, first: boolean, lastIssue?: string): Update {
    const { boot, history, incidents } = this;
    const all = { boot, history, incidents, ...this.version() };
    return updateOf(all, this.look(code, first), { saved, first, lastIssue, now: this.now() });
  }
}

/** What there is to see of one thread's rooms. */
export type Look = { rooms: RoomSummary[]; detail?: RoomDetail; samples?: RoomPoint[]; issues?: Incident[] };
type Whole = {
  boot: string;
  build: string;
  serverBuild?: string;
  history: ServerPoint[];
  incidents: Incident[];
};
/** What an admin page is sent. The first has everything lately, and each after it only what is new. */
export function updateOf(
  { history, incidents, ...version }: Whole,
  { rooms, detail, samples = [], issues = [] }: Look,
  { saved, first, lastIssue, now }: { saved: number; first: boolean; lastIssue?: string; now: number },
): Update {
  const server = history.at(-1) ?? {
    at: now,
    ticks: 0,
    peakMs: 0,
    incoming: 0,
    outgoing: 0,
    memory: process.memoryUsage.rss(),
    cpu: 0,
  };
  const changed = first || incidents.at(-1)?.id !== lastIssue;
  const since = changed && !first ? incidents.findLastIndex(i => i.id === lastIssue) + 1 : 0;
  const recent = new Set(incidents.map(i => i.id));
  return {
    server,
    ...version,
    uptime: Math.floor(process.uptime()),
    saved,
    rooms,
    detail,
    issues: changed ? incidents.slice(since).map(brief) : undefined,
    previous: first
      ? {
          server: history.slice(0, -1),
          room: samples,
          // Only send room issues that have already fallen out of the global list.
          issues: issues.filter(i => !recent.has(i.id)).map(brief),
        }
      : undefined,
  };
}
