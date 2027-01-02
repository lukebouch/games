import {
  IDLE_MINUTES,
  MAX_LOBBY_MESSAGE,
  MAX_PLAYERS,
  MAX_SPECTATORS,
  ROOM_SETTINGS,
  SEATS,
  TICK,
  allowed,
  cleanSettings,
  changeSetting,
  defaultsOf,
  seatsFor,
  type Bench,
  type Device,
  type Drawing,
  type FrameDetail,
  type FrameRates,
  type Help,
  type Phase,
  type Relay,
  type RoomSettings,
  type RoomView,
  type ServerMsg,
  type Settings,
  type Tune,
  type VoiceState,
} from '../protocol.ts';
import { timed } from '../../kit/spare.ts';
import type { Match, Playlist, ServerGame } from './match.ts';
import { Music, clock } from './music.ts';
import { deliver } from '../../kit/game.ts';
import { Ahead } from './ahead.ts';
import { Former } from './former.ts';
import { helpable, supportOf } from './help.ts';
import type { Player, SavedRoom } from './player.ts';
import { restorePlayers, savePlayers, shownPlayers, successor, welcome } from './player.ts';
import { CANCELLED, MOST_REFUSED, REFUSED } from './limits.ts';
import { errorOf, quiet, type Log } from './log.ts';
import { Reports } from './reports.ts';
import { MatchViews } from './views.ts';

export type { Player, SavedRoom } from './player.ts';
export type Keep = (game: string, text: string, room: Room, reason?: string) => string;
export type Spectator = { send: (s: string) => void; close: () => void; slow?: () => boolean };

/**
 * Seconds a restored room waits for its players to come back, which is longer than a refresh: the swap itself takes a
 * while.
 */
export const RESTORED_GRACE = 180;
/** Seconds someone who disconnected keeps their place. */
const AWAY_GRACE = 15;
/** Seconds a room without anyone connected stays open. */
export const EMPTY_GRACE = 60;
/** Seconds of nothing before someone in Quick Play is let go. */
const QUICK_IDLE = 90;
/** Seconds between one Quick Play match and the next. */
const BETWEEN_MATCHES = 12;

/** A group of players under one code. It outlives the matches they play. */
export class Room {
  /** The relay for voice calls, if there is one now: the same for every room. */
  static relay: () => Relay | undefined = () => undefined;
  readonly code: string;
  phase: Phase = 'pick';
  players: Player[] = [];
  readonly spectators = new Set<Spectator>();
  /** How much louder an admin has people for everyone, by their token, so it holds if they leave and come back. */
  private readonly trims = new Map<string, number>();
  host = 0;
  lobbyMessage = '';
  /** Persistent rooms wait for an admin to host, even if the time to keep them empty has passed. */
  keepOpenUntil?: SavedRoom['keepOpenUntil'];
  game: ServerGame | null = null;
  match: Match | null = null;
  /** How many have started. */
  matches = 0;
  /** Only in Quick Play. */
  playlist?: Playlist;
  /** The room's own settings, which hold whatever it plays. */
  readonly roomSettings = defaultsOf(ROOM_SETTINGS) as RoomSettings;
  readonly music: Music;
  /** Seconds since anyone was connected. */
  empty = 0;

  // For whoever watches over the rooms (monitor.ts).
  onMatchStart?: () => void;
  onSimulation?: (ms: number) => void;
  /** A visit can begin and end between samples. Names stay out of the daily server logs. */
  onPresence?: (player: Player, event: 'join' | 'return' | 'disconnect' | 'leave') => void;

  private votes: Record<number, string> = {};
  private games: ServerGame[];
  /** Which of those are locked games that a game code opened here. */
  private unlocked: string[] = [];
  private log: Log;
  /** Keeps a match's journal once it is over, and gives its id. */
  private keep?: Keep;
  private ticks = 0;
  private nextId = 1;
  /** Voice calls joined so far, to number the next. */
  private calls = 0;
  /** Whether anything in the room changed since it was last sent. */
  private dirty = true;
  /** Settings per game, so switching games and back loses nothing. */
  private saved = new Map<string, Settings>();
  /** Who last changed a setting. */
  private setBy = 0;
  /**
   * The tick each last did something on. In a room with a code, only for those whose page says: one from before it did
   * is never idle.
   */
  private activity = new Map<number, number>();

  /** Who has a seat in the match, and how many it has. Everyone else in the room watches it. */
  private seated = new Set<number>();
  private readonly former = new Former();
  private seats = 0;
  /** The ticks the match started and finished on. */
  private began = 0;
  private finished = 0;
  private views: MatchViews | null = null;
  private reports = new Reports();
  /** The last match's journal, if it kept one. */
  private journal: string | null = null;
  /** What Quick Play has on next, once a match is over, and the ticks until then. */
  private next?: ReturnType<Playlist['next']>;
  private countdown = 0;
  private readonly ahead = new Ahead(e => this.log('error', 'ahead.failed', { ...this.facts(), ...errorOf(e) }));

  constructor(code: string, games: ServerGame[], now: () => number = clock, log: Log = quiet, keep?: Keep) {
    this.code = code;
    this.games = games;
    this.log = log;
    this.keep = keep;
    this.music = new Music(now);
    this.music.cue('lobby');
  }

  static quick(code: string, game: ServerGame, log: Log = quiet, keep?: Keep) {
    if (!game.playlist) throw new Error('No playlist');
    const r = new Room(code, [game], clock, log, keep);
    r.playlist = game.playlist();
    r.game = game;
    r.phase = 'setup';
    r.saved.set(game.info.id, r.playlist.next().settings);
    return r;
  }

  /** What it keeps through a restart. A match on now is lost: the room comes back to the game's setup. */
  save(): SavedRoom {
    return {
      code: this.code,
      host: this.host,
      ...(this.keepOpenUntil !== undefined && { keepOpenUntil: this.keepOpenUntil }),
      nextId: this.nextId,
      game: this.game?.info.id ?? '',
      settings: Object.fromEntries(this.saved),
      roomSettings: this.roomSettings,
      ...(this.lobbyMessage && { lobbyMessage: this.lobbyMessage }),
      ...(this.unlocked.length && { unlocked: this.unlocked }),
      players: savePlayers(this.players),
    };
  }
  /**
   * Back from what `save` kept, with everyone away until they reconnect, for longer than usual. Settings are checked
   * again, as the games may have changed.
   */
  static restore(
    saved: SavedRoom,
    games: ServerGame[],
    now: () => number = clock,
    log: Log = quiet,
    keep?: Keep,
  ): Room {
    const r = new Room(saved.code, games, now, log, keep);
    for (const [id, picks] of Object.entries(saved.settings ?? {})) {
      const g = games.find(g => g.info.id === id);
      if (g) r.saved.set(id, { ...defaultsOf(g.info.settings), ...cleanSettings(g.info.settings, picks) });
    }
    r.unlocked = (saved.unlocked ?? []).filter(id => games.some(g => g.info.id === id));
    Object.assign(r.roomSettings, cleanSettings(ROOM_SETTINGS, saved.roomSettings));
    if (saved.lobbyMessage) r.setLobbyMessage('admin', saved.lobbyMessage);
    r.game = games.find(g => g.info.id === saved.game) ?? null;
    if (r.game && !r.saved.has(r.game.info.id)) r.saved.set(r.game.info.id, defaultsOf(r.game.info.settings));
    r.phase = r.game ? 'setup' : 'pick';
    r.players = restorePlayers(saved, AWAY_GRACE - RESTORED_GRACE);
    for (const p of r.players) if (p.trim) r.trims.set(p.token, p.trim);
    r.nextId = Math.max(saved.nextId, ...r.players.map(p => p.id + 1));
    r.keepOpenUntil = saved.keepOpenUntil;
    // Admin status is verified on each connection, never restored from a player's token.
    r.host = r.keepOpenUntil === undefined ? saved.host : 0;
    r.empty = r.players.length ? EMPTY_GRACE - RESTORED_GRACE : EMPTY_GRACE;
    return r;
  }

  get population() {
    return this.players.filter(p => p.connected).length;
  }
  get accepting() {
    return this.phase !== 'match' || !!this.match?.accepting?.();
  }
  get rotating() {
    return !!this.next && this.countdown === 1;
  }
  /** What it plays next, as shown on the results screen. */
  get upNext() {
    return this.next?.settings;
  }
  /** Whether they have done nothing for so long that they should be let go. */
  idle(p: Player) {
    const last = this.activity.get(p.id) ?? this.ticks;
    return this.ticks - last >= (this.playlist ? QUICK_IDLE : IDLE_MINUTES * 60) / TICK;
  }
  /** Their page says how long ago they last did anything. In Quick Play the match judges that itself. */
  idled(p: Player, seconds: number) {
    if (!this.playlist) this.activity.set(p.id, this.ticks - seconds / TICK);
  }
  /** What is written down with anything that happens in it. Never anyone's name. */
  facts() {
    return {
      room: this.code,
      game: this.game?.info.id ?? '',
      phase: this.phase,
      players: this.population,
      spectators: this.spectators.size,
      matches: this.matches,
      ...(this.match && { matchSeconds: Math.round((this.ticks - this.began) * TICK) }),
    };
  }

  /** A new match clears these, and a browser in the background stops sending samples. */
  get seconds() {
    return ((this.phase === 'ended' ? this.finished : this.ticks) - this.began) * TICK;
  }
  get lastJournal() {
    return this.journal;
  }
  reading(p: Player) {
    const seated = !!this.match && this.seated.has(p.id);
    const playing = this.phase === 'match' && seated && p.connected;
    return {
      seated,
      ...supportOf(p),
      fps: playing ? this.reports.fps(p.id, this.seconds) : undefined,
      device: seated ? this.reports.deviceOf(p.id) : undefined,
    };
  }

  get settings(): Settings {
    return this.game ? this.saved.get(this.game.info.id)! : {};
  }

  /**
   * `slow` is as for Player. `again` is the same page on a new connection, still in the voice call it was in, if any.
   */
  join(
    name: string,
    token: string,
    send: (s: string) => void,
    slow?: () => boolean,
    again = false,
    admin = false,
  ): Player | string {
    const back = this.players.find(p => p.token === token);
    const persistent = this.keepOpenUntil !== undefined;
    // Leave a place for the first admin, even if the whole group arrives before them.
    const reserve = persistent && !this.host && !admin ? 1 : 0;
    if (!back && this.players.length >= (this.playlist?.capacity ?? MAX_PLAYERS) - reserve) return 'That room is full.';
    const p =
      back ?? welcome(this.players, this.nextId++, this.playlist ? undefined : name, token, this.trims.get(token));
    if (persistent && p.id === this.host && p.admin && !admin) this.host = 0;
    Object.assign(p, { send, slow, admin, connected: true, gone: 0 });
    if (back) {
      if (!this.playlist) p.name = name;
      // A page that reconnected keeps its place in the call. A new one, after a refresh or in another tab, isn't in it.
      if (!again) Object.assign(p, { voice: 0, asking: undefined });
      this.reports.restart(p.id);
      this.views?.restart(p);
    }
    if (this.playlist) this.activity.set(p.id, this.ticks);
    else if (persistent) this.passHost();
    else if (!this.players.some(q => q.id === this.host)) this.host = p.id;
    this.joinMatch(p);
    // Back on a new page, the switches an admin set for them still hold.
    const tune = this.phase === 'match' && this.reports.tunes.get(p.id);
    if (tune) this.say(p, { t: 'tune', match: this.matches, o: tune });
    if (p.eased) this.say(p, { t: 'help', help: { do: 'ease', on: true } });
    this.onPresence?.(p, back ? 'return' : 'join');
    this.dirty = true;
    return p;
  }

  /** Into the match that is on, if there is a seat for them, or in Quick Play into one that starts for them. */
  private joinMatch(p: Player) {
    if (this.playlist && !this.match) this.begin();
    else if (this.playlist && this.phase === 'ended') this.match?.watch?.();
    else if (this.match && (this.seated.has(p.id) || this.seat(p))) this.former.join(p, this.match);
    else if (this.phase === 'match') p.satOut = this.matches;
  }

  /**
   * Someone only disconnected keeps their place in the call for when they are back: they may still hear it meanwhile.
   */
  leave(p: Player, forGood = false) {
    Object.assign(p, {
      send: null,
      slow: undefined,
      connected: false,
      gone: forGood ? Infinity : 0,
      ...(forGood && { voice: 0, asking: undefined }),
    });
    delete this.votes[p.id];
    if (this.seated.has(p.id)) this.match?.leave(p.id);
    if (!forGood) this.onPresence?.(p, 'disconnect');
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
  unwatch(s: Spectator) {
    if (this.spectators.delete(s)) this.dirty = true;
  }
  /** Their browser lost track of the views, so the next is sent whole, if it may ask for that now. */
  resync(who: Player | Spectator) {
    this.views?.resync(who);
  }

  /** Whether they may do what the host can: the host, and any admin playing. Nobody runs Quick Play. */
  runs(p: Player) {
    return !this.playlist && (p.id === this.host || !!p.admin);
  }

  /** The admin page can post without taking a seat. */
  setLobbyMessage(by: Player | 'admin', text: string) {
    if (this.playlist || (by !== 'admin' && !this.runs(by))) return false;
    if (typeof text !== 'string' || text.length > MAX_LOBBY_MESSAGE) return false;
    this.lobbyMessage = text.trim();
    this.dirty = true;
    return true;
  }

  /** Adds locked games to those it can pick, for as long as it is open and whoever is host. */
  unlock(games: ServerGame[]) {
    const more = games.filter(g => !this.games.includes(g));
    if (!more.length) return;
    this.games = [...this.games, ...more];
    this.unlocked = [...this.unlocked, ...more.map(g => g.info.id)];
    this.dirty = true;
  }

  vote(p: Player, game: string) {
    if (!this.host || this.phase !== 'pick' || this.runs(p) || !p.connected) return;
    if ((this.votes[p.id] ?? '') === game || (game && !this.games.some(g => g.info.id === game))) return;
    if (game) this.votes[p.id] = game;
    else delete this.votes[p.id];
    this.dirty = true;
  }

  /** `picks` are the remembered settings of whoever picks it, used the first time this room opens the game. */
  pick(p: Player, id: unknown, picks?: unknown) {
    if (!this.runs(p) || this.phase === 'match') return;
    const game = this.games.find(g => g.info.id === id);
    if (!game && id !== '') return;
    this.game = game ?? null;
    this.match = this.views = null;
    this.ahead.drop();
    this.phase = game ? 'setup' : 'pick';
    if (game && !this.saved.has(game.info.id))
      this.saved.set(game.info.id, { ...defaultsOf(game.info.settings), ...cleanSettings(game.info.settings, picks) });
    this.dirty = true;
  }

  /**
   * During setup, or a `live` one partway through, so the rules of a match never change unless the game says they may.
   */
  configure(p: Player, key: unknown, value: unknown) {
    if (!this.runs(p) || this.phase === 'pick' || !allowed(this.game!.info.settings, key, value)) return;
    if (this.phase !== 'setup' && !this.game!.info.settings[key].live) return;
    if (!changeSetting(this.game!.info.settings, this.settings, key, value as number)) return;
    this.setBy = p.id;
    this.dirty = true;
    if (this.phase === 'match') {
      this.match!.configure?.({ ...this.settings });
      this.log('info', 'match.configure', { ...this.facts(), player: p.id, key, value: value as number });
    }
  }
  /** One of the room's own settings, at any time. No game is told. */
  configureRoom(p: Player, key: unknown, value: unknown) {
    if (!this.runs(p) || !allowed(ROOM_SETTINGS, key, value)) return;
    const k = key as keyof RoomSettings;
    if (this.roomSettings[k] === value) return;
    this.roomSettings[k] = value as number;
    this.setBy = p.id;
    this.dirty = true;
    this.log('info', 'room.configure', { ...this.facts(), player: p.id, key: k, value: value as number });
  }
  /** Only the game's. */
  reset(p: Player) {
    if (!this.runs(p) || this.phase !== 'setup') return;
    Object.assign(this.settings, defaultsOf(this.game!.info.settings));
    this.dirty = true;
  }

  start(p: Player) {
    if (!this.runs(p) || (this.phase !== 'setup' && this.phase !== 'ended')) return;
    this.begin();
  }
  private begin() {
    const seats = this.playlist?.capacity ?? seatsFor(this.game!.info, this.settings);
    if (this.population < this.game!.info.players[0]) return;
    this.votes = {};
    this.seated = new Set();
    this.former.clear();
    this.seats = seats;
    // With more people than seats, whoever sat out most recently comes first, so that everyone gets a turn. Those away
    // keep a seat too while there is one, as they always have; those here come first.
    const here = this.players.filter(q => q.connected).sort((a, b) => (b.satOut ?? 0) - (a.satOut ?? 0));
    for (const q of [...here, ...this.players.filter(q => !q.connected)]) this.seat(q);
    this.views = null;
    this.match = this.game!.start({
      players: () => this.players.filter(q => this.seated.has(q.id)),
      settings: { ...this.settings },
      music: this.music,
      ...(this.playlist && {
        capacity: this.playlist.capacity,
        active: (id: number) => this.activity.set(id, this.ticks),
      }),
      admin: id => !!this.players.find(q => q.id === id)?.admin,
      ...this.ahead.take(this.game!, this.settings, this.music),
    });
    this.phase = 'match';
    this.matches++;
    for (const q of here) if (!this.seated.has(q.id)) q.satOut = this.matches;
    this.began = this.ticks;
    this.journal = null;
    this.reports = new Reports();
    this.dirty = true;
    this.onMatchStart?.();
    this.log('info', 'match.start', { ...this.facts(), seats, seated: this.seated.size, settings: this.settings });
  }

  /**
   * Gives them a seat in the match, if one is free. A seat's color is one the game knows: below SEATS, or its most if
   * that is more. Someone without a seat gives theirs up for it, so everyone in the room still wears their own.
   */
  private seat(p: Player) {
    if (this.seated.size >= this.seats) return false;
    if (p.color >= Math.max(SEATS, this.seats)) {
      const worn = this.players.filter(q => this.seated.has(q.id)).map(q => q.color);
      const c = [...Array(MAX_PLAYERS).keys()].find(c => !worn.includes(c))!;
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
    if (!this.runs(p) || (this.phase !== 'match' && this.phase !== 'ended')) return;
    this.backToLobby('Stopped early');
  }

  /** Return to the lobby after a match, including one everyone left in a persistent room. */
  private backToLobby(reason: string) {
    if (this.phase === 'match') {
      this.music.cue('lobby');
      this.log('info', 'match.end', { ...this.facts(), early: true });
      this.write(reason);
    } // once ended, lobby music is already on
    this.phase = 'setup';
    this.match = this.views = null;
    this.dirty = true;
  }

  /** Only in the lobby, never during a match or on its result. Nobody away can be made host. */
  handOver(p: Player, id: unknown) {
    if (!this.runs(p) || (this.phase !== 'pick' && this.phase !== 'setup') || id === this.host) return;
    this.makeHost(id);
  }

  /**
   * From the admin page, at any time, as from the host. Only someone here can be made host. Whether they are it now.
   */
  makeHost(id: unknown) {
    if (this.playlist) return false;
    const q = this.players.find(q => q.id === id && q.connected);
    if (!q) return false;
    this.host = q.id;
    delete this.votes[q.id];
    // Made host, and the host is always let into the call.
    if (q.asking) this.enter(q);
    this.dirty = true;
    return true;
  }

  /**
   * The voice call. Browsers talk to each other, so the room only keeps who is in it. It goes on from match to match.
   * The host is let in at once, as is an admin, and so is anyone let in before while they have been in the room. Anyone
   * else asks, and is in only once the host says yes: until then nobody is told of them, and nothing of theirs is
   * passed on.
   */
  call(p: Player, on: boolean, muted: boolean) {
    if (this.playlist) return;
    p.muted = muted;
    this.dirty = true;
    if (!on) {
      if (p.asking) p.wait = Math.max(p.wait ?? 0, this.ticks + CANCELLED / TICK);
      p.voice = 0;
      p.asking = undefined;
      return;
    }
    if (p.voice || this.runs(p) || p.trusted) return this.enter(p);
    if (p.asking) return;
    const wait = Math.ceil(((p.wait ?? 0) - this.ticks) * TICK);
    if (wait > 0) return this.say(p, { t: 'nocall', refused: !!p.noes, wait });
    p.asking = true;
  }
  /**
   * The host lets someone asking into the call, or says no. Someone told no can't ask again for a while, longer each
   * time.
   */
  answer(p: Player, id: unknown, yes: boolean) {
    const q = this.players.find(q => q.id === id && q.asking);
    if (!this.runs(p) || !q) return;
    this.dirty = true;
    if (yes) return this.enter(q);
    q.asking = undefined;
    q.noes = (q.noes ?? 0) + 1;
    const wait = Math.min(MOST_REFUSED, REFUSED * 2 ** (q.noes - 1));
    q.wait = this.ticks + wait / TICK;
    this.say(q, { t: 'nocall', refused: true, wait });
  }
  private enter(p: Player) {
    Object.assign(p, { voice: p.voice || ++this.calls, asking: undefined, trusted: true });
    this.dirty = true;
    this.admit(p);
  }
  private admit(p: Player) {
    const relay = Room.relay();
    this.say(p, { t: 'call', call: p.voice!, ...(relay && { relay }) });
  }
  /** There is a new login for the relay, which everyone in the call is given. */
  relayed() {
    for (const p of this.players) {
      if (p.voice) this.admit(p);
    }
  }
  private say(p: Player, m: ServerMsg) {
    p.send?.(JSON.stringify(m));
  }
  /**
   * Passes on what one browser says to another to set the call up. Late words, from or for a call that is over, go no
   * further.
   */
  signal(p: Player, to: number, call: number, mine: number, data: string) {
    const q = this.players.find(o => o.id === to);
    if (q && q !== p && mine && p.voice === mine && call && q.voice === call)
      q.send?.(JSON.stringify({ t: 'signal', from: p.id, call: mine, data } satisfies ServerMsg));
  }

  fps(p: Player, match: number, said: FrameRates & Drawing & FrameDetail) {
    if (this.plays(p, match)) this.reports.sample(p, this.since, said);
  }
  device(p: Player, match: number, device: Device) {
    if (this.plays(p, match)) this.reports.device(p, device);
  }
  /** A benchmark flythrough's results. A few a match at most. */
  bench(p: Player, match: number, map: string, parts: Bench[]) {
    if (this.plays(p, match)) this.reports.bench(p.id, this.since, map, parts);
  }

  /** An admin sets render switches for someone in the match, as {} to clear them. They hold until the match ends. */
  tune(p: Player, id: number, o: Tune) {
    const q = this.players.find(q => q.id === id);
    if (!p.admin || this.playlist || this.phase !== 'match' || !q || !this.seated.has(id)) return;
    if (Object.keys(o).length) this.reports.tunes.set(id, o);
    else this.reports.tunes.delete(id);
    this.say(q, { t: 'tune', match: this.matches, o });
    this.log('info', 'match.tune', { ...this.facts(), id, o });
  }

  /** Their page says how the call goes. An admin sees it, and nobody else, but for how much to even them out by. */
  sounds(p: Player, state: VoiceState) {
    p.line = state;
    const auto = state.speech?.auto;
    if (auto === undefined || !p.voice || state.call !== p.voice || auto === (p.auto ?? 0)) return;
    p.auto = auto;
    this.dirty = true;
  }
  /** An admin playing here turns someone up or down for everyone in the call. */
  trim(p: Player, id: number, db: number) {
    if (p.admin) this.help(id, { do: 'trim', db });
  }

  /**
   * An admin does something for someone here, from the admin page. Whether it could be done. Taking them out is for
   * whoever holds their connection (Connections.dismiss).
   */
  help(id: number, h: Exclude<Help, { do: 'remove' }>): boolean {
    const q = this.players.find(q => q.id === id && q.connected);
    if (!q || !helpable(q, h, !!this.playlist)) return false;
    if (h.do === 'letin') {
      this.enter(q);
      return true;
    }
    if (h.do === 'trim') {
      q.trim = h.db;
      this.trims.set(q.token, h.db);
      this.dirty = true;
      return true;
    }
    if (h.do === 'ease') q.eased = h.on;
    if (h.do === 'rename') q.name = h.name;
    this.dirty = true;
    this.say(q, { t: 'help', help: h });
    return true;
  }

  /** Seconds since the match began, to the hundredth. */
  private get since() {
    return Math.round((this.ticks - this.began) * TICK * 100) / 100;
  }

  /** Whether they have a seat in that match, and it is still on. */
  private plays(p: Player, match: number) {
    return this.phase === 'match' && match === this.matches && this.seated.has(p.id);
  }

  /** One sent during an earlier match can arrive after a rematch starts, and goes no further. */
  input(p: Player, match: number, data: unknown) {
    if (this.plays(p, match)) deliver(this.game!, this.match!, p.id, data);
  }

  tick(spent = 0) {
    this.forgetGone();
    this.passHost();
    if (this.match && this.keepOpenUntil !== undefined && this.empty > EMPTY_GRACE) this.backToLobby('Everyone left');
    // The host and admins are always let in, so whoever becomes one while asking is.
    for (const p of this.players) {
      if (p.asking && this.runs(p)) this.enter(p);
    }
    if (this.next && this.population) this.countDown(this.next);
    // Waiting to start, the game may get ready for the match its settings make. `spent` is the ms gone this tick.
    if ((this.phase === 'setup' || this.phase === 'ended') && this.players.some(p => p.connected))
      if (this.ahead.prepare(this.game!, (this.next ?? this).settings, this.music, spent)) this.dirty = true;
    if (this.phase === 'match') this.tickMatch();
    if (++this.ticks % 2 === 0) this.broadcast();
  }

  /** Counts how long everyone away has been, and gives up the places of those away too long. */
  private forgetGone() {
    this.empty = this.players.some(p => p.connected) ? 0 : this.empty + TICK;
    for (const p of this.players) {
      if (!p.connected) p.gone += TICK;
    }
    const gone = this.players.filter(p => p.gone >= AWAY_GRACE);
    if (!gone.length) return;
    this.players = this.players.filter(p => p.gone < AWAY_GRACE);
    for (const p of gone) {
      this.activity.delete(p.id);
      this.onPresence?.(p, 'leave');
    }
    for (const p of gone) {
      if (this.seated.delete(p.id)) this.former.remove(p, this.match);
    }
    // A seat given up goes to whoever is here watching for one.
    if (this.match && !(this.playlist && this.phase === 'ended')) {
      for (const p of this.players) {
        if (p.connected && !this.seated.has(p.id) && this.seat(p)) this.former.join(p, this.match);
      }
    }
    this.dirty = true;
  }

  /** The host keeps the role through a refresh. It passes on only once they are gone for good. */
  private passHost() {
    if (this.playlist || this.players.some(p => p.id === this.host)) return;
    const host = successor(this.players, this.keepOpenUntil !== undefined) ?? this.host;
    if (this.host === host) return;
    this.host = host;
    delete this.votes[host];
    this.dirty = true;
  }

  /** To the next Quick Play match. */
  private countDown({ settings }: ReturnType<Playlist['next']>) {
    if (--this.countdown <= 0) {
      this.saved.set(this.game!.info.id, settings);
      this.next = undefined;
      this.begin();
    } else if (this.countdown % (1 / TICK) === 0) this.dirty = true;
  }

  private tickMatch() {
    timed(() => this.match!.tick(), this.onSimulation);
    if (!this.match!.result) return;
    this.finished = this.ticks;
    this.phase = 'ended';
    this.dirty = true;
    this.log('info', 'match.end', this.facts());
    if (this.playlist) {
      this.next = this.playlist.next();
      this.countdown = BETWEEN_MATCHES / TICK;
    }
    this.write();
  }

  /**
   * Freeze the length and the reports. Page the original append-only journal, even if a rematch starts while it's in
   * flight.
   */
  snapshot() {
    const match = this.match;
    const first = match?.journalPage?.(0);
    if (!match || !first?.lines.length || this.phase !== 'match') return null;
    const { total, dropped } = first;
    const header = this.reports.addTo(first.lines[0]);
    return (async function* () {
      yield [header, ...first.lines.slice(1)].join('\n') + '\n';
      for (let offset = first.lines.length; offset < total;) {
        // Yield to the simulation between batches, and let the HTTP stream set the pace.
        await new Promise<void>(resolve => setImmediate(resolve));
        const lines = match.journalPage!(offset)?.lines.slice(0, total - offset);
        if (!lines?.length) throw new Error('Journal unavailable');
        yield lines.join('\n') + '\n';
        offset += lines.length;
      }
      if (dropped) yield JSON.stringify({ k: 'full', dropped }) + '\n';
    })();
  }

  /** Keeps the match's journal, if it has one. */
  private write(reason?: string) {
    if (!this.keep) return;
    try {
      let text = this.match?.journal?.();
      if (!text) return;
      if (this.reports.any) {
        const end = text.indexOf('\n');
        text = this.reports.addTo(text.slice(0, end)) + text.slice(end);
      }
      this.journal = this.keep(this.game!.info.id, text, this, reason) || null;
    } catch (e) {
      this.log('error', 'journal.failed', { ...this.facts(), ...errorOf(e) });
    }
  }

  /** A room can go away while the match is still running, without the host ending it. */
  abandoned(reason: string) {
    if (this.phase === 'match' && !this.journal) this.write(reason);
  }

  private broadcast() {
    // The room goes first, so a browser has the game open before its first view arrives.
    if (this.dirty || this.music.dirty) {
      const text = JSON.stringify({ t: 'room', room: this.view() } satisfies ServerMsg);
      for (const p of this.players) p.send?.(text);
      for (const s of this.spectators) s.send(text);
      this.dirty = this.music.dirty = false;
    }
    if (!this.match) return;
    if (this.views?.match !== this.match) this.views = new MatchViews(this.match, this.game!.wire);
    this.views.send(this.players, this.spectators, this.seated);
  }

  private view(): RoomView {
    return {
      spectators: this.spectators.size,
      phase: this.phase,
      game: this.game?.info.id ?? '',
      settings: this.settings,
      roomSettings: this.roomSettings,
      ...(this.lobbyMessage && { lobbyMessage: this.lobbyMessage }),
      host: this.host,
      matches: this.matches,
      ...(this.setBy && { setBy: this.setBy }),
      ...(this.unlocked.length && { unlocked: this.unlocked }),
      result: this.match?.result ?? null,
      music: this.music.cues,
      clock: this.music.now(),
      players: shownPlayers(this.players),
      ...(this.phase === 'pick' && this.host && { votes: this.votes }),
      ...(this.match && { seated: [...this.seated] }),
      ...(this.next && { next: { label: this.next.label, seconds: Math.ceil(this.countdown * TICK) } }),
      ...this.ahead.told,
      ...(!this.playlist && this.journal && { journal: this.journal }),
    };
  }
}
