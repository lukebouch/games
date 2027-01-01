import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_INPUT,
  BOT_AFTER,
  CAMERA_TIME,
  GRAB_THIEF,
  JAM,
  OVER,
  POSE_REACH,
  STEAL_TIME,
  STUN,
  THIEF_SPEED,
  defaults,
  fossil,
} from './rules.ts';
import { NightMatch } from './match.ts';
import { maps } from './maps/index.ts';
import { robber } from './robber.ts';
import { Music } from '../../shared/server/music.ts';

import { setup, stand } from './testing.ts';
// ---- posing ----
test('thieves pose only on empty plinths, can do nothing while posed, and hop back down', () => {
  const {
    night,
    m,
    ts: [t],
    go,
    tap,
    park,
    beside,
    pose,
  } = setup(3);
  park();
  const full = night.statues.findIndex(s => s >= 0);
  const at = beside(m.plinths[full]);
  const lone = m.plinths.every((p, i) => i === full || Math.hypot(p.x - at.x, p.y - at.y) > POSE_REACH);
  assert.ok(lone);
  Object.assign(t, { x: at.x, y: at.y });
  tap(t.id, { b: true });
  assert.equal(t.plinth, -1);
  const plinth = pose(t);
  const other = night.thieves[1];
  go(t.id, { dx: 1, dy: 1, a: true }, 120);
  assert.equal(t.plinth, plinth);
  assert.deepEqual([t.x, t.y, t.work], [m.plinths[plinth].x, m.plinths[plinth].y, 0]);
  Object.assign(other, { x: beside(m.plinths[plinth]).x, y: beside(m.plinths[plinth]).y, poseCool: 0 });
  tap(other.id, { b: true });
  assert.equal(other.plinth, -1); // one to a plinth
  tap(t.id, { b: true });
  assert.equal(t.plinth, -1);
  assert.ok(!m.solid(Math.floor(t.x), Math.floor(t.y)));
  assert.equal(night.decoys.size, 0);
});
test('hopping down with a decoy leaves the same statue behind, until it runs out', () => {
  const {
    night,
    ts: [t],
    tap,
    pose,
    park,
    run,
  } = setup(3, { decoys: 1 });
  park();
  const plinth = pose(t);
  const shape = t.pose;
  run(0.5);
  tap(t.id, { c: true });
  assert.equal(t.plinth, -1);
  assert.equal(night.poseOn(plinth), shape);
  assert.equal(t.decoys, 0);
  const next = pose(t);
  run(0.5);
  tap(t.id, { c: true });
  assert.equal(t.plinth, -1);
  assert.equal(night.poseOn(next), -1);
});

// ---- stealing ----
test('stealing takes standing still and holding on, one thing at a time, and wins at the exit', () => {
  const {
    night,
    m,
    ts: [t],
    go,
    park,
    beside,
    run,
  } = setup(3);
  park();
  const at = beside(m.cases[0]);
  Object.assign(t, { x: at.x, y: at.y });
  go(t.id, { a: true }, 60);
  go(t.id, {});
  assert.equal(t.work, 0);
  go(t.id, { a: true }, 60);
  assert.equal(t.carry, -1);
  go(t.id, { a: true, dx: at.side.x as 1 });
  assert.equal(t.work, 0);
  Object.assign(t, { x: at.x, y: at.y });
  go(t.id, { a: true }, STEAL_TIME * 60 + 2);
  assert.equal(t.carry, 0);
  assert.equal(night.cases[0], false);
  Object.assign(t, beside(m.cases[1]));
  go(t.id, { a: true }, 300);
  assert.equal(t.carry, 0);
  assert.equal(night.cases[1], true);
  night.delivered = night.target - 1;
  Object.assign(t, m.exits[0]);
  go(t.id, {});
  assert.equal(night.winner, 'thieves');
  assert.match(night.headline(), /^Raccoons got away with 7 treasures!$/);
  run(OVER + 0.1);
  assert.equal(night.result, night.headline());
});

test('an exit that was just used jams for everyone, then opens again', () => {
  const {
    night,
    m,
    ts: [a, b],
    go,
    park,
    run,
  } = setup(3);
  park();
  Object.assign(a, m.exits[0], { carry: 0 });
  Object.assign(b, m.exits[0], { carry: 1 });
  go(a.id, {});
  assert.equal(night.delivered, 1);
  go(b.id, {});
  assert.equal(night.delivered, 1);
  assert.ok(night.jams[0] > 0);
  run(JAM);
  go(b.id, {});
  assert.equal(night.delivered, 2);
});

// ---- catching ----
test('the guard catches whoever is in front and in reach, and their loot goes back', () => {
  const {
    night,
    m,
    g,
    ts: [t],
    go,
    tap,
  } = setup(3);
  Object.assign(g, m.post, { aim: 0 });
  Object.assign(t, { x: g.x - 0.8, y: g.y, carry: 4 });
  night.cases[4] = false;
  Object.assign(g, { x: 9.5 + 3, y: 11.5 });
  Object.assign(t, { x: g.x - 0.8, y: g.y });
  tap(g.id, { a: true, aim: 0 });
  assert.equal(t.jailed, false); // behind them
  for (let i = 0; i < 60; i++) night.tick();
  Object.assign(t, { x: g.x - GRAB_THIEF - 0.2, y: g.y });
  tap(g.id, { a: true, aim: Math.PI });
  assert.equal(t.jailed, false); // too far
  for (let i = 0; i < 60; i++) night.tick();
  Object.assign(t, { x: g.x - 0.8, y: g.y });
  go(g.id, { a: true, aim: Math.PI });
  assert.equal(t.jailed, true);
  assert.equal(night.cases[4], true);
  assert.equal(t.carry, -1);
  assert.equal(g.stun, 0);
});
test('nobody is grabbed through a wall', () => {
  const {
    m,
    g,
    ts: [t],
    tap,
  } = setup(3);
  let y = 1;
  while (!(m.wall(10, y) && !m.solid(9, y) && !m.solid(11, y))) y++;
  Object.assign(g, { x: 9.7, y: y + 0.5 });
  Object.assign(t, { x: 10.75, y: y + 0.5 });
  tap(g.id, { a: true, aim: 0 });
  assert.equal(t.jailed, false);
});
test('grabbing a posed thief catches them; grabbing real art or a decoy stuns the guard', () => {
  const {
    night,
    m,
    g,
    ts: [t],
    go,
    tap,
    pose,
    park,
    run,
  } = setup(3);
  park();
  const plinth = pose(t);
  stand(g, m, m.plinths[plinth], 1.1, true);
  go(g.id, { a: true, aim: g.aim });
  assert.equal(t.jailed, true);
  assert.equal(g.stun, 0);

  const real = night.statues.findIndex(s => s >= 0);
  run(1);
  stand(g, m, m.plinths[real], 1.1, true);
  go(g.id, {});
  go(g.id, { a: true, aim: g.aim });
  assert.ok(g.stun > STUN - 0.1);
  assert.equal(g.fooled, 1);
  const at = { x: g.x, y: g.y };
  go(g.id, { dx: 1, b: true, aim: 1 }, 30);
  assert.deepEqual({ x: g.x, y: g.y }, at);
  assert.equal(g.lit, -1);
  run(STUN);
  const other = night.thieves[1];
  park();
  const p2 = pose(other);
  run(0.5);
  tap(other.id, { c: true });
  stand(g, m, m.plinths[p2], 1.1, true);
  Object.assign(other, m.exits[0]);
  go(g.id, {});
  go(g.id, { a: true, aim: g.aim });
  assert.equal(night.poseOn(p2), -1);
  assert.equal(g.fooled, 2);
  assert.ok(g.stun > 0);
});
test('jailbreaks free everyone and protect them for a moment; a lone thief gets one free escape', () => {
  const {
    night,
    m,
    g,
    ts: [a, b, c],
    catchUp,
    go,
    park,
  } = setup(4);
  catchUp(a);
  catchUp(b);
  assert.deepEqual([a.jailed, b.jailed], [true, true]);
  park();
  Object.assign(c, m.door);
  go(c.id, { a: true }, 125);
  assert.deepEqual([a.jailed, b.jailed, a.safe > 0, c.freed], [false, false, true, 2]);
  Object.assign(g, m.door, { cool: 0 });
  go(g.id, { a: true });
  assert.ok(!night.thieves.some(t => t.jailed));

  const solo = setup(2);
  const [t] = solo.ts;
  solo.catchUp(t);
  assert.equal(t.jailed, false);
  assert.equal(solo.night.winner, null);
  solo.catchUp(t);
  assert.equal(solo.night.winner, 'guard');
  const strict = setup(2, { rescue: 0 });
  strict.catchUp(strict.ts[0]);
  assert.equal(strict.night.winner, 'guard');
});

// ---- endings ----
test('the guard wins by catching everyone or lasting until dawn', () => {
  const a = setup(3);
  a.catchUp(a.ts[0]);
  assert.equal(a.night.winner, null);
  a.catchUp(a.ts[1]);
  assert.equal(a.night.winner, 'guard');
  assert.equal(a.night.headline(), 'p1 caught every raccoon!');
  const b = setup(3);
  b.park();
  b.night.phase.left = 0.05;
  b.run(0.2);
  assert.equal(b.night.winner, 'guard');
  assert.equal(b.night.headline(), 'p1 saved the museum!');
  const r = b.night.view().report!;
  assert.deepEqual(
    r.rows.map(x => x.id),
    [1, 2, 3],
  );
  assert.equal(r.next, 2);
});
test('taking turns: everyone guards before anyone guards again', () => {
  const people = [1, 2, 3].map(id => ({ id, name: 'p' + id, color: id, connected: true }));
  const music = new Music();
  const guard = () => new NightMatch({ players: () => people, settings: { ...defaults() }, music }).guard.id;
  assert.deepEqual([guard(), guard()], [1, 2]);
  people.push({ id: 4, name: 'new', color: 4, connected: true });
  assert.deepEqual([guard(), guard(), guard(), guard()], [3, 4, 1, 2]);
});
test('surprise me never repeats a museum', () => {
  const people = [1, 2].map(id => ({ id, name: 'p', color: id, connected: true }));
  const music = new Music();
  let last = -1;
  for (let i = 0; i < 30; i++) {
    const n = new NightMatch({ players: () => people, settings: defaults(), music });
    assert.notEqual(n.mapIndex, last);
    last = n.mapIndex;
  }
});

// ---- coming and going ----
test('junk input is ignored and nobody moves faster by sending more', () => {
  const {
    t: match,
    night,
    g,
    m,
    ts: [t],
  } = setup(3);
  Object.assign(t, m.exits[0]);
  const was = { x: t.x, y: t.y };
  for (const junk of [
    null,
    1,
    'x',
    [],
    {},
    { seq: 'a' },
    { seq: 1e99 },
    { seq: NaN },
    { seq: 1, dx: 1e9, dy: NaN, aim: Infinity },
    { seq: 2, dx: '1', a: 'yes' },
  ]) {
    for (const id of [1, 2, 3, 99]) match.input(id, junk);
  }
  for (let i = 0; i < 30; i++) night.tick();
  assert.deepEqual({ x: t.x, y: t.y }, was);
  assert.ok(Number.isFinite(g.aim) && Number.isFinite(g.x));
  // A whole second of flooding moves them no more than a second's walk.
  Object.assign(g, { x: 14.5, y: 16.5 });
  Object.assign(t, { x: 12.5, y: 7.5 });
  let seq = 100;
  const from = t.x;
  for (let i = 0; i < 60; i++) {
    for (let k = 0; k < 10; k++) night.input(t.id, { ...NO_INPUT, seq: ++seq, dx: 1 });
    night.tick();
  }
  assert.ok(t.x - from <= THIEF_SPEED * (1 + 13 / 60), String(t.x - from));
});
test('the night manager covers for a guard who drops, and hands back when they return', () => {
  const { night, people, g, run } = setup(3);
  people[0].connected = false;
  night.leave(1);
  run(BOT_AFTER - 0.5);
  assert.equal(night.view().guard.bot, false);
  run(1);
  assert.equal(night.view().guard.bot, true);
  const at = { x: g.x, y: g.y };
  run(2);
  assert.notDeepEqual({ x: g.x, y: g.y }, at);
  people[0].connected = true;
  night.join(1);
  run(0.1);
  assert.equal(night.view().guard.bot, false);
  assert.equal(night.viewFor(1).role, 'guard');
  night.input(1, { ...NO_INPUT, seq: 1, aim: 2 });
  night.tick();
  assert.equal(g.aim, 2); // sequence numbers start afresh
  people.shift();
  night.remove(1);
  run(0.1);
  assert.equal(night.view().guard.bot, true);
  assert.equal(night.winner, null);
  assert.equal(night.viewFor(1).role, 'spectator');
});
test('thieves who leave give back their loot, and the night goes on without them', () => {
  const {
    night,
    people,
    ts: [a, b],
    park,
    pose,
    run,
  } = setup(3);
  park();
  night.cases[5] = false;
  a.carry = 5;
  const plinth = pose(b);
  const shape = b.pose;
  people[2].connected = false;
  night.leave(b.id);
  run(1);
  assert.equal(night.poseOn(plinth), shape); // a posed thief who drops stays a statue until they are gone for good
  night.remove(b.id);
  assert.equal(night.poseOn(plinth), -1);
  night.remove(a.id);
  assert.equal(night.cases[5], true);
  night.tick();
  assert.equal(night.winner, 'guard');
  night.view();
});
test('a thief who reconnects carries on where they were; a latecomer watches until the next match', () => {
  const {
    night,
    people,
    ts: [t],
    pose,
    park,
    run,
  } = setup(3);
  park();
  const plinth = pose(t);
  people[1].connected = false;
  night.leave(t.id);
  run(1);
  people[1].connected = true;
  night.join(t.id);
  night.view();
  const own = night.viewFor(t.id);
  assert.deepEqual([own.role, own.me!.posed, own.ack], ['thief', true, 0]);
  assert.equal(t.plinth, plinth);
  people.push({ id: 9, name: 'late', color: 7, connected: true });
  night.join(9);
  night.input(9, { ...NO_INPUT, seq: 1, dx: 1 });
  night.tick();
  assert.equal(night.viewFor(9).role, 'spectator');
  assert.equal(night.thieves.length, 2);
});
test('practice alone plays against the night manager', () => {
  const { night, ts } = setup(1);
  assert.equal(night.guard.id, 0);
  assert.equal(ts.length, 1);
  assert.equal(night.view().guard.bot, true);
});
test('simulated nights finish in every museum, alone or with a full room', () => {
  for (const map of maps.keys()) {
    for (const n of [1, 4, 8]) {
      const { night } = setup(n, { map, time: 120 });
      night.guard.id = 0;
      const rs = night.thieves.map(t => robber(t.id));
      for (let i = 0; i < 140 * 60 && !night.result; i++) {
        if (i % 2 === 0) {
          for (const r of rs) r(night);
        }
        night.tick();
      }
      assert.ok(night.result);
      night.view();
      JSON.stringify(night.viewFor(1));
    }
  }
});

test('a close pass stays private until dawn and replays the actual pose and route', () => {
  const {
    night,
    g,
    m,
    ts: [t],
    pose,
    run,
    tap,
  } = setup(2);
  const plinth = pose(t);
  const p = m.plinths[plinth];
  stand(g, m, p, 1, false);
  run(0.5);
  stand(g, m, p, 2, false);
  run(0.2);
  stand(g, m, p, 3, false);
  run(0.2);
  tap(t.id, { b: true });
  assert.equal(night.view().report, null);
  for (const id of [g.id, 99]) assert.equal(night.viewFor(id).posed, undefined);
  night.phase.left = 0;
  run(0.1);
  const clips = night.view().report!.clips;
  assert.equal(clips.length, 1);
  assert.equal(clips[0].plinth, plinth);
  assert.equal(clips[0].id, t.id);
  assert.equal(clips[0].pose, t.pose);
  assert.equal(clips[0].distance, 1);
  assert.ok(clips[0].path.length >= 5 && clips[0].path.length <= 24);
  assert.ok(night.phase.left > OVER);
});

test('no replay for a statue grabbed or abandoned before the guard passes', () => {
  for (const grab of [true, false]) {
    const {
      night,
      g,
      m,
      ts: [t],
      pose,
      run,
      tap,
    } = setup(3);
    const p = m.plinths[pose(t)];
    stand(g, m, p, 1, true);
    run(0.6);
    if (grab) tap(g.id, { a: true });
    else tap(t.id, { b: true });
    assert.equal(t.plinth, -1);
    stand(g, m, p, 3, false);
    run(0.2);
    night.phase.left = 0;
    run(0.1);
    assert.deepEqual(night.view().report!.clips, []);
  }
});

test('swaps cost one decoy on completion, fool CCTV and stay silent', () => {
  const {
    night,
    m,
    ts: [t],
    g,
    go,
    beside,
    tap,
    run,
    catchUp,
  } = setup(3);
  Object.assign(t, beside(m.cases[0]));
  go(t.id, { c: true }, 90);
  go(t.id, {});
  assert.equal(t.decoys, 1);
  assert.equal(t.work, 0);
  go(t.id, { c: true }, 215);
  assert.equal(t.carry, 0);
  assert.equal(t.decoys, 0);
  assert.deepEqual(night.viewFor(t.id).fakes, [0]);
  run(3);
  tap(g.id, { c: true });
  night.view();
  for (const id of [g.id, 99]) {
    const own = night.viewFor(id);
    assert.equal(own.alarm, -1);
    assert.equal(own.fakes, undefined);
    assert.equal(
      own.events.some(e => e.e === 'stole'),
      false,
    );
    assert.equal(new Map(own.cases).get(0), true);
  }
  catchUp(t);
  assert.deepEqual(night.viewFor(t.id).fakes, []);
  assert.equal(night.cases[0], true);
});

test('CCTV only works twice at the post and never identifies statues', () => {
  for (const map of maps.keys()) {
    const {
      night,
      m,
      ts: [t],
      g,
      tap,
      pose,
      run,
    } = setup(2, { map });
    const plinth = pose(t);
    Object.assign(g, m.exits[0]);
    tap(g.id, { c: true });
    assert.equal(g.camera, 0);
    Object.assign(g, m.post);
    for (const left of [1, 0]) {
      tap(g.id, { c: true });
      tap(g.id, { c: true });
      assert.equal(g.scans, left);
      assert.equal(night.viewFor(g.id).cases.length, m.cases.length);
      assert.equal(new Map(night.viewFor(99).statues).get(plinth), t.pose);
      assert.deepEqual(night.viewFor(g.id).seen, []);
      run(CAMERA_TIME);
      assert.ok(night.viewFor(g.id).cases.length < m.cases.length);
    }
    tap(g.id, { c: true });
    assert.equal(g.camera, 0);
  }
  const { g, tap } = setup(2, { lights: 0 });
  tap(g.id, { c: true });
  assert.equal(g.camera, 0);
});

test('a second pair of paws saves the dinosaur, a lone skull still scores', () => {
  for (const pair of [true, false]) {
    const {
      night,
      m,
      ts: [t, friend],
      go,
      beside,
    } = setup(pair ? 3 : 2);
    const index = fossil(m);
    Object.assign(t, beside(m.cases[index]));
    go(t.id, { a: true }, 215);
    if (friend) Object.assign(friend, { x: t.x, y: t.y });
    for (let n = 0; n < 12; n++) {
      go(t.id, { dx: 1 }, 10);
      go(t.id, { dx: -1 }, 10);
    }
    assert.equal(!!night.viewFor(t.id).seen.find(q => q.id === t.id)?.broken, !pair);
    assert.equal(night.viewFor(t.id).support, friend?.id);
    Object.assign(t, m.exits[0]);
    if (friend) Object.assign(friend, m.exits[0]);
    go(t.id, {});
    assert.equal(night.delivered, pair ? 2 : 1);
    assert.equal(t.stole, 1);
    if (friend) assert.equal(friend.stole, 1);
  }
});
