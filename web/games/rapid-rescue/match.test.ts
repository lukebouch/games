import test from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { rapidRescue } from './match.ts';
import { IDLE } from './physics.ts';
import { guide } from './robot.ts';

const setup = (n = 1, robots = 0) =>
  testMatch(rapidRescue, n, { pups: 8, river: 2, current: 6, robots }, { seed: 961 });
test('an unmanned raft still reaches camp and the journal balances every rescue', () => {
  const t = setup();
  t.run(100);
  assert.ok(t.m.result);
  const { raft } = t.m.view();
  assert.equal(raft.saved + raft.missed, 8);
  const log = t.m
    .journal()
    .trim()
    .split('\n')
    .map(row => JSON.parse(row));
  assert.equal(log.at(-1).k, 'end');
  assert.equal(log.filter(l => l.k === 'pickup').length, raft.saved);
  assert.equal(log.filter(l => l.k === 'miss').length, raft.missed);
  assert.equal(log[0].seed, t.m.view().seed);
});
test('two simultaneous throws cannot both claim the same pup and a held key does not repeat', () => {
  const t = setup(2);
  assert.ok(t.until(m => m.phase.is('play')));
  const { x, d } = t.m.route.pups[0];
  Object.assign(t.m.raft, { x, d: d - 4 });
  for (let seq = 1; seq <= 120; seq++) {
    for (const id of [1, 2]) t.input(id, { ...IDLE, seq, cast: true });
    t.tick();
  }
  const v = t.m.view();
  assert.equal(v.raft.saved, 1);
  assert.equal(
    v.players.reduce((n, p) => n + p.saves, 0),
    1,
  );
  assert.equal(
    v.players.reduce((n, p) => n + p.casts, 0),
    1,
  );
  assert.equal(t.m.viewFor(SPECTATOR).ack, 0);
  assert.equal(t.m.viewFor(1).ack, 120);
});
test('a fresh input sequence takes over after rejoining without resetting the river', () => {
  const t = setup(1, 7);
  const m = t.m;
  assert.ok(t.until(n => n.phase.is('play')));
  t.input(1, { ...IDLE, seq: 87, dx: -1 });
  t.tick();
  const seed = m.view().seed;
  t.leave(1);
  t.run(3);
  const at = m.raft.d;
  t.join(1);
  t.input(1, { ...IDLE, seq: 1, dx: 1 });
  t.tick();
  assert.equal(m.viewFor(1).ack, 1);
  assert.ok(m.raft.d > at);
  assert.equal(m.view().seed, seed);
  t.join(2);
  assert.equal(m.view().players.length, 8);
  assert.equal(m.view().players.find(p => p.id === 2)?.bot, false);
});
test('one paddler can rescue every pup with ordinary stick input', () => {
  const t = setup();
  let seq = 0;
  assert.ok(t.until(m => m.phase.is('play')));
  while (!t.m.result && seq < 6000) {
    const m = t.m;
    t.input(1, { ...guide(m.route, m.raft), seq: ++seq });
    t.tick();
  }
  assert.ok(t.m.result);
  assert.equal(t.m.raft.saved, 8);
  assert.equal(t.m.raft.missed, 0);
});
