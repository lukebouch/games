import { useMemo } from 'preact/hooks';
import { compare } from '../../history.ts';
import type { MatchSummary } from '../../monitor.ts';
import { Empty, GameLink, Section, clock, count, gameName, rate } from './ui.tsx';

const ms = (n?: number) => (n == null ? '—' : n === Infinity ? '>1,024 ms' : n.toPrecision(3) + ' ms');
const percent = (n: number, total: number) =>
  total ? ((100 * n) / total).toFixed(1) + '% (' + n + '/' + total + ')' : '—';
const sent = (n?: number) => (n == null ? '—' : rate(n));
const date = (at: number) => new Date(at).toLocaleString();

export function History({ files }: { files: MatchSummary[] }) {
  const games = useMemo(
    () =>
      [...new Set(files.map(f => f.game))].sort().map(id => {
        const logs = files.filter(f => f.game === id);
        return { id, logs, ...compare(logs) };
      }),
    [files],
  );
  return (
    <Section title="Room performance by game">
      {!files.length ? (
        <Empty>No saved matches yet.</Empty>
      ) : (
        <>
          <p class="footnote">
            {count(files.length, 'saved match', 'saved matches')} · {date(files.at(-1)!.at)} – {date(files[0].at)} ·
            Room measurements only. Dashes mean no data.
          </p>
          <div class="sheet comparison">
            <table aria-label="Saved match performance">
              <thead>
                <tr>
                  <th>Game</th>
                  <th>
                    Players<small>Median</small>
                  </th>
                  <th>
                    Duration<small>Median</small>
                  </th>
                  <th>
                    Sent<small>Average / peak</small>
                  </th>
                  <th>
                    Simulation<small>Mean per tick</small>
                  </th>
                  <th>
                    Room tick<small>Mean / p99 bound</small>
                  </th>
                  <th>
                    Reconnects<small>Matches</small>
                  </th>
                  <th>
                    Slow<small>Matches</small>
                  </th>
                </tr>
              </thead>
              <tbody>
                {games.map(g => (
                  <tr key={g.id}>
                    <th scope="row">
                      <GameLink id={g.id} />
                      <small>{count(g.logs.length, 'match', 'matches')}</small>
                    </th>
                    <td>
                      {g.size?.toFixed(1) ?? '—'}
                      <small>{count(g.sampled, 'match', 'matches')}</small>
                    </td>
                    <td>
                      {g.duration == null ? '—' : clock(g.duration)}
                      <small>{count(g.timed, 'match', 'matches')}</small>
                    </td>
                    <td>
                      {sent(g.average)} / {sent(g.samples ? g.peak : undefined)}
                      <small>{count(g.samples, 'sample')}</small>
                    </td>
                    <td>
                      {ms(g.simulation)}
                      <small>{count(g.simulations, 'tick')}</small>
                    </td>
                    <td>
                      {ms(g.room)} / {ms(g.p99)}
                      <small>{count(g.ticks, 'tick')}</small>
                    </td>
                    <td>{percent(g.reconnects, g.measured)}</td>
                    <td>{percent(g.blocked, g.measured)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="footnote">
            Players is the median of match averages. Simulation times game logic alone. Room ticks include broadcasts
            and share the server’s 16.7 ms budget. P99 is an estimated upper bucket edge. Rates show matches with a
            player rejoining or a connection blocking updates.
          </p>
          {games.map(g => (
            <details key={g.id} class="sheet breakdown">
              <summary>{gameName(g.id)} · Sent by connected player count</summary>
              <p class="footnote">
                {date(g.logs.at(-1)!.at)} – {date(g.logs[0].at)} · {g.sampled} of {g.logs.length} matches sampled ·{' '}
                {g.tails} with only the last two minutes retained
              </p>
              {g.rows.length ? (
                <div class="comparison">
                  <table aria-label={gameName(g.id) + ' outbound traffic'}>
                    <thead>
                      <tr>
                        <th>Players</th>
                        <th>Matches</th>
                        <th>Samples</th>
                        <th>Average</th>
                        <th>Peak</th>
                        <th>Extra player (est.)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map(b => (
                        <tr key={b.players}>
                          <th scope="row">{b.players}</th>
                          <td>{b.matches}</td>
                          <td>{b.samples}</td>
                          <td>{rate(b.average)}</td>
                          <td>{rate(b.peak)}</td>
                          <td>{b.extra == null ? '—' : (b.extra < 0 ? '−' : '+') + rate(Math.abs(b.extra))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty>No bandwidth samples.</Empty>
              )}
            </details>
          ))}
          <p class="footnote">
            Each reading covers about one second of room WebSocket payloads, including viewers. Extra player compares
            averages at adjacent positive counts with at least two matches each. Different viewers, builds and game
            states can shift the estimate in either direction.
          </p>
        </>
      )}
    </Section>
  );
}
