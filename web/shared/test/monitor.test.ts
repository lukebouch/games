import test from 'node:test';
import assert from 'node:assert/strict';
import { boomParty } from '../../games/boom-party/match.ts';
import { Monitor } from '../server/monitor.ts';
import { Traffic } from '../server/traffic.ts';
import { Room, type Player } from '../server/room.ts';
import { merge } from '../client/admin/data.ts';
import type { Diagnostics } from '../monitor.ts';

function setup() {
  let time = 100_000;
  const now = () => time;
  const rooms = new Map<string, Room>();
  const traffic = new Traffic(now);
  const monitor = new Monitor(rooms, traffic, () => ({ build: 'test-build' }), now);
  const kept: { log: string; details: Diagnostics }[] = [];
  const room = new Room('ABC', [boomParty], now, monitor.notice, (_, log, r, reason) => {
    kept.push({ log, details: monitor.archive(r, reason) });
    return 'file-' + kept.length;
  });
  rooms.set(room.code, room);
  monitor.follow(room);
  const p = room.join('Ann', 'private-token', () => {}) as Player;
  const q = room.join('Bob', 'other-token', () => {}) as Player;
  room.pick(p, boomParty.info.id);
  room.start(p);
  const ws = { OPEN: 1, readyState: 1, bufferedAmount: 0 } as const;
  traffic.join(ws, room, p);
  const sample = (ticks = 60) => {
    for (let i = 0; i < ticks; i++) {
      monitor.step(2.51);
      monitor.roomStep(room, 1.48);
    }
    time += 1000;
    monitor.sample();
  };
  const view = () => monitor.update('ABC', kept.length, true);
  return { room, rooms, p, q, kept, ws, monitor, traffic, view, sample, now };
}

test('read-only snapshots and subsequent events have bounded histories, server, room and player measurements', () => {
  const { monitor, traffic, ws, p, room, view, sample } = setup();
  assert.equal(view().rooms[0].phase, 'match');
  traffic.sent(ws, '🐟', false);
  traffic.received(ws, Buffer.from('hi'));
  for (let i = 0; i < 60 * 5; i++) room.tick();
  room.fps(p, 1, { avg: 55, min: 50, max: 60 });
  sample();
  const first = view();
  const detail = first.detail!;
  assert.equal(first.server.outgoing, 4);
  assert.equal(first.server.incoming, 2);
  assert.equal(first.server.ticks, 60);
  assert.equal(first.server.tickMs, 2.51);
  assert.equal(detail.sample.tickMs, 2.51);
  assert.equal(first.server.peakMs, 2.5);
  assert.equal(detail.sample.peakMs, 1.5);
  assert.equal(detail.sample.players[0].outgoing, 4);
  assert.equal(detail.players[0].fps?.avg, 55);
  assert.ok(detail.stats?.players?.some(o => o.name === 'Ann'));
  assert.ok(detail.lines > 0);
  assert.equal(monitor.page({ room: 'ABC', instance: detail.instance, match: 1 }, 0)?.total, detail.lines);
  assert.doesNotMatch(JSON.stringify(first), /private-token|other-token/);
  assert.equal(monitor.update('', 0, false).detail, undefined);
  for (let i = 0; i < 121; i++) sample();
  const last = view();
  assert.equal(last.previous?.server.length, 119);
  assert.equal(last.previous?.room.length, 119);
  assert.equal(last.server.outgoing, 0);
  assert.equal(first.server.outgoing, 4);
  assert.equal(merge(undefined, last).samples.length, 120);
  sample(32);
  const next = monitor.update('ABC', 0, false);
  assert.equal(next.previous, undefined);
  assert.equal(next.issues?.at(-1)?.event, 'server.slow');
  const merged = merge(merge(undefined, last), next);
  assert.equal(merged.samples.length, 120);
  assert.equal(merged.history.length, 120);
  assert.equal(merged.history.at(-1)?.ticks, 32);
  assert.equal(merge(merged, monitor.update('ABC', 0, false, merged.issues.at(-1)!.id)).samples.length, 120);
});

test('low frame reports consider battery saver and FPS limits, expire and start fresh on a rematch', () => {
  const { room, p, q, view, sample } = setup();
  const screen = { w: 375, h: 820, dpr: 2, saver: true };
  const fps = { min: 12, avg: 20, max: 30 };
  room.device(p, 1, screen);
  room.device(q, 1, { ...screen, saver: false, cap: 30 });
  room.fps(p, 1, fps);
  room.fps(q, 1, fps);
  sample();
  assert.equal(view().issues?.length, 0);
  for (let i = 0; i < 300; i++) room.tick();
  room.fps(q, 1, { ...fps, avg: 13 });
  sample();
  sample();
  assert.deepEqual(
    view().issues?.map(i => [i.event, i.player]),
    [['frames.low', q.id]],
  );
  for (let i = 0; i < 60 * 13; i++) room.tick();
  sample();
  assert.ok(view().detail?.players.every(player => !player.fps));
  room.toSetup(p);
  room.start(p);
  sample();
  assert.equal(view().rooms[0].match, 2);
  assert.equal(view().rooms[0].issues, 0);
  assert.ok(view().detail?.players.every(player => !player.fps && !player.device));
});

test('only diagnostic fields reach admins, with bounded recent issues and incremental updates', () => {
  const { monitor, room, ws, traffic, p, sample, view } = setup();
  monitor.notice('warn', 'voice', {
    room: 'ABC',
    player: p.id,
    text: 'Voice failed',
    detail: { outcome: 'failed', address: 'secret' },
    who: 'secret',
    token: 'secret',
  });
  const first = view();
  assert.doesNotMatch(JSON.stringify(first), /secret/);
  assert.deepEqual(first.issues?.[0].detail, { outcome: 'failed' });
  const after = first.issues![0].id;
  assert.equal(monitor.update('ABC', 0, false, after).issues, undefined);
  traffic.ping(ws);
  sample();
  traffic.pong(ws);
  traffic.resync(ws);
  traffic.resync(ws);
  traffic.resync(ws);
  traffic.blocked(ws);
  sample();
  traffic.leave(ws, true);
  room.leave(p);
  sample();
  const next = monitor.update('ABC', 0, false, after);
  assert.deepEqual(next.issues?.map(i => i.event).sort(), [
    'connection.delay',
    'connection.lost',
    'connection.resync',
    'connection.slow',
  ]);
  assert.equal(merge(merge(undefined, first), next).issues.length, 5);
  for (let i = 0; i < 210; i++) monitor.notice('error', 'client.error', { room: 'ABC', text: 'error ' + i });
  assert.equal(view().issues?.length, 200);
  assert.equal(view().issues?.[0].message, 'error 10');
  assert.equal(monitor.archive(room).issues.length, 60);
});

test('marking a moment survives saving the journal but never leaks to players or attaches to a different match or room', () => {
  const { monitor, room, rooms, p, kept, view, sample } = setup();
  sample();
  const { instance, lines } = view().detail!;
  const mark = { instance, match: 1, player: p.id, line: lines, seconds: 0, note: '  Private note  ' };
  assert.equal(monitor.mark('ABC', { ...mark, player: 100 }), null);
  assert.equal(monitor.mark('ABC', { ...mark, line: lines + 1 }), null);
  assert.equal(monitor.mark('ABC', { ...mark, seconds: 300 }), null);
  for (let i = 0; i < 180; i++) room.tick();
  const item = monitor.mark('ABC', mark)!;
  assert.equal(item.message, 'Private note');
  assert.equal(item.seconds, 0);
  assert.equal(item.line, lines);
  room.toSetup(p);
  assert.equal(view().rooms[0].journal, 'file-1');
  assert.equal(kept[0].details.seconds, 3);
  assert.equal(kept[0].details.result, 'Stopped early');
  assert.equal(kept[0].details.issues[0].id, item.id);
  assert.doesNotMatch(kept[0].log, /Private note|admin.mark|private-token/);
  assert.equal(monitor.mark('ABC', mark), null);
  room.start(p);
  assert.equal(monitor.page({ room: 'ABC', instance, match: 1 }), null);
  assert.equal(monitor.mark('ABC', mark), null);
  assert.equal(monitor.archive(room).issues.length, 0);
  assert.equal(monitor.archive(room).samples.length, 0);
  const next = new Room('ABC', [boomParty]);
  const newPlayer = next.join('New', 'new-token', () => {}) as Player;
  next.join('Another', 'new-token-2', () => {});
  next.pick(newPlayer, boomParty.info.id);
  next.start(newPlayer);
  rooms.set('ABC', next);
  assert.equal(next.matches, 1);
  assert.notEqual(view().detail?.instance, instance);
  assert.equal(monitor.mark('ABC', mark), null);
  assert.equal(monitor.page({ room: 'ABC', instance, match: 1 }), null);
  assert.equal(view().rooms[0].issues, 0);
});

test('a room keeps its own recent marks when other rooms fill the global feed', () => {
  const { monitor, view } = setup();
  const { instance, lines } = view().detail!;
  const mark = monitor.mark('ABC', { instance, match: 1, line: lines, seconds: 0, note: 'Important' })!;
  assert.deepEqual(view().previous?.issues, []);
  assert.deepEqual(merge(undefined, view()).roomIssues, [mark]);
  for (let i = 0; i < 210; i++) monitor.notice('warn', 'refused', { reason: 'Unrelated' });
  const latest = merge(undefined, view());
  assert.equal(latest.rooms[0].issues, 1);
  assert.equal(
    latest.issues.find(i => i.id === mark.id),
    undefined,
  );
  assert.deepEqual(latest.roomIssues, [mark]);
  assert.deepEqual(monitor.incident(mark.id), mark);
  monitor.notice('error', 'client.error', { room: 'ABC', text: 'Another' });
  const next = monitor.update('ABC', 0, false, latest.issues.at(-1)?.id);
  const merged = merge(latest, next);
  assert.equal(merged.roomIssues[1].message, 'Another');
  assert.equal(merge(merged, next).roomIssues.length, 2);
  assert.deepEqual(merge(undefined, view()).roomIssues, merged.roomIssues);
  assert.deepEqual(merge(merged, monitor.update('', 0, true)).roomIssues, []);
});

test('busy rooms only send issue summaries once and retain full reports on demand', () => {
  const { monitor, room, view } = setup();
  const stack = 'Error in drawing\n' + 'x'.repeat(900);
  for (let index = 0; index < 200; index++)
    monitor.notice('error', 'client.error', { room: 'ABC', text: 'Render ' + index, stack });
  const update = view();
  const data = merge(undefined, update);
  assert.deepEqual(update.previous?.issues, []);
  assert.doesNotMatch(JSON.stringify(update), /Error in drawing/);
  assert.equal(data.roomIssues.length, 60);
  assert.equal(data.issues.length, 200);
  const last = data.issues.at(-1)!;
  assert.equal(last.hasStack, true);
  assert.equal(monitor.incident(last.id)?.stack, stack);
  assert.equal(monitor.archive(room).issues.at(-1)?.stack, stack);
  monitor.notice('error', 'client.error', { room: 'ABC', text: 'One more', stack });
  const next = monitor.update('ABC', 0, false, last.id);
  assert.equal(next.issues?.length, 1);
  assert.doesNotMatch(JSON.stringify(next), /Error in drawing/);
  assert.equal(merge(data, next).roomIssues.length, 60);
});

test('a full live snapshot uses a fixed cutoff, includes device reports and never finalizes a match', async () => {
  const { monitor, room, p, view } = setup();
  const lines = [
    JSON.stringify({ k: 'match', t: 0 }),
    ...Array.from({ length: 219 }, (_, i) => JSON.stringify({ k: 'jump', i })),
  ];
  const first = room.match!;
  first.journalPage = (from = 0) => ({ from, lines: lines.slice(from, from + 100), total: lines.length, dropped: 3 });
  let finalized = false;
  first.journal = () => {
    finalized = true;
    return null;
  };
  room.device(p, 1, { w: 320, h: 600, dpr: 2, saver: true });
  room.fps(p, 1, { min: 30, max: 50, avg: 44 });
  const place = { room: 'ABC', instance: view().detail!.instance, match: 1 };
  assert.equal(monitor.snapshot({ ...place, match: 2 }), null);
  const stream = monitor.snapshot(place)!;
  assert.ok(stream);
  lines.push('{"k":"late"}');
  room.device(p, 1, { w: 640, h: 480, dpr: 2, saver: true });
  assert.equal(finalized, false);
  room.toSetup(p);
  room.start(p);
  assert.equal(finalized, true);
  assert.equal(monitor.snapshot(place), null);
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const rows = chunks.join('').trimEnd().split('\n');
  assert.equal(chunks.length, 4);
  assert.equal(JSON.parse(rows[0]).devices[0].w, 320);
  assert.equal(JSON.parse(rows[0]).fps[0].avg, 44);
  assert.deepEqual(rows.slice(1, -1), lines.slice(1, -1));
  assert.deepEqual(JSON.parse(rows.at(-1)!), { k: 'full', dropped: 3 });
});

test('a failing game reader does not interfere with reporting or archiving a room crash', () => {
  const { monitor, room, kept, view } = setup();
  room.match!.journalPage = room.match!.monitor = () => {
    throw new Error('broken game');
  };
  monitor.notice('error', 'room.crash', { room: room.code, error: 'Failed' });
  assert.equal(view().detail?.lines, 0);
  assert.equal(view().detail?.stats, undefined);
  room.abandoned('Room crashed');
  assert.equal(kept.length, 1);
  assert.equal(kept[0].details.issues[0].message, 'Failed');
});

test('a stop and rematch between live samples both appear exactly once in room activity', () => {
  const { room, p, sample, view } = setup();
  sample();
  room.toSetup(p);
  room.start(p);
  sample();
  sample();
  const changes = view()
    .detail!.changes.filter(c => c.text.startsWith('Match'))
    .map(c => [c.text, c.match]);
  assert.deepEqual(changes, [
    ['Match started', 1],
    ['Match stopped early', 1],
    ['Match started', 2],
  ]);
});

test('visits and reconnects between readings survive in activity and the saved roster', () => {
  const { room, p, q, sample, view, kept, monitor } = setup();
  sample();
  const visitor = room.join('Flash', 'short-visit', () => {}) as Player;
  monitor.notice('error', 'client.error', { room: room.code, player: visitor.id, text: 'Could not load' });
  room.leave(visitor, true);
  room.tick();
  room.leave(q);
  room.join(q.name, q.token, () => {}, undefined, true);
  room.toSetup(p);
  sample();
  const events = (id: number) =>
    view()
      .detail!.changes.filter(c => c.player?.id === id)
      .map(c => c.text);
  assert.deepEqual(events(visitor.id), ['Joined', 'Left']);
  assert.deepEqual(events(q.id), ['Joined', 'Disconnected', 'Reconnected']);
  assert.equal(kept[0].details.players.find(v => v.id === visitor.id)?.name, 'Flash');
  assert.equal(kept[0].details.issues[0].playerName, 'Flash');
  assert.equal(view().issues?.[0].playerName, 'Flash');
  assert.doesNotMatch(JSON.stringify(view()), /short-visit/);
});

test('match profiles span the live window and reset room counters even across fast rematches', () => {
  const { room, p, traffic, ws, kept, sample } = setup();
  traffic.sent(ws, '1234', false);
  traffic.blocked(ws);
  traffic.join(ws, room, p);
  room.tick();
  for (let i = 0; i < 121; i++) sample();
  room.toSetup(p);
  traffic.join(ws, room, p);
  room.start(p);
  sample();
  room.toSetup(p);
  const first = kept[0].details.profile!;
  const second = kept[1].details.profile!;
  assert.deepEqual(first.bands, [{ players: 2, samples: 121, sum: 4, peak: 4 }]);
  assert.equal(first.work!.simulations, 1);
  assert.equal(
    first.work!.histogram.reduce((a, b) => a + b),
    121 * 60,
  );
  assert.equal(first.work!.reconnects, 1);
  assert.equal(first.work!.blocked, 1);
  assert.equal(second.work!.blocked, 0);
  assert.equal(second.work!.reconnects, 0);
  assert.equal(second.bands[0].samples, 1);
  assert.doesNotMatch(kept[0].log, /histogram|simulationMs|reconnects/);
});
