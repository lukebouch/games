import { createContext, type ComponentChildren } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { TICK } from '../../protocol.ts';
import { number, rate, timeOf } from './ui.tsx';

/** A line can have its own unit, and its own floor to be drawn against. */
type Unit = { format: (n: number) => string; floor: number };
type Series<T> = [string, (row: T) => number | undefined, Unit?];
type Props<T> = {
  title: string;
  rows: T[];
  lines: Series<T>[];
  format?: Unit['format'];
  floor?: number;
  /** Shown in place of the peak. */
  note?: string;
};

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
export function Chart<T extends { at: number }>({ title, rows, lines, format = number, floor = 1, note }: Props<T>) {
  const { pinned, pin, event } = useContext(cursor);
  const latest = rows.at(-1)?.at ?? 0;
  const first = rows[0]?.at ?? latest;
  const chosen = rows.findIndex(r => r.at === pinned);
  const index = chosen < 0 ? rows.length - 1 : chosen;
  const series = lines.map(([, get]) => rows.map(get));
  const units = lines.map(([, , unit]) => unit ?? { format, floor });
  // Every line's floor is at the same height, and all make room together when one goes over.
  const high = Math.max(1, ...series.flatMap((v, i) => v.map(n => (n ?? 0) / units[i].floor)));
  const x = (i: number) => Math.round((1000 * (rows[i].at - first)) / Math.max(1, latest - first));
  const y = (n: number, floor: number) => Math.round(94 - (88 * n) / floor / high);
  const draw = (values: (number | undefined)[], floor: number) =>
    values
      .map((n, i) => (n === undefined ? '' : `${values[i - 1] === undefined ? 'M' : 'L'}${x(i)} ${y(n, floor)}h0.1`))
      .join('');
  const values = series.map((s, i) => ({
    label: lines[i][0],
    text: s[index] === undefined ? '—' : units[i].format(s[index]),
  }));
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
            {note ??
              (rows.length > 1 && has ? 'Peak ' + format(Math.max(...series.flatMap(a => a.map(n => n ?? 0)))) : '')}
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
                <path key={i} d={draw(v, units[i].floor)} />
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

/** The time there is for each tick. */
const BUDGET = TICK * 1000;
const budget = (ms: number) =>
  `${ms.toFixed(1)} ms · ${ms > BUDGET ? 'over budget' : Math.round(100 * (1 - ms / BUDGET)) + '% free'}`;

/** Full speed and a fully used budget are both the top of the chart, so trouble is the lines meeting. */
export function Ticks({ rows }: { rows: { at: number; ticks: number; tickMs?: number }[] }) {
  return (
    <Chart
      title="Simulation"
      rows={rows}
      lines={[
        ['Speed', p => p.ticks, { format: n => n + ' ticks/s', floor: 1 / TICK }],
        ['Tick', p => p.tickMs, { format: budget, floor: BUDGET }],
      ]}
      note={BUDGET.toFixed(1) + ' ms budget'}
    />
  );
}
