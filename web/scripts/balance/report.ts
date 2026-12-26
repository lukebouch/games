import type { Row } from './analyze.ts';

function groupBy<T>(items: T[], label: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = label(item);
    const list = groups.get(name);
    if (list) list.push(item);
    else groups.set(name, [item]);
  }
  return groups;
}

export function wilson(wins: number, n: number) {
  const z = 1.96;
  const p = wins / n;
  const mid = p + (z * z) / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return [mid - margin, mid + margin].map(x => Math.round((100 * x) / (1 + (z * z) / n)));
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
// Each observation here represents one match (or one matched pair).
function estimateMean(values: number[], unit = '') {
  const n = values.length;
  const average = mean(values);
  const spread = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  const error = n > 1 ? ', SE ' + Math.sqrt(spread / (n * (n - 1))).toFixed(2) : ', SE unavailable';
  return average.toFixed(2) + unit + ' (n=' + n + error + ')';
}

function paired(changes: number[], rate: boolean, unit = '') {
  if (!changes.length) return '';
  return '   paired Δ ' + estimateMean(rate ? changes.map(x => 100 * x) : changes, rate ? ' pp' : unit);
}
const group = (r: Row) => JSON.stringify([r.game, r.players, r.seconds, Object.entries(r.settings).sort()]);
const key = (r: Row) => JSON.stringify([group(r), r.seed, r.map, r.conditions ?? []]);
const usable = (r: Row) => r.status === 'complete' || (r.game === 'jailbreak' && r.status !== 'truncated');
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function plot(r: Row) {
  const cells = Object.entries(r.heat).map(([k, n]) => ({ xy: k.split(',').map(Number), n }));
  if (!cells.length) return '';
  const peak = Math.max(...cells.map(c => c.n));
  const bounds = [0, 1].map(i => {
    const v = cells.map(c => c.xy[i]);
    return [Math.min(...v) - 1, Math.max(...v) - Math.min(...v) + 3];
  });
  const box = [bounds[0][0], bounds[1][0], bounds[0][1], bounds[1][1]].join(' ');
  const svg = (body: string) => '<svg width="340" height="250" viewBox="' + box + '">' + body + '</svg>';
  const heat = cells
    .map(
      ({ xy: [x, y], n }) =>
        '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#ffb142" opacity="' + Math.sqrt(n / peak) + '"/>',
    )
    .join('');
  const paths = Object.values(r.trails)
    .map(
      (path, i) =>
        '<polyline fill="none" stroke="hsl(' +
        i * 137 +
        ' 80% 70%)" stroke-width=".16" points="' +
        path.map(([x, y]) => [x / r.cell, y / r.cell].join(',')).join(' ') +
        '"/>',
    )
    .join('');
  const caption =
    'Seed ' +
    r.seed +
    ' · occupancy (peak ' +
    peak +
    ' observations per ' +
    r.cell +
    ' unit cell) and first 120 positions per robot';
  return '<p>' + escape(caption) + '</p>' + svg(heat) + svg(paths);
}

export function report(rows: Row[], baseline?: Row[], title = '') {
  const previous = new Map(baseline?.map(r => [key(r), r]));
  if (previous.size !== (baseline?.length ?? 0)) throw Error('Duplicate baseline scenarios');
  let matched = 0;
  const sections = [];
  for (const batch of groupBy(rows, group).values()) {
    const r = batch[0];
    const complete = batch.filter(x => x.status === 'complete');
    const used = batch.filter(usable);
    const maps = [...new Set(batch.map(x => x.map).filter(Boolean))];
    const lines = [
      r.game + ' · ' + r.players + ' players ' + maps.join(', '),
      JSON.stringify(r.settings),
      complete.length + '/' + batch.length + ' complete',
    ];
    if (r.game === 'jailbreak') lines.push('Robots farm and trade only. Card stalls reflect their policy.');
    if (r.game === 'splashdown')
      lines.push('Exposure groups overlap. Surviving longer gives more chances to collect gear.');
    for (const x of batch) {
      if (x.status !== 'complete') lines.push('seed ' + x.seed + ' ' + x.status + ' at ' + x.secondsPlayed + 's');
      for (const a of x.stuck) lines.push('seed ' + x.seed + ' robot ' + a.id + ' stationary? ' + a.t + 's at ' + a.at);
    }
    const pairs = batch.filter(x => previous.has(key(x)));
    matched += pairs.length;
    if (baseline)
      lines.push(
        pairs.length +
          ' matched scenarios, completion change ' +
          pairs.reduce(
            (n, x) => n + Number(x.status === 'complete') - Number(previous.get(key(x))!.status === 'complete'),
            0,
          ),
      );
    const observations = used.map(x => ({ ...x.rates, ...x.metrics, seconds: x.secondsPlayed }));
    for (const name of new Set(observations.flatMap(o => Object.keys(o)))) {
      const values: number[] = [];
      const changes: number[] = [];
      for (const x of used) {
        const value = (row: Row) => (name === 'seconds' ? row.secondsPlayed : (row.rates[name] ?? row.metrics[name]));
        const v = value(x);
        if (v === undefined) continue;
        values.push(+v);
        const old = previous.get(key(x));
        if (old && usable(old) && value(old) !== undefined) changes.push(+v - +value(old));
      }
      const rate = used.some(x => name in x.rates);
      const wins = values.filter(Boolean).length;
      const estimate = rate
        ? wins +
          '/' +
          values.length +
          ' (' +
          Math.round(mean(values) * 100) +
          '%, 95% CI ' +
          wilson(wins, values.length).join('–') +
          '%)'
        : estimateMean(values);
      lines.push(name + '  ' + estimate + paired(changes, rate));
    }
    const samples = groupBy(
      used.flatMap(x => x.samples),
      a => a.label,
    );
    const sampleChanges = new Map<string, number[]>();
    // Compare within-match means only where both matches contain the exposure.
    for (const x of used) {
      const old = previous.get(key(x));
      if (!old || !usable(old)) continue;
      const before = groupBy(old.samples, a => a.label);
      for (const [label, after] of groupBy(x.samples, a => a.label)) {
        const prior = before.get(label);
        if (!prior) continue;
        const changes = sampleChanges.get(label) ?? [];
        changes.push(mean(after.map(a => a.value)) - mean(prior.map(a => a.value)));
        sampleChanges.set(label, changes);
      }
    }
    if (samples.size)
      lines.push(
        r.game === 'boom-party' ? 'Wins per starting square' : 'Mean observed survival in seconds by robot exposure',
      );
    for (const [label, list] of [...samples].sort((a, b) => b[1].length - a[1].length)) {
      const values = list.map(a => a.value);
      const changes = sampleChanges.get(label);
      const boom = r.game === 'boom-party';
      const wins = values.filter(Boolean).length;
      const estimate = boom
        ? wins + '/' + values.length + ' (95% CI ' + wilson(wins, values.length).join('–') + '%)'
        : mean(values).toFixed(1) + ' (n=' + list.length + ')';
      lines.push(label + '  ' + estimate + paired(changes ?? [], boom, ' s'));
    }
    const counts = r.distances.map((_, i) => used.reduce((n, x) => n + x.distances[i], 0));
    const peak = Math.max(...counts);
    if (peak) {
      lines.push('Elimination distance in metres');
      counts.forEach((n, i) =>
        lines.push(['<5   ', '5–<15', '15–<30', '30+  '][i] + ' ' + '▇'.repeat(Math.round((24 * n) / peak)) + ' ' + n),
      );
    }
    sections.push({ text: lines.join('\n'), chart: plot(r) });
  }
  if (baseline && !matched) throw Error('No matched scenarios');
  const intro =
    (title ? title + '\n' : '') +
    'Robot trials only. Human balance may differ. Wilson intervals use matches. SE is the standard error across matches or pairs. Jailbreak includes capped runs.' +
    (baseline
      ? '\nMatched ' +
        matched +
        '/' +
        rows.length +
        ' current, ' +
        (baseline.length - matched) +
        ' baseline only. Δ = current minus baseline.'
      : '');
  return {
    text: [intro, ...sections.map(s => s.text)].join('\n\n'),
    html:
      '<!doctype html><meta charset="utf-8"><title>Bonus Room · Balance</title><style>body{background:#112230;color:#f1f6ff;max-width:900px;margin:3em auto;font:16px system-ui}pre{white-space:pre-wrap;line-height:1.65}section{border-top:1px solid #567;padding:1em 0}svg{background:#091622;margin-right:1em;max-width:100%}</style><h1>Bonus Room · Balance</h1><pre>' +
      escape(intro) +
      '</pre>' +
      sections.map(s => '<section>' + s.chart + '<pre>' + escape(s.text) + '</pre></section>').join(''),
  };
}
