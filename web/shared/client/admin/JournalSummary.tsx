// The top of a match's log: how it ended, who played, and how it ran for each of them.
import { useMemo, useState } from 'preact/hooks';
import { mmss, plural } from '../../../kit/format.ts';
import { describeLine, score, team } from './describe.ts';
import { parseLine, record, words, type Line } from './fields.ts';
import { atTime, type JournalIndex, type Rates } from './journal.ts';
import { Fields } from './JournalFields.tsx';
import { PAGE, Pages, count, exactTime, type LineLink, type PlayerLink } from './JournalPages.tsx';

/** One point per report, combining long histories into at most 80 buckets. Keep dips visible. */
function Trend({ rates }: { rates: Rates }) {
  const { reports, max } = rates;
  if (reports.length < 2) return null;
  const n = Math.min(80, reports.length);
  const points = [];
  for (let i = 0; i < n; i++) {
    let low = max;
    for (let j = Math.floor((i * reports.length) / n); j < Math.floor(((i + 1) * reports.length) / n); j++)
      low = Math.min(low, reports[j].avg);
    points.push(`${(80 * i) / (n - 1)},${20 - (low * 18) / (max || 1)}`);
  }
  return (
    <svg width="84" height="24" viewBox="-2 -1 84 24" aria-hidden="true">
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function aboutScreen(d: Line) {
  return [
    d.gpu,
    d.w && d.h ? `${words(d.w)} × ${words(d.h)}` : '',
    d.dpr && `${words(d.dpr)}× display`,
    d.cap && `${words(d.cap)} FPS cap`,
    typeof d.saver === 'boolean' ? 'Battery saver ' + (d.saver ? 'on' : 'off') : '',
  ]
    .map(words)
    .filter(Boolean)
    .join(' · ');
}

function History({ rates, log, link }: { rates: Rates; log: JournalIndex; link: LineLink }) {
  const [start, move] = useState(0);
  const { device, reports } = rates;
  const size = 10;
  const lowest = useMemo(() => reports.reduce((low, r, i) => (r.avg < reports[low].avg ? i : low), 0), [reports]);
  const screen = device ? aboutScreen(device) : '';
  return (
    <div class="j-history">
      {screen && <strong>{screen}</strong>}
      {device && words(device.ua) && <p>{words(device.ua)}</p>}
      {reports.length > 0 && (
        <>
          <p>
            Average of {plural(reports.length, 'report')} · {rates.min}–{rates.max} FPS across all samples. Select a
            time to see what happened next.
          </p>
          {reports.length > size && (
            <button type="button" onClick={() => move(Math.floor(lowest / size) * size)}>
              Lowest average · {reports[lowest].avg} FPS at {exactTime(reports[lowest].t)}
            </button>
          )}
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Low</th>
                <th>Avg</th>
                <th>High</th>
                <th>Drawing</th>
              </tr>
            </thead>
            <tbody>
              {reports.slice(start, start + size).map((r, i) => (
                <tr key={start + i} class={i + start === lowest ? 'j-low' : ''}>
                  <td>{link(log.rows[atTime(log.rows, r.t)], exactTime(r.t))}</td>
                  <td>{r.min}</td>
                  <td>
                    <strong>{r.avg}</strong>
                  </td>
                  <td>{r.max}</td>
                  <td>{[r.level, r.ratio && `${r.ratio}×`].filter(Boolean).join(' ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {reports.length > size && <Pages {...{ start, move, size, total: reports.length }} />}
        </>
      )}
    </div>
  );
}

/** A player's totals at the end, in any game, in the order shown. */
const TOTALS = [
  'score',
  'splats',
  'outs',
  'rank',
  'points',
  'caps',
  'held',
  'lives',
  'kills',
  'money',
  'level',
  'deaths',
  'busts',
  'harvests',
  'mined',
  'caught',
  'fooled',
  'stole',
  'freed',
  'nerves',
  'decoys',
  'taken',
  'banks',
  'cuts',
  'cut',
  'crashes',
];
type SummaryProps = { log: JournalIndex; player: PlayerLink; link: LineLink };
function Seat({
  log,
  id,
  open,
  toggle,
  player,
  link,
}: SummaryProps & { id: number; open: boolean; toggle: () => void }) {
  const p = log.players.get(id) ?? {};
  const rates = log.rates.get(id);
  const average = rates?.reports.length ? rates.avg : undefined;
  const info = [
    p.robot === true || id < 0 ? 'Robot' : '',
    team(p.team),
    words(p.role),
    typeof p.name === 'string' ? '#' + id : '',
  ].filter(Boolean);
  return (
    <div class="j-seat">
      <div class="j-name">
        {player(id)} <small>{info.join(' · ')}</small>
      </div>
      <div class="j-stats">
        {TOTALS.filter(k => words(p[k])).map(k => (
          <span key={k}>
            {k} <b>{words(p[k])}</b>
          </span>
        ))}
      </div>
      {rates && (
        <button
          type="button"
          class="j-rate"
          aria-expanded={open}
          onClick={toggle}
          aria-label={`${log.names.get(id)} · ${average === undefined ? 'Device' : average + ' FPS average · History and device'}`}
        >
          <Trend rates={rates} />
          {average === undefined ? 'Device' : `${average} FPS avg`} <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      )}
      {rates && open && <History {...{ log, rates, link }} />}
    </div>
  );
}

function Roster({ log, selected, player, link }: SummaryProps & { selected?: number }) {
  const roster = useMemo(() => [...log.names.keys()], [log]);
  const [opened, open] = useState<number | undefined>(selected);
  const [start, move] = useState(() =>
    selected === undefined ? 0 : Math.floor(roster.indexOf(selected) / PAGE) * PAGE,
  );
  if (!roster.length) return null;
  return (
    <details class="j-roster" open={roster.length <= 8 || selected !== undefined}>
      <summary>
        Players &amp; performance <small>{plural(roster.length, 'player')}</small>
      </summary>
      {roster.slice(start, start + PAGE).map(id => (
        <Seat
          key={id}
          {...{ log, id, player, link }}
          open={opened === id}
          toggle={() => open(opened === id ? undefined : id)}
        />
      ))}
      {roster.length > PAGE && <Pages {...{ start, move, size: PAGE, total: roster.length }} />}
    </details>
  );
}

/** The map, mode, settings and date, as far as the match said. */
function aboutMatch(header: Line) {
  const settings = record(header.settings) ? header.settings : header;
  const date = new Date(words(header.started));
  return [
    words(header.map),
    words(header.museum),
    words(header.mode),
    header.night ? 'Night' : '',
    typeof settings.lives === 'number' ? plural(settings.lives, 'life', 'lives') : '',
    words(settings.guards) && `${words(settings.guards)} guards`,
    words(settings.money) && `${words(settings.money)} money`,
    words(settings.skill) && `${words(settings.skill)} robots`,
    Number.isFinite(+date) ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '',
  ].filter(Boolean);
}

export function Summary({
  live,
  log,
  selected,
  player,
  link,
  timeline,
}: SummaryProps & { selected?: number; live: boolean; timeline: () => void }) {
  const { header, end, start, finish, full, names, kinds, rows } = log;
  const unfinished = live ? 'Match in progress' : 'No result recorded';
  const about = aboutMatch(header);
  return (
    <section class="j-card">
      <div class="j-summary">
        <div>
          <h2>{finish ? describeLine(end, names) : unfinished}</h2>
          {score(end) && <strong>{score(end)}</strong>}
          {about.length > 0 && <p>{about.join(' · ')}</p>}
        </div>
        <div class="j-count">
          <b>{mmss(log.duration, Math.floor)}</b>
          <span>
            {count(rows.length)} {rows.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
      </div>
      <div class="j-shortcuts">
        <button type="button" onClick={timeline}>
          Timeline ↓
        </button>
        {start && link(start, 'Match details')}
        {finish && link(finish, finish.kind === 'stopped' ? 'Early stop' : 'Final totals')}
        {full && <span>{link(full, describeLine(parseLine(full.raw)!, names))}</span>}
        {kinds.has('Malformed') && <span>{plural(kinds.get('Malformed')!, 'malformed line')}</span>}
      </div>
      <Roster {...{ log, selected, player, link }} />
      {record(header.legend) && (
        <details>
          <summary>
            Legend <small>What the game recorded</small>
          </summary>
          <Fields data={header.legend} />
        </details>
      )}
    </section>
  );
}
