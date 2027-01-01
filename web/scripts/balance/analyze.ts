// Makes a row of numbers out of a match that was played, for the report to compare with others.
import { JOB_NAMES } from '../../games/moving-day/houses/names.ts';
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
  const { map, conditions } = settingOf(s.game, first);
  // Night Shift lists the guard separately and may have added a manager or robot crew.
  const roster =
    s.game === 'night-shift'
      ? (first.raccoons ?? []).filter(p => !p.robot).length + Number(!first.guard?.robot)
      : seats.length;
  if (roster !== s.players) throw Error('Game changed the requested roster');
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
    map,
    conditions,
    status: statusOf(s.game, journal, meta),
    rates: measured.rates,
    metrics: measured.metrics,
    samples: measured.samples ?? [],
    stuck,
    distances: distancesOf(journal.of('out')),
    ...tracks,
  };
}

/** Where a match was played, and what was out of the ordinary about it. */
function settingOf(game: string, first: Line): { map: string; conditions: string[] } {
  if (game === 'moving-day') return { map: JOB_NAMES[first.house], conditions: [first.note ?? 'none'] };
  if (game === 'splashdown') return { map: '', conditions: [first.weather, first.surprise] };
  return { map: game === 'paintball' ? first.map : (first.museum ?? ''), conditions: [] };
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
