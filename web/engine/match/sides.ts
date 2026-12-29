// Who plays on which side: how people are dealt out as a match starts, where someone who comes later goes, and which
// robot makes room for them. Teams are 0 and 1, and without them everyone is on -1.
import type { Seats } from '../../kit/match/seats.ts';
import { leaders, ranked } from '../../kit/match/standings.ts';
import { shuffle } from '../../kit/math.ts';
import type { Fighter } from './fighters.ts';

const ALONE = -1;
export type Sides = {
  teams: boolean;
  /** People are all on one of the two. */
  together: boolean;
  /** The most that may play, robots included. */
  most: number;
};

const countOf = <P extends Fighter>(players: readonly P[], team: number, on: (p: P) => boolean = () => true) =>
  players.filter(p => p.team === team && on(p)).length;

/** Deals people out over the sides, all on one if they are `together`, and gives the order to bring them in. */
export function dealSides(people: readonly Fighter[], { teams, together }: Sides, rnd: () => number): number[] {
  const order = shuffle([...people.keys()], rnd);
  const first = rnd() < 0.5 ? 0 : 1;
  if (teams)
    people.forEach((p, i) => {
      p.team = together ? first : (order.indexOf(i) + first) % 2;
    });
  return order;
}
/** Seats `n` robots, each on the side that `sideOf` says as it comes and with a name of its own. */
export function seatRobots<P extends Fighter>(
  seats: Seats<P>,
  n: number,
  { names, sideOf, rnd }: { names: readonly string[]; sideOf: () => number; rnd: () => number },
) {
  const left = [...names];
  for (let i = 0; i < n; i++) {
    const team = sideOf();
    const p = seats.addRobot();
    p.team = team;
    p.bot = left.splice(Math.floor(rnd() * left.length), 1)[0];
  }
}

/** The side with fewer on it, then with fewer who are there, then with less to its name, or else either. */
export function smallerSide(players: readonly Fighter[], earned: (team: number) => number, rnd: () => number): number {
  const isHere = (p: Fighter) => !p.away;
  const ahead =
    countOf(players, 0) - countOf(players, 1) ||
    countOf(players, 0, isHere) - countOf(players, 1, isHere) ||
    earned(0) - earned(1);
  if (ahead) return ahead < 0 ? 0 : 1;
  return Math.floor(rnd() * 2);
}
/**
 * Where someone who comes once the match has begun goes, and the robot they take over from, if any. `smaller` is asked
 * for the smaller side only if that settles it. `side` is the one they were on before, if they are coming back.
 */
export function placeNewcomer<P extends Fighter>(
  seats: Seats<P>,
  sides: Sides,
  { late, smaller, side }: { late: boolean; smaller: () => number; side?: number },
): { team: number; seat: P | undefined } {
  // With people all on one side, that of whoever is there already.
  const ours = sides.together
    ? (seats.people.find(p => p.team >= 0)?.team ?? smaller())
    : sides.teams
      ? side
      : undefined;
  const seat = late ? undefined : robotToReplace(seats, sides, ours);
  if (ours !== undefined) return { team: ours, seat };
  if (seat) return { team: seat.team, seat };
  return { team: sides.teams ? smaller() : ALONE, seat };
}
/**
 * The robot a newcomer takes over from, if there is no room for them otherwise or they would make the sides uneven.
 * With people together on side `ours`, one of ours if there is one, so the robots' side stays as it is.
 */
function robotToReplace<P extends Fighter>(seats: Seats<P>, { teams, most }: Sides, ours?: number): P | undefined {
  const { list, people, robots } = seats;
  const hasRoom = list.length < most;
  const worst = (p: P) => -p.splats;
  if (ours !== undefined) {
    const mine = robots.filter(p => p.team === ours);
    if (hasRoom && (countOf(list, ours) < countOf(list, 1 - ours) || !mine.length)) return undefined;
    return ranked(mine.length ? mine : robots, worst)[0];
  }
  if (hasRoom && !(teams && countOf(list, 0) === countOf(list, 1))) return undefined;
  if (!teams) return ranked(robots, worst)[0];
  return ranked(
    robots,
    p => countOf(list, p.team),
    p => -countOf(people, p.team),
    worst,
  )[0];
}

/**
 * Whichever sides lasted longest, of those who were in it from the start. `sideOf` is someone's side, and `more` says
 * which is ahead of sides that lasted as long.
 */
export function lastSides<P extends Fighter & { fate: string; lasted: number }>(
  players: readonly P[],
  sideOf: (p: P) => number,
  more: (side: number) => number = () => 0,
): number[] {
  const lasted = (side: number) =>
    Math.max(...players.filter(p => sideOf(p) === side).map(p => (p.fate ? p.lasted : Infinity)));
  return leaders([...new Set(players.map(sideOf))], lasted, more);
}
