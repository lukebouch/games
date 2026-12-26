import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_INPUT,
  LEDGER_DELAY,
  POSES,
  STEAL_TIME,
  alarmDelay,
  defaults,
  inLight,
  type View,
  type Own,
} from './rules.ts';
import { NightMatch, nightShift } from './match.ts';
import { robber } from './robber.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { Room, type Player } from '../../shared/server/room.ts';
import type { ServerMsg } from '../../shared/protocol.ts';
import { listen } from '../../shared/client/views.ts';

import { OPEN, setup, stand } from './testing.ts';
// ---- secrecy ----
/** Everything the guard's browser would be sent. */
const wire = (n: NightMatch, id = n.guard.id) => JSON.stringify([n.view(), n.viewFor(id)]);
test('an unseen thief changes nothing the guard is sent, wherever they are and whatever they do', () => {
  const {
    night,
    m,
    g,
    ts: [t],
    go,
    beside,
    tap,
    pose,
  } = setup(3);
  const dark: string[] = [];
  const stamp = () => {
    const was = { time: night.time, left: night.phase.left };
    night.time = 10;
    night.phase.left = 100;
    g.lightsIn = 0;
    const s = wire(night).replace(/"clock":[\d.]+/, '');
    night.time = was.time;
    night.phase.left = was.left;
    dark.push(s);
  };
  for (const q of night.thieves) Object.assign(q, m.exits[0]);
  Object.assign(g, { x: m.W / 2, y: 1.5 });
  g.aim = -Math.PI / 2;
  stamp();
  const hide = (p: { x: number; y: number }) => !inLight(m, g, p, defaults().beam);
  for (const e of m.exits) {
    Object.assign(t, e);
    go(t.id, {});
    assert.ok(hide(t));
    stamp();
  }
  Object.assign(t, beside(m.cases[2]));
  go(t.id, { a: true }, 60);
  assert.ok(hide(t) && t.work > 0);
  stamp();
  go(t.id, { a: true }, STEAL_TIME * 60 - 58);
  assert.equal(t.carry, 2);
  stamp(); // the alarm is late
  Object.assign(t, m.exits[1]);
  go(t.id, {});
  assert.equal(night.delivered, 1);
  stamp(); // so is the count
  const plinth = pose(t);
  assert.ok(hide(m.plinths[plinth]));
  stamp();
  Object.assign(t, { poseCool: 0 });
  tap(t.id, { c: true });
  assert.equal(night.decoys.size, 1);
  stamp();
  assert.equal(new Set(dark).size, 1, dark.find(d => d !== dark[0]) + '\n' + dark[0]);
  // Nor does it matter to anyone watching, who may be the guard in a second tab.
  night.join(77);
  const own = night.viewFor(77);
  assert.equal(own.role, 'spectator');
  assert.deepEqual([own.seen, own.posed, own.decoys, own.me], [[], undefined, undefined, undefined]);
});
test('a thief is sent only while in the light, and never their last position after it', () => {
  const {
    night,
    m,
    g,
    ts: [t],
    go,
    people,
  } = setup(3);
  Object.assign(night.thieves[1], m.exits[0]);
  Object.assign(t, { x: 14.5, y: 10.5 });
  stand(g, m, t, 4, true);
  let own = night.viewFor(1);
  assert.deepEqual(own.seen, [{ id: t.id, color: t.color, x: 14.5, y: 10.5, carry: -1, safe: false }]);
  go(1, { aim: g.aim + Math.PI });
  own = night.viewFor(1);
  assert.deepEqual(own.seen, []);
  assert.ok(!JSON.stringify([night.view(), own]).includes('14.5'));
  assert.equal(people.length, 3);
});
test('a posed thief, a decoy and a real statue are the same to the guard, byte for byte', () => {
  for (let k = 0; k < 30; k++) {
    const {
      night,
      m,
      g,
      ts: [t],
      pose,
    } = setup(3);
    const p = m.plinths;
    Object.assign(g, m.post);
    Object.assign(night.thieves[1], m.exits[0]);
    g.aim = 0;
    Object.assign(g, { x: m.W / 2, y: 1.5 });
    const plinth = pose(t);
    t.pose = 3;
    stand(g, m, p[plinth], 3, true);
    g.lit = m.galleryAt(p[plinth]); // everything in the gallery lit up
    const fix = () => {
      Object.assign(night, { time: 10, alarm: -1 });
      night.phase.left = 100;
      return wire(night).replace(/"clock":[\d.]+/, '');
    };
    wire(night);
    const posed = fix();
    assert.ok(!JSON.stringify(night.viewFor(1)).includes('posed'));
    const statues = night.viewFor(1).statues;
    assert.ok(statues.some(s => s[0] === plinth && s[1] === 3 && s.length === 2));
    assert.deepEqual(
      statues.map(s => s[0]),
      [...statues.map(s => s[0])].sort((a, b) => a - b),
    );
    night.settings.decoys = 0;
    t.plinth = -1;
    Object.assign(
      t,
      m.exits.find(e => !inLight(m, g, e, 26)),
    );
    night.decoys.set(plinth, 3);
    const decoy = fix();
    night.decoys.clear();
    night.statues[plinth] = 3;
    const real = fix();
    assert.equal(posed, real);
    assert.equal(decoy, real);
  }
});
test('real statues and thieves strike every pose equally often', () => {
  const real = Array(POSES).fill(0);
  const posed = Array(POSES).fill(0);
  for (let k = 0; k < 120; k++) {
    const {
      night,
      ts: [t],
      park,
      pose,
    } = setup(3);
    park();
    for (const s of night.statues) {
      if (s >= 0) real[s]++;
    }
    for (let i = 0; i < 4; i++) {
      pose(t);
      posed[t.pose]++;
      t.plinth = -1;
    }
  }
  for (const counts of [real, posed]) {
    const total = counts.reduce((a, b) => a + b, 0);
    for (const c of counts) assert.ok(Math.abs(c / total - 1 / POSES) < 0.09, String(counts));
  }
});
test('a lone thief needs five treasures and two need seven; alone, one carries slower and trips the alarm sooner than one of several', () => {
  const steal = (n: number) => {
    const {
      night,
      m,
      ts: [t],
      go,
      park,
      beside,
    } = setup(n);
    park();
    Object.assign(t, beside(m.cases[0]));
    go(t.id, { a: true }, STEAL_TIME * 60 + 2);
    assert.equal(t.carry, 0);
    let wait = 0;
    while (night.viewFor(1).alarm < 0 && wait < 300) {
      night.tick();
      wait++;
    }
    Object.assign(t, m.post);
    go(t.id, {});
    const x = t.x;
    go(t.id, { dx: 1 }, 6);
    return { target: night.target, wait: wait / 60, speed: (t.x - x) * 10 };
  };
  const alone = steal(2);
  const pair = steal(3);
  assert.deepEqual([alone.target, pair.target], [5, 7]);
  assert.ok(Math.abs(alone.wait - 1) < 0.1 && Math.abs(pair.wait - 2.5) < 0.1, `${alone.wait} ${pair.wait}`);
  assert.ok(Math.abs(alone.speed - 2.3) < 0.01 && Math.abs(pair.speed - 2.5) < 0.01, `${alone.speed} ${pair.speed}`);
});
test('alarms and the count reach the guard late, and say no more than the gallery', () => {
  const {
    night,
    m,
    ts: [t],
    go,
    park,
    beside,
    run,
  } = setup(3);
  const before = night.monitor();
  park();
  Object.assign(t, beside(m.cases[0]));
  go(t.id, { a: true }, STEAL_TIME * 60 + 2);
  assert.deepEqual(night.monitor().players, before.players);
  night.view();
  assert.equal(night.viewFor(1).alarm, -1);
  run(alarmDelay(night.thieves.length) + 0.1);
  night.view();
  assert.deepEqual(night.viewFor(1).events, [{ e: 'alarm', gallery: m.galleryAt(m.cases[0]) }]);
  assert.equal(night.viewFor(1).alarm, m.galleryAt(m.cases[0]));
  Object.assign(t, m.exits[0]);
  go(t.id, {});
  assert.deepEqual(night.monitor().players, before.players);
  assert.equal(night.monitor().facts.Delivered, `0 of ${night.target}`);
  night.view();
  assert.equal(night.viewFor(1).delivered, 0);
  assert.equal(night.viewFor(t.id).delivered, 1);
  run(LEDGER_DELAY + 0.1);
  night.view();
  assert.equal(night.viewFor(1).delivered, 1);
  assert.equal(night.monitor().facts.Delivered, `1 of ${night.target}`);
});
test('live journal pages identify the guard even on pages before a permanent handover', () => {
  const { m, leave, remove, run } = testMatch(nightShift, 2, OPEN);
  run(6);
  const id = m.guard.id;
  leave(id);
  assert.ok(!('formerGuard' in m.journalPage()));
  remove(id);
  const through = m.journalPage().total;
  run(2);
  const first = m.journalPage(0);
  const later = m.journalPage(through);
  assert.ok('formerGuard' in first && 'formerGuard' in later);
  assert.deepEqual(first.formerGuard, { id, name: 'p' + id, through });
  assert.deepEqual(later.formerGuard, first.formerGuard);
  assert.equal(JSON.parse(first.lines[through - 1]).k, 'remove');
  assert.equal(m.monitor().players[0].id, 0);
  assert.doesNotMatch(m.journal(), /formerGuard/);
});

test('through a real room, the guard is never sent a thief the light does not touch', () => {
  const room = new Room('TST', [nightShift], () => 0);
  const got: ServerMsg[][] = [];
  const ps = [0, 1, 2, 3].map(i => {
    got.push([]);
    return room.join(
      'p' + i,
      't' + i,
      listen(m => got[i].push(m)),
    ) as Player;
  });
  room.pick(ps[0], 'night-shift');
  room.start(ps[0]);
  const night = room.match as NightMatch;
  const guard = ps.findIndex(p => p.id === night.guard.id);
  const robbers = night.thieves.map(t => robber(t.id));
  let seq = 0;
  let hidden = 0;
  let shown = 0;
  while (!night.winner && night.time < 60) {
    for (const r of robbers) r(night);
    // Dropped beside a thief now and then, so there is something to see.
    const near = night.thieves.find(t => !t.jailed && t.plinth < 0);
    if (near && seq % 90 === 60) stand(night.guard, night.museum, near, 2.5, true);
    room.input(ps[guard], room.matches, {
      ...NO_INPUT,
      seq: ++seq,
      aim: seq % 90 > 60 ? night.guard.aim : night.time,
      dx: Math.sin(night.time) > 0 ? 1 : -1,
    });
    room.tick();
    if (night.winner) break;
    const last = got[guard].findLast(x => x.t === 'view');
    if (!last) continue;
    const { view, own } = last as unknown as { view: View; own: Own };
    if (view.time !== night.time) continue;
    const ok = night.thieves
      .filter(t => !t.jailed && t.plinth < 0 && inLight(night.museum, night.guard, t, night.settings.beam))
      .map(t => t.id);
    assert.deepEqual(
      own.seen.map(t => t.id),
      ok,
    );
    hidden += 3 - ok.length;
    shown += ok.length;
    assert.deepEqual(Object.keys(own), ['role', 'ack', 'delivered', 'alarm', 'seen', 'statues', 'cases', 'events']);
    assert.ok(own.events.every(e => !['pose', 'hop', 'stole', 'delivered'].includes(e.e)));
    for (const t of night.thieves)
      assert.deepEqual(Object.keys(view.thieves.find(q => q.id === t.id)!), ['id', 'color', 'status']);
  }
  assert.ok(hidden > 100 && shown > 10, `${hidden} ${shown}`);
});
