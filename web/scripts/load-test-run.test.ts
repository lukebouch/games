// The load test against its real server. Apart from load-test.test.ts so that the two run side by side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { WebSocketServer } from 'ws';
import { games } from '../games/server.ts';
import { PROTOCOL } from '../shared/protocol.ts';
import { parse } from './load-test/options.ts';
import { Player, Tally } from './load-test/player.ts';
import { runOnce } from './load-test/run.ts';
import { LOG_PREFIX, serve } from './load-test/server.ts';

test(
  'a player says which protocol it speaks, and one the server no longer speaks is counted as trouble',
  { timeout: 20_000 },
  async () => {
    const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
    const tally = new Tally();
    await once(wss, 'listening');
    const heard = once(wss, 'connection').then(async ([ws]) => {
      const [data] = await once(ws, 'message');
      ws.send(JSON.stringify({ t: 'joined', id: 1, code: 'AAA', token: 'x', created: true, protocol: PROTOCOL + 1 }));
      return JSON.parse(String(data));
    });
    const p = new Player({
      url: `ws://127.0.0.1:${(wss.address() as AddressInfo).port}/ws`,
      address: '10.0.0.0',
      name: 'Load',
      room: 0,
      game: games[0],
      tally,
      random: () => 0.5,
    });
    try {
      p.enter('');
      const { t, protocol } = await heard;
      assert.deepEqual([t, protocol], ['join', PROTOCOL]);
      for (let i = 0; i < 100 && !Object.keys(tally.errors).length; i++) await sleep(20);
      assert.deepEqual(tally.errors, { 'Bonus Room needs an update.': 1 });
      assert.equal(p.here, false);
    } finally {
      p.leave();
      for (const c of wss.clients) c.terminate();
      wss.close();
    }
  },
);

const folders = () => readdirSync(tmpdir()).filter(f => f.startsWith(LOG_PREFIX));
test(
  'its server answers this computer only, says so when it dies, and leaves nothing behind',
  { timeout: 60_000 },
  async () => {
    const before = folders();
    const s = await serve();
    try {
      assert.equal(folders().filter(f => !before.includes(f)).length, 1);
      const { rooms, players } = await (await fetch(`http://127.0.0.1:${s.port}/status`)).json();
      assert.deepEqual({ rooms, players }, { rooms: 0, players: 0 });
      const other = Object.values(networkInterfaces())
        .flat()
        .find(a => a?.family === 'IPv4' && !a.internal);
      if (other) await assert.rejects(fetch(`http://${other.address}:${s.port}/status`));
      process.kill(s.pid, 'SIGKILL');
      for (let i = 0; i < 100 && !s.died(); i++) await sleep(50);
      assert.match(s.died()!, /stopped by itself \(SIGKILL\)/);
    } finally {
      await s.stop();
    }
    assert.deepEqual(
      folders().filter(f => !before.includes(f)),
      [],
    );
  },
);

// Nothing here is about speed: whatever else this computer is doing, the rooms play, people come and go, and it all
// adds up.
test('real rooms play over real sockets while people leave, drop and come back', { timeout: 120_000 }, async () => {
  const before = folders();
  const {
    runs: [run],
  } = parse(
    [
      '--game',
      'boom-party',
      '--rooms',
      '2',
      '--players',
      '3',
      '--duration',
      '12',
      '--ramp',
      '1',
      '--warmup',
      '1',
      '--leave',
      '5',
      '--reconnect',
      '5',
    ],
    games.map(g => g.info),
  )!;
  const { verdict, why, measured: m, timeline } = await runOnce(run);
  assert.ok(m, `${verdict}: ${why}`);
  assert.deepEqual([m.rooms, m.trouble.failedRooms, m.trouble.errors, m.trouble.logged], [2, [], {}, {}]);
  assert.ok(m.churn.drops >= 2 && m.churn.returns >= 2 && m.churn.leavers >= 2, JSON.stringify(m.churn));
  assert.ok(m.server.main > 0 && m.server.rss > 0 && m.server.tick.n > 100 && timeline.length >= 8);
  assert.ok(m.latency.sync.n > 10 && m.latency.ack.n > 10 && m.latency.gap.n > 100 && m.latency.join.n >= 4);
  assert.ok(
    m.play.inputs > 5 && m.bandwidth.player.up.p50! > 100 && m.bandwidth.room.down.p50! > m.bandwidth.player.down.p50!,
  );
  assert.deepEqual(
    folders().filter(f => !before.includes(f)),
    [],
  );
});
