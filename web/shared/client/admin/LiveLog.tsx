import { useEffect, useRef, useState } from 'preact/hooks';
import type { JournalPage, RoomDetail, RoomSummary } from '../../monitor.ts';
import { read } from './data.ts';
import { describeLine } from './describe.ts';
import { parseLine } from './fields.ts';
import { people } from './journal.ts';
import { filter, liveLogApi, logPath, playerPath } from './routes.ts';
import { Empty, clock, count } from './ui.tsx';

/** Lines on one page of the log. */
const PAGE = 100;
const end = (page: JournalPage) => page.from + page.lines.length;

/** Follow on from the lines already shown, and keep only the newest of them. */
function join(previous: JournalPage | undefined, next: JournalPage, keep: number): JournalPage {
  const joined = previous && end(previous) === next.from ? [...previous.lines, ...next.lines] : next.lines;
  const lines = joined.slice(-keep);
  return { ...next, from: end(next) - lines.length, lines };
}

type Wanted = { room: RoomSummary; lines: number; keep: number; from?: number; refresh: number };
/** While following a busy match, fetch just the new lines. Paging back is always explicit and keeps the list still. */
function useLines({ room, lines, keep, from, refresh }: Wanted) {
  const [page, set] = useState<JournalPage>();
  const [failed, fail] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const lastRefresh = useRef(refresh);
  const following = from === undefined;
  const total = Math.max(lines, page?.total ?? 0);
  const ready = lines > 0;
  // Don't cancel an in-flight read when the next live count arrives on a slow connection.
  useEffect(
    () => () => {
      pending.current?.abort();
      pending.current = undefined;
    },
    [room.instance, room.match, from, refresh],
  );
  useEffect(() => {
    if (!ready || pending.current) return;
    const upToDate = page && (following ? end(page) >= total : page.from === from);
    if (upToDate && lastRefresh.current === refresh) return;
    const c = (pending.current = new AbortController());
    lastRefresh.current = refresh;
    const offset = from ?? Math.max(0, total - keep, page ? end(page) : 0);
    read(liveLogApi(room) + '&from=' + offset, c.signal)
      .then(r => (r.status === 204 ? null : r.json()))
      .then((next: JournalPage | null) => {
        if (c.signal.aborted) return;
        pending.current = undefined;
        if (!next) return;
        set(following ? join(page, next, keep) : next);
        fail(false);
      })
      .catch(() => {
        if (c.signal.aborted) return;
        pending.current = undefined;
        fail(true);
      });
  }, [room.instance, room.match, following && total, following && page && end(page), ready, from, refresh]);
  return { page, failed, total };
}

/** Everyone the lines may speak of, with those here now over those who left. */
function namesIn(detail: RoomDetail, { formerGuard }: JournalPage) {
  const left = detail.changes.flatMap(c => c.player ?? []);
  const all = [...left, ...detail.players, ...(detail.stats?.players ?? [])];
  const names = new Map(all.map(p => [p.id, p.name]));
  if (formerGuard && !names.has(formerGuard.id)) names.set(formerGuard.id, formerGuard.name);
  return names;
}

const jump = (n?: number) => filter('from', n === undefined ? '' : String(Math.max(0, n)));

function Pager({ page, total, following }: { page: JournalPage; total: number; following: boolean }) {
  return (
    <div class="pager">
      <span>{page.lines.length ? `${page.from + 1}–${end(page)} of ${total.toLocaleString()}` : 'No events'}</span>
      <button disabled={!page.from} onClick={() => jump(0)}>
        First
      </button>
      <button disabled={!page.from} onClick={() => jump(page.from - PAGE)}>
        Previous
      </button>
      <button disabled={end(page) >= total} onClick={() => jump(end(page))}>
        Next
      </button>
      <button class="primary" onClick={() => jump(following ? page.from : undefined)}>
        {following ? 'Pause' : 'Follow live'}
      </button>
    </div>
  );
}

type Row = { raw: string; line: ReturnType<typeof parseLine>; n: number };
/** Where everyone is and what they think comes too often to be worth a place in a short list. */
const notable = ({ line }: Row) => line?.k !== 'at' && line?.k !== 'mind';
function latest(rows: Row[]) {
  const notables = rows.filter(notable);
  return (notables.length ? notables : rows).slice(-5);
}

type Props = { room: RoomSummary; detail: RoomDetail; compact?: boolean; from?: number; refresh: number };
export function LiveLog({ room, detail, compact = false, from, refresh }: Props) {
  const { page, failed, total } = useLines({ room, lines: detail.lines, keep: compact ? 24 : PAGE, from, refresh });
  if (!page)
    return (
      <Empty>
        {failed && detail.lines ? 'Couldn’t load events. Refresh to try again.' : 'Waiting for the first match event…'}
      </Empty>
    );
  const following = from === undefined;
  const names = namesIn(detail, page);
  const { formerGuard } = page;
  const manager = room.game === 'night-shift' && detail.stats?.players?.[0];
  const header = { teams: detail.stats?.facts.Red != null, guard: manager || undefined };
  const rows = page.lines.map((raw, i) => ({ raw, line: parseLine(raw), n: page.from + i + 1 }));
  const title = ({ line, n }: Row) => (
    <>
      <time>{typeof line?.t === 'number' ? clock(line.t) : '—'}</time>
      <span>
        {line ? describeLine(line.k === 'hill' ? { ...line, teams: header.teams } : line, names) : 'Unreadable event'}
      </span>
      <small>#{n}</small>
    </>
  );
  const mentioned = ({ line, n }: Row) => {
    const actors = formerGuard && n <= formerGuard.through ? { ...header, guard: formerGuard } : header;
    return line ? people(line, actors).filter(id => names.has(id)) : [];
  };
  return (
    <>
      {!compact && <Pager page={page} total={total} following={following} />}
      {failed && <p class="error">Couldn’t update events. Refresh to try again.</p>}
      {page.dropped > 0 && <p role="status">Log limit reached. {count(page.dropped, 'event')} omitted.</p>}
      <div class="sheet events">
        {(compact ? latest(rows) : rows).reverse().map(row => {
          const { line, raw, n } = row;
          const href = logPath(room, n);
          return compact ? (
            <a key={n} href={href}>
              {title(row)}
            </a>
          ) : (
            <details
              key={n}
              id={'line-' + n}
              open={location.hash === '#line-' + n}
              onToggle={e => {
                if (following && e.currentTarget.open) jump(page.from);
              }}
            >
              <summary>{title(row)}</summary>
              <div class="refs">
                <a href={href}>Line {n}</a>
                {mentioned(row).map(id => (
                  <a key={id} href={playerPath(room, id)}>
                    {names.get(id)}
                  </a>
                ))}
              </div>
              <pre>{line ? JSON.stringify(line, null, 2) : raw}</pre>
            </details>
          );
        })}
      </div>
    </>
  );
}
