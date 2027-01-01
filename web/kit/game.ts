// What a game's server half and browser half say to each other, written down once so both are held to it.
import type { GameInfo, Person, Settings as AnySettings, Wire } from '../shared/protocol.ts';
import type { ClientGame, GameContext, GameScreen } from '../shared/client/game.ts';
export type { Option } from '../shared/client/game.ts';
import type { Match, MatchContext, ServerGame } from '../shared/server/match.ts';

/** Untrusted data in, an input or null out. It must never throw. See validate.ts. */
export type Parse<Input> = (data: unknown) => Input | null;
export type GameMatch<View, Own, Input> = Omit<Match, 'input' | 'view' | 'viewFor'> & {
  /** Already parsed. Anything malformed never gets here. */
  input(id: number, data: Input): void;
  view(): View;
} & (null extends Own ? { viewFor?(id: number): Own } : { viewFor(id: number): Own });
/** What a match is given. */
export type ServerContext<Settings, Ahead = unknown> = Omit<MatchContext, 'settings' | 'ahead'> & {
  settings: Settings;
  ahead?: Ahead;
};
export type ServerHalf<
  Settings,
  View,
  Own,
  Input,
  M extends GameMatch<View, Own, Input> = GameMatch<View, Own, Input>,
  Ahead = unknown,
> = {
  input: Parse<Input>;
  start(ctx: ServerContext<Settings, Ahead>): M;
  /** How views travel, if not as they are. The client half must be given the same. */
  wire?: Wire<View>;
  /**
   * A little of what a match with these settings will need, done while the room waits to start one. `ahead` is what was
   * dealt for it, the very same as the match is given, for a game that deals any and unless that broke. `spent` is the
   * milliseconds that the thread has put into this tick already.
   */
  prepare?(settings: Settings, ahead?: Ahead, spent?: number): void;
  /** What is dealt while the room waits, for browsers to get ready for. See ServerGame.ahead. */
  ahead?: { by: readonly (keyof Settings & string)[]; deal(settings: Settings, room: object): Ahead };
};
export type Context<Settings, Input> = Omit<GameContext, 'settings' | 'send'> & {
  settings: Settings;
  send(data: Input): void;
};
export type Screen<View, Own> = Omit<GameScreen, 'view'> & { view(view: View, own: Own): void };
export type ClientHalf<Settings, View, Own, Input, Ahead = unknown> = {
  art: string;
  tutorial(settings: Settings): ReturnType<ClientGame['tutorial']>;
  open(ctx: Context<Settings, Input>): Screen<View, Own>;
  /** The server half's: what the screen is handed is unpacked. */
  wire?: Wire<View>;
  /** See ClientGame.prepare. */
  prepare?(ahead: Ahead | null): void;
};
/** A ServerGame whose input the room parses first. It knows its own kind of match, for tests. */
export type ParsedGame<M = unknown> = Omit<ServerGame, 'start'> & {
  parse: Parse<unknown>;
  start(ctx: MatchContext): M & Match;
};
export type Game<Settings, View, Own, Input, Ahead = unknown> = {
  info: GameInfo;
  server<M extends GameMatch<View, Own, Input>>(half: ServerHalf<Settings, View, Own, Input, M, Ahead>): ParsedGame<M>;
  client(half: ClientHalf<Settings, View, Own, Input, Ahead>): ClientGame;
};

/**
 * In rules.ts: `export const GAME = defineGame<Settings, View, Own, Input>(INFO)`. The two halves are `GAME.server` in
 * match.ts and `GAME.client` in client.ts.
 * Own is null for a game without viewFor, and Ahead is what `ahead` deals, for a game with that. Settings are the
 * room's, which lets through only what INFO lists.
 */
export function defineGame<Settings extends AnySettings, View, Own, Input, Ahead = unknown>(
  info: GameInfo,
): Game<Settings, View, Own, Input, Ahead> {
  return {
    info,
    server: <M extends GameMatch<View, Own, Input>>({
      input,
      start,
      wire,
      prepare,
      ahead,
    }: ServerHalf<Settings, View, Own, Input, M, Ahead>): ParsedGame<M> => ({
      info,
      parse: input,
      // Its `input` takes only what `parse` let through, which the room's Match can't say.
      start: ctx => start(ctx as ServerContext<Settings, Ahead>) as unknown as M & Match,
      ...(wire && { wire }),
      ...(prepare && { prepare: (s, ahead, spent) => prepare(s as Settings, ahead as Ahead | undefined, spent) }),
      ...(ahead && { ahead: { by: ahead.by, deal: (s, room) => ahead.deal(s as Settings, room) } }),
    }),
    client: ({ art, tutorial, open, wire, prepare }) => ({
      info,
      art,
      tutorial: s => tutorial(s as Settings),
      open: ctx => open(ctx as typeof ctx & { settings: Settings }) as GameScreen,
      ...(wire && { wire }),
      ...(prepare && { prepare: ahead => prepare(ahead as Ahead | null) }),
    }),
  };
}
/**
 * What the room does with an input. It also runs games from before this, which take anything. For tests and
 * simulations.
 */
export function deliver(
  game: { parse?: Parse<unknown> },
  match: Pick<Match, 'input'>,
  id: Person['id'],
  data: unknown,
) {
  if (!game.parse) return match.input(id, data);
  const input = game.parse(data);
  if (input !== null) match.input(id, input);
}
