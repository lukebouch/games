import type { Coverage } from './broadcast.tsx';
import type { Bench, GameInfo, Person, Settings, Tune, Wire } from '../protocol.ts';
import type { Ears } from '../../kit/proximity.ts';
import type { Covered } from './overlays.ts';
import type { Tutorial } from './tutorial.ts';

/**
 * How someone in the voice call sounds to this player. A number is only `gain`. `gain` is 0 (not heard) to 1 (as loud
 * as the listener set them). `pan` is -1 (left) to 1 (right). `muffle` is 0 to 1, as through ever more walls.
 */
export type Hearing = number | { gain: number; pan?: number; muffle?: number };

/**
 * One of this player's own settings, kept on this device, as against the room's. A game's are shown in the settings
 * dialog under its name while it is on screen. The dialog reads `get` each time it draws, and draws again after each
 * `set`.
 */
export type Option = {
  label: string;
  /** A line about it, shown when pointed at. */
  title?: string;
  /** The key that does the same in the game, shown beside it on a keyboard. */
  keys?: string;
  /** Left out while true, such as a mouse setting on a phone. */
  hidden?: () => boolean;
  /** Can't be changed while it gives a reason, shown in place of `title`. */
  locked?: () => string | false;
} & (
  | {
      kind: 'range';
      min: number;
      max: number;
      step: number;
      get(): number;
      set(n: number): void;
      /** What it shows beside the slider. */ shown?(n: number): string;
    }
  | { kind: 'switch'; get(): boolean; set(on: boolean): void }
  | { kind: 'choice'; choices: readonly string[]; get(): string; set(choice: string): void }
  /** Something to do, not to keep: a button saying `does`, which closes the dialog first. */
  | { kind: 'action'; does: string; act(): void }
);

/** What the platform gives a game while it is on screen. */
export type GameContext = {
  /** Empty element to draw in. It fills the window, and the bar, the players and the hint lie over its edges. */
  stage: HTMLElement;
  /**
   * How much of each edge of something on the stage those cover, in page pixels, for what has to be seen whole, such as
   * a board (`px` of `fitWorld`). CSS has the same for all of the stage in --over-top, --over-right and
   * --over-bottom.
   */
  covered: (box: Element) => Covered;
  /** SPECTATOR when spectating. */
  myId: number;
  /**
   * Someone looking on with no part in the match. Nothing they send arrives: show no controls, and a view worth putting
   * on a big screen.
   */
  spectating: boolean;
  /** TV only. Use only information this spectator already sees. */
  broadcast?: (view: Coverage) => void;
  quick?: boolean;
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
   * Says where everyone's head is while the game is on screen, so that the voice call can be heard from there. Whether
   * it is, and how far voices carry, is the room's to say (ROOM_SETTINGS). Asked about each other person in the call
   * several times a second, so keep it cheap. null, or the game leaving the screen, has everyone heard as normal again.
   */
  hearing: (ears: Ears | null) => void;
  /**
   * For an admin only: sets render switches for someone in the match, or {} to clear them (see shared/client/probe.ts).
   */
  tune?: (id: number, o: Tune) => void;
  /** Sends a benchmark flythrough's results, for the match's journal. Only from someone playing. */
  bench: (map: string, parts: Bench[]) => void;
  /**
   * Puts the game's own settings in the settings dialog, in place of any it gave before, until it leaves the screen.
   */
  options: (list: readonly Option[]) => void;
  /** Opens the settings dialog, as for a Settings button in the game's own menu. */
  openOptions: () => void;
};
export type GameScreen = {
  /** A game can offer something to revisit from the result, for instance the drawings from this match. */
  resultAction?: { label: string; open(): void };
  /** `view` and `own` come from this game's own match on the server. */
  view: (view: any, own: any) => void;
  /**
   * 60 times a second while a match is on, also while the connection is briefly gone. What is sent meanwhile is lost.
   */
  tick?: () => void;
  /**
   * For a game that can carry on through a reconnect, rather than be opened afresh. It is the same match, but the
   * server counts this browser's inputs afresh, and the next view is whole.
   */
  rejoined?: () => void;
  /** The host changed a `live` setting. `ctx.settings` already has it. */
  settings?: (settings: Settings) => void;
  /** `part` is how far it is from the last tick to the next one, 0 to 1, for drawing smoothly between them. */
  frame?: (now: number, dt: number, part: number) => void;
  /**
   * Whether it is still behind a loading card. Its frames say nothing then of how smoothly it plays, so they aren't
   * counted.
   */
  loading?: () => boolean;
};
export type ClientGame = {
  info: GameInfo;
  /** A 500x200 SVG for the game shelf. Keep the main subject near the vertical center for wide banners. */
  art: string;
  /** How to play with these settings. */
  tutorial(settings: Settings): Tutorial;
  open(ctx: GameContext): GameScreen;
  /**
   * How its views travel, if not as they are: the screen is handed each one unpacked. The same as its server half's.
   */
  wire?: Wire;
  /**
   * What its server half has dealt of the next match (ServerGame.ahead), to get ready for while the room waits: in the
   * lobby, and from the results on. Called again if it is dealt again, and with null once nobody waits for it here any
   * more. A match that starts says nothing: it takes over whatever is ready by then.
   */
  prepare?(ahead: unknown): void;
};
/** What the lobby needs of a game before anyone picks it. */
export type Manifest = {
  info: GameInfo;
  art: string;
  load: () => Promise<ClientGame>;
  /** Who made it, shown on its cover, if not us. The lobby folds these away under "Games by others". */
  author?: string;
  /**
   * The setting that is asked first, as buttons at the top of the settings, as it decides which others there are
   * (Setting.when). `ask` is the question, and `about` a line for each choice's value.
   */
  first?: { setting: string; ask: string; about: Record<number, string> };
  /**
   * One setting shown in pictures above the others, a choice at a time, with arrows to the next, in place of its list.
   * By the choice's value: a picture's address and a line about it. A choice without a picture, such as one to be
   * surprised, is shown as four of the others.
   */
  showcase?: { setting: string; choices: Record<number, { picture?: string; about: string }> };
};
