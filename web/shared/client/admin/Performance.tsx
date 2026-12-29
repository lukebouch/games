import { useState } from 'preact/hooks';
import type { MatchSummary, Person, RoomPoint, RoomSummary } from '../../monitor.ts';
import { logPath, matchPath } from './routes.ts';
import { Bandwidth, Chart, Charts, Ticks } from './Chart.tsx';

/** Gaps mean a report was absent, never a frame rate of zero. */
export function Performance({
  points,
  players,
  player,
  room,
  file,
  logs,
}: {
  points: RoomPoint[];
  players: Person[];
  player?: number;
  room?: RoomSummary;
  file?: string;
  logs?: MatchSummary[];
}) {
  const [focus, select] = useState(0);
  const id = player ?? (players.some(p => p.id === focus) ? focus : 0);
  const event = (at: number) => {
    const point = points.find(p => p.at === at);
    if (!point?.line) return null;
    const saved =
      file ??
      logs?.find(f => f.place?.instance === room?.instance && f.place?.match === point.match)?.id ??
      (room?.match === point.match && room.phase !== 'match' ? room.journal : undefined);
    const path = saved
      ? matchPath(saved) + '#line-' + point.line
      : room && room.match === point.match && room.phase === 'match' && logPath(room, point.line);
    return path && <a href={path}>Line {point.line.toLocaleString()} →</a>;
  };
  const rows = points.map(p => {
    const who = p.players.find(r => r.id === id);
    if (id) return { at: p.at, fps: who?.fps, rtt: who?.rtt, incoming: who?.incoming, outgoing: who?.outgoing };
    const fps = p.players.flatMap(r => r.fps ?? []);
    const rtt = p.players.flatMap(r => r.rtt ?? []);
    return {
      at: p.at,
      fps: fps.length ? Math.min(...fps) : undefined,
      rtt: rtt.length ? Math.max(...rtt) : undefined,
      incoming: p.incoming,
      outgoing: p.outgoing,
    };
  });
  return (
    <>
      <div class="section-head">
        <h2>Performance</h2>
        {!player && players.length > 0 && (
          <select aria-label="Chart player" value={id} onChange={e => select(Number(e.currentTarget.value))}>
            <option value="0">Whole room</option>
            {players.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} · #{p.id}
              </option>
            ))}
          </select>
        )}
      </div>
      <Charts event={event}>
        <Bandwidth rows={rows} />
        <Chart
          title="Frame rate"
          rows={rows}
          floor={60}
          lines={[[id ? 'Average' : 'Lowest player', r => r.fps]]}
          format={n => n + ' FPS'}
        />
        <Chart
          title="Round trip"
          rows={rows}
          floor={100}
          lines={[[id ? 'Latency' : 'Highest player', r => r.rtt]]}
          format={n => n + ' ms'}
        />
        <Ticks rows={points} />
      </Charts>
      <p class="footnote">
        Select a time on any chart to compare readings and open the related log line. Up to two minutes. Sent and
        received are measured at the server. FPS averages about five seconds of visible play. Round trips are checked
        every ten seconds. Simulation covers every room on the server. Gaps mean no reading.
      </p>
    </>
  );
}
