import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { join, say, serve } from './serving.ts';

test('simultaneous servers tell us the ports they actually bound', async t => {
  const start = async () => {
    const s = await serve({ env: { PORT: '0' } });
    t.after(async () => {
      const exit = once(s.child, 'exit');
      s.child.kill();
      await exit;
    });
    return s;
  };
  const servers = await Promise.all([start(), start()]);
  assert.notEqual(servers[0].port, servers[1].port);
  for (const { port, logged } of servers) {
    assert.ok(port > 0);
    const { ws, reply, closed } = await say(port, join('Ada', 'ONE'));
    ws.close();
    await closed;
    assert.equal(reply.t, 'joined');
    assert.equal(reply.created, true);
    assert.equal(logged().find(l => l.event === 'server.start').port, port);
  }
});

test('a test server that cannot start tells the test why', async () => {
  await assert.rejects(serve({ rig: "throw new Error('early test failure')" }), /early test failure/);
});
