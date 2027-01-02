// Puts what was measured into words: each kind of match by itself, and against the same matches of an earlier run.
import type { Row } from './analyze.ts';
import { page, plot, type Section } from './page.ts';
import { groupBy, mean, meanText, wilson } from './statistics.ts';

/** Characters across the longest bar. */
const BAR = 24;
const RANGES = ['<5   ', '5–<15', '15–<30', '30+  '];
const INTRO =
  'Robot trials only. Human balance may differ. Wilson intervals use matches. ' +
  'SE is the standard error across matches or pairs. Jailbreak includes capped runs.';

/** What the numbers of a game don't say for themselves. */
const CAVEATS: Record<string, string> = {
  jailbreak: 'Robots farm and trade only. Card stalls reflect their policy.',
  splashdown: 'Exposure groups overlap. Surviving longer gives more chances to collect gear.',
};

/** Matches that can be told together were set up the same, and those that can be compared went by the same dice too. */
const setupOf = (r: Row) => JSON.stringify([r.game, r.players, r.seconds, Object.entries(r.settings).sort()]);
const scenarioOf = (r: Row) => JSON.stringify([setupOf(r), r.seed, r.map, r.conditions ?? []]);
const isComplete = (r: Row) => r.status === 'complete';
const isUsable = (r: Row) => isComplete(r) || (r.game === 'jailbreak' && r.status !== 'truncated');

export function report(rows: Row[], baseline?: Row[], title = '') {
  const before = new Map(baseline?.map(r => [scenarioOf(r), r]));
  if (before.size !== (baseline?.length ?? 0)) throw Error('Duplicate baseline scenarios');
  const matched = rows.filter(r => before.has(scenarioOf(r))).length;
  if (baseline && !matched) throw Error('No matched scenarios');
  const sections: Section[] = [...groupBy(rows, setupOf).values()].map(batch => ({
    text: linesOf(batch, baseline && before).join('\n'),
    chart: plot(batch[0]),
  }));
  const intro = [title, INTRO];
  if (baseline) {
    const alone = baseline.length - matched;
    intro.push(`Matched ${matched}/${rows.length} current, ${alone} baseline only. Δ = current minus baseline.`);
  }
  const words = intro.filter(Boolean).join('\n');
  return { text: [words, ...sections.map(s => s.text)].join('\n\n'), html: page(words, sections) };
}

type Before = Map<string, Row>;

function linesOf(batch: Row[], before?: Before) {
  const [{ game, players, settings }] = batch;
  const used = batch.filter(isUsable);
  const maps = [...new Set(batch.map(r => r.map).filter(Boolean))];
  return [
    `${game} · ${players} players ${maps.join(', ')}`,
    JSON.stringify(settings),
    `${batch.filter(isComplete).length}/${batch.length} complete`,
    ...(CAVEATS[game] ? [CAVEATS[game]] : []),
    ...batch.flatMap(oddities),
    ...(before ? [completions(batch, before)] : []),
    ...measures(used, before),
    ...exposures(used, before),
    ...ranges(used),
  ];
}

function oddities({ seed, status, secondsPlayed, stuck }: Row) {
  const lines = stuck.map(({ id, t, at }) => `seed ${seed} robot ${id} stationary? ${t}s at ${at}`);
  return status === 'complete' ? lines : [`seed ${seed} ${status} at ${secondsPlayed}s`, ...lines];
}
function completions(batch: Row[], before: Before) {
  const pairs = batch.flatMap(r => {
    const old = before.get(scenarioOf(r));
    return old ? [+isComplete(r) - +isComplete(old)] : [];
  });
  return `${pairs.length} matched scenarios, completion change ${pairs.reduce((a, b) => a + b, 0)}`;
}

/** The same match of the earlier run, if both can be used. */
function pairOf(r: Row, before?: Before) {
  const old = before?.get(scenarioOf(r));
  return old && isUsable(old) ? old : undefined;
}
/** Every rate and metric, and how much each changed. */
function measures(used: Row[], before?: Before) {
  const names = new Set(used.flatMap(r => [...Object.keys(r.rates), ...Object.keys(r.metrics), 'seconds']));
  return [...names].map(name => {
    const valueOf = (r: Row) => (name === 'seconds' ? r.secondsPlayed : (r.rates[name] ?? r.metrics[name]));
    const values: number[] = [];
    const changes: number[] = [];
    for (const r of used) {
      const value = valueOf(r);
      if (value === undefined) continue;
      values.push(+value);
      const old = pairOf(r, before);
      const was = old && valueOf(old);
      if (was !== undefined) changes.push(+value - +was);
    }
    const isRate = used.some(r => name in r.rates);
    const words = isRate ? rateText(values, `${Math.round(mean(values) * 100)}%, `) : meanText(values);
    return `${name}  ${words}${changeText(changes, isRate)}`;
  });
}
function rateText(values: number[], percent = '') {
  const wins = values.filter(Boolean).length;
  return `${wins}/${values.length} (${percent}95% CI ${wilson(wins, values.length).join('–')}%)`;
}
function changeText(changes: number[], isRate: boolean, unit = '') {
  if (!changes.length) return '';
  return `   paired Δ ${isRate ? meanText(percents(changes), ' pp') : meanText(changes, unit)}`;
}
const percents = (parts: number[]) => parts.map(x => 100 * x);

/** What became of the robots that something happened to, commonest first. */
function exposures(used: Row[], before?: Before) {
  const samples = groupBy(
    used.flatMap(r => r.samples),
    a => a.label,
  );
  if (!samples.size) return [];
  const table = used[0].game === 'button-bonk';
  const isRate = table || used[0].game === 'boom-party';
  const changes = exposureChanges(used, before);
  const lines = [...samples]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([label, list]) => {
      const values = list.map(a => a.value);
      const words = isRate ? rateText(values) : `${mean(values).toFixed(1)} (n=${list.length})`;
      return `${label}  ${words}${changeText(changes.get(label) ?? [], isRate, ' s')}`;
    });
  return [
    table
      ? 'Wins by first seat'
      : isRate
        ? 'Wins per starting square'
        : 'Mean observed survival in seconds by robot exposure',
    ...lines,
  ];
}
/** Compares means within a match, only where it happened to somebody in both matches. */
function exposureChanges(used: Row[], before?: Before) {
  const changes = new Map<string, number[]>();
  const meansOf = (r: Row) =>
    [...groupBy(r.samples, a => a.label)].map(([label, list]) => [label, mean(list.map(a => a.value))] as const);
  for (const r of used) {
    const old = pairOf(r, before);
    if (!old) continue;
    const was = new Map(meansOf(old));
    for (const [label, now] of meansOf(r)) {
      const then = was.get(label);
      if (then !== undefined) changes.set(label, [...(changes.get(label) ?? []), now - then]);
    }
  }
  return changes;
}

function ranges(used: Row[]) {
  const counts = RANGES.map((_, i) => used.reduce((n, r) => n + r.distances[i], 0));
  const peak = Math.max(...counts);
  if (!peak) return [];
  const bars = counts.map((n, i) => `${RANGES[i]} ${'▇'.repeat(Math.round((BAR * n) / peak))} ${n}`);
  return ['Elimination distance in metres', ...bars];
}
