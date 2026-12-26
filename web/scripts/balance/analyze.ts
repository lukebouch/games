// Makes a row of numbers out of a match that was played, for the report to compare with others.
import { Journal, type Line } from './journal.ts';
import { MEASURES, cardsOf } from './measures.ts';
import type { play, Scenario } from './play.ts';
import { tracksOf } from './tracks.ts';

/** Seconds without a better keycard after which a prison is going nowhere. */
const STALLED = 120;
/** Where one distance at which somebody was put out ends and the next begins, in metres. */
const RANGES = [5, 15, 30];

type Run = Awaited<ReturnType<typeof play>>;
export type Row = ReturnType<typeof analyze>;

export function analyze(s: Scenario, { journal: text, ...meta }: Run) {
  const journal = new Journal(text);
  const { first, seats } = journal;
  // The guard isn't among the raccoons.
  if (seats.length + Number(s.game === 'night-shift') !== s.players) throw Error('Game changed the requested roster');
  const { stuck, ...tracks } = tracksOf(s.game, journal);
  const measured = MEASURES[s.game]({
    journal,
    settings: meta.settings,
    seconds: meta.secondsPlayed,
    stuck: stuck.length,
  });
  return {
    ...s,
    ...meta,
    map: s.game === 'paintball' ? first.map : (first.museum ?? ''),
    conditions: s.game === 'splashdown' ? [first.weather, first.surprise] : [],
    status: statusOf(s.game, journal, meta),
    rates: measured.rates,
    metrics: measured.metrics,
    samples: measured.samples ?? [],
    stuck,
    distances: distancesOf(journal.of('out')),
    ...tracks,
  };
}

function statusOf(game: string, journal: Journal, { result, secondsPlayed }: Pick<Run, 'result' | 'secondsPlayed'>) {
  if (journal.of('full').length) return 'truncated';
  if (journal.end && result) return 'complete';
  const isStalled = game === 'jailbreak' && secondsPlayed - cardsOf(journal).progress >= STALLED;
  return isStalled ? 'stalled' : 'incomplete';
}
/** How many were put out from within each of RANGES, and from beyond. */
function distancesOf(outs: Line[]) {
  const counts = [0, 0, 0, 0];
  for (const { far } of outs) {
    if (far !== undefined) counts[RANGES.filter(r => far >= r).length]++;
  }
  return counts;
}
