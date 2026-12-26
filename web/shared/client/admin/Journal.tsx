import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { mmss } from '../../../kit/format.ts';
import { describeLine } from './describe.ts';
import { parseLine, type Line } from './fields.ts';
import { atTime, linked, matching, scanJournal, type Filter, type JournalIndex, type Row } from './journal.ts';
import { Inspect } from './JournalFields.tsx';
import { PAGE, Pages, count, exactTime, type LineLink, type PlayerLink } from './JournalPages.tsx';
import { Summary } from './JournalSummary.tsx';
import './journal.css';

const EVERYTHING: Filter = { kind: '', search: '', events: false };
/** Beyond this many lines a search waits until they stop typing. */
const LONG_LOG = 5000;
/** The most a menu lists. Beyond it they type what they want. */
const MOST_OPTIONS = 200;
/** How long reading a log may hold up the page at a time. */
const SCAN_MS = 12;

function focus(el: HTMLElement | null) {
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'start' });
}
const focusLine = (row: Row) => focus(document.getElementById('line-' + row.n));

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

/**
 * What the timeline shows: which lines, how far down them, and the one that is open. The player and the open line are in
 * the address too, so that they can be linked to.
 */
function useTimeline(log: JournalIndex) {
  const initial = useMemo(() => linked(log, new URL(location.href)), [log]);
  const [filter, setFilter] = useState<Filter>({ ...EVERYTHING, player: initial.player });
  const [query, setQuery] = useState('');
  const [open, inspect] = useState(initial.row);
  const [first, move] = useState(0);
  const [clock, seek] = useState<number>();
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useMemo(() => matching(log, filter), [log, filter]);
  const at = open ? rows.indexOf(open) : -1;
  const start = at >= 0 && (at < first || at >= first + PAGE) ? Math.floor(at / PAGE) * PAGE : first;
  const elapsed = clock ?? open?.elapsed ?? rows[start]?.elapsed ?? 0;

  useLayoutEffect(() => {
    if (open) focusLine(open);
  }, [open]);
  useEffect(() => {
    const read = () => {
      const { player, row } = linked(log, new URL(location.href));
      setFilter({ ...EVERYTHING, player });
      setQuery('');
      inspect(row);
      move(0);
      seek(undefined);
    };
    const events = ['admin-route', 'hashchange', 'popstate'];
    for (const event of events) window.addEventListener(event, read);
    return () => {
      for (const event of events) window.removeEventListener(event, read);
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
    const wait = query && log.rows.length > LONG_LOG ? 180 : 0;
    const timer = setTimeout(() => change({ ...filter, search: query }), wait);
    return () => clearTimeout(timer);
  }, [query, filter]);

  return {
    ...{ log, filter, query, setQuery, open, rows, start, elapsed, heading, change },
    focusTop: () => focus(heading.current),
    /** Opens a line anywhere in the log, with nothing filtered out but another player. */
    jump: (row: Row) => {
      const player = filter.player !== undefined && row.ids.includes(filter.player) ? filter.player : undefined;
      setQuery('');
      change({ ...EVERYTHING, player }, 0, row, true);
      if (row === open) focusLine(row);
    },
    showPlayer: (id: number) => {
      setQuery('');
      change({ ...EVERYTHING, player: id }, 0, undefined, true);
      focus(heading.current);
    },
    seek: (to: number) => {
      const seconds = Math.min(log.duration, to);
      change(filter, atTime(rows, seconds));
      seek(seconds);
    },
    reset: () => {
      setQuery('');
      change(EVERYTHING);
    },
  };
}
type Timeline = ReturnType<typeof useTimeline>;

function GoToLine({ timeline: { log, open, rows, start, jump } }: { timeline: Timeline }) {
  const go = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={e => {
        e.preventDefault();
        const row = log.rows[Number(go.current?.value) - 1];
        if (!row) return;
        jump(row);
        e.currentTarget.reset();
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
  );
}

const KIND_NOTES: Record<string, string> = { at: ' · Positions', mind: ' · Robot decisions' };
const kindNote = (kind: string) => (Object.hasOwn(KIND_NOTES, kind) ? KIND_NOTES[kind] : '');
function KindFilter({ timeline: { log, filter, change } }: { timeline: Timeline }) {
  const { kinds } = log;
  if (kinds.size > MOST_OPTIONS)
    return (
      <input
        placeholder="Exact kind"
        value={filter.kind}
        onChange={e => change({ ...filter, kind: e.currentTarget.value })}
      />
    );
  return (
    <select
      value={filter.events ? 'events-only' : filter.kind}
      onChange={e => {
        const kind = e.currentTarget.value;
        const events = kind === 'events-only';
        change({ ...filter, kind: events ? '' : kind, events });
      }}
    >
      <option value="">All kinds</option>
      {(kinds.has('at') || kinds.has('mind')) && (
        <option value="events-only">Skip positions &amp; robot decisions</option>
      )}
      {[...kinds.keys()].sort().map(k => (
        <option key={k} value={k}>
          {k}
          {kindNote(k)} ({count(kinds.get(k)!)})
        </option>
      ))}
    </select>
  );
}

function PlayerFilter({ timeline: { log, filter, change } }: { timeline: Timeline }) {
  const choose = (value: string) => change({ ...filter, player: value ? Number(value) : undefined });
  if (log.names.size > MOST_OPTIONS)
    return (
      <input
        type="number"
        placeholder="Player ID"
        value={filter.player ?? ''}
        onChange={e => choose(e.currentTarget.value)}
      />
    );
  return (
    <select value={filter.player ?? ''} onChange={e => choose(e.currentTarget.value)}>
      <option value="">All players</option>
      {[...log.names].map(([id, name]) => (
        <option key={id} value={id}>
          {name} (#{id})
        </option>
      ))}
    </select>
  );
}

function Filters({ timeline }: { timeline: Timeline }) {
  const { filter, query, setQuery, reset } = timeline;
  return (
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
        <KindFilter timeline={timeline} />
      </label>
      <label>
        Player
        <PlayerFilter timeline={timeline} />
      </label>
      <button
        type="button"
        disabled={!query && !filter.kind && !filter.events && filter.player === undefined}
        onClick={reset}
      >
        Reset
      </button>
    </div>
  );
}

function Clock({ timeline: { log, rows, elapsed, seek } }: { timeline: Timeline }) {
  return (
    <label class="j-clock">
      {mmss(elapsed, Math.floor)}
      <input
        type="range"
        aria-label="Jump to time"
        aria-valuetext={exactTime(elapsed)}
        min={0}
        max={Math.ceil(log.duration)}
        value={Math.floor(elapsed)}
        disabled={!rows.length}
        onInput={e => seek(Number(e.currentTarget.value))}
      />
      {mmss(log.duration, Math.floor)}
    </label>
  );
}

type EntryProps = { timeline: Timeline; row: Row; line?: Line; title: string; player: PlayerLink };
function Entry({ timeline: { log, filter, start, open, change }, row, line, title, player }: EntryProps) {
  const show = open === row;
  return (
    <div class={`j-entry${show ? ' j-open' : ''}`}>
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
          <span class="j-time">{row.time !== undefined ? exactTime(row.time) : '—'}</span>
          <span class="j-kind">{row.kind}</span>
          <span class="j-description">{title}</span>
          <span aria-hidden="true">{show ? '−' : '+'}</span>
        </button>
      </div>
      {show && <Inspect {...{ log, row, line, player }} />}
    </div>
  );
}

/** A row's line, unpacked. The first and last were kept. */
function unpack(log: JournalIndex, row: Row) {
  if (row === log.start) return log.header;
  return row === log.finish ? log.end : parseLine(row.raw);
}
function titleOf(log: JournalIndex, row: Row, line: Line | undefined) {
  if (!line) return row.raw.slice(0, 140) || 'Blank line';
  // Only the header says whether a hill is taken by a team or a player.
  return describeLine(row.kind === 'hill' ? { ...line, teams: log.header.teams } : line, log.names);
}

function Reader({ log, live }: { log: JournalIndex; live: boolean }) {
  const timeline = useTimeline(log);
  const { filter, rows, start, heading, change, jump, showPlayer, focusTop } = timeline;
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
      onClick={e => follow(e, () => showPlayer(id))}
    >
      {log.names.get(id)}
    </a>
  );
  const pages = (back = false) => {
    const move = (to: number) => {
      change(filter, to);
      if (back) focusTop();
    };
    return <Pages {...{ start, size: PAGE, total: rows.length, move }} />;
  };
  const entries = useMemo(
    () =>
      rows.slice(start, start + PAGE).map(row => {
        const line = unpack(log, row);
        return { row, line, title: titleOf(log, row, line) };
      }),
    [rows, log, start],
  );
  return (
    <>
      <Summary {...{ log, live, player, link, selected: filter.player }} timeline={focusTop} />
      <section class="j-card j-timeline">
        <div class="j-toolbar">
          <h2 ref={heading} tabIndex={-1}>
            Timeline
          </h2>
          <GoToLine timeline={timeline} />
        </div>
        <Filters timeline={timeline} />
        {log.duration > 0 && <Clock timeline={timeline} />}
        {pages()}
        {entries.map(entry => (
          <Entry key={entry.row.n} {...{ timeline, player, ...entry }} />
        ))}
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
      const until = performance.now() + SCAN_MS;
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
      {!log && <p role="status">Reading match log…</p>}
      {log && (log.rows.length ? <Reader log={log} live={live} /> : <p>This match log is empty.</p>)}
    </div>
  );
}
