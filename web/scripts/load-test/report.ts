// Turns what the server and the players went through into numbers, a verdict, and what to do about it.
import type { RoomPoint } from '../../shared/monitor.ts';
import { Histogram, spreadOf, type Spread } from './histogram.ts';
import { heapFor } from '../../shared/server/pool.ts';
import { commandOf, type Run } from './options.ts';
import type { Reading } from './probe.ts';
import { HEAP, type Logged } from './server.ts';
import type { Result } from './worker.ts';

/**
 * What a healthy server stays within. Its budget for one tick of every room is 1000 / 60 ms; the admin page warns below
 * 55 ticks in a second; games guess others' moves for 0.1 s of missing views before they stop dead (Paintball's
 * GUESS_AHEAD).
 */
export const HEALTHY = {
  rate: 58,
  second: 55,
  slowSeconds: 0.02,
  tickP99: 1000 / 60,
  syncP95: 50,
  gapP99: 100,
  views: 28,
};
/**
 * The share of its one thread to plan for, leaving room for bigger moments than were measured; and the memory, in MB,
 * the live container has.
 */
export const PLAN = { cpu: 70, container: 4096 };
/** Past these the players' side, or the computer, is what was measured. Shares from 0 to 1. */
export const GENERATOR = { busy: 0.8, skipped: 0.01, machine: 0.9 };

export type Verdict = 'healthy' | 'degraded' | 'inconclusive' | 'failed';
export type Measured = {
  /** Rooms that got going, of those asked for. */
  rooms: number;
  seconds: number;
  server: {
    /**
     * Of one core: the whole process, the thread with rooms that is busiest (its only one, unless it was given more),
     * and each thread, the one with the connections first.
     */
    cpu: number;
    main: number;
    threads: number[];
    /** MB. `grew` is from the first second measured to the last. */
    rss: number;
    rssPeak: number;
    heapPeak: number;
    grew: number;
    /** Ticks a second of the slowest thread, and the slowest second. */
    rate: number;
    worst: number;
    /** The share of seconds below HEALTHY.second. */
    slow: number;
    /** Milliseconds to run every room once. `over` is the share that took longer than a tick may. */
    tick: Spread;
    over: number;
    /** A room's own part of a tick, on average, across rooms. */
    roomTick: Spread;
  };
  /** Bytes a second of message payloads, down from the server and up to it. */
  bandwidth: {
    down: number;
    up: number;
    room: { down: Spread; up: Spread };
    player: { down: Spread; up: Spread };
    messages: number;
  };
  /** Milliseconds, as players saw it. */
  latency: { sync: Spread; ack: Spread; gap: Spread; join: Spread };
  /** Views a second each player got. */
  views: number;
  /** What each player did a second. Shots and movement only in games whose views say so. */
  play: { inputs: number; shots: number; moved: number };
  trouble: {
    errors: Record<string, number>;
    logged: Record<string, number>;
    blockedViews: number;
    resyncs: number;
    failedRooms: string[];
  };
  churn: { drops: number; returns: number; leavers: number; matches: number };
  generator: { workers: number; busy: number; skipped: number; cpu: number; rss: number; machine: number };
};
export type Report = {
  run: Run;
  command: string;
  verdict: Verdict;
  why: string[];
  notes: string[];
  measured: Measured | null;
  /** The server second by second, or each of its threads with rooms. */
  timeline: Pick<RoomPoint, 'ticks' | 'peakMs'>[];
};

const sum = (l: Iterable<number>) => {
  let t = 0;
  for (const n of l) t += n;
  return t;
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const MB = 2 ** 20;

export type Raw = {
  run: Run;
  ready: number;
  failed: string[];
  from: number;
  to: number;
  readings: Reading[];
  trouble: Logged[];
  results: Result[];
  generator: { cpu: number; rss: number; machine: number };
};
/** `readings` may go beyond `from` and `to`. The one before `from` is where counting starts. */
export function measure({ run, ready, failed, from, to, readings, trouble, results, generator }: Raw): Measured {
  /** Each thread says how it is for itself, the one with the connections (0) first. One that broke may say little. */
  const byThread = [...new Set(readings.map(r => r.thread))]
    .sort((a, b) => a - b)
    .map(thread => {
      const all = readings.filter(r => r.thread === thread);
      const first = all.findLastIndex(r => r.at <= from);
      return all.slice(Math.max(0, first)).filter(r => r.at <= to);
    })
    .filter(kept => kept.length >= 3);
  if (byThread[0]?.[0].thread !== 0 || (run.threads && byThread.length < 2))
    throw new Error('The server said too little about itself to measure it.');
  const lasted = (kept: Reading[]) => (kept.at(-1)!.at - kept[0].at) / 1000;
  const [whole] = byThread;
  const start = whole[0];
  const end = whole.at(-1)!;
  const seconds = lasted(whole);
  // With threads of their own for them, no rooms are on the first.
  const withRooms = run.threads ? byThread.slice(1) : byThread;
  const ticks = withRooms.flatMap(kept => kept.slice(1).flatMap(r => r.ticks));
  const rates = withRooms.flatMap(kept => kept.slice(1).map((r, i) => (r.ticks.length * 1000) / (r.at - kept[i].at)));
  const rate = Math.min(...withRooms.map(kept => sum(kept.slice(1).map(r => r.ticks.length)) / lasted(kept)));
  const busy = (kept: Reading[]) => r1((kept.at(-1)!.main - kept[0].main) / (lasted(kept) * 1e4));
  // Rooms can close, so each is counted from one second to the next.
  const totals = new Map<
    string,
    { down: number; up: number; messages: number; blocked: number; resyncs: number; ms: number; ticks: number }
  >();
  const seen = withRooms.flatMap(kept => kept.slice(1).map((r, i) => [kept[i], r]));
  for (const [last, r] of seen) {
    const before = new Map(last.rooms.map(o => [o.code, o]));
    for (const o of r.rooms) {
      const was = before.get(o.code);
      const t = totals.get(o.code) ?? { down: 0, up: 0, messages: 0, blocked: 0, resyncs: 0, ms: 0, ticks: 0 };
      t.down += o.bytesOut - (was?.bytesOut ?? 0);
      t.up += o.bytesIn - (was?.bytesIn ?? 0);
      t.messages += o.messagesOut - (was?.messagesOut ?? 0);
      t.blocked += o.blockedViews - (was?.blockedViews ?? 0);
      t.resyncs += o.resyncRequests - (was?.resyncRequests ?? 0);
      t.ms += o.ms;
      t.ticks += o.ticks;
      totals.set(o.code, t);
    }
  }
  const rooms = [...totals.values()];
  const total = (k: 'down' | 'up' | 'messages' | 'blocked' | 'resyncs') => sum(rooms.map(r => r[k]));
  const usage = results.flatMap(r => r.usage);
  const stayed = usage.filter(u => u.seconds >= 2);
  const time = sum(usage.map(u => u.seconds)) || 1;
  const times = (k: keyof Result['times']) => {
    const h = new Histogram();
    for (const r of results) h.merge(r.times[k]);
    return h.spread();
  };
  const errors: Record<string, number> = {};
  const logged: Record<string, number> = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r.errors)) errors[k] = (errors[k] ?? 0) + v;
  }
  for (const l of trouble) logged[l.event] = (logged[l.event] ?? 0) + 1 + (l.dropped ?? 0);
  const of = (k: 'drops' | 'returns' | 'leavers' | 'matches') => sum(results.map(r => r[k]));
  return {
    rooms: ready,
    seconds: r1(seconds),
    server: {
      cpu: r1((end.cpu - start.cpu) / (seconds * 1e4)),
      main: Math.max(...withRooms.map(busy)),
      threads: byThread.map(busy),
      rss: r1(end.rss / MB),
      rssPeak: r1(Math.max(...whole.map(r => r.rss)) / MB),
      heapPeak: r1(Math.max(...withRooms.flat().map(r => r.heap)) / MB),
      grew: r1((end.rss - start.rss) / MB),
      rate: r1(rate),
      worst: r1(Math.min(...rates)),
      slow: r3(rates.filter(r => r < HEALTHY.second).length / rates.length),
      tick: spreadOf(ticks),
      over: r3(ticks.filter(t => t > HEALTHY.tickP99).length / (ticks.length || 1)),
      roomTick: spreadOf(rooms.filter(r => r.ticks).map(r => r.ms / r.ticks)),
    },
    bandwidth: {
      down: Math.round(total('down') / seconds),
      up: Math.round(total('up') / seconds),
      messages: Math.round(total('messages') / seconds),
      room: { down: spreadOf(rooms.map(r => r.down / seconds)), up: spreadOf(rooms.map(r => r.up / seconds)) },
      player: { down: spreadOf(stayed.map(u => u.down / u.seconds)), up: spreadOf(stayed.map(u => u.up / u.seconds)) },
    },
    latency: { sync: times('sync'), ack: times('ack'), gap: times('gap'), join: times('join') },
    views: r1(sum(usage.map(u => u.views)) / (sum(usage.map(u => u.playing)) || 1)),
    play: {
      inputs: r1(sum(usage.map(u => u.inputs)) / time),
      shots: r3(sum(usage.map(u => u.shots)) / time),
      moved: r3(sum(usage.map(u => u.moved)) / time),
    },
    trouble: { errors, logged, blockedViews: total('blocked'), resyncs: total('resyncs'), failedRooms: failed },
    churn: { drops: of('drops'), returns: of('returns'), leavers: of('leavers'), matches: of('matches') },
    generator: {
      workers: results.length,
      busy: r3(Math.max(...results.map(r => r.busy))),
      skipped: r3(Math.max(...results.map(r => r.skipped))),
      cpu: r1(generator.cpu),
      rss: r1(generator.rss / MB),
      machine: r3(generator.machine),
    },
  };
}

const tally = (o: Record<string, number>) =>
  Object.entries(o)
    .map(([k, n]) => `${k} (${n})`)
    .join(', ');
/** `why` is what was wrong, and `notes` what else to know. */
export function judge(run: Run, m: Measured): Pick<Report, 'verdict' | 'why' | 'notes'> {
  const { server: s, latency: l, trouble: t, generator: g } = m;
  const why: string[] = [];
  const notes: string[] = [];
  if (t.failedRooms.length)
    why.push(`${t.failedRooms.length} of ${run.rooms} rooms never got going: ${t.failedRooms[0]}.`);
  if (Object.keys(t.errors).length) why.push(`Players ran into trouble: ${tally(t.errors)}.`);
  if (Object.keys(t.logged).length) why.push(`The server wrote down trouble: ${tally(t.logged)}.`);
  if (s.rate < HEALTHY.rate) why.push(`It ran ${s.rate} of 60 ticks a second, so games ran slow.`);
  else if (s.slow > HEALTHY.slowSeconds)
    why.push(`${r1(s.slow * 100)}% of seconds had fewer than ${HEALTHY.second} ticks, the worst ${s.worst}.`);
  if (s.tick.p99! > HEALTHY.tickP99) why.push(`One tick in a hundred took over ${s.tick.p99} ms, and has 16.7.`);
  if (t.blockedViews) why.push(`${t.blockedViews} views were left out as connections were backed up.`);
  if (s.rssPeak > PLAN.container)
    why.push(`It used ${s.rssPeak} MB. The live container has ${PLAN.container} MB, and is stopped past it.`);
  // These are timed by the players, so they count against the server only if the players kept up.
  const seen: string[] = [];
  if ((l.sync.p95 ?? 0) > HEALTHY.syncP95)
    seen.push(`One answer in twenty took over ${l.sync.p95} ms, on a computer talking to itself.`);
  if ((l.gap.p99 ?? 0) > HEALTHY.gapP99)
    seen.push(`One view in a hundred came over ${l.gap.p99} ms after the one before, which shows as a freeze.`);
  if (m.views < HEALTHY.views) seen.push(`Players got ${m.views} of 30 views a second.`);

  const limits: string[] = [];
  if (g.busy > GENERATOR.busy) limits.push(`a player thread was ${r1(g.busy * 100)}% busy`);
  if (g.skipped > GENERATOR.skipped) limits.push(`players were too late for ${r1(g.skipped * 100)}% of their ticks`);
  if (g.machine > GENERATOR.machine) limits.push(`the whole computer was ${r1(g.machine * 100)}% busy`);
  if (s.main > PLAN.cpu)
    notes.push(
      `${run.threads ? 'Its busiest thread with rooms' : 'Its one thread'} was ${s.main}% busy. Plan for ${PLAN.cpu}% at most.`,
    );
  if (run.threads && s.threads[0] > PLAN.cpu)
    notes.push(`The thread with the connections was ${s.threads[0]}% busy. More threads for rooms won't help it.`);
  if (s.tick.max! > 100)
    notes.push(`The longest tick took ${s.tick.max} ms. Past 100 ms the server drops the time, and every room jumps.`);
  if (s.rssPeak > PLAN.container * 0.8 && s.rssPeak <= PLAN.container)
    notes.push(`It used ${s.rssPeak} MB at most. The live container has ${PLAN.container} MB.`);
  const heap = run.threads ? heapFor(run.threads, HEAP) : HEAP;
  if (s.heapPeak > heap * 0.8)
    notes.push(
      `${run.threads ? 'A thread’s' : 'Its'} JavaScript heap reached ${s.heapPeak} MB of the ${heap} MB it may have.`,
    );
  if (limits.length) {
    const what = `The test itself was short of computer: ${limits.join(', ')}.`;
    const all = [...why, ...seen];
    if (all.length)
      return {
        verdict: 'inconclusive',
        why: [what, ...all],
        notes: [...notes, `Close other programs, or try ${run.workers ? 'other' : 'more'} --workers or fewer rooms.`],
      };
    notes.push(what);
  }
  why.push(...seen);
  return { verdict: why.length ? 'degraded' : 'healthy', why, notes };
}

export function reportOf(raw: Raw): Report {
  const measured = measure(raw);
  return {
    run: raw.run,
    command: commandOf(raw.run),
    ...judge(raw.run, measured),
    measured,
    timeline: raw.readings
      .filter(r => r.at > raw.from && r.at <= raw.to && (r.thread || !raw.run.threads))
      .map(r => ({ ticks: r.ticks.length, peakMs: r1(Math.max(0, ...r.ticks)) })),
  };
}
export const failed = (run: Run, why: string): Report => ({
  run,
  command: commandOf(run),
  verdict: 'failed',
  why: [why],
  notes: [],
  measured: null,
  timeline: [],
});

// ---- to read ----

const kB = (bytes: number | null) => (bytes === null ? '-' : r1(bytes / 1000).toFixed(1));
const line = (name: string, text: string) => `  ${name.padEnd(15)}${text}`;
const ms = (s: Spread) => (s.n ? `${s.p50} / ${s.p95} / ${s.p99} / ${s.max} ms` : 'none');
export function describe({ run, verdict, why, notes, measured: m }: Report): string {
  const out = [
    `${run.game}: ${run.rooms} rooms of ${run.players}${run.threads ? ` on ${run.threads} threads` : ''}, ${run.scenario}: ${verdict.toUpperCase()}`,
    ...why.map(w => `  ! ${w}`),
    ...notes.map(w => `  - ${w}`),
  ];
  if (!m) return out.join('\n');
  const { server: s, bandwidth: b, latency: l, play: p, churn: c, generator: g } = m;
  out.push(
    line(
      'Server',
      `${run.threads ? `${s.main}% of the busiest of its ${run.threads} threads with rooms, ${s.threads[0]}% of the one with the connections` : `${s.main}% of its one thread`}, ${s.cpu}% of a core in all, ${s.rss} MB (${s.rssPeak} at most, ${s.grew < 0 ? '' : '+'}${s.grew} while measured)`,
    ),
    line('Ticks', `${s.rate} a second (worst second ${s.worst}), ${ms(s.tick)}, ${r1(s.over * 100)}% over 16.7 ms`),
    line('', `a room's part ${s.roomTick.p50} ms, the dearest room's ${s.roomTick.max}`),
    line('Room', `${kB(b.room.down.p50)} kB/s down (${kB(b.room.down.max)} at most), ${kB(b.room.up.p50)} up`),
    line('Player', `${kB(b.player.down.p50)} kB/s down (${kB(b.player.down.max)} at most), ${kB(b.player.up.p50)} up`),
    line(
      'All',
      `${r1((b.down * 8) / 1e6)} Mbit/s down, ${r1((b.up * 8) / 1e6)} up, before network overhead; ${b.messages} messages a second`,
    ),
    line('Answer', ms(l.sync)),
    line('Control', `${ms(l.ack)}, from sent to seen done`),
    line('View gap', `${ms(l.gap)}, ${m.views} views a second`),
    line(
      'Play',
      `each player ${p.inputs} controls a second${p.moved ? `, ${r1(p.moved)} units moved` : ''}${p.shots ? `, ${r1(p.shots * 60)} shots a minute` : ''}; ${c.matches} matches ended`,
    ),
    ...(c.drops || c.leavers
      ? [
          line(
            'Coming, going',
            `${c.drops} dropped, ${c.returns} came back, ${c.leavers} left and were replaced; let in after ${ms(l.join)}`,
          ),
        ]
      : []),
    line(
      'Test itself',
      `${g.workers} ${g.workers === 1 ? 'thread' : 'threads, the busiest'} ${r1(g.busy * 100)}%; ${g.cpu}% of a core, ${g.rss} MB; computer ${r1(g.machine * 100)}% busy`,
    ),
  );
  return out.join('\n');
}

const rows = (table: string[][]) => {
  const wide = table[0].map((_, i) => Math.max(...table.map(r => r[i].length)));
  return table
    .map(r =>
      r
        .map((c, i) => (i ? c.padStart(wide[i]) : c.padEnd(wide[i])))
        .join('  ')
        .trimEnd(),
    )
    .join('\n');
};
const sweepOf = ({ run }: Report) => `${run.game} ${run.threads}`;
/** How far each game got, for a sweep or a comparison. */
export function compare(reports: Report[]): string {
  const table = [
    [
      'game',
      'rooms',
      'players',
      'workers',
      'thread',
      'MB',
      'ticks/s',
      'tick p99',
      'answer p95',
      'kB/s room',
      'kB/s player',
      'verdict',
    ],
  ];
  for (const { run, measured: m, verdict } of reports)
    table.push([
      run.game,
      `${run.rooms}`,
      `${run.rooms * run.players}`,
      `${run.threads}`,
      ...(m
        ? [
            `${m.server.main}%`,
            `${m.server.rssPeak}`,
            `${m.server.rate}`,
            `${m.server.tick.p99}`,
            `${m.latency.sync.p95 ?? '-'}`,
            kB(m.bandwidth.room.down.p50),
            kB(m.bandwidth.player.down.p50),
          ]
        : Array(7).fill('-')),
      verdict,
    ]);
  return [
    rows(table),
    '',
    ...[...new Set(reports.map(sweepOf))].map(sweep => capacity(reports.filter(r => sweepOf(r) === sweep))),
  ].join('\n');
}
/** One game's runs on as many threads, fewest rooms first. A guess is only made from what was seen, and says it is one. */
export function capacity(reports: Report[]): string {
  const { game, players, threads } = reports[0].run;
  const stop = reports.findIndex(r => r.verdict !== 'healthy');
  const good = reports.slice(0, stop < 0 ? undefined : stop);
  const best = good.at(-1);
  const bad = reports[stop];
  let text = `${game}, ${players} in each room${threads ? `, on ${threads} threads` : ''}: `;
  if (best)
    text += bad
      ? `${best.run.rooms} rooms were healthy and ${bad.run.rooms} ${bad.verdict === 'degraded' ? 'were not' : `was ${bad.verdict}`}.`
      : `healthy up to the ${best.run.rooms} rooms tried. Its limit is higher.`;
  else
    text += `not healthy at ${bad!.run.rooms}, the fewest tried${bad!.verdict === 'degraded' ? '. Try fewer.' : ` (${bad!.verdict}).`}`;
  if (good.length < 2) return text;
  const a = good[0];
  const use = (r: Report) => r.measured!.server.main;
  const each = (use(best!) - use(a)) / (best!.run.rooms - a.run.rooms);
  if (each <= 0) return text;
  const most = Math.floor(best!.run.rooms + (PLAN.cpu - use(best!)) / each);
  return `${text} Each room took about ${r1(each)}% of the ${threads ? 'busiest' : "server's"} thread, so ${PLAN.cpu}% is around ${Math.max(0, most)} rooms on this computer: ${most <= best!.run.rooms || most <= (bad?.run.rooms ?? 0) ? 'an estimate' : 'a guess past what was measured, to test'}.`;
}
