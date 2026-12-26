import { createContext, type ComponentChildren } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { number, rate, timeOf } from './ui.tsx';

type Series<T> = [string, (row: T) => number | undefined];
type Props<T> = { title: string; rows: T[]; lines: Series<T>[]; format?: (n: number) => string; floor?: number };

type Cursor = { pinned?: number; pin: (at?: number) => void; event?: (at: number) => ComponentChildren };
const cursor = createContext<Cursor>({ pin: () => {} });

/** Read the same instant on every chart in a group, even as new samples arrive. */
export function Charts({ children, event }: { children: ComponentChildren; event?: Cursor['event'] }) {
  const [pinned, pin] = useState<number>();
  return (
    <cursor.Provider value={{ pinned, pin, event }}>
      <div class="charts">{children}</div>
    </cursor.Provider>
  );
}

/** Left/right or a touch chooses a measurement. Keep it pinned to its timestamp as live points come in. */
export function Chart<T extends { at: number }>({ title, rows, lines, format = number, floor = 1 }: Props<T>) {
  const { pinned, pin, event } = useContext(cursor);
  const latest = rows.at(-1)?.at ?? 0;
  const first = rows[0]?.at ?? latest;
  const chosen = rows.findIndex(r => r.at === pinned);
  const index = chosen < 0 ? rows.length - 1 : chosen;
  const series = lines.map(([, get]) => rows.map(get));
  const high = Math.max(floor, ...series.flatMap(v => v.map(n => n ?? 0)));
  const x = (i: number) => Math.round((1000 * (rows[i].at - first)) / Math.max(1, latest - first));
  const y = (n: number) => Math.round(94 - (88 * n) / high);
  const draw = (values: (number | undefined)[]) =>
    values
      .map((n, i) => (n === undefined ? '' : `${values[i - 1] === undefined ? 'M' : 'L'}${x(i)} ${y(n)}h0.1`))
      .join('');
  const values = series.map((s, i) => ({ label: lines[i][0], text: s[index] === undefined ? '—' : format(s[index]) }));
  const has = series.some(s => s.some(n => n !== undefined));
  return (
    <figure class="chart">
      <figcaption>
        <b>{title}</b>
        {chosen >= 0 ? (
          <button class="unpin" title="Clear selected time" onClick={() => pin(undefined)}>
            {timeOf(pinned!)} ×
          </button>
        ) : (
          <span>
            {rows.length > 1 && has ? 'Peak ' + format(Math.max(...series.flatMap(a => a.map(n => n ?? 0)))) : ''}
          </span>
        )}
      </figcaption>
      <div class="legend">
        {values.map(v => (
          <span key={v.label}>
            {v.label} <strong>{v.text}</strong>
          </span>
        ))}
      </div>
      <div class="plot">
        {has ? (
          <>
            <svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none">
              {series.map((v, i) => (
                <path key={i} d={draw(v)} />
              ))}
            </svg>
            <i class="marker" style={{ left: x(index) / 10 + '%' }} />
            <input
              aria-label={'Inspect ' + title}
              aria-valuetext={timeOf(rows[index].at) + ', ' + values.map(v => v.label + ' ' + v.text).join(', ')}
              type="range"
              min="0"
              max={rows.length - 1}
              value={index}
              onInput={e => pin(rows[Number(e.currentTarget.value)]?.at)}
              onClick={e => pin(rows[Number(e.currentTarget.value)]?.at)}
              onKeyDown={e => {
                if (e.key === 'Escape') pin();
              }}
            />
          </>
        ) : (
          <span>Waiting for samples</span>
        )}
      </div>
      <div class="axis">
        <span>{rows.length ? timeOf(first) : '—'}</span>
        {chosen >= 0 && event?.(pinned!)}
        <span>{rows.length > 1 && timeOf(latest)}</span>
      </div>
    </figure>
  );
}

export function Bandwidth({ rows }: { rows: { at: number; incoming?: number; outgoing?: number }[] }) {
  return (
    <Chart
      title="WebSocket traffic"
      rows={rows}
      lines={[
        ['Sent', p => p.outgoing],
        ['Received', p => p.incoming],
      ]}
      format={rate}
    />
  );
}
export function Ticks({ rows }: { rows: { at: number; ticks: number }[] }) {
  return (
    <Chart title="Simulation" rows={rows} lines={[['Server', p => p.ticks]]} floor={60} format={n => n + ' ticks/s'} />
  );
}
