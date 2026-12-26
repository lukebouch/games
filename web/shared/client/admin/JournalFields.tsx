import { useState } from 'preact/hooks';
import { Copy } from '../copy.tsx';
import { record, words, type Line } from './fields.ts';
import type { JournalIndex, Row } from './journal.ts';
import { PAGE, Pages, type PlayerLink } from './JournalPages.tsx';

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
export function Fields({ data, player }: { data: Line; player?: PlayerLink }) {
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

/** A line opened: all it says. */
export function Inspect({ log, row, line, player }: { log: JournalIndex; row: Row; line?: Line; player: PlayerLink }) {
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
