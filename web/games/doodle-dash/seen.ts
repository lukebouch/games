// The match as whoever looks at it sees it.
import type { Own, PlayerView, View } from './rules.ts';
import { plural } from '../../kit/format.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';

export type Seen = {
  v: View;
  own: Own;
  me: PlayerView | undefined;
  spectating: boolean;
  /** It is your turn. */
  drawing: boolean;
};

/** What to do now, below the game. */
export function hintOf({ v, me, drawing, spectating }: Seen) {
  if (spectating) return 'Spectating';
  switch (v.phase) {
    case 'choose':
      return drawing ? 'Pick one of the 3 words to draw' : `${v.drawerName} is picking a word`;
    case 'play':
      if (drawing) return 'Draw with mouse or touch · B brush · E eraser · G fill · Z undo';
      return me?.guessed ? 'You guessed it! Waiting for others...' : 'Type your guess in the chat!';
    case 'reveal':
      return `The word was ${v.mask}`;
    case 'over':
      return 'Match over';
  }
}
export function placeholderOf({ me, drawing }: Seen) {
  if (drawing) return 'You are drawing! (Chat without spoiling)';
  return me?.guessed ? 'You guessed it! Chat while others guess...' : 'Type your guess here...';
}
/** What stands beside a player's name in the list of them. */
export function noteOf({ drawing, guessed, score }: PlayerView) {
  if (drawing) return `✏️ ${score}`;
  return guessed ? `✓ ${score}` : String(score);
}

/** Equal scores share a place. An all-zero match has no winner. */
export function podiumOf(players: readonly PlayerView[]) {
  const points = (p: PlayerView) => p.score;
  const scored = players.some(p => p.score > 0);
  return ranked(players, points).map(player => ({
    player,
    place: scored ? placeOf(players, player, points) : null,
  }));
}

/** The TV follows the drawer, then shows the standings when the turn ends. */
export function coverageOf(v: View, nameOf: (id: number) => string) {
  return {
    phase: v.phase,
    title: titleOf(v),
    focus: v.players.find(p => p.drawing)?.id,
    rows: ranked(v.players, p => p.score).map(({ id, color, score, guessed }) => ({
      id,
      color,
      name: nameOf(id),
      stat: plural(score, 'point') + (guessed && v.phase !== 'over' ? ' · Guessed it' : ''),
    })),
  };
}

function titleOf({ phase, drawerName }: View) {
  switch (phase) {
    case 'choose':
      return `${drawerName} is choosing a word`;
    case 'play':
      return `${drawerName} is drawing`;
    case 'reveal':
      return 'Scores so far';
    case 'over':
      return 'Final scores';
  }
}
