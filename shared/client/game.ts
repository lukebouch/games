import type { Bench, GameInfo, Person, Settings, Tune, Wire } from '../protocol.ts';
import type { Tutorial } from './tutorial.ts';

/**
 * How someone in the voice call sounds to this player, as the game would have it. A number is only `gain`.
 * `gain` is 0 (not heard) to 1 (as loud as the listener set them). `pan` is -1 (left) to 1 (right). `muffle` is 0 to 1, as
 * through ever more walls. `radio` makes them sound as over a walkie-talkie.
 */
export type Hearing = number | { gain: number; pan?: number; muffle?: number; radio?: boolean };

/** What the platform gives a game while it is on screen. */
export type GameContext = {
  /** Empty element to draw in. */
  stage: HTMLElement;
  /** SPECTATOR when spectating. */
  myId: number;
  /** Someone looking on with no part in the match. Nothing they send arrives: show no controls, and a view worth putting on a big screen. */
  spectating: boolean;
  /** Signed in to the admin page, so the server lets them do what only admins may. */
  admin: boolean;
  /** Kept up to date: the host can change a `live` setting partway through a match. */
  settings: Settings;
  players: () => readonly Person[];
  send: (data: unknown) => void;
  /** Ends when the game leaves the screen. Pass it to every listener. */
  signal: AbortSignal;
  clock: (text: string) => void;
  hint: (text: string) => void;
  /** Shown after the game's name in the top bar, such as the map being played. Empty for none. */
  place: (text: string) => void;
  banner: (text: string) => void;
  /** Adds a line under the player list. */
  feed: (text: string) => void;
  /** Marks players in the list, e.g. as out, with an optional note after their name. */
  marks: (marks: ReadonlyMap<number, { out?: boolean; note?: string }>) => void;
  /**
   * Shapes the voice call while the game is on screen, as by who is near whom. `of` is asked about each other person in the
   * call several times a second, so keep it cheap. null, or the game leaving the screen, has everyone heard as normal again.
   */
  hearing: (of: ((id: number) => Hearing) | null) => void;
  /** For an admin only: sets render switches for someone in the match, or {} to clear them (see shared/client/probe.ts). */
  tune?: (id: number, o: Tune) => void;
  /** Sends a benchmark flythrough's results, for the match's journal. Only from someone playing. */
  bench: (map: string, parts: Bench[]) => void;
};
export type GameScreen = {
  /** `view` and `own` come from this game's own match on the server. */
  view: (view: any, own: any) => void;
  /** 60 times a second while a match is on, also while the connection is briefly gone. What is sent meanwhile is lost. */
  tick?: () => void;
  /**
   * For a game that can carry on through a reconnect, rather than be opened afresh. It is the same match, but the server
   * counts this browser's inputs afresh, and the next view is whole.
   */
  rejoined?: () => void;
  /** The host changed a `live` setting. `ctx.settings` already has it. */
  settings?: (settings: Settings) => void;
  /** `part` is how far it is from the last tick to the next one, 0 to 1, for drawing smoothly between them. */
  frame?: (now: number, dt: number, part: number) => void;
};
export type ClientGame = {
  info: GameInfo;
  /** A 500x200 SVG for the game shelf. Keep the left half clear of detail: the name goes there. */
  art: string;
  /** How to play with these settings. */
  tutorial(settings: Settings): Tutorial;
  open(ctx: GameContext): GameScreen;
  /** How its views travel, if not as they are: the screen is handed each one unpacked. The same as its server half's. */
  wire?: Wire;
};
/** What the lobby needs of a game before anyone picks it. */
export type Manifest = {
  info: GameInfo; art: string; load: () => Promise<ClientGame>;
  /** Who made it, shown on its cover, if not us. */
  author?: string;
  /**
   * One setting shown in pictures across the top of the settings, a choice at a time, with arrows to the next, in place of its list.
   * By the choice's value: a picture's address and a line about it. A choice without a picture, such as one to be surprised, is shown as four of the others.
   */
  showcase?: { setting: string; choices: Record<number, { picture?: string; about: string }> };
};
