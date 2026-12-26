import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { mmss, plural } from '../../../kit/format.ts';
import { Copy } from '../copy.tsx';
import {
  atTime,
  describeLine,
  linked,
  matching,
  parseLine,
  record,
  scanJournal,
  score,
  team,
  words,
  type Filter,
  type JournalIndex,
  type Line,
  type Rates,
  type Row,
} from './journal.ts';
import './journal.css';

const PAGE = 40;
const count = (n: number) => n.toLocaleString();
const time = (s: number) => mmss(s, Math.floor) + '.' + String(Math.round(s * 100) % 100).padStart(2, '0');
const all: Filter = { kind: '', search: '', events: false };
type PlayerLink = (id: number) => ComponentChildren;
type LineLink = (row: Row, label: string) => ComponentChildren;

function Pages({
  start,
  size,
  total,
  move,
}: {
  start: number;
  size: number;
  total: number;
  move: (n: number) => void;
}) {
  return (
    <div class="j-pages">
      <span aria-live="polite">
        {total ? `${count(start + 1)}–${count(Math.min(start + size, total))} of ${count(total)}` : 'No matches'}
      </span>
      {size < PAGE && total > size * 4 && (
        <label>
          Page{' '}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.ceil(total / size)}
            value={Math.floor(start / size) + 1}
            onChange={e => {
              const input = e.currentTarget;
              if (input.value && input.validity.valid) move((Number(input.value) - 1) * size);
              else input.value = String(Math.floor(start / size) + 1);
            }}
          />
        </label>
      )}
      {total > size && (
        <>
          <button type="button" disabled={!start} onClick={() => move(Math.max(0, start - size))}>
            Previous
          </button>
          <button type="button" disabled={start + size >= total} onClick={() => move(start + size)}>
            Next
          </button>
        </>
      )}
    </div>
  );
}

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

function History({ rates, log, link }: { rates: Rates; log: JournalIndex; link: LineLink }) {
  const [start, move] = useState(0);
  const { device: d, reports } = rates;
  const size = 10;
  const lowest = useMemo(() => reports.reduce((low, r, i) => (r.avg < reports[low].avg ? i : low), 0), [reports]);
  const screen =
    d &&
    [
      d.gpu,
      d.w && d.h ? `${words(d.w)} × ${words(d.h)}` : '',
      d.dpr && `${words(d.dpr)}× display`,
      d.cap && `${words(d.cap)} FPS cap`,
      typeof d.saver === 'boolean' ? 'Battery saver ' + (d.saver ? 'on' : 'off') : '',
    ]
      .map(words)
      .filter(Boolean);
  return (
    <div class="j-history">
      {screen?.length ? <strong>{screen.join(' · ')}</strong> : null}
      {d && words(d.ua) && <p>{words(d.ua)}</p>}
      {reports.length > 0 && (
        <>
          <p>
            Average of {plural(reports.length, 'report')} · {rates.min}–{rates.max} FPS across all samples. Select a
            time to see what happened next.
          </p>
          {reports.length > size && (
            <button type="button" onClick={() => move(Math.floor(lowest / size) * size)}>
              Lowest average · {reports[lowest].avg} FPS at {time(reports[lowest].t)}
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
                  <td>{link(log.rows[atTime(log.rows, r.t)], time(r.t))}</td>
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

const totals = [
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
type SummaryProps = { log: JournalIndex; selected?: number; player: PlayerLink; link: LineLink };
function Roster({ log, selected, player, link }: SummaryProps) {
  const roster = useMemo(() => [...log.names.keys()], [log]);
  const [show, open] = useState<number | undefined>(selected);
  const [start, move] = useState(() =>
    selected === undefined ? 0 : Math.floor(roster.indexOf(selected) / PAGE) * PAGE,
  );
  if (!roster.length) return null;
  return (
    <details class="j-roster" open={roster.length <= 8 || selected !== undefined}>
      <summary>
        Players &amp; performance <small>{plural(roster.length, 'player')}</small>
      </summary>
      {roster.slice(start, start + PAGE).map(id => {
        const p = log.players.get(id) ?? {};
        const rates = log.rates.get(id);
        const info = [
          p.robot === true || id < 0 ? 'Robot' : '',
          team(p.team),
          words(p.role),
          typeof p.name === 'string' ? '#' + id : '',
        ].filter(Boolean);
        return (
          <div class="j-seat" key={id}>
            <div class="j-name">
              {player(id)} <small>{info.join(' · ')}</small>
            </div>
            <div class="j-stats">
              {totals
                .filter(k => words(p[k]))
                .map(k => (
                  <span key={k}>
                    {k} <b>{words(p[k])}</b>
                  </span>
                ))}
            </div>
            {rates && (
              <button
                type="button"
                class="j-rate"
                aria-expanded={show === id}
                onClick={() => open(show === id ? undefined : id)}
                aria-label={`${log.names.get(id)} · ${rates.reports.length ? rates.avg + ' FPS average · History and device' : 'Device'}`}
              >
                <Trend rates={rates} />
                {rates.reports.length ? `${rates.avg} FPS avg` : 'Device'}{' '}
                <span aria-hidden="true">{show === id ? '−' : '+'}</span>
              </button>
            )}
            {rates && show === id && <History {...{ log, rates, link }} />}
          </div>
        );
      })}
      {roster.length > PAGE && <Pages {...{ start, move, size: PAGE, total: roster.length }} />}
    </details>
  );
}

function Summary({
  live,
  log,
  selected,
  player,
  link,
  timeline,
}: SummaryProps & { live: boolean; timeline: () => void }) {
  const { header, end, start, finish, full, names, kinds, rows } = log;
  const date = new Date(words(header.started));
  const title = finish ? describeLine(end, names) : live ? 'Match in progress' : 'No result recorded';
  const settings = record(header.settings) ? header.settings : header;
  const about = [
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
  return (
    <section class="j-card">
      <div class="j-summary">
        <div>
          <h2>{title}</h2>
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

function json(value: unknown, indent = 0) {
  try {
    return JSON.stringify(value, null, indent);
  } catch {
    return 'See the original line below.';
  }
}

/** Position snapshots and reports are easier to read one player at a time. Never draw the
 * whole FPS history, and don't guess what the ids of guards, police or objects mean. */
function Value({ field, value, player }: { field: string; value: unknown; player?: PlayerLink }) {
  const [start, move] = useState(0);
  const size = 12;
  if (typeof value === 'string') return <>{value || '""'}</>;
  if (field === 'legend' && record(value) && player)
    return (
      <details>
        <summary>Show legend</summary>
        <Fields data={value} />
      </details>
    );
  if (!Array.isArray(value) || !value.length) return <pre>{json(value, record(value) ? 2 : 0)}</pre>;
  const part: unknown[] = value.slice(start, start + size);
  const people = ['players', 'inmates', 'raccoons', 'devices', 'fps'].includes(field);
  return (
    <>
      {value.length > size && <Pages {...{ start, move, size, total: value.length }} />}
      {part.every(record) ? (
        part.map((item, i) => (
          <div class="j-record" key={i}>
            {people && typeof item.id === 'number' && player?.(item.id)}
            {!Object.keys(item).length && '{}'}
            {Object.entries(item).map(([k, v]) => (
              <span key={k}>
                {k} <b>{(typeof v === 'string' && v) || json(v)}</b>
              </span>
            ))}
          </div>
        ))
      ) : (
        <pre>{json(part)}</pre>
      )}
    </>
  );
}
function Fields({ data, player }: { data: Line; player?: PlayerLink }) {
  return (
    <dl class="j-fields">
      {Object.entries(data).map(([key, value]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>
            <Value field={key} value={value} player={player} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Inspect({ log, row, line, player }: { log: JournalIndex; row: Row; line?: Line; player: PlayerLink }) {
  const [raw, toggle] = useState(false);
  const legend = record(log.header.legend) ? words(log.header.legend[row.kind]) : '';
  return (
    <div class="j-detail">
      {legend && <p>{legend}</p>}
      <div class="j-actions">
        {line && (
          <button type="button" aria-pressed={raw} onClick={() => toggle(!raw)}>
            {raw ? 'Show fields' : 'Original line'}
          </button>
        )}
        <Copy id="copy-line" link={() => location.href}>
          Copy link
        </Copy>
        {row.ids.length <= PAGE && !['match', 'end', 'at'].includes(row.kind) && row.ids.map(player)}
      </div>
      {line && !raw ? <Fields data={line} player={player} /> : <pre class="j-raw">{row.raw || '(blank line)'}</pre>}
    </div>
  );
}

function address(player?: number, row?: Row) {
  const url = new URL(location.href);
  if (player === undefined) url.searchParams.delete('player');
  else url.searchParams.set('player', String(player));
  url.hash = row ? 'line-' + row.n : '';
  return url.pathname + url.search + url.hash;
}
function follow(e: MouseEvent, go: () => void) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  e.stopPropagation();
  go();
}

function Reader({ log, live }: { log: JournalIndex; live: boolean }) {
  const initial = useMemo(() => linked(log, new URL(location.href)), [log]);
  const [filter, setFilter] = useState<Filter>({ ...all, player: initial.player });
  const [query, setQuery] = useState('');
  const [open, inspect] = useState(initial.row);
  const [first, move] = useState(0);
  const [clock, seek] = useState<number>();
  const heading = useRef<HTMLHeadingElement>(null);
  const go = useRef<HTMLInputElement>(null);
  const rows = useMemo(() => matching(log, filter), [log, filter]);
  const i = open ? rows.indexOf(open) : -1;
  const start = i >= 0 && (i < first || i >= first + PAGE) ? Math.floor(i / PAGE) * PAGE : first;
  const elapsed = clock ?? open?.elapsed ?? rows[start]?.elapsed ?? 0;
  const focus = (el: HTMLElement | null) => {
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
  };
  useLayoutEffect(() => {
    if (open) focus(document.getElementById('line-' + open.n));
  }, [open]);
  useEffect(() => {
    const read = () => {
      const { player, row } = linked(log, new URL(location.href));
      setFilter({ ...all, player });
      setQuery('');
      inspect(row);
      move(0);
      seek(undefined);
    };
    window.addEventListener('admin-route', read);
    window.addEventListener('hashchange', read);
    window.addEventListener('popstate', read);
    return () => {
      window.removeEventListener('admin-route', read);
      window.removeEventListener('hashchange', read);
      window.removeEventListener('popstate', read);
    };
  }, [log]);

  const change = (next: Filter, position = 0, row?: Row, push = false) => {
    setFilter(next);
    move(position);
    inspect(row);
    seek(undefined);
    const href = address(next.player, row);
    if (href !== location.pathname + location.search + location.hash)
      history[push ? 'pushState' : 'replaceState'](history.state, '', href);
  };
  useEffect(() => {
    if (query === filter.search) return;
    const timer = setTimeout(() => change({ ...filter, search: query }), query && log.rows.length > 5000 ? 180 : 0);
    return () => clearTimeout(timer);
  }, [query, filter]);

  const jump = (row: Row) => {
    const player = filter.player !== undefined && row.ids.includes(filter.player) ? filter.player : undefined;
    setQuery('');
    change({ ...all, player }, 0, row, true);
    if (row === open) focus(document.getElementById('line-' + row.n));
  };
  const link: LineLink = (row, label) => (
    <a href={address(undefined, row)} onClick={e => follow(e, () => jump(row))}>
      {label}
    </a>
  );
  const player: PlayerLink = id => (
    <a
      key={id}
      href={address(id)}
      aria-current={filter.player === id ? 'true' : undefined}
      onClick={e =>
        follow(e, () => {
          setQuery('');
          change({ ...all, player: id }, 0, undefined, true);
          focus(heading.current);
        })
      }
    >
      {log.names.get(id)}
    </a>
  );
  const pages = (back = false) => (
    <Pages
      {...{
        start,
        size: PAGE,
        total: rows.length,
        move: n => {
          change(filter, n);
          if (back) focus(heading.current);
        },
      }}
    />
  );
  const page = useMemo(
    () =>
      rows.slice(start, start + PAGE).map(row => {
        const line = row === log.start ? log.header : row === log.finish ? log.end : parseLine(row.raw);
        const title = line
          ? describeLine(row.kind === 'hill' ? { ...line, teams: log.header.teams } : line, log.names)
          : row.raw.slice(0, 140) || 'Blank line';
        return { row, line, title };
      }),
    [rows, log, start],
  );
  return (
    <>
      <Summary {...{ log, live, player, link, selected: filter.player }} timeline={() => focus(heading.current)} />
      <section class="j-card j-timeline">
        <div class="j-toolbar">
          <h2 ref={heading} tabIndex={-1}>
            Timeline
          </h2>
          <form
            onSubmit={e => {
              e.preventDefault();
              const row = log.rows[Number(go.current?.value) - 1];
              if (row) {
                jump(row);
                e.currentTarget.reset();
              }
            }}
          >
            <label>
              Line{' '}
              <input
                type="number"
                inputMode="numeric"
                ref={go}
                min={1}
                max={log.rows.length}
                placeholder={String(open?.n ?? rows[start]?.n ?? 1)}
                required
              />
            </label>
            <button type="submit">Go</button>
          </form>
        </div>
        <div class="j-filters">
          <label>
            Search lines
            <input
              type="search"
              maxLength={1024}
              placeholder="Name, event or field"
              value={query}
              onInput={e => setQuery(e.currentTarget.value)}
            />
          </label>
          <label>
            Kind
            {log.kinds.size > 200 ? (
              <input
                placeholder="Exact kind"
                value={filter.kind}
                onChange={e => change({ ...filter, kind: e.currentTarget.value })}
              />
            ) : (
              <select
                value={filter.events ? 'events-only' : filter.kind}
                onChange={e => {
                  const kind = e.currentTarget.value;
                  const events = kind === 'events-only';
                  change({ ...filter, kind: events ? '' : kind, events });
                }}
              >
                <option value="">All kinds</option>
                {(log.kinds.has('at') || log.kinds.has('mind')) && (
                  <option value="events-only">Skip positions &amp; robot decisions</option>
                )}
                {[...log.kinds.keys()].sort().map(k => (
                  <option key={k} value={k}>
                    {k}
                    {k === 'at' ? ' · Positions' : k === 'mind' ? ' · Robot decisions' : ''} ({count(log.kinds.get(k)!)}
                    )
                  </option>
                ))}
              </select>
            )}
          </label>
          <label>
            Player
            {log.names.size > 200 ? (
              <input
                type="number"
                placeholder="Player ID"
                value={filter.player ?? ''}
                onChange={e =>
                  change({ ...filter, player: e.currentTarget.value ? Number(e.currentTarget.value) : undefined })
                }
              />
            ) : (
              <select
                value={filter.player ?? ''}
                onChange={e => {
                  const v = e.currentTarget.value;
                  change({ ...filter, player: v ? Number(v) : undefined });
                }}
              >
                <option value="">All players</option>
                {[...log.names].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name} (#{id})
                  </option>
                ))}
              </select>
            )}
          </label>
          <button
            type="button"
            disabled={!query && !filter.kind && !filter.events && filter.player === undefined}
            onClick={() => {
              setQuery('');
              change(all);
            }}
          >
            Reset
          </button>
        </div>
        {log.duration > 0 && (
          <label class="j-clock">
            {mmss(elapsed, Math.floor)}
            <input
              type="range"
              aria-label="Jump to time"
              aria-valuetext={time(elapsed)}
              min={0}
              max={Math.ceil(log.duration)}
              value={Math.floor(elapsed)}
              disabled={!rows.length}
              onInput={e => {
                const seconds = Math.min(log.duration, Number(e.currentTarget.value));
                change(filter, atTime(rows, seconds));
                seek(seconds);
              }}
            />
            {mmss(log.duration, Math.floor)}
          </label>
        )}
        {pages()}
        {page.map(({ row, line, title }) => {
          const show = open === row;
          return (
            <div key={row.n} class={`j-entry${show ? ' j-open' : ''}`}>
              <div class="j-row">
                <a href={'#line-' + row.n} onClick={e => follow(e, () => change(filter, start, row, true))}>
                  #{row.n}
                </a>
                <button
                  type="button"
                  id={'line-' + row.n}
                  aria-expanded={show}
                  onClick={() => change(filter, start, show ? undefined : row)}
                >
                  <span class="j-time">{row.time !== undefined ? time(row.time) : '—'}</span>
                  <span class="j-kind">{row.kind}</span>
                  <span class="j-description">{title}</span>
                  <span aria-hidden="true">{show ? '−' : '+'}</span>
                </button>
              </div>
              {show && <Inspect {...{ log, row, line, player }} />}
            </div>
          );
        })}
        {!rows.length && <p class="j-empty">No lines match these filters. Try another name or reset the filters.</p>}
        {rows.length > PAGE && pages(true)}
      </section>
    </>
  );
}

/** The parent owns fetching and navigation between matches. */
export function Journal({ text, live = false }: { text: string; live?: boolean }) {
  const [file, set] = useState<{ text: string; log: JournalIndex }>();
  useEffect(() => {
    set(undefined);
    const scan = scanJournal(text);
    let timer: ReturnType<typeof setTimeout>;
    function more() {
      const until = performance.now() + 12;
      do {
        const next = scan.next();
        if (next.done) {
          set({ text, log: next.value });
          return;
        }
      } while (performance.now() < until);
      timer = setTimeout(more, 0);
    }
    more();
    return () => clearTimeout(timer);
  }, [text]);
  const log = file?.text === text ? file.log : undefined;
  return (
    <div class="journal">
      {!log ? (
        <p role="status">Reading match log…</p>
      ) : log.rows.length ? (
        <Reader log={log} live={live} />
      ) : (
        <p>This match log is empty.</p>
      )}
    </div>
  );
}
