import { useEffect, useRef, useState } from 'preact/hooks';
import type { JournalPage, RoomDetail, RoomSummary } from '../../monitor.ts';
import { read } from './data.ts';
import { describeLine, parseLine, people } from './journal.ts';
import { filter, logPath, playerPath } from './routes.ts';
import { Empty, clock, count } from './ui.tsx';

/** While following a busy match, fetch just the new lines. Paging back is always explicit and keeps the list still. */
export function LiveLog({
  room,
  detail,
  compact = false,
  from,
  refresh,
}: {
  room: RoomSummary;
  detail: RoomDetail;
  compact?: boolean;
  from?: number;
  refresh: number;
}) {
  const [page, set] = useState<JournalPage>();
  const [failed, fail] = useState(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const tail = compact ? 24 : 100;
  const following = from === undefined;
  const total = Math.max(detail.lines, page?.total ?? 0);
  const lastRefresh = useRef(refresh);
  const ready = detail.lines > 0;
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
    if (
      page &&
      lastRefresh.current === refresh &&
      (following ? page.from + page.lines.length >= total : page.from === from)
    )
      return;
    const c = (pending.current = new AbortController());
    const previous = page;
    lastRefresh.current = refresh;
    const offset = from ?? Math.max(0, total - tail, previous ? previous.from + previous.lines.length : 0);
    const path =
      '/admin/api/rooms/' + room.code + '/log?instance=' + room.instance + '&match=' + room.match + '&from=' + offset;
    read(path, c.signal)
      .then(r => (r.status === 204 ? null : r.json()))
      .then((next: JournalPage | null) => {
        if (c.signal.aborted) return;
        if (!next) {
          pending.current = undefined;
          return;
        }
        if (following && previous && previous.from + previous.lines.length === next.from) {
          const lines = [...previous.lines, ...next.lines].slice(-tail);
          next.from += next.lines.length - lines.length;
          next.lines = lines;
        }
        if (following && next.lines.length > tail) {
          next.from += next.lines.length - tail;
          next.lines = next.lines.slice(-tail);
        }
        pending.current = undefined;
        set(next);
        fail(false);
      })
      .catch(() => {
        if (!c.signal.aborted) {
          pending.current = undefined;
          fail(true);
        }
      });
  }, [
    room.instance,
    room.match,
    following && total,
    following && page && page.from + page.lines.length,
    ready,
    from,
    refresh,
  ]);
  if (!page)
    return (
      <Empty>
        {failed && detail.lines ? 'Couldn’t load events. Refresh to try again.' : 'Waiting for the first match event…'}
      </Empty>
    );
  const names = new Map(
    [...detail.changes.flatMap(c => c.player ?? []), ...detail.players, ...(detail.stats?.players ?? [])].map(p => [
      p.id,
      p.name,
    ]),
  );
  const { formerGuard } = page;
  if (formerGuard && !names.has(formerGuard.id)) names.set(formerGuard.id, formerGuard.name);
  const manager = room.game === 'night-shift' && detail.stats?.players?.[0];
  const header = { teams: detail.stats?.facts.Red != null, guard: manager || undefined };
  const rows = page.lines.map((raw, i) => ({ raw, line: parseLine(raw), n: page.from + i + 1 }));
  const highlights = rows.filter(({ line }) => line?.k !== 'at' && line?.k !== 'mind');
  const visible = compact ? (highlights.length ? highlights : rows).slice(-5) : rows;
  const jump = (n?: number) => filter('from', n === undefined ? '' : String(Math.max(0, n)));
  const pause = () => jump(page.from);
  return (
    <>
      {!compact && (
        <div class="pager">
          <span>
            {page.lines.length
              ? `${page.from + 1}–${page.from + page.lines.length} of ${total.toLocaleString()}`
              : 'No events'}
          </span>
          <button disabled={!page.from} onClick={() => jump(0)}>
            First
          </button>
          <button disabled={!page.from} onClick={() => jump(page.from - 100)}>
            Previous
          </button>
          <button disabled={page.from + page.lines.length >= total} onClick={() => jump(page.from + page.lines.length)}>
            Next
          </button>
          <button class="primary" onClick={following ? pause : () => jump()}>
            {following ? 'Pause' : 'Follow live'}
          </button>
        </div>
      )}
      {failed && <p class="error">Couldn’t update events. Refresh to try again.</p>}
      {page.dropped > 0 && <p role="status">Log limit reached. {count(page.dropped, 'event')} omitted.</p>}
      <div class="sheet events">
        {[...visible].reverse().map(({ line, raw, n }) => {
          const title = (
            <>
              <time>{typeof line?.t === 'number' ? clock(line.t) : '—'}</time>
              <span>
                {line
                  ? describeLine(line.k === 'hill' ? { ...line, teams: header.teams } : line, names)
                  : 'Unreadable event'}
              </span>
              <small>#{n}</small>
            </>
          );
          const href = logPath(room, n);
          const actors = formerGuard && n <= formerGuard.through ? { ...header, guard: formerGuard } : header;
          const ids = line ? people(line, actors).filter(id => names.has(id)) : [];
          return compact ? (
            <a key={n} href={href}>
              {title}
            </a>
          ) : (
            <details
              key={n}
              id={'line-' + n}
              open={location.hash === '#line-' + n}
              onToggle={e => {
                if (following && e.currentTarget.open) pause();
              }}
            >
              <summary>{title}</summary>
              <div class="refs">
                <a href={href}>Line {n}</a>
                {ids.map(id => (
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
