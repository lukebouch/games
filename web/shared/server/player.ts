// What a room knows of each person in it, and what it keeps through a restart.
import type { KeepOpenUntil } from '../monitor.ts';
import { MAX_PLAYERS, type Checked, type GameQueue, type Person, type Settings, type VoiceState } from '../protocol.ts';

/**
 * `slow` says their connection has too much still on its way to take more views now. They are sent the next one whole
 * instead. `trusted` is that a host let them into the voice call, or that they were the host in it: they may join it
 * again without asking. `wait` is the tick before which they may not ask again, and `noes` how often the host said no.
 * `admin` is that their connection came from someone signed in to the admin page. They may do all the host can, without
 * being it. It is never shown to anyone. `eased` is that an admin had their page draw as cheaply as it can, `checked` what
 * the page found out about its browser, `line` how the call goes for them, and `satOut` the last match they were here
 * for without a seat.
 */
export type Player = Person & {
  token: string;
  send: ((s: string) => void) | null;
  gone: number;
  slow?: () => boolean;
  trusted?: boolean;
  wait?: number;
  noes?: number;
  admin?: boolean;
  ua?: string;
  eased?: boolean;
  checked?: Checked;
  line?: VoiceState;
  satOut?: number;
};
/**
 * What a room keeps through a restart of the server: who is in it, the host, and the game and settings chosen. Never a
 * match.
 */
export type SavedRoom = {
  code: string;
  host: number;
  keepOpenUntil?: KeepOpenUntil;
  nextId: number;
  game: string;
  settings: Record<string, Settings>;
  roomSettings?: Settings;
  lobbyMessage?: string;
  unlocked?: string[];
  queue?: GameQueue;
  players: { id: number; name: string; color: number; token: string; trusted?: boolean; trim?: number }[];
};

export function savePlayers(players: Player[]): SavedRoom['players'] {
  return players
    .filter(p => p.gone !== Infinity)
    .map(({ id, name, color, token, trusted, trim }) => ({
      id,
      name,
      color,
      token,
      ...(trusted && { trusted }),
      ...(trim && { trim }),
    }));
}

/** As everyone in the room is told of them. */
export const shownPlayers = (players: Player[]): Person[] =>
  players.map(({ id, name, color, connected, voice, muted, asking, trim, auto }) => ({
    id,
    name,
    color,
    connected,
    ...(voice && { voice, muted, ...(trim && { trim }), ...(auto && { auto }) }),
    ...(asking && { asking }),
  }));

/** Someone trusted with the call takes precedence even if they are briefly away. Persistent rooms wait for an admin. */
export function successor(players: Player[], persistent: boolean) {
  if (persistent) return players.find(p => p.connected && p.admin)?.id ?? 0;
  const heir =
    players.find(p => p.connected && p.trusted) ??
    players.find(p => p.trusted) ??
    players.find(p => p.connected) ??
    players[0];
  return heir?.id;
}

/** What Quick Play calls people, by color: it shows nobody's own name to strangers. */
const QUICK_NAMES = ['Falcon', 'Otter', 'Gecko', 'Panda', 'Lynx', 'Toucan', 'Badger', 'Fox'];

/** Someone new, in the first color nobody wears. Quick Play gives them a name to go with it. */
export function welcome(players: Player[], id: number, name: string | undefined, token: string, trim?: number): Player {
  const used = players.map(p => p.color);
  const color = [...Array(MAX_PLAYERS).keys()].find(c => !used.includes(c))!;
  const player = {
    id,
    name: name ?? QUICK_NAMES[color] ?? `Player ${id}`,
    color,
    token,
    send: null,
    connected: true,
    gone: 0,
    trim,
  };
  players.push(player);
  return player;
}

/** A restart leaves their places open, never their admin privileges. */
export function restorePlayers(saved: SavedRoom, gone: number): Player[] {
  return saved.players.slice(0, MAX_PLAYERS).map(({ id, name, color, token, trusted, trim }) => ({
    id,
    name,
    color,
    token,
    trusted,
    trim,
    send: null,
    connected: false,
    gone,
  }));
}
