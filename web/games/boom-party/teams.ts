import { shuffle } from '../../kit/math.ts';
import type { PlayerView, Team } from './rules.ts';

// Seat colors can move with a robot. Keep the original side by id for bombs still ticking when someone goes.
export function deal(people: number[], robots: number[]) {
  const teams = new Map<number, Team>();
  const sunFirst = Math.random() < 0.5;
  // Alternate within each group. If the people are odd, the first robot balances the sides.
  for (const id of [...shuffle(people), ...shuffle(robots)])
    teams.set(id, (teams.size % 2 === 0) === sunFirst ? 'Sun' : 'Moon');
  return teams;
}

export function scores(players: PlayerView[]) {
  const sides = { Sun: { lives: 0, kills: 0 }, Moon: { lives: 0, kills: 0 } };
  for (const p of players)
    if (p.team) {
      sides[p.team].lives += p.lives;
      sides[p.team].kills += p.kills;
    }
  return sides;
}

/** A double knockout always draws. A ghost keeps the kills it earned for its side. */
export function winningSide(players: PlayerView[]): Team | undefined {
  const { Sun, Moon } = scores(players);
  if (!Sun.lives && !Moon.lives) return;
  const lead = Sun.lives - Moon.lives || Sun.kills - Moon.kills;
  return lead > 0 ? 'Sun' : lead < 0 ? 'Moon' : undefined;
}
