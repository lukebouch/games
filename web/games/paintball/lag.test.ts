import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import { FOLLOW, MOST_REWIND, REWIND } from './match.ts';
import { Predictor } from './predict.ts';
import { TICK } from '../../shared/protocol.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { lagged } from '../../kit/testing/lag.ts';
import { begin, matchOn, place } from './testing/match.ts';

const E = -Math.PI / 2;
const V = 6;
const FAR = 9;
const TURN = 120;
const yard = () => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  k.spawn(0, -28, 0);
  k.spawn(1, 28, 0);
  k.base(0, -20, 0, 'e');
  k.base(1, 20, 0, 'w');
  return k.done();
};
function setup(change: Partial<G.Settings> = {}) {
  const w = yard();
  const t = matchOn(w, 2, { mode: G.FREE_FOR_ALL, minutes: 10, fill: 0, ...change });
  const { m } = t;
  const [p, q] = m.players;
  let seq = 0;
  /** A tick in which the first says they see the field as it was `behind` ticks ago. */
  const go = (behind: unknown = REWIND, k: Partial<K.Control> = {}, n = 1) => {
    for (let i = 0; i < n; i++) {
      t.input(p.id, {
        a: 'run',
        k: [K.pack(++seq, K.tidy({ ...K.IDLE, yaw: E, ...k }))],
        t: typeof behind === 'number' ? m.ticks + 1 - behind : behind,
      });
      t.tick();
    }
  };
  const play = () => begin(t);
  return { t, m, p, q, put: place, go, play, w };
}
/**
 * Shots that hit someone crossing 9 metres away at a run, by someone who aims perfectly at what they see. `lost` is what
 * the server leaves out of its time before the first of them, in seconds.
 */
function shoot(rtt: number, jitter = 0, says = true, lost = 0) {
  const { t, m, p, q, put } = setup();
  const ahead = new Predictor();
  const past = new Timeline<{ time: number; v: K.View }>();
  const z = (tick: number) => ((tick % TURN) - TURN / 2) * V * TICK;
  let now = 0;
  let view: K.View | null = null;
  let shots = 0;
  let hits = 0;
  let aim = 0;
  const link = lagged(
    t,
    {
      [p.id]: {
        view(v: K.View, own: K.Own) {
          view = v;
          past.push({ time: v.tick * TICK, v }, now);
          ahead.snap(m.world, own, v.phase === 'play');
        },
        tick() {
          if (!view) return ahead.take();
          const { a, b, f } = past.at(now, G.BEHIND, G.GUESS_AHEAD);
          const at = (a.time + (b.time - a.time) * f) / TICK;
          const lead = FAR / G.BALL_SPEED;
          const going = view.phase === 'play' && view.tick > 250 && shots < 29;
          const due = going && at % TURN > 25 && at % TURN < 85 && ++aim % 37 === 0;
          const from = a.v.players.find(o => o.id === q.id)!.p;
          const to = b.v.players.find(o => o.id === q.id)!.p;
          const dz = from && to ? from[2] + (to[2] - from[2]) * f + V * lead : 0;
          const far = Math.hypot(FAR, dz);
          const s = far / G.BALL_SPEED;
          const k = K.tidy({
            b: K.CROUCH | (due ? K.FIRE : 0),
            side: 0,
            fwd: 0,
            yaw: Math.atan2(-FAR, -dz),
            pitch: Math.atan2(0.9 - G.EYE_LOW + (G.BALL_GRAVITY * s * s) / 2, far),
          });
          if (ahead.tick(m.world, k, view.phase === 'play', p.id)) shots++;
          return ahead.take(says ? Math.round(at) : undefined);
        },
      },
    },
    { delay: rtt / 2, jitter },
  );
  const stay = () => {
    if (!m.phase.is('play')) return;
    if (!q.alive) {
      hits++;
      q.alive = true;
      q.back = 0;
    }
    if (m.ticks % TURN === 0) q.trail = [];
    q.shield = 0;
    q.body = { ...P.newBody(FAR, 0, z(m.ticks + 1)), ground: true };
    if (!p.trail.length) {
      p.body = { ...P.newBody(0, 0, 0), ground: true };
      p.shield = 0;
    }
    p.weapon.ammo = 20;
  };
  let ready = false;
  for (let n = 0; n < 100 * 60; n++) {
    now += n === 100 ? lost : TICK;
    if (m.phase.is('play') && !ready) {
      put(p, 0, 0);
      p.weapon = P.newWeapon();
      ready = true;
    }
    link.run(TICK, stay);
  }
  return { shots, hits, rewind: p.rewind };
}

test('whoever aims well at what they see hits it, through 160 ms of lag and with jitter', () => {
  for (const [rtt, jitter] of [
    [0, 0],
    [0.08, 0],
    [0.16, 0],
    [0, 0.04],
    [0.08, 0.04],
    [0.16, 0.04],
  ]) {
    const { shots, hits } = shoot(rtt, jitter);
    assert.ok(shots === 29 && hits >= 0.9 * shots, `${rtt}, ${jitter}: ${hits} of ${shots}`);
  }
});
test('it is so again soon after the server has stalled, and left out what it could not make up for', () => {
  for (const lost of [0.2, 0.5, 1.07]) {
    const { shots, hits, rewind } = shoot(0.08, 0.02, true, lost);
    assert.ok(shots === 29 && hits >= 0.9 * shots, `${lost}: ${hits} of ${shots}`);
    assert.ok(Math.abs(rewind - shoot(0.08, 0.02).rewind) < 1.5, `${lost}: ${rewind}`);
  }
});
test("past the most there is, lag is the shooter's own problem", () => {
  const { shots, hits, rewind } = shoot(0.24);
  assert.deepEqual([shots, rewind], [29, MOST_REWIND]);
  assert.ok(hits < 5, String(hits));
});
test('with no lag, or a browser that says nothing, it is as it ever was', () => {
  for (const says of [true, false]) {
    const { shots, hits, rewind } = shoot(0, 0, says);
    assert.deepEqual([shots, hits], [29, 29]);
    assert.ok(rewind <= REWIND + 1);
  }
  assert.equal(shoot(0, 0, false).rewind, REWIND);
});

test('nonsense moves nothing, and neither the future nor the distant past is ever tested', () => {
  const { m, p, go } = setup();
  for (const t of [undefined, null, NaN, Infinity, -Infinity, '5', true, [], {}, [0], { valueOf: 1 }]) {
    const was = m.viewFor(p.id).ack;
    go(t, {}, 3);
    assert.equal(p.rewind, REWIND, String(t));
    assert.equal(m.viewFor(p.id).ack, was + 3, 'the controls still count');
  }
  for (const t of [-1, -1000, -1e308, -Number.MAX_VALUE]) {
    go(t, {}, 20);
    assert.equal(p.rewind, REWIND);
  }
  for (const t of [Number.MAX_VALUE, 1e308, 2 ** 53, 1000, 16]) {
    go(t, {}, 200);
    assert.equal(p.rewind, MOST_REWIND);
  }
});
test('what is said with a shot hardly counts for it, and everything said counts the same', () => {
  const s = setup();
  s.play();
  s.put(s.p, 0, 0);
  s.put(s.q, 0, 20);
  s.go(MOST_REWIND, { b: K.FIRE, yaw: 0 });
  assert.equal(s.m.balls[0].rewind, REWIND);
  assert.ok(Math.abs(s.p.rewind - REWIND - FOLLOW) < 1e-9);
  // Several at once, in one message or many, are still paced by the Inbox.
  s.go(MOST_REWIND, {}, 60);
  assert.ok(s.p.rewind <= REWIND + FOLLOW * 61 + 1e-9);
  s.go(MOST_REWIND, {}, 180);
  assert.equal(s.p.rewind, MOST_REWIND);
  for (let i = 0; i < 100; i++) s.go(i % 2 ? 0 : 1000);
  assert.ok(s.p.rewind > MOST_REWIND - 2 * FOLLOW);
  s.go(REWIND, {}, 180);
  assert.equal(s.p.rewind, REWIND);
});
test('a ball is tested as far back all the way, whatever is said once it has gone', () => {
  for (const before of [true, false]) {
    // It arrives on the ninth tick after it is fired, and is tested 12 ticks before that.
    const { p, q, put, go, play } = setup();
    play();
    put(p, 0, 0);
    put(q, 7, 0);
    go(12, {}, 2);
    p.rewind = 12;
    go(12, {}, 20);
    if (before) {
      q.body.z = 5;
      go(12, {}, 6);
    }
    go(12, { b: K.FIRE });
    assert.ok(q.alive);
    for (let i = 0; i < 14; i++) {
      if (i === 0 && !before) q.body.z = 5;
      p.rewind = REWIND;
      go(REWIND);
    }
    assert.equal(q.alive, before);
  }
});

/** Someone with all the lag there is fires at someone who, since the moment they see, has been through something. */
function late(
  before: (s: ReturnType<typeof setup>) => void,
  after: (s: ReturnType<typeof setup>) => void,
  change: Partial<G.Settings> = {},
) {
  const s = setup(change);
  s.play();
  s.put(s.p, 0, 0);
  s.put(s.q, 5, 0);
  s.go(MOST_REWIND, {}, 200);
  s.p.rewind = MOST_REWIND;
  s.put(s.p, 0, 0);
  before(s);
  s.go(MOST_REWIND, {}, 20);
  s.go(MOST_REWIND, { b: K.FIRE });
  assert.equal(s.m.balls[0].rewind, MOST_REWIND);
  after(s);
  s.go(MOST_REWIND, {}, 10);
  return s;
}
test('nobody is hit where they were before they came back, and they are where they were in this life', () => {
  assert.ok(
    !late(
      () => {},
      () => {},
    ).q.alive,
  );
  assert.ok(
    !late(
      () => {},
      s => {
        s.q.body.z = 10;
      },
    ).q.alive,
    'seen there',
  );
  assert.ok(
    late(
      () => {},
      s => {
        s.put(s.q, 5, 10);
      },
    ).q.alive,
    'a new life or a jump',
  );
  assert.ok(
    late(
      () => {},
      s => {
        s.q.alive = false;
        s.q.back = 3;
      },
    ).q.alive,
    'out, and back since',
  );
});
test('nobody is hurt as they were with a shield, though it is gone by the time the server hears', () => {
  const s = late(
    () => {},
    s => {
      s.q.shield = 0;
      s.q.trail.forEach(t => {
        t.shield = true;
      });
    },
  );
  assert.ok(s.q.alive && s.m.view().events.some(e => e.e === 'hit' && e.on === s.q.id && e.safe));
  // Without lag nothing has changed: only whether they have one now counts.
  const r = setup();
  r.play();
  r.put(r.p, 0, 0);
  r.put(r.q, 5, 0);
  r.go(REWIND, {}, 20);
  r.q.trail.forEach(t => {
    t.shield = true;
  });
  r.go(REWIND, { b: K.FIRE });
  r.go(REWIND, {}, 10);
  assert.ok(!r.q.alive);
});
test('nobody is hurt as they were in a base, or once they are in one', () => {
  for (const [was, now] of [
    [-18, 5],
    [5, -18],
  ]) {
    const s = setup();
    s.play();
    s.put(s.q, was, 0);
    s.go(MOST_REWIND, {}, 20);
    s.q.body.x = now;
    s.go(MOST_REWIND, {}, 10);
    assert.ok(s.q.alive);
    (s.m as any).strike(
      { b: 1, by: s.p.id, team: s.p.team, rewind: MOST_REWIND, from: s.p.body },
      s.q,
      [0, 0, 0],
      [0, 1, 0],
    );
    assert.ok(s.q.alive, `${was} to ${now}`);
  }
});
test('grenades, sentries and robots have no lag, whatever their owner says', () => {
  for (const moved of [5, 9]) {
    const s = setup();
    s.play();
    s.put(s.q, 5, 0);
    s.put(s.p, 0, 20);
    s.go(MOST_REWIND, {}, 200);
    s.q.shield = 0;
    s.q.body.z = -20;
    s.go(MOST_REWIND, {}, moved);
    s.m.nades.push({ id: 900, by: s.p.id, x: 5, y: 0.5, z: 1, vx: 0, vy: 0, vz: 0, t: 1 });
    s.go(MOST_REWIND);
    assert.equal(s.q.alive, moved > REWIND);
  }
  const s = setup({ fill: 1, skill: 2 });
  s.play();
  s.go(MOST_REWIND, {}, 200);
  s.put(s.p, 0, 0);
  s.put(s.q, 5, 0);
  s.m.sentries.push({ id: 901, by: s.p.id, x: 0, y: 0, z: 1, yaw: E, aim: E, pitch: 0, cool: 0, hp: G.SENTRY_HP });
  let shots = 0;
  for (let i = 0; i < 60; i++) {
    s.go(MOST_REWIND);
    s.q.alive = true;
    s.q.shield = 0;
    for (const b of s.m.balls) {
      if (b.view.sentry) {
        shots++;
        assert.equal(b.rewind, REWIND);
      }
    }
  }
  assert.ok(shots > 0);
  for (const r of s.m.seats.robots) assert.equal(r.rewind, REWIND);
});
