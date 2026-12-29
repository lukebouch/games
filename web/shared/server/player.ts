// What a room knows of each person in it, and what it keeps through a restart.
import type { Checked, Person, Settings, VoiceState } from '../protocol.ts';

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
  nextId: number;
  game: string;
  settings: Record<string, Settings>;
  roomSettings?: Settings;
  lobbyMessage?: string;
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
