// Plays whole matches of robots, to tune the numbers in rules.ts, physics.ts and flying/robot.ts: node
// games/hung-out-to-dry/sim.ts [matches] [robots] [skill, or "mixed", or "teams"]
import * as rules from './rules.ts';
import * as physics from './physics.ts';
import { hungOutToDry } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const [runs = 10, robots = 4] = process.argv.slice(2, 4).map(Number);
const how = process.argv[4] ?? '1';
const mixed = how === 'mixed';
const teams = how === 'teams';
const skill = mixed || teams ? 1 : +how;
/** Ticks before the slowest is looked for, as the first are slow while the code warms up. */
const WARM = 500;
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const average = (numbers: number[]) => sum(numbers) / Math.max(1, numbers.length);

/** What the server had to do. */
const work = { ms: 0, slowest: 0, ticks: 0, bytes: 0, views: 0 };
const tally: Record<string, number> = {};
/** Pieces lost at each cut, and carried by everyone each second. */
const cuts: number[] = [];
const carried: number[] = [];
/** A match each: how it ended, what the winner delivered, how far ahead of the second, and red of blue. */
const scores: string[] = [];
const winners: number[] = [];
const gaps: number[] = [];
const redAhead: number[] = [];
/** For a mixed sky, by skill: how many flew, what they delivered, and what they won. */
const bySkill = ['easy', 'normal', 'hard'].map(name => ({ name, flew: 0, delivered: 0, wins: 0 }));

type Game = ReturnType<typeof start>;
function start(seed: number) {
  const game = testMatch(hungOutToDry, 1, { ...rules.defaults(), robots, skill, mode: +teams }, { seed });
  game.leave(1);
  game.remove(1);
  if (mixed) {
    game.m.seats.list.forEach((seat, i) => {
      seat.brain.level = (i + seed) % 3;
    });
  }
  return game;
}
function tick(game: Game) {
  const began = performance.now();
  game.tick();
  const took = performance.now() - began;
  work.ms += took;
  work.ticks++;
  if (work.ticks > WARM) work.slowest = Math.max(work.slowest, took);
  if (game.ticks % 2 === 0) {
    const view = game.view();
    work.bytes += JSON.stringify({ v: view, o: game.own(1) }).length;
    work.views++;
    for (const e of view.events) {
      if (e.e === 'cut') cuts.push(e.n);
    }
  }
  if (game.ticks % 60 === 0) {
    for (const seat of game.m.seats.list) carried.push(seat.kinds.length);
  }
}
function countUp({ m: match }: Game) {
  const seats = [...match.seats.list].sort((a, b) => b.score - a.score);
  const [best, second = 0] = seats.map(s => s.score);
  const won = seats.filter(s => s.score === best).length;
  for (const seat of seats) {
    const of = bySkill[seat.brain.level ?? skill];
    of.flew++;
    of.delivered += seat.score;
    if (seat.score === best) of.wins += 1 / won;
  }
  if (teams) redAhead.push(match.won[0] - match.won[1]);
  scores.push(teams ? match.won.join('-') : seats.map(s => s.score).join('/'));
  winners.push(best);
  gaps.push(best - second);
  for (const [what, n] of Object.entries(match.tally)) tally[what] = (tally[what] ?? 0) + n;
}
function* report() {
  yield `${runs} matches of ${robots + (robots ? 1 : 0)} planes or so, ${how}`;
  yield `  scores    ${scores.slice(0, 12).join('  ')}`;
  yield `  winner    ${average(winners).toFixed(1)} delivered, ${average(gaps).toFixed(1)} ahead of second`;
  if (mixed) {
    for (const { name, flew, delivered, wins } of bySkill) {
      const share = ((wins / flew) * 100).toFixed(0);
      yield `  ${name.padEnd(9)} ${(delivered / flew).toFixed(1)} delivered, wins ${share}% of matches it flies in`;
    }
  }
  if (teams) {
    const apart = average(redAhead.map(Math.abs)).toFixed(1);
    const drawn = redAhead.filter(n => !n).length;
    yield `  teams     ${apart} apart, red ahead by ${average(redAhead).toFixed(1)}, ${drawn} drawn`;
  }
  const each = Object.entries(tally).map(([what, n]) => `${what} ${(n / runs).toFixed(1)}`);
  yield `  a match   ${each.join(', ')}`;
  yield `  a cut     ${average(cuts).toFixed(1)} pieces; carried on average ${average(carried).toFixed(1)}`;
  const { ms, slowest, ticks, bytes, views } = work;
  const size = `${Math.round(bytes / views)} bytes a view`;
  const circle = `turning circle ${(physics.CRUISE / physics.TURN).toFixed(0)} m`;
  yield `  server    ${(ms / ticks).toFixed(3)} ms a tick, slowest ${slowest.toFixed(1)}; ${size}; ${circle}`;
}

for (let seed = 1; seed <= runs; seed++) {
  const game = start(seed);
  while (!game.over) tick(game);
  countUp(game);
}
for (const line of report()) console.log(line);
