import { MAX_PLAYERS, MAX_SPECTATORS, SEATS, SPECTATOR, TICK, allowed, cleanSettings, defaultsOf, seatsFor, type Bench, type DeviceInfo, type FrameDetail, type FrameRates, type Person, type Phase, type ServerMsg, type Settings, type Tune, type Wire } from '../protocol.ts';
import type { Match, ServerGame } from './match.ts';
import { Music, clock } from './music.ts';
import { deliver } from '../../kit/game.ts';
import { Tracker } from '../delta.ts';
import { errorOf, quiet, type Log } from './log.ts';

/**
 * `slow` says their connection has too much still on its way to take more views now. They are sent the next one whole instead.
 * `trusted` is that a host let them into the voice call, or that they were the host in it: they may join it again without asking.
 * `wait` is the tick before which they may not ask again, and `noes` how often the host said no.
 * `admin` is that their connection came from someone signed in to the admin page. It is never shown to anyone.
 */
export type Player = Person & { token: string; send: ((s: string) => void) | null; gone: number; slow?: () => boolean; trusted?: boolean; wait?: number; noes?: number; admin?: boolean };
export type Spectator = { send: (s: string) => void; close: () => void; slow?: () => boolean };

/** Seconds before someone the host said no to may ask to join the call again, doubled each time after, up to the most. */
const REFUSED = 60, MOST_REFUSED = 15 * 60;
/** Seconds before someone who stopped asking may ask again, so asking can't flash up again and again for the host. */
const CANCELLED = 5;
/** How often a browser's resync is honoured at most, in broadcasts: once a second. */
const RESYNC = 30;
/** What one browser has been sent of a match. */
type Seen = {
  /** The count of the last view it was sent. Only if that was the one before is it sent a change; -1 sends the next whole. */
  at: number;
  /** Whether it was sent a change since its last whole view: only then can it be out of step. */
  changed: boolean;
  /** When a resync of its was last honoured, and whether another waits for a second to have passed since. */
  asked: number; waits: boolean;
  /** Views were left out while its connection was slow, and with them their events: the next must carry everything. */
  missed: boolean;
};
/** Leaves a view out, so the next is sent whole. */
const skip = (r: Seen) => { r.at = -1; r.changed = false; r.waits = false; r.missed = true; };
const unseen = (): Seen => ({ at: -1, changed: false, asked: -RESYNC, waits: false, missed: false });

/**
 * What one match has sent: the view as it was last (in its game's wire shape, if it has one), each player's own (one for all
 * spectators, who are sent the same), and what each has been sent. Only someone sent the one before gets a change: everyone
 * else gets everything.
 */
class Sent {
  readonly match: Match;
  /** Its game's, if its views travel in another shape. */
  readonly wire: Wire | undefined;
  count = 0;
  readonly view = new Tracker();
  readonly players = new WeakMap<Player, Seen & { own: Tracker }>();
  readonly watchers = new Tracker();
  readonly spectators = new WeakMap<Spectator, Seen>();
  constructor(match: Match, wire: Wire | undefined) { this.match = match; this.wire = wire; }
  /** Whether they are sent the next view whole, a resync that has waited long enough included. */
  behind(r: Seen | undefined) {
    if (!r) return true;
    if (r.waits && this.count - r.asked >= RESYNC) { r.waits = false; r.asked = this.count; r.at = -1; }
    return r.at !== this.count - 1;
  }
}

// How to read what the room adds to a journal's header.
const FPS_LEGEND = 'One about every 5 s per player. id, and server time t in seconds at receipt. min and max of half-second FPS samples, avg FPS over the whole window. '
  + 'p: [p50, p95, p99] ms between frames. slow: frames over 50 ms. cpu: main-thread ms per frame [simulation and updates, render submission]; their sum against 1000/avg says how much of each frame the CPU is busy. '
  + 'gpu: GPU ms per frame from EXT_disjoint_timer_query, left out when the browser cannot time it (see devices.timer) or every reading was disjoint. '
  + 'lt: long tasks (50 ms or more of main-thread work) since the last sample [count, total ms]. r: renderer on the last frame [draw calls, triangles, shader programs, geometries, textures]. '
  + 'q: [lighting level, pixel ratio] the automatic quality was drawing at. at: [x, y, z, yaw, pitch] of the player, or of the camera while out, in metres and radians. '
  + 'o: render switches an admin had set for them: noShadows, ratio (pixel ratio cap), noWater, far (draw distance cap in metres), noRobots.';
const DEVICES_LEGEND = 'One per player per match, as first drawn. vendor and renderer: the GPU, unmasked where the browser allows. gl: WebGL version. tex: largest texture. timer: GPU time can be measured. '
  + 'cores: navigator.hardwareConcurrency. memory: navigator.deviceMemory in GB (rounded down by the browser). charging: plugged in, where the browser says. '
  + 'buffer: drawing buffer in pixels. screen: CSS pixels. dpr: devicePixelRatio. hz: refresh rate guessed from the fastest frames seen, low if every frame is slow. '
  + 'lighting: the lighting chosen in settings. saver: battery saver on. ua: user agent.';
const BENCH_LEGEND = 'Benchmark flythroughs a player ran: the camera flies a fixed path over the map, in equal stretches of time. Each part: fps, p95 frame ms, slow frames over 50 ms, '
  + 'sim and render CPU ms per frame, gpu ms per frame (left out when it cannot be timed), calls and triangles at most, and x, z of the camera halfway through it.';

/** A group of players under one code. It outlives the matches they play. */
export class Room {
  players: Player[] = [];
  readonly spectators = new Set<Spectator>();
  phase: Phase = 'pick';
  game: ServerGame | null = null;
  match: Match | null = null;
  host = 0; empty = 0; matches = 0;
  readonly music: Music;
  readonly code: string;
  private games: ServerGame[];
  private saved = new Map<string, Settings>(); // per game, so switching games and back loses nothing
  private nextId = 1;
  private calls = 0;
  private ticks = 0;
  /** Who has a seat in the match, and how many it has. Everyone else in the room watches it. */
  private seated = new Set<number>();
  private seats = 0;
  private dirty = true;
  private sent: Sent | null = null;
  /** The tick the match started on. */
  private began = 0;
  private rates: (FrameRates & FrameDetail & { t: number; id: number })[] = [];
  /** What each player draws on, once a match, with their browser's user agent. Only ever in the journal. */
  private devices = new Map<number, DeviceInfo & { t: number; id: number; ua: string }>();
  /** Render switches an admin set for each player this match (see `tune`). */
  private tunes = new Map<number, Tune>();
  /** Benchmark flythroughs run this match. */
  private benches: { t: number; id: number; map: string; parts: Record<string, number>[] }[] = [];
  private lastReport = new Map<number, number>();
  private log: Log;
  /** Keeps a match's journal once it is over, and gives its id. */
  private keep: (game: string, text: string) => string;
  /** The last match's journal, if it kept one. */
  private journal: string | null = null;
  constructor(code: string, games: ServerGame[], now: () => number = clock, log: Log = quiet, keep: (game: string, text: string) => string = () => '') {
    this.code = code; this.games = games; this.log = log; this.keep = keep; this.music = new Music(now); this.music.cue('lobby');
  }

  /** What is written down with anything that happens in it. Never anyone's name. */
  facts() {
    return {
      room: this.code, game: this.game?.info.id ?? '', phase: this.phase, players: this.players.filter(p => p.connected).length,
      spectators: this.spectators.size, matches: this.matches, ...(this.match && { matchSeconds: Math.round((this.ticks - this.began) * TICK) }),
    };
  }

  get settings(): Settings { return this.game ? this.saved.get(this.game.info.id)! : {}; }

  /** `slow` is as for Player. `again` is the same page on a new connection, still in the voice call it was in, if any. */
  join(name: string, token: string, send: (s: string) => void, slow?: () => boolean, again = false): Player | string {
    const back = this.players.find(p => p.token === token);
    if (!back && this.players.length >= MAX_PLAYERS) return 'That room is full.';
    const used = this.players.map(p => p.color);
    const p = back ?? { id: this.nextId++, name, color: [...Array(MAX_PLAYERS).keys()].find(c => !used.includes(c))!, token, send, slow, connected: true, gone: 0 };
    if (back) {
      // A page that reconnected keeps its place in the call. A new one, after a refresh or in another tab, isn't in it.
      Object.assign(back, { send, slow, connected: true, gone: 0, name, ...(!again && { voice: 0, asking: undefined }) });
      const r = this.sent?.players.get(back);
      if (r) r.at = -1; // on another socket, so it has nothing to build on
    }
    else this.players.push(p);
    if (!this.players.some(q => q.id === this.host)) this.host = p.id;
    if (this.match && (this.seated.has(p.id) || this.seat(p))) this.match.join(p.id, p.color);
    // Back on a new page, the switches an admin set for them still hold.
    const o = this.phase === 'match' && this.tunes.get(p.id);
    if (o) this.say(p, { t: 'tune', match: this.matches, o });
    this.dirty = true;
    return p;
  }

  /** Someone only disconnected keeps their place in the call for when they are back: they may still hear it meanwhile. */
  leave(p: Player, forGood = false) {
    Object.assign(p, { send: null, slow: undefined, connected: false, gone: forGood ? Infinity : 0, ...(forGood && { voice: 0, asking: undefined }) });
    if (this.seated.has(p.id)) this.match?.leave(p.id);
    this.dirty = true;
  }

  /** Spectators only look on: they take no seat, can't play or host, and don't keep the room open. */
  watch(s: Spectator): string | null {
    if (this.spectators.size >= MAX_SPECTATORS) return 'That room has too many spectators.';
    this.spectators.add(s);
    this.match?.watch?.();
    this.dirty = true;
    return null;
  }
  unwatch(s: Spectator) { if (this.spectators.delete(s)) this.dirty = true; }
  /**
   * Their browser lost track of the views, so the next is sent whole: unless it can't have, never having been sent a change
   * since its last whole view, and at most once a second, a later one waiting for its turn. Asking costs a whole view.
   */
  resync(who: Player | Spectator) {
    const sent = this.sent, r = sent?.players.get(who as Player) ?? sent?.spectators.get(who as Spectator);
    if (!sent || !r || !r.changed || r.at < 0) return;
    if (sent.count + 1 - r.asked >= RESYNC) { r.asked = sent.count + 1; r.at = -1; r.waits = false; } else r.waits = true;
  }

  /** `picks` are the host's remembered settings, used the first time this room opens the game. */
  pick(p: Player, id: unknown, picks?: unknown) {
    if (p.id !== this.host || this.phase === 'match') return;
    const game = this.games.find(g => g.info.id === id);
    if (!game && id !== '') return;
    this.game = game ?? null; this.match = this.sent = null; this.phase = game ? 'setup' : 'pick';
    if (game && !this.saved.has(game.info.id)) this.saved.set(game.info.id, { ...defaultsOf(game.info.settings), ...cleanSettings(game.info.settings, picks) });
    this.dirty = true;
  }

  /** During setup, or a `live` one partway through, so the rules of a match never change unless the game says they may. */
  configure(p: Player, key: unknown, value: unknown) {
    if (p.id !== this.host || this.phase === 'pick' || !allowed(this.game!.info.settings, key, value)) return;
    if (this.phase !== 'setup' && !this.game!.info.settings[key].live) return;
    if (this.settings[key] === value) return;
    this.settings[key] = value as number;
    this.dirty = true;
    if (this.phase === 'match') {
      this.match!.configure?.({ ...this.settings });
      this.log('info', 'match.configure', { ...this.facts(), key, value: value as number });
    }
  }
  reset(p: Player) {
    if (p.id !== this.host || this.phase !== 'setup') return;
    Object.assign(this.settings, defaultsOf(this.game!.info.settings));
    this.dirty = true;
  }

  start(p: Player) {
    if (p.id !== this.host || (this.phase !== 'setup' && this.phase !== 'ended')) return;
    const [min] = this.game!.info.players, count = this.players.filter(q => q.connected).length, seats = seatsFor(this.game!.info, this.settings);
    if (count < min || count > seats) return;
    // Those away keep a seat too while there is one, as they always have; those here come first.
    this.seated = new Set(); this.seats = seats;
    for (const q of [...this.players.filter(q => q.connected), ...this.players.filter(q => !q.connected)]) this.seat(q);
    this.sent = null;
    this.match = this.game!.start({ players: () => this.players.filter(q => this.seated.has(q.id)), settings: { ...this.settings }, music: this.music, admin: id => !!this.players.find(q => q.id === id)?.admin });
    this.phase = 'match'; this.matches++; this.began = this.ticks; this.journal = null;
    this.rates = []; this.lastReport.clear(); this.devices.clear(); this.tunes.clear(); this.benches = [];
    this.dirty = true;
    this.log('info', 'match.start', { ...this.facts(), seats, seated: this.seated.size, settings: this.settings });
  }

  /**
   * Gives them a seat in the match, if one is free. A seat's color is one the game knows: below SEATS, or its most if that is more.
   * Someone without a seat gives theirs up for it, so everyone in the room still wears their own.
   */
  private seat(p: Player) {
    if (this.seated.size >= this.seats) return false;
    if (p.color >= Math.max(SEATS, this.seats)) {
      const worn = this.players.filter(q => this.seated.has(q.id)).map(q => q.color), c = [...Array(MAX_PLAYERS).keys()].find(c => !worn.includes(c))!;
      const other = this.players.find(q => q.color === c);
      if (other) other.color = p.color;
      p.color = c;
    }
    this.seated.add(p.id);
    this.dirty = true;
    return true;
  }

  /** After a match, or partway through to end it early for everyone. */
  toSetup(p: Player) {
    if (p.id !== this.host || (this.phase !== 'match' && this.phase !== 'ended')) return;
    if (this.phase === 'match') { this.music.cue('lobby'); this.log('info', 'match.end', { ...this.facts(), early: true }); this.write(); } // once ended, lobby music is already on
    this.phase = 'setup'; this.match = this.sent = null;
    this.dirty = true;
  }

  /** Only in the lobby, never during a match or on its result. Nobody away can be made host. */
  handOver(p: Player, id: unknown) {
    if (p.id !== this.host || (this.phase !== 'pick' && this.phase !== 'setup') || id === p.id) return;
    this.makeHost(id);
  }

  /** From the admin page, at any time, as from the host. Only someone here can be made host. Whether they are it now. */
  makeHost(id: unknown) {
    const q = this.players.find(q => q.id === id && q.connected);
    if (!q) return false;
    this.host = q.id;
    // Made host, and the host is always let into the call.
    if (q.asking) this.enter(q);
    this.dirty = true;
    return true;
  }

  /**
   * The voice call. Browsers talk to each other, so the room only keeps who is in it. It goes on from match to match.
   * The host is let in at once, and so is anyone let in before while they have been in the room. Anyone else asks, and is
   * in only once the host says yes: until then nobody is told of them, and nothing of theirs is passed on.
   */
  call(p: Player, on: boolean, muted: boolean) {
    p.muted = muted;
    this.dirty = true;
    if (!on) {
      if (p.asking) p.wait = Math.max(p.wait ?? 0, this.ticks + CANCELLED / TICK);
      p.voice = 0; p.asking = undefined;
      return;
    }
    if (p.voice || p.id === this.host || p.trusted) return this.enter(p);
    if (p.asking) return;
    const wait = Math.ceil(((p.wait ?? 0) - this.ticks) * TICK);
    if (wait > 0) return this.say(p, { t: 'nocall', refused: !!p.noes, wait });
    p.asking = true;
  }
  /** The host lets someone asking into the call, or says no. Someone told no can't ask again for a while, longer each time. */
  answer(p: Player, id: unknown, yes: boolean) {
    const q = this.players.find(q => q.id === id && q.asking);
    if (p.id !== this.host || !q) return;
    this.dirty = true;
    if (yes) return this.enter(q);
    q.asking = undefined; q.noes = (q.noes ?? 0) + 1;
    const wait = Math.min(MOST_REFUSED, REFUSED * 2 ** (q.noes - 1));
    q.wait = this.ticks + wait / TICK;
    this.say(q, { t: 'nocall', refused: true, wait });
  }
  private enter(p: Player) {
    Object.assign(p, { voice: p.voice || ++this.calls, asking: undefined, trusted: true });
    this.dirty = true;
    this.say(p, { t: 'call', call: p.voice! });
  }
  private say(p: Player, m: ServerMsg) { p.send?.(JSON.stringify(m)); }
  /** Passes on what one browser says to another to set the call up. Late words, from or for a call that is over, go no further. */
  signal(p: Player, to: number, call: number, mine: number, data: string) {
    const q = this.players.find(o => o.id === to);
    if (q && q !== p && mine && p.voice === mine && call && q.voice === call) q.send?.(JSON.stringify({ t: 'signal', from: p.id, call: mine, data } satisfies ServerMsg));
  }

  /** Seconds since the match began, to the hundredth. */
  private get since() { return Math.round((this.ticks - this.began) * TICK * 100) / 100; }
  /** Whether what they say is about the match on now, which they have a seat in. */
  private inMatch(p: Player, match: number) { return this.phase === 'match' && match === this.matches && this.seated.has(p.id); }

  fps(p: Player, match: number, report: FrameRates & FrameDetail) {
    const { min, max, avg } = report;
    if (!this.inMatch(p, match) || min > avg || avg > max) return;
    // Allow for network jitter, but bound both the report rate and memory for long matches.
    const t = this.since;
    if (t - (this.lastReport.get(p.id) ?? -Infinity) < 4 || this.rates.length >= 20_000) return;
    this.lastReport.set(p.id, t);
    const { p: pct, slow, cpu, gpu, lt, r, q, at, o } = report;
    this.rates.push({ t, id: p.id, min, max, avg, ...(pct && { p: pct }), ...(slow !== undefined && { slow }), ...(cpu && { cpu }), ...(gpu !== undefined && { gpu }),
      ...(lt && { lt }), ...(r && { r }), ...(q && { q }), ...(at && { at }), ...(o && Object.keys(o).length && { o }) });
  }

  /** What they draw on, kept once a match. `ua` is their browser's user agent, as the server saw it. */
  device(p: Player, match: number, info: DeviceInfo, ua: string) {
    if (!this.inMatch(p, match) || this.devices.has(p.id)) return;
    this.devices.set(p.id, { t: this.since, id: p.id, ...info, ua: ua.slice(0, 200) });
  }

  /** An admin sets render switches for someone in the match, as {} to clear them. They hold until the match ends. */
  tune(p: Player, id: number, o: Tune) {
    const q = this.players.find(q => q.id === id);
    if (!p.admin || this.phase !== 'match' || !q || !this.seated.has(id)) return;
    if (Object.keys(o).length) this.tunes.set(id, o); else this.tunes.delete(id);
    this.say(q, { t: 'tune', match: this.matches, o });
    this.log('info', 'match.tune', { ...this.facts(), id, o });
  }

  /** A benchmark flythrough's results. A few a match at most. */
  bench(p: Player, match: number, map: string, parts: Bench[]) {
    if (!this.inMatch(p, match) || this.benches.filter(b => b.id === p.id).length >= 5 || this.benches.length >= 50) return;
    this.benches.push({ t: this.since, id: p.id, map, parts: parts.map(([fps, p95, slow, sim, render, gpu, calls, triangles, x, z]) =>
      ({ fps, p95, slow, sim, render, ...(gpu >= 0 && { gpu }), calls, triangles, x, z })) });
  }

  /** One sent during an earlier match can arrive after a rematch starts, and goes no further. */
  input(p: Player, match: number, data: unknown) { if (this.phase === 'match' && match === this.matches && this.seated.has(p.id)) deliver(this.game!, this.match!, p.id, data); }

  tick() {
    this.empty = this.players.some(p => p.connected) ? 0 : this.empty + TICK;
    for (const p of this.players) if (!p.connected) p.gone += TICK;
    const gone = this.players.filter(p => p.gone >= 15);
    if (gone.length) {
      this.players = this.players.filter(p => p.gone < 15);
      for (const p of gone) if (this.seated.delete(p.id)) this.match?.remove(p.id);
      // A seat given up goes to whoever is here watching for one.
      if (this.match) for (const p of this.players) if (p.connected && !this.seated.has(p.id) && this.seat(p)) this.match.join(p.id, p.color);
      this.dirty = true;
    }
    // The host keeps the role through a refresh; it passes on only once they are gone for good. Someone let into the call
    // comes first, even if they are away a moment, so the role never goes to whoever else is there and with it the call.
    if (this.players.length && !this.players.some(p => p.id === this.host)) {
      const { players: all } = this;
      this.host = (all.find(p => p.connected && p.trusted) ?? all.find(p => p.trusted) ?? all.find(p => p.connected) ?? all[0]).id;
      this.dirty = true;
    }
    // The host is always let in, so whoever becomes it while asking is.
    const host = this.players.find(p => p.id === this.host);
    if (host?.asking) this.enter(host);

    // Waiting to start, the game may get ready for the match its settings make.
    if ((this.phase === 'setup' || this.phase === 'ended') && this.players.some(p => p.connected)) this.game!.prepare?.(this.settings);
    if (this.phase === 'match') {
      this.match!.tick();
      if (this.match!.result) { this.phase = 'ended'; this.dirty = true; this.log('info', 'match.end', this.facts()); this.write(); }
    }
    if (++this.ticks % 2 === 0) this.broadcast();
  }

  /** Keeps the match's journal, if it has one. */
  private write() {
    let text = this.match?.journal?.();
    if (!text) return;
    try {
      if (this.rates.length || this.devices.size || this.benches.length) {
        // Keep the game events in order and the result last. Only rewrite the match header.
        const end = text.indexOf('\n');
        const header = JSON.parse(text.slice(0, end));
        header.legend ??= {};
        if (this.rates.length) { header.fps = this.rates; header.legend.fps = FPS_LEGEND; }
        if (this.devices.size) { header.devices = [...this.devices.values()]; header.legend.devices = DEVICES_LEGEND; }
        if (this.benches.length) { header.bench = this.benches; header.legend.bench = BENCH_LEGEND; }
        text = JSON.stringify(header) + text.slice(end);
      }
      this.journal = this.keep(this.game!.info.id, text) || null;
    } catch (e) { this.log('error', 'journal.failed', { ...this.facts(), ...errorOf(e) }); }
  }

  private broadcast() {
    // The room goes first, so a browser has the game open before its first view arrives.
    if (this.dirty || this.music.dirty) {
      const msg = JSON.stringify({
        t: 'room', room: {
          spectators: this.spectators.size, phase: this.phase, game: this.game?.info.id ?? '', settings: this.settings, host: this.host, matches: this.matches,
          result: this.match?.result ?? null, music: this.music.cues, clock: this.music.now(),
          players: this.players.map(({ id, name, color, connected, voice, muted, asking }) => ({ id, name, color, connected, ...(voice && { voice, muted }), ...(asking && { asking }) })),
          ...(this.match && { seated: [...this.seated] }),
          ...(this.journal && { journal: this.journal }),
        },
      } satisfies ServerMsg);
      for (const p of this.players) p.send?.(msg);
      for (const s of this.spectators) s.send(msg);
      this.dirty = this.music.dirty = false;
    }
    const m = this.match;
    if (!m) return;
    if (this.sent?.match !== m) this.sent = new Sent(m, this.game!.wire);
    const sent = this.sent;
    // Anyone whose views were left out while they were slow lost those views' events too, so this one carries everything.
    const back = (r: Seen | undefined, slow?: () => boolean) => !!r?.missed && !slow?.();
    if (this.players.some(p => p.send && back(sent.players.get(p), p.slow)) || [...this.spectators].some(s => back(sent.spectators.get(s), s.slow))) m.watch?.();
    const count = ++sent.count, n = count % 10, made = m.view(), view = sent.wire ? sent.wire.pack(made) : made;
    // Anyone sent it whole has it as it is now, before any viewFor, which may change what it holds.
    let whole = '';
    for (const p of this.players) if (p.send && !p.slow?.() && sent.behind(sent.players.get(p))) { whole = `{"t":"view","n":${n},"view":${JSON.stringify(view) ?? 'null'},"own":`; break; }
    if (!whole) for (const s of this.spectators) if (!s.slow?.() && sent.behind(sent.spectators.get(s))) { whole = `{"t":"view","n":${n},"view":${JSON.stringify(view) ?? 'null'},"own":`; break; }
    // The change is written once, and put together for each.
    const d = sent.view.update(view), change = `{"t":"v","n":${n}` + (d === undefined ? '' : `,"d":${d}`);
    for (const p of this.players) {
      const send = p.send;
      if (!send) continue;
      const own = m.viewFor?.(this.seated.has(p.id) ? p.id : SPECTATOR) ?? null;
      let r = sent.players.get(p);
      if (!r) sent.players.set(p, r = { ...unseen(), own: new Tracker() });
      const behind = sent.behind(r), o = r.own.update(own);
      // A slow connection is sent nothing rather than more to wait behind, and the next it is sent is whole and as things are then.
      if (p.slow?.()) { skip(r); continue; }
      r.missed = false;
      r.at = count; r.changed = !behind; // before sending, so that a resync it brings about stands
      if (behind) r.waits = false;
      send(behind ? whole + (JSON.stringify(own) ?? 'null') + '}' : o === undefined ? change + '}' : `${change},"o":${o}}`);
    }
    if (!this.spectators.size) return;
    const own = m.viewFor?.(SPECTATOR) ?? null, o = sent.watchers.update(own), told = o === undefined ? change + '}' : `${change},"o":${o}}`;
    let anew = '';
    for (const s of this.spectators) {
      let r = sent.spectators.get(s);
      if (!r) sent.spectators.set(s, r = unseen());
      const behind = sent.behind(r);
      if (s.slow?.()) { skip(r); continue; }
      r.missed = false;
      r.at = count; r.changed = !behind;
      if (behind) r.waits = false;
      s.send(behind ? (anew ||= whole + (JSON.stringify(own) ?? 'null') + '}') : told);
    }
  }
}
