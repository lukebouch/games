import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATTACK_DEFEND, DEFENSE_ONLY, MAP_NAMES } from '../games/paintball/rules.ts';
import { LIMIT as PUTTS } from '../games/putter-cove/course.ts';
import { games } from '../games/server.ts';
import { dice, testMatch } from '../kit/testing/match.ts';
import { seatsFor } from '../shared/protocol.ts';
import { Histogram, spreadOf } from './load-test/histogram.ts';
import { commandOf, parse, type Run } from './load-test/options.ts';
import { scriptFor, seqOf, settingsFor, shotsIn } from './load-test/plans.ts';
import type { Reading } from './load-test/probe.ts';
import { capacity, failed, judge, measure, type Raw, type Report } from './load-test/report.ts';
import { threadsFor } from './load-test/run.ts';

const infos = games.map(g => g.info);
const runsOf = (...args: string[]) => parse(args, infos)!.runs;
const RUN = runsOf('--duration', '5')[0];

test('what is asked for becomes runs, fewest rooms first, and a run can be asked for again', () => {
  const runs = runsOf(
    '--game',
    'paintball,boom-party',
    '--rooms',
    '10,2,10',
    '--set',
    'fill=3',
    '--set',
    'robots=7',
    '--scenario',
    'churn',
    '--reconnect',
    '9',
  );
  assert.deepEqual(
    runs.map(r => [r.game, r.rooms, r.set]),
    [
      ['paintball', 2, { fill: 3 }],
      ['paintball', 10, { fill: 3 }],
      ['boom-party', 2, { robots: 7 }],
      ['boom-party', 10, { robots: 7 }],
    ],
  );
  assert.deepEqual([runs[0].leave, runs[0].reconnect], [30, 9]);
  for (const r of runs) assert.deepEqual(runsOf(...commandOf(r).split(' -- ')[1].split(' ')), [r]);
  assert.equal(parse(['--help'], infos), null);
});

test('a run past what is safe, or that could not work, is refused before it starts', () => {
  for (const [args, why] of [
    ['--rooms 201', /1 to 200/],
    ['--rooms 100 --players 5', /500 connections. The most is 480/],
    ['--duration 601', /5 to 600/],
    ['--rooms 2.5', /whole/],
    ['--rooms ', /whole/],
    ['--game chess', /no game "chess"/],
    ['--game boom-party --players 9', /1 to 8 players/],
    ['--set map=0 --players 20', /1 to 16 players/],
    [`--set mode=${ATTACK_DEFEND} --set map=0`, /cannot be used together/],
    [`--set mode=${ATTACK_DEFEND} --players 17`, /1 to 16 players/],
    ['--set fill=9', /takes 0 \(None\)/],
    ['--set fill=', /takes 0 \(None\)/],
    ['--set nope=1', /No game chosen has/],
    ['--scenario toString', /no scenario/],
    ['--reconnect 1', /at least 4/],
    ['--url wss://example.com', /url/],
  ] as const)
    assert.throws(() => runsOf(...args.split(' ')), why, args);
});

test('rooms take turns at what is otherwise drawn by lot, among those with seats enough', () => {
  const { info } = games.find(g => g.info.id === 'paintball')!;
  const maps = (players: number, set = {}) => MAP_NAMES.map((_, i) => settingsFor(info, i, players, set));
  const drawn = (set = {}) => new Set(maps(6, set).map(s => MAP_NAMES[s.map]));
  assert.deepEqual(drawn(), new Set(MAP_NAMES.filter(name => !DEFENSE_ONLY.has(name))));
  assert.deepEqual(drawn({ mode: ATTACK_DEFEND }), DEFENSE_ONLY);
  for (const s of maps(24)) assert.equal(seatsFor(info, s), 24);
  assert.deepEqual([...new Set(maps(6, { map: 3 }).map(s => s.map))], [3]);
});

for (const game of games)
  test(`${game.info.id}: what players send is taken, run and answered`, () => {
    const settings = settingsFor(game.info, 0, 2, game.info.id === 'splashdown' ? { fill: 1 } : {});
    const t = testMatch(game, 2, settings);
    const scripts = [1, 2].map(i => scriptFor(game.info.id, dice(i)));
    // Where controls carry no number, `ack` is how many of theirs have been run.
    const counted = [0, 0];
    let sent = 0;
    let acked = 0;
    let shots = 0;
    // Until enough has been seen. Finding someone to shoot at takes as long as it takes.
    for (let i = 0; i < 7200 && !t.over && (acked <= 100 || (game.info.id === 'paintball' && !shots)); i++) {
      if (i % 2 === 0) {
        for (const [n, { view, own }] of t.seen(1, 2).entries()) {
          const id = n + 1;
          const page = { view: JSON.parse(JSON.stringify(view)), own: JSON.parse(JSON.stringify(own)), id };
          scripts[n].view?.(page, page.view, page.own);
          acked = Math.max(acked, page.own.ack);
          shots += shotsIn(game.info.id, page.view, id);
          for (let k = 0; k < 2; k++) {
            const said = scripts[n].tick!(page);
            if (said?.t !== 'input') continue;
            assert.ok(game.parse!(said.data), JSON.stringify(said.data));
            sent = Math.max(sent, seqOf(said.data) ?? ++counted[n]);
            t.input(id, said.data);
          }
        }
      }
      t.tick();
      if (t.over && game.info.id === 'putter-cove') {
        // One message per putt. Even the longest course allows only 54, so check the entire round for both players.
        for (const [n, { view, own }] of t.seen(1, 2).entries()) {
          const player = view.players.find((p: { id: number }) => p.id === n + 1);
          assert.equal(player.card.length, game.info.settings.holes.value);
          assert.equal(own.ack, counted[n]);
          assert.equal(
            own.ack,
            player.card.reduce((sum: number, score: number) => sum + Math.min(score, PUTTS), 0),
          );
        }
        return;
      }
    }
    if (game.info.id === 'button-bonk' || game.info.id === 'moon-market') {
      // A single shot or bid every round. Check that both players were heard through the last round.
      assert.deepEqual(counted, [settings.rounds, settings.rounds]);
      assert.deepEqual([t.own(1)?.ack, t.own(2)?.ack], counted);
    } else assert.ok(sent > 100 && acked > 100 && acked <= sent, `${acked} of ${sent}`);
    if (game.info.id === 'paintball') assert.ok(shots > 0);
  });

test('times keep their percentiles to within 2%, added up from parts too', () => {
  const a = new Histogram();
  const b = new Histogram();
  for (let i = 1; i <= 1000; i++) (i % 2 ? a : b).add(i / 10);
  const s = a.merge(structuredClone(b.buckets)).spread();
  for (const [got, want] of [
    [s.p50, 50],
    [s.p95, 95],
    [s.p99, 99],
  ])
    assert.ok(Math.abs(got! - want!) / want! < 0.021, `${got} for ${want}`);
  assert.deepEqual([s.n, s.max, spreadOf([]).p99, spreadOf([7]).p50], [1000, 100, null, 7]);
});

/** Ten seconds of a server with one room, at `rate` ticks of `ms` each. */
function raw(rate = 60, ms = 2): Raw {
  const times = () => new Histogram().buckets;
  const readings = Array.from({ length: 14 }, (_, i): Reading => ({
    thread: 0,
    at: i * 1000,
    ticks: Array(rate).fill(ms),
    cpu: i * 300_000,
    main: i * 200_000,
    rss: (100 + i) * 2 ** 20,
    heap: 50e6,
    rooms: [
      {
        code: 'AAA',
        bytesIn: i * 500,
        bytesOut: i * 3000,
        messagesOut: i * 30,
        blockedViews: 0,
        resyncRequests: 0,
        disconnections: 0,
        ms: rate * ms,
        ticks: rate,
        peak: ms,
      },
    ],
  }));
  return {
    run: { ...RUN, rooms: 1 },
    ready: 1,
    failed: [],
    from: 2000,
    to: 12_000,
    readings,
    trouble: [],
    generator: { cpu: 10, rss: 1e8, machine: 0.3 },
    results: [
      {
        usage: [
          { room: 0, seconds: 10, playing: 10, down: 30_000, up: 5000, views: 300, inputs: 600, shots: 5, moved: 20 },
        ],
        times: { sync: times(), ack: times(), gap: times(), join: times() },
        errors: {},
        drops: 0,
        returns: 0,
        leavers: 0,
        matches: 0,
        busy: 0.1,
        skipped: 0,
      },
    ],
  };
}

test('only the seconds measured count, and the server apart from the players', () => {
  const m = measure(raw());
  assert.deepEqual(
    [m.seconds, m.server.main, m.server.cpu, m.server.rate, m.server.grew, m.server.over],
    [10, 20, 30, 60, 10, 0],
  );
  assert.deepEqual(
    [m.bandwidth.down, m.bandwidth.up, m.bandwidth.player.down.p50, m.views, m.play.inputs],
    [3000, 500, 3000, 30, 60],
  );
  assert.throws(() => measure({ ...raw(), readings: [] }), /too little/);
});

test('a server with threads for its rooms is as its slowest and busiest ones are', () => {
  const one = raw();
  const on = (thread: number, code: string, by: Raw) =>
    by.readings.map((r, i): Reading => ({
      ...r,
      thread,
      at: r.at + thread * 100,
      main: i * thread * 150_000,
      rooms: r.rooms.map(o => ({ ...o, code })),
    }));
  const alone = one.readings.map((r, i): Reading => ({ ...r, main: i * 50_000, ticks: [], rooms: [] }));
  const run = { ...one.run, rooms: 2, threads: 2 };
  const m = measure({
    ...one,
    run,
    readings: [...alone, ...on(1, 'AAA', raw(60)), ...on(2, 'BBB', raw(50))].sort((a, b) => a.at - b.at),
  });
  assert.deepEqual([m.server.threads, m.server.main, m.server.cpu], [[5, 15, 30], 30, 30]);
  assert.equal(m.server.rate, 50);
  assert.ok(m.bandwidth.room.down.n === 2 && m.bandwidth.down > 5000);
  assert.match(judge(run, m).why[0], /50 of 60 ticks/);
  assert.throws(() => measure({ ...one, run, readings: alone }), /too little/);
});

test('a slow server is degraded, and a short computer makes that inconclusive', () => {
  const verdict = (r: Raw, change = (_: ReturnType<typeof measure>) => {}) => {
    const m = measure(r);
    change(m);
    return judge(r.run, m);
  };
  assert.equal(verdict(raw()).verdict, 'healthy');
  assert.match(verdict(raw(50)).why[0], /50 of 60 ticks/);
  assert.match(verdict(raw(60, 20)).why[0], /has 16\.7/);
  assert.match(
    verdict(raw(), m => {
      m.trouble.errors['Connection lost'] = 2;
    }).why[0],
    /Connection lost \(2\)/,
  );
  assert.match(
    verdict(raw(), m => {
      m.latency.sync.p95 = 80;
    }).why[0],
    /over 80 ms/,
  );
  assert.match(
    verdict(raw(), m => {
      m.server.rssPeak = 4200;
    }).why[0],
    /live container has 4096/,
  );
  assert.equal(verdict({ ...raw(50), generator: { cpu: 1, rss: 1, machine: 0.99 } }).verdict, 'inconclusive');
  const busy = verdict({ ...raw(), generator: { cpu: 1, rss: 1, machine: 0.99 } });
  assert.equal(busy.verdict, 'healthy');
  assert.match(busy.notes[0], /short of computer/);
});

test('a sweep says how many rooms were healthy and what a room costs', () => {
  const at = (rooms: number, main: number, verdict: Report['verdict'] = 'healthy'): Report => {
    const run: Run = { ...RUN, rooms };
    const measured = measure(raw());
    measured.server.main = main;
    return { ...failed(run, ''), verdict, measured };
  };
  assert.match(
    capacity([at(5, 20), at(10, 35), at(20, 90, 'degraded')]),
    /10 rooms were healthy and 20 were not\. Each room took about 3%.*around 21 rooms.*a guess/,
  );
  assert.match(capacity([at(5, 20)]), /healthy up to the 5 rooms tried/);
  assert.match(capacity([at(5, 90, 'degraded')]), /Try fewer/);
});

test('threads are enough for the players, and never more than there are rooms', () => {
  assert.deepEqual(
    [
      [2, 6, 0],
      [20, 6, 0],
      [80, 6, 0],
      [3, 6, 8],
    ].map(([rooms, players, workers]) => threadsFor({ ...RUN, rooms, players, workers }, 10)),
    [1, 4, 8, 3],
  );
});
