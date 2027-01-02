// What the server and browsers agree on, whatever the game.
import type { Cue } from './music.ts';

/** Bump for incompatible wire or game changes (see README). Unversioned peers always mean v1. */
export const PROTOCOL = 8;
/** Where a WebSocket is compressed, if the server still has it to spare. At /ws none is. */
export const SMALL = '/ws?small';
export const compatible = (version: unknown = 1) => version === PROTOCOL;

export const TICK = 1 / 60;
/** How many people a room holds. Each game seats only so many of them: see seatsFor. */
export const MAX_PLAYERS = 24;
/**
 * The most most games seat, and the colors a match of one of them goes round. A seat's color is always below this, or
 * below the game's most if that is more.
 */
export const SEATS = 8;
export const MAX_SPECTATORS = 20;
/** Stands in for a player's id on a spectator's screen. Never anyone's id, bots included. */
export const SPECTATOR = -1000;
// A tab remembers its Quick Play seat separately from every three-character room code.
export const QUICK = 'quick';
export const CODE = /^[A-Z0-9]{3}$/;
/** A game code as it is compared: however it was typed, capitals and spaces don't matter. */
export const gameCodeOf = (typed: string) => typed.replace(/\s/g, '').toUpperCase().slice(0, 40);
/**
 * What a TV shows while it waits to be told which room to show. Four letters, so it can't be mistaken for a room code.
 */
export const TV_CODE = /^[A-HJ-NP-Z]{4}$/;
/** One for each person a room holds. Those in a match of SEATS or fewer wear only the first SEATS. */
export const COLORS = [
  '#e2402b',
  '#3fa7e0',
  '#f2c230',
  '#b06be0',
  '#ff8ab5',
  '#8ed04b',
  '#f5f1e6',
  '#f08a24',
  '#2fb8a8',
  '#3b5bd6',
  '#9a6a3c',
  '#c6e04a',
  '#d94fb0',
  '#a33a4e',
  '#8fe3c0',
  '#d9a521',
  '#c3a8f0',
  '#ff7a5c',
  '#2f8a4a',
  '#6f7f99',
  '#ffc49a',
  '#5fd6f0',
  '#7a4a9e',
  '#8a8a3a',
];

/**
 * One thing the host can change. Only the listed values are ever accepted. An option with `most` seats no more than
 * that many. A `live` one the host can also change partway through a match, so it may never have an option with `most`.
 * One with `when` applies only while each setting it names has one of the values listed, as when only some modes have
 * teams: see `applies`. It is plain data, as the shelf is given it as JSON.
 */
export type Setting = {
  label: string;
  value: number;
  options: [value: number, text: string, most?: number][];
  live?: true;
  when?: Record<string, number[]>;
  /** Conditions on individual choices. A choice that no longer applies resets to the default. */
  optionWhen?: Record<number, Record<string, number[]>>;
};
export type Settings = Record<string, number>;
export type GameInfo = {
  id: string;
  name: string;
  tagline: string;
  about: string;
  players: [min: number, max: number];
  settings: Record<string, Setting>;
};
export const defaultsOf = (s: Record<string, Setting>): Settings =>
  Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.value]));
export const allowed = (s: Record<string, Setting>, key: unknown, value: unknown): key is string =>
  typeof key === 'string' && Object.hasOwn(s, key) && s[key].options.some(o => o[0] === value);
/**
 * Whether a setting matters with the others as they are. One that doesn't is left out of the settings, and keeps its
 * value for when it does. A setting named in its `when` that doesn't apply itself rules nothing out.
 */
export const applies = (all: Record<string, Setting>, s: Settings, key: string): boolean =>
  Object.entries(all[key].when ?? {}).every(([k, values]) => !applies(all, s, k) || values.includes(s[k]));
const optionApplies = (setting: Setting, value: number, now: Settings) =>
  Object.entries(setting.optionWhen?.[value] ?? {}).every(([k, values]) => values.includes(now[k]));
export const optionsFor = (setting: Setting, now: Settings) =>
  setting.optionWhen ? setting.options.filter(([v]) => optionApplies(setting, v, now)) : setting.options;
/** Make a valid change and clear any choice that depended on the previous value. */
export function changeSetting(all: Record<string, Setting>, now: Settings, key: string, value: number) {
  if (now[key] === value || !optionApplies(all[key], value, now)) return false;
  now[key] = value;
  for (const k in all) {
    if (all[k].optionWhen && !optionApplies(all[k], now[k], now)) now[k] = all[k].value;
  }
  return true;
}
/** Those the host can change partway through a match. */
export const liveOf = (s: Record<string, Setting>) => Object.entries(s).filter(([, v]) => v.live);
/** How many a match with these settings seats: the game's most, or fewer if a chosen option says so. */
export const seatsFor = (g: GameInfo, s: Settings) =>
  Math.min(
    g.players[1],
    ...Object.entries(g.settings)
      .filter(([k]) => applies(g.settings, s, k))
      .map(([k, v]) => v.options.find(o => o[0] === s[k])?.[2] ?? Infinity),
  );
/** Only the valid entries of something untrusted. */
export function cleanSettings(s: Record<string, Setting>, raw: unknown): Settings {
  const picks = Object.fromEntries(
    Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([k, v]) => allowed(s, k, v)),
  );
  const now = { ...defaultsOf(s), ...picks };
  for (const k in picks) if (!optionApplies(s[k], picks[k], now)) delete picks[k];
  return picks;
}

/**
 * What the host sets for the room itself, whatever it plays. They hold from game to game, can be changed at any time,
 * and are the platform's to act on: no game is given them. What only one game would use belongs in its own settings.
 */
export const ROOM_SETTINGS = {
  /** See kit/proximity.ts. `carry` is in metres. */
  proximity: {
    label: 'Proximity chat',
    value: 1,
    options: [
      [1, 'On'],
      [0, 'Off'],
    ],
  },
  carry: {
    label: 'Voices carry',
    value: 30,
    options: [
      [15, 'Not far'],
      [30, 'Some way'],
      [50, 'Far'],
    ],
    when: { proximity: [1] },
  },
  radio: {
    label: 'Team radio',
    value: 1,
    options: [
      [1, 'On'],
      [0, 'Off'],
    ],
    when: { proximity: [1] },
  },
  /** See shared/client/speech.ts. */
  leveling: {
    label: 'Even out voices',
    value: 1,
    options: [
      [1, 'On'],
      [0, 'Off'],
    ],
  },
} satisfies Record<string, Setting>;
export type RoomSettings = Record<keyof typeof ROOM_SETTINGS, number>;

/**
 * For a game whose views go over the wire in another shape than its match makes them, to cost less: the room sends
 * `pack(view)` in its place, and the browser hands the game `unpack` of what it rebuilt. Neither may change what it is
 * given, and the JSON of `unpack(JSON.parse(JSON.stringify(pack(v))))` must be the JSON of `v`, key order included.
 * `pack` may share parts with the view. Only the view: own goes as it is.
 */
export type Wire<View = any> = { pack(view: View): unknown; unpack(wire: any): View };

/** pick: the host chooses a game. setup: they choose its settings. */
export type Phase = 'pick' | 'setup' | 'match' | 'ended';
/**
 * `voice` is which call of the room's they are in, if any: one counted afresh each time someone joins it. `asking` is
 * that they want to join it, and wait for the host to let them in. `trim` is how much louder an admin has them for
 * everyone, and `auto` how much louder they are to be to sound as loud as anyone else, both in dB.
 */
export type Person = {
  id: number;
  name: string;
  color: number;
  connected: boolean;
  voice?: number;
  muted?: boolean;
  asking?: true;
  trim?: number;
  auto?: number;
};
/** How far an admin can turn someone up or down for everyone, and by how much at a time, in dB. */
export const TRIM = { min: -24, max: 6, step: 3 };
/**
 * Minutes someone may do nothing in a room before they are let go, so a forgotten tab doesn't hold it open. Quick Play
 * is stricter.
 */
export const IDLE_MINUTES = 20;
/** What the server closes the connection of someone idle with. */
export const INACTIVE = 4003;
/** What the server closes the connection of someone an admin took out of their room with. */
export const REMOVED = 4005;
/** How long what one browser says to another to set up a call can be. */
export const MAX_SIGNAL = 12_000;
export type RoomResult = { match: number; game: string; result: string; seconds: number };
/** Sent whenever anything in it changes. `matches` counts those started. */
export type RoomView = {
  phase: Phase;
  game: string;
  settings: Settings;
  roomSettings: RoomSettings;
  lobbyMessage?: string;
  host: number;
  players: Person[];
  spectators: number;
  matches: number;
  result: string | null;
  /** Latest finishes first. Only in the lobby of an ordinary invite room, until the room closes or restarts. */
  results?: RoomResult[];
  music: Cue[];
  clock: number;
  /** Who has a seat in the match, while there is one. Anyone else in the room only watches it. */
  seated?: number[];
  /**
   * The id of the last match's journal, to download from /journals/<id>, until the next starts. Only for games that
   * keep one.
   */
  journal?: string;
  next?: { label: string; seconds: number };
  /**
   * While the room waits to start: what the game has already dealt of the next match, for browsers to get ready for.
   * Only its game knows what is inside. See ServerGame.ahead.
   */
  ahead?: unknown;
  /** Who last changed a setting: the host, or an admin. */
  setBy?: number;
  /** The locked games a game code has opened in this room, if any. */
  unlocked?: string[];
};
/**
 * What an admin can do for someone in a room, from the admin page. Their page does most of it itself. It is only asked to
 * unmute: that is for the person to do.
 */
export type Help =
  | { do: 'reload' }
  | { do: 'ease'; on: boolean } // draw 3D games as cheaply as they can be, or as the player chose again
  | { do: 'mute' }
  | { do: 'unmute' }
  | { do: 'redial' } // leave the voice call and join it again
  | { do: 'rename'; name: string }
  | { do: 'say'; text: string }
  | { do: 'letin' } // into the voice call, if they are asking
  | { do: 'trim'; db: number } // how much louder they are for everyone in the voice call: see TRIM
  | { do: 'remove' };
/** Those that their page is told of. */
export type PageHelp = Exclude<Help, { do: 'letin' | 'remove' | 'trim' }>;
export const MAX_LOBBY_MESSAGE = 240;

/** The longest message an admin can send someone. */
export const MAX_SAY = 700;
/** The browsers told apart, for how to put something right in each. `app` is one inside another app. */
export const BROWSERS = [
  'Chrome',
  'Edge',
  'Brave',
  'Opera',
  'Firefox',
  'Safari',
  'app',
  'iOS',
  'Android',
  'other',
] as const;
export type Browser = (typeof BROWSERS)[number];
/** What a page found out about its browser (shared/client/check.tsx), for an admin to help with. */
export type Checked = {
  browser: Browser;
  /** What WebGL calls the graphics card, where it says. */
  gpu?: string;
  webgl2: boolean;
  /** 3D is drawn without the graphics card. */
  slow: boolean;
  /** The screen is held to about 30 refreshes a second. */
  held: boolean;
  micBlocked: boolean;
};
/**
 * How someone's page hears one other person in the voice call, short as there may be many: whose, 0 while it connects, 1
 * connected or 2 when it couldn't, which way it goes, the round trip in ms (-1 if unknown), the percentage of sound
 * lost lately, and 1 if any is arriving or, as they are muted, none has to. The way is a letter for each end, theirs
 * first: h for its own address, s or p for one seen from outside, r for the relay and ? for unknown. `level` is where
 * this listener has the other's volume, from 0 to 100. A page from before it was said leaves it out.
 */
export type VoiceLink = [
  id: number,
  state: 0 | 1 | 2,
  way: string,
  rtt: number,
  lost: number,
  arriving: 0 | 1,
  level?: number,
];
/**
 * How loud someone talks, in dB where 0 is as loud as sound goes: `now` since the last report if they said anything,
 * `loud` on average, and `noise` what is behind them. `auto` is as in Person. `loud` and `auto` come once they have
 * talked for a few seconds.
 */
export type Speaking = { noise: number; now?: number; loud?: number; auto?: number };
/** How the voice call goes for someone, for an admin to see. Never anything that is said in it. */
export type VoiceState = {
  /** Which of the room's calls it is of: see Person.voice. */
  call: number;
  /** They have a microphone in use, even if muted. */
  mic: boolean;
  /** Unmuted, and yet the microphone has picked up nothing at all lately. */
  silent: boolean;
  /** The browser won't play the call until they press something. */
  held: boolean;
  /** They were given a login to the relay, to use where it is needed. */
  relay: boolean;
  /** Once their microphone has been open. */
  speech?: Speaking;
  links: VoiceLink[];
};
/** `build` is the page the server serves now, or '' in development. Only protocol determines compatibility. */
export type ServerMsg =
  | { t: 'room'; room: RoomView }
  // 30 times a second while a match is on; only its game knows what is inside. `view` is everything, sent first and whenever
  // the browser may not have the one before; `v` is what changed since that one (shared/delta.ts), with `d` for the view and
  // `o` for their own left out if it didn't. `n` counts the match's views, modulo 10: a change follows the view one before it.
  | { t: 'view'; n: number; view: unknown; own: unknown }
  | { t: 'v'; n: number; d?: unknown; o?: unknown }
  | { t: 'sync'; at: number; clock: number }
  | {
      t: 'joined';
      id: number;
      code: string;
      token: string;
      created: boolean;
      protocol?: number;
      build?: string;
      admin?: true;
    } // `admin`: signed in to the admin page (shared/server/admin.ts), so may do all the host can
  | { t: 'watching'; code: string; protocol?: number; build?: string }
  // No such room yet, or it closed. `watching` follows once someone creates it.
  | { t: 'waiting'; code: string; protocol?: number; build?: string }
  | { t: 'tv'; tv: string; protocol?: number; build?: string } // a TV's code, which it shows while it shows no room
  | { t: 'cast'; text: string } // how showing the room on a TV went
  | { t: 'unlocked'; code: string; result: Unlocked } // how a game code went
  | { t: 'call'; call: number; relay?: Relay } // they are in the voice call. Said again when there is a new `relay` login
  | { t: 'tune'; match: number; o: Tune } // an admin set render switches for them in that match
  | { t: 'help'; help: PageHelp } // an admin does something for them
  // Not let into the call: the host said no, or they asked again too soon. They can ask again in `wait` seconds.
  | { t: 'nocall'; refused: boolean; wait: number }
  | { t: 'signal'; from: number; call: number; data: string } // passed on from another browser in the call
  // `later` is that it is only too busy for now, and someone on their way back into a room can keep trying.
  | { t: 'error'; text: string; later?: boolean; protocol?: number; build?: string };
/** `wait` is that they tried too many wrong codes to be told yet. */
export type Unlocked = 'open' | 'wrong' | 'wait';
/** A login to the server that passes sound on between browsers that can't reach each other (shared/server/relay.ts). */
export type Relay = { urls: string[]; username: string; credential: string };
export type FrameRates = { min: number; max: number; avg: number };
/**
 * How a 3D game was drawing when FPS were sampled: its lighting level and pixels per CSS pixel, which it lowers to keep
 * up.
 */
export type Drawing = { level?: 'Low' | 'Medium' | 'High' | 'Ultra'; ratio?: number };
/**
 * Render switches an admin can set for one player during a match, to see which changes their frame rate (see `tune`).
 * Each left out is as normal. `ratio` caps the pixels drawn per CSS pixel; `far` how far the camera sees, in metres.
 */
export type Tune = { noShadows?: true; ratio?: number; noWater?: true; far?: number; noRobots?: true };
/**
 * What each frame since the last report went on. Times are ms per frame. Anything may be left out, as by a game that
 * doesn't say.
 */
export type FrameDetail = {
  /** 50th, 95th and 99th percentile of the time between frames. */
  p?: [number, number, number];
  /** Frames that took over 50 ms. */
  slow?: number;
  /** Main-thread CPU, average per frame: [simulation and updates, render submission]. */
  cpu?: [number, number];
  /** The graphics card's time per frame, averaged over the frames it could be timed for. Left out when it can't be. */
  gpu?: number;
  /** Long tasks since the last report: [how many, total ms]. */
  lt?: [number, number];
  /** The renderer, on the last frame: [draw calls, triangles, programs, geometries, textures]. */
  r?: [number, number, number, number, number];
  /** Where they are and look: x, y, z, yaw, pitch. */
  at?: [number, number, number, number, number];
  /** Switches set for them by an admin, if any are. */
  o?: Tune;
};
/**
 * One stretch of a benchmark flythrough, compact to travel: average FPS, p95 frame ms, frames over 50 ms, CPU ms per
 * frame [simulation, render], GPU ms per frame (-1 when it can't be timed), draw calls and triangles at most, and the
 * camera's x and z halfway.
 */
export type Bench = [
  fps: number,
  p95: number,
  slow: number,
  sim: number,
  render: number,
  gpu: number,
  calls: number,
  triangles: number,
  x: number,
  z: number,
];
/** Stretches a benchmark is split into at most. */
export const BENCH_PARTS = 10;
/** What a 3D game draws on, and what is behind it. Known only once it has drawn for a while. */
export type Canvas = {
  /** WebGL 1 or 2, its largest texture, and whether the GPU's time can be measured. */
  gl: number;
  tex: number;
  timer: boolean;
  cores?: number;
  memory?: number;
  charging?: boolean;
  /**
   * Drawing buffer, CSS screen size, and an estimate of the refresh rate from the fastest frames seen: 0 if it can't be
   * guessed.
   */
  buffer: [number, number];
  screen: [number, number];
  hz: number;
  /** The lighting they chose. */
  lighting: string;
};
/**
 * The screen a player plays on, so their FPS can be told apart from someone else's. `gpu` is what WebGL calls the
 * graphics card. Fingerprint-ish, so never in the server's log.
 */
export type Device = {
  w: number;
  h: number;
  dpr: number;
  saver: boolean;
  cap?: number;
  gpu?: string;
} & Partial<Canvas>;

export type ClientMsg =
  | ({ t: 'fps'; match: number } & FrameRates & Drawing & FrameDetail)
  | ({ t: 'device'; match: number } & Device) // as their FPS start to be counted, and again with what a 3D game draws on
  | { t: 'trim'; id: number; db: number } // admin: how much louder someone is for everyone in the voice call: see TRIM
  | { t: 'tune'; id: number; o: Tune } // admin: render switches for someone in the match, replacing any set before
  | ({ t: 'voice' } & VoiceState) // every few seconds in the voice call
  | ({ t: 'checked' } & Checked) // on entering a room with a code, and as it changes
  | { t: 'bench'; match: number; map: string; parts: Bench[] } // a benchmark flythrough's results, for the match's journal
  | { t: 'flag'; match: number; id: number; reason: 'cheating' | 'disruption' }
  | { t: 'quick'; protocol?: number; token: string }
  // No code makes one up. `back` (the same page on a new connection) never starts a new room, and keeps its place in the
  // voice call.
  | { t: 'join'; protocol?: number; name: string; code: string; token: string; back?: boolean }
  | { t: 'watch'; protocol?: number; code: string } // spectate a room, or wait for it to be created
  // A TV: the code it had before, kept by `key`, and the room it was showing, if any.
  | { t: 'tv'; protocol?: number; key: string; tv: string; code: string }
  | { t: 'cast'; tv: string } // a player: show this room on that TV
  | { t: 'lobbyMessage'; text: string } // empty clears it
  | { t: 'pick'; game: string; settings?: Settings } // host: choose a game, or '' to go back to choosing
  | { t: 'unlock'; code: string } // host: a game code, to open the locked games in this room
  | { t: 'set'; key: string; value: number } // host: one of the game's settings
  | { t: 'setroom'; key: string; value: number } // host: one of ROOM_SETTINGS, at any time
  | { t: 'reset' } // host: the game's default settings
  | { t: 'start' } // host: begin, or rematch
  | { t: 'setup' } // host: back to settings, ending any match in progress
  | { t: 'host'; id: number } // host: make someone else the host, outside a match
  | { t: 'call'; on: boolean; muted: boolean } // join or leave the voice call, or mute. Anyone but the host, not yet let in, asks to join
  | { t: 'answer'; id: number; yes: boolean } // host: let someone asking into the voice call, or not
  | { t: 'signal'; to: number; call: number; mine: number; data: string } // passed on, if both are still in those calls
  | { t: 'input'; match: number; data: unknown } // `match` is RoomView.matches of the one it was meant for; any other ignores it
  | { t: 'sync'; at: number } // measures the clock difference, and whether the connection is still there
  // How long since they last did anything: said on joining, and again as they do. Someone idle too long is let go
  // (Room.idle).
  | { t: 'idle'; seconds: number }
  | { t: 'resync' } // this browser lost track of the views: send the next one in full
  | Report
  | { t: 'leave' }; // a TV stops showing its room
/**
 * What a deploy is doing, as scripts/deploy.sh says (shared/server/deploy.ts). Times are ms since 1970; `at` is when it
 * last said so. While building, `step` is the step under way, and `done` of `of` is how far the longest stage has got.
 * While waiting, `rooms` are still open.
 */
export type Deploy = {
  phase: 'building' | 'waiting' | 'swapping' | 'live' | 'failed';
  commit: string;
  subject: string;
  started: number;
  at: number;
  step?: string;
  done?: number;
  of?: number;
  rooms?: number;
  error?: string;
};
/**
 * Each message at GET /deploy: the deploy there is to show, if any, and the build of the page the server serves now.
 */
export type DeployNews = { deploy: Deploy | null; build: string };
/**
 * Something that went wrong in a browser, or how a voice connection went, for the server to write down. `where` says
 * which part of the page, `build` is the page's own. The whole message is at most 1024 characters, like any but a
 * signal.
 */
export type Report = {
  t: 'report';
  what: 'error' | 'voice';
  where: string;
  text: string;
  stack?: string;
  build: string;
  detail?: Record<string, string | number | boolean>;
};
