import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { BURST, Inbox, SLACK } from '../../engine/inbox.ts';
import { HELD } from './match.ts';
import { testYard } from './maps/test-yard.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { seeded, setup } from './testing/match.ts';

const packed = (seq: number, k: Partial<K.Control> = {}) => K.pack(seq, K.tidy({ ...K.IDLE, ...k }));

test('a steady player gets one step a tick, and jitter neither starves nor speeds them up', () => {
  const rnd = seeded(9);
  for (const jitter of [0, 2, 6, 10]) {
    const box = new Inbox(HELD);
    const due: number[][] = Array.from({ length: 4000 }, () => []);
    let last = 0;
    let run = 0;
    let made = 0;
    let lost = 0;
    let ack = 0;
    let late = 0;
    for (let t = 0; t < 3600; t++) {
      last = Math.max(last, t + Math.floor(rnd() * (jitter + 1)));
      due[last].push(t + 1);
    }
    for (let t = 0; t < 3600; t++) {
      for (const s of due[t]) box.push([packed(s)]);
      const out = box.next();
      assert.ok(out.length <= BURST);
      for (const s of out) {
        if (!s.seq) {
          made++;
        } else {
          lost += s.seq - ack - 1;
          ack = s.seq;
          run++;
        }
      }
      assert.ok(run + made <= t + 1 + SLACK / 2);
      late = Math.max(late, t + 1 - ack);
    }
    assert.deepEqual([made, lost], [0, 0], `jitter ${jitter}`);
    assert.ok(late <= jitter + 5 && run > 3600 - jitter - 5, `${jitter}: ${late} behind, ${run} run`);
  }
});

test('a fast clock, extra ticks and floods give no extra speed', () => {
  for (const per of [1.002, 1.2, 2, 100]) {
    const box = new Inbox(HELD);
    let seq = 0;
    let owed = 0;
    let run = 0;
    for (let t = 0; t < 1200; t++) {
      for (owed += per; owed >= 1; owed--) box.push([packed(++seq)]);
      run += box.next().length;
    }
    assert.ok(run <= 1200 + SLACK && run >= 1190, `${per}: ${run}`);
    assert.ok(seq - box.ack <= 2 * SLACK, `${per}: ${seq - box.ack} waiting`);
  }
});

test('a lag spike: a little is made up for, the rest is dropped, and nothing is held on to', () => {
  const box = new Inbox(HELD);
  for (let s = 1; s <= 60; s++) {
    box.push([packed(s, { b: K.FIRE | K.JUMP | K.CROUCH, fwd: 1 })]);
    box.next();
  }
  let made = 0;
  for (let t = 0; t < 60; t++) {
    for (const s of box.next()) {
      made++;
      assert.equal(s.seq, 0);
      assert.deepEqual([s.k.b, s.k.fwd], [K.CROUCH, 0]);
    }
  }
  assert.ok(made >= 60 - SLACK - 1 && made <= 60 - SLACK, String(made));
  for (let s = 61; s <= 120; s += 12) box.push(Array.from({ length: 12 }, (_, i) => packed(s + i)));
  let run = 0;
  for (let t = 0; t < 10; t++) run += box.next().length;
  assert.ok(run >= SLACK && run <= SLACK + 10, String(run));
  assert.equal(box.ack, 120);
});

test('nonsense is ignored', () => {
  const { m, go, input } = setup(2);
  const bad: unknown[] = [
    null,
    1,
    'x',
    [],
    {},
    { a: 'run' },
    { a: 'run', k: 5 },
    { a: 'run', k: 'abc' },
    { a: 'run', k: [null] },
    { a: 'run', k: [[1, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[NaN, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1e9, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[Number.MAX_SAFE_INTEGER, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[-1, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, K.BUTTONS + 1, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 101, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, NaN, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, 0, 99999]] },
    { a: 'run', k: [['1', 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0.5, 0, 0, 0]] },
    { a: 'run', k: Array(13).fill([1, 0, 0, 0, 0, 0]) },
    { a: 'run', k: { length: 1, 0: [1, 0, 0, 0, 0, 0] } },
  ];
  const was = JSON.stringify(m.players[0].body);
  for (const b of bad) {
    for (const id of [1, 77, SPECTATOR]) input(id, b);
  }
  assert.ok(m.players[0].inbox.next().every(s => s.seq === 0));
  m.tick();
  assert.equal(JSON.stringify(m.players[0].body), was);
  go({ 1: { fwd: 1 } }, 5);
  assert.equal(m.viewFor(1).ack, m.players[0].inbox.ack);
  const ack = m.viewFor(1).ack;
  m.input(1, { a: 'run', k: [packed(ack, { fwd: 1 }), packed(ack - 1, { fwd: 1 })] });
  m.tick();
  assert.equal(m.viewFor(1).ack, ack);
});

test('speed is the same however the controls are sent', () => {
  const { m, put } = setup(2, { mode: G.FREE_FOR_ALL });
  const p = put(1, -20, 0);
  let seq = 0;
  for (let t = 0; t < 120; t++) {
    for (let i = 0; i < 4; i++)
      m.input(1, { a: 'run', k: Array.from({ length: 12 }, () => packed(++seq, { fwd: 1, yaw: -Math.PI / 2 })) });
    m.tick();
  }
  assert.ok(p.body.x < -20 + 6 * (2 + SLACK / 60) + 0.1, String(p.body.x));
  assert.ok(m.viewFor(1).ack <= seq && seq - m.viewFor(1).ack <= 24);
});

test('what the browser predicts is exactly what the server does, through jitter', () => {
  const w = testYard();
  const { m } = setup(2, { mode: G.FREE_FOR_ALL }, w);
  const rnd = seeded(4);
  const own = m.viewFor(1).me!;
  const body: P.Body & P.Weapon = { ...own };
  const at: string[] = [];
  const shots: number[] = [];
  let out: K.Packed[] = [];
  let checked = 0;
  const strip = (o: P.Body & P.Weapon) => JSON.stringify(o, Object.keys(o).sort());
  m.view();
  for (let t = 1; t <= 600; t++) {
    const k = K.tidy({
      b: (t % 90 < 5 ? K.JUMP : 0) | (t % 100 < 50 ? K.FIRE : 0) | (t % 130 > 100 ? K.CROUCH : 0),
      side: rnd() - 0.5,
      fwd: 1,
      yaw: t / 40,
      pitch: 0,
    });
    P.step(w, body, k);
    if (P.trigger(body, k, body)) shots.push(t);
    at[t] = strip(body);
    out.push(K.pack(t, k));
    if (rnd() < 0.4 || out.length >= 8) {
      m.input(1, { a: 'run', k: out });
      out = [];
    }
    m.players[1].inbox.reset();
    m.tick();
    const { ack, me } = m.viewFor(1);
    if (ack) {
      assert.equal(strip(me!), at[ack], `control ${ack}`);
      checked = ack;
    }
    for (const e of m.view().events) {
      if (e.e === 'shot') assert.equal(e.seq, shots.shift());
    }
  }
  assert.ok(checked > 590 - 8);
});

test('whispering one control every dozen ticks does not slow the world down', () => {
  for (const every of [12, 13]) {
    const box = new Inbox(HELD);
    let seq = 0;
    let ran = 0;
    for (let t = 0; t < 1200; t++) {
      if (t % every === 0) box.push([packed(++seq, { b: K.JUMP | K.FIRE })]);
      const s = box.next();
      ran += s.length;
      assert.ok(s.every(q => q.seq || !(q.k.b & (K.JUMP | K.FIRE))));
    }
    assert.ok(ran >= 1150 && ran <= 1210, `${every}: ${ran}`);
  }
  const { m } = setup(2);
  const b = m.find(1)!.body;
  let air = 0;
  for (let t = 1, seq = 0; t <= 240; t++) {
    if (t % 12 === 0) m.input(1, { a: 'run', k: [packed(++seq, { b: seq === 2 ? K.JUMP : 0 })] });
    m.tick();
    if (!b.ground) air++;
  }
  assert.ok(air < 60, `in the air for ${air}`);
});
