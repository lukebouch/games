// Only the signed-in admin panel gets these. Nothing here goes in a game view or a player's download.
import type { Checked, Device, Drawing, FrameDetail, FrameRates, Phase, VoiceState } from './protocol.ts';
import type { PlayerTraffic, RoomTraffic } from './server/traffic.ts';
import type { MatchStats } from './server/match.ts';

export type Game = { id: string; name: string };
export type Person = { id: number; name: string };
/** Codes can be reused. The room and match numbers on a link only belong to this instance. */
export type Place = { room: string; instance: string; match: number };

export type Incident = {
  id: string;
  at: number;
  level: 'error' | 'warn';
  event: string;
  message: string;
  where?: string;
  stack?: string;
  build?: string;
  stale?: boolean;
  detail?: Record<string, unknown>;
  game?: string;
  place?: Place;
  player?: number;
  playerName?: string;
  seconds?: number;
  line?: number;
};
/** Stacks travel only when opening a report. */
export type IncidentSummary = Omit<Incident, 'stack'> & { hasStack?: true };

export type Mark = { instance: string; match: number; player?: number; line: number; seconds: number; note: string };
export type NewRoom = { code: string; text: string; hours: 0 | 1 | 2 | 'manual' };
/** A deadline in Unix milliseconds, or an admin must release it. A released room still waits for an admin to host. */
export type KeepOpenUntil = number | 'manual';
export const keptOpen = (until: KeepOpenUntil | undefined, now: number) =>
  until === 'manual' || (until !== undefined && until > now);
export type FrameSample = FrameRates & Drawing & FrameDetail & { t: number; id: number };
export type Screen = Partial<Device> & { ua?: string };
/** Rates are per second. In and out are always from the server's point of view. */
type Rates = { incoming: number; outgoing: number };
export type Reading = Person & {
  connected: boolean;
  seated: boolean;
  voice: boolean;
  muted: boolean;
  /** Asking to join the voice call. */
  asking: boolean;
  /** An admin had their page draw as cheaply as it can. */
  eased: boolean;
  /** How much louder an admin has them for everyone in the call, in dB. */
  trim: number;
  checked?: Checked;
  /** How the voice call goes for them, once their page has said. */
  line?: VoiceState;
  fps?: FrameSample;
  device?: Screen;
  net: PlayerTraffic;
};
export function slowFrames(p: Pick<Reading, 'fps' | 'device'>) {
  const target = Math.min(p.device?.saver ? 30 : 60, p.device?.cap ?? Infinity);
  return p.fps != null && p.fps.avg < target / 2;
}
export const highLatency = (p: Reading) => (p.net.rttMs ?? 0) >= 200;
/** `said` is how loud they talk, if they do, and `noise` what is behind them, both in dB. */
type PlayerPoint = Rates & { id: number; fps?: number; rtt?: number; said?: number; noise?: number };
export type RoomPoint = Rates & {
  at: number;
  players: PlayerPoint[];
  ticks: number;
  /** The average tick of the whole server, like `ticks`. `peakMs` is this room's alone. */
  tickMs?: number;
  peakMs: number;
  match: number;
  line?: number;
};
export type ServerPoint = Rates & {
  at: number;
  ticks: number;
  /** How long a tick took on average, if there were any. */
  tickMs?: number;
  peakMs: number;
  memory: number;
  cpu: number;
};

export type RoomSummary = Rates & {
  code: string;
  instance: string;
  keepOpenUntil?: KeepOpenUntil;
  game: string;
  phase: Phase;
  host: number;
  spectators: number;
  players: (Person & { connected: boolean })[];
  match: number;
  seconds?: number;
  issues: number;
  journal?: string;
};
export type Change = { at: number; text: string; player?: Person; match?: number; game?: string };
export type RoomDetail = {
  lobbyMessage?: string;
  code: string;
  instance: string;
  players: Reading[];
  settings: Record<string, string>;
  stats?: MatchStats;
  result?: string;
  sample: RoomPoint;
  changes: Change[];
  /** Whether there is a relay for voice calls that can't go directly. */
  relay: boolean;
  /** Whether the room evens out how loud everyone in the call is. */
  evened: boolean;
  net: RoomTraffic;
  lines: number;
};
export type JournalPage = {
  from: number;
  total: number;
  dropped: number;
  lines: string[];
  /** Night Shift pages can straddle the handover to the night manager. */
  formerGuard?: Person & { through: number };
};
export type MatchSummary = {
  profile?: import('./history.ts').Profile;
  id: string;
  game: string;
  at: number;
  bytes: number;
  place?: Place;
  players?: Person[];
  result?: string;
  seconds?: number;
  issues?: number;
  temporary?: boolean;
};
/** Private companion to a journal. Never written into the journal itself. */
export type Diagnostics = {
  profile?: import('./history.ts').Profile;
  /** `build` is the page served when it was saved, and `serverBuild` the server's own version. */
  place: Place;
  players: Person[];
  result: string;
  seconds: number;
  build: string;
  serverBuild?: string;
  samples: RoomPoint[];
  issues: Incident[];
};
export type Update = {
  server: ServerPoint;
  boot: string;
  build: string;
  serverBuild?: string;
  uptime: number;
  rooms: RoomSummary[];
  detail?: RoomDetail;
  issues?: IncidentSummary[];
  saved: number;
  // History travels once, on connection. Further updates carry a single sample.
  previous?: { server: ServerPoint[]; room: RoomPoint[]; issues: IncidentSummary[] };
};
