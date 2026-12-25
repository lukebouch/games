// What is seen over a real connection, frame by frame, without a browser: nothing that flies may shake, jump or be put
// right in a way anyone notices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../rules.ts';
import * as physics from '../physics.ts';
import { Aloft } from './aloft.ts';
import { Controls } from './controls.ts';
import { ground, HOOP, PEGS, spots, strung } from '../land.ts';
import { falling, Trail } from '../line/line.ts';
import { hungOutToDry } from '../match.ts';
import { Track, place } from './track.ts';
import { lagged, type Lag } from '../../../kit/testing/lag.ts';
import { testMatch } from '../../../kit/testing/match.ts';

const POOR: Lag = { delay: 0.08, jitter: 0.03, stall: { every: 1.7, seconds: 0.2 } };
const TICK = 1 / 60;
type Did = [string, number, number];
/** Player 1 flies by `keys` over a connection like that, and `seen` is asked after every frame. */
function fly(
  lag: Lag,
  seconds: number,
  keys: (t: number) => Partial<physics.Control>,
  seen: (sky: Aloft, now: number) => void,
  players = 2,
  before: (t: ReturnType<typeof setup>) => void = () => {},
  mode = 0,
) {
  const t = setup(players, mode);
  const told: Did[] = [];
  let now = 0;
  let going = false;
  before(t);
  const sky = new Aloft(1, { happened: (e, _, held) => told.push([e.e, sky.moment, held]), renamed() {}, gone() {} });
  const net = lagged(
    t,
    {
      1: {
        view(v: rules.View, o: rules.Own) {
          going = v.phase === 'play';
          sky.view(v, o, now);
        },
        tick: () => (going ? sky.tick({ ...physics.IDLE, ...keys(now) }) : null),
      },
    },
    lag,
  );
  net.run(seconds, () => {
    now = net.now;
    if (!sky.shown) return;
    sky.frame(now, TICK, 0.5, true);
    if (now > 1.5) seen(sky, now);
  });
  return { t, sky, told };
}
function setup(players: number, mode = 0) {
  const t = testMatch(hungOutToDry, players, { robots: 0, mode });
  t.until(m => m.phase.is('play'));
  t.m.seats.list.forEach((s, i) => {
    s.b = physics.newBody(i * 60 - 60, 240, 480, 0);
  });
  return t;
}
/** The most anything's speed changed from one frame to the next, in metres a frame. */
function jolts() {
  const was = new Map<string, number[][]>();
  let worst = 0;
  return {
    add(key: string, ...p: number[]) {
      const h = was.get(key) ?? [];
      was.set(key, h);
      h.push(p);
      if (h.length > 3) h.shift();
      if (h.length === 3) worst = Math.max(worst, Math.hypot(...p.map((q, i) => q - 2 * h[1][i] + h[0][i])));
    },
    get worst() {
      return worst;
    },
  };
}

/** The match being flown in, to do things to. */
let t0: ReturnType<typeof setup>;
test('on a poor connection your own plane flies as it would on none, and laundry doesn’t tug at it', () => {
  const j = jolts();
  const n = new Set<number>();
  const { sky, t } = fly(
    POOR,
    12,
    t => ({ x: Math.sin(t * 2.3) > 0 ? 1 : -0.5, y: Math.sin(t) * 0.3, boost: t % 4 > 3 }),
    (sky, now) => {
      const d = sky.all.get(1)!;
      j.add('me', d.x, d.y, d.z);
      n.add(sky.ahead.me!.n);
      // Something more on the line every second.
      if (now % 1 < TICK) t0.m.seats.find(1)!.kinds.push(0);
    },
    2,
    t => {
      t0 = t;
    },
  );
  assert.ok(n.size > 8);
  assert.ok(j.worst < 0.045, `${j.worst} m`);
  assert.ok(Math.abs(sky.ahead.me!.yaw - t.m.seats.find(1)!.b.yaw) < 1);
});
test('the sea stops a dive all at once, but it isn’t drawn as a jump', () => {
  const j = jolts();
  let low = Infinity;
  let nose = 0;
  let was = 0;
  fly(
    POOR,
    5,
    () => ({ y: -1 }),
    sky => {
      const d = sky.all.get(1)!;
      j.add('me', d.x, d.y, d.z);
      low = Math.min(low, d.y);
      if (was) nose = Math.max(nose, Math.abs(d.pitch - was));
      was = d.pitch;
    },
    2,
    t => {
      t.m.seats.find(1)!.b.y = 60;
    },
  );
  assert.ok(low < physics.SKIM + 0.1 && low > 1, `down to ${low} m`);
  assert.ok(j.worst < 0.35, `${j.worst} m`);
  assert.ok(nose < 0.09, `${nose} in a frame`);
});
test('your own plane is gone as soon as it hits something, and the server says so too', () => {
  let gone = 0;
  let said = 0;
  fly(
    { delay: 0.1 },
    8,
    () => ({}),
    (sky, now) => {
      if (!gone && !sky.all.get(1)!.on) gone = now;
      if (!said && !sky.ahead.me) said = now;
    },
    2,
    t => {
      // On its way in from the sea, with a mountain before it.
      for (let a = 0; a < 7; a += 0.05) {
        if (ground(Math.sin(a) * 300, Math.cos(a) * 300) > 90) {
          Object.assign(t.m.seats.find(1)!.b, { x: Math.sin(a) * 520, y: 60, z: Math.cos(a) * 520, yaw: a });
          break;
        }
      }
    },
  );
  assert.ok(gone && said, 'it hit something');
  assert.ok(said - gone > 0.1 && said - gone < 0.4, `${said - gone} s`);
});
test('laundry is yours as you reach it, once, unless somebody else had it first', () => {
  // Along the second washing line, where nothing is in the way, and somebody has the last piece of it just before the
  // server has us there.
  const { pegs } = strung()[1];
  const [a, z] = [pegs[0], pegs[PEGS - 1]];
  const l = Math.hypot(z.x - a.x, z.z - a.z);
  const dx = (z.x - a.x) / l;
  const dz = (z.z - a.z) / l;
  let most = 0;
  let late = 0;
  const { told, sky, t } = fly(
    POOR,
    6,
    () => ({}),
    sky => {
      const d = sky.all.get(1)!;
      const n = sky.shown!.players[0].kinds.length;
      most = Math.max(most, n);
      if (most < PEGS)
        late = Math.max(late, pegs.filter(g => (d.x - g.x) * dx + (d.z - g.z) * dz > -rules.REACH + 1).length - n);
      const { b } = t0.m.seats.find(1)!;
      if (Math.hypot(b.x - z.x, b.y - z.y, b.z - z.z) < rules.REACH + 1.5)
        t0.m.pegs.find(p => p.peg.id === z.id)!.wait = 9;
    },
    2,
    t => {
      t0 = t;
      Object.assign(t.m.seats.find(1)!.b, physics.newBody(a.x - dx * 200, a.y, a.z - dz * 200, Math.atan2(-dx, -dz)));
    },
  );
  assert.equal(told.filter(([e]) => e === 'take').length, PEGS);
  assert.equal(most, PEGS);
  assert.ok(late < 1, 'shown late');
  assert.equal(sky.shown!.players[0].kinds, t.m.seats.find(1)!.kinds.join(''));
  assert.equal(sky.shown!.players[0].kinds.length, PEGS - 1);
});
test('someone else and all of their line go by without a jolt, however unevenly views come', () => {
  const j = jolts();
  let keys = 0;
  fly(
    { delay: 0.05, jitter: 0.04, stall: { every: 3.1, seconds: 0.15 } },
    10,
    () => ({}),
    (sky, now) => {
      const d = sky.all.get(2)!;
      j.add('plane', d.x, d.y, d.z);
      for (let i = 0; i < 12; i++) j.add(`piece ${i}`, d.hang[3 + i * 3], d.hang[4 + i * 3], d.hang[5 + i * 3]);
      t0.input(2, { seq: ++keys, ...physics.IDLE, x: Math.sin(now * 1.7) > 0 ? 1 : -1 });
    },
    2,
    t => {
      t0 = t;
      const s = t.m.seats.find(2)!;
      s.kinds = Array(12).fill(0);
      for (let z = 580; z >= 480; z--) s.trail.push(s.b.x, s.b.y, z);
    },
  );
  assert.ok(j.worst < 0.07, `${j.worst} m`);
});
test('a line follows its plane through a barrel roll without shaking', () => {
  const b = physics.newBody(0, 200, 0, 0);
  const t = new Trail();
  const j = jolts();
  b.n = 20;
  for (let i = 0; i < 300; i++) {
    physics.step(b, { ...physics.IDLE, x: 0.6, roll: i === 120 }, TICK);
    t.push(b.x, b.y, b.z);
    const h = t.hang(b.x, b.y, b.z, 20, []);
    if (i > 110) {
      for (let k = 0; k < 20; k++) j.add(`${k}`, h[3 + k * 3], h[4 + k * 3], h[5 + k * 3]);
    }
  }
  assert.ok(j.worst < 0.12, `${j.worst} m`);
});
test('what others do to each other is seen once they are seen to be there, and what falls starts from where it hung', () => {
  let at = 0;
  let most = -1;
  let cut = false;
  const was = { n: 0, x: 0, y: 0, z: 0 };
  const { told, sky } = fly(
    { delay: 0.05 },
    4,
    () => ({}),
    sky => {
      const d = sky.all.get(3)!;
      const s = t0.m.seats.find(3)!;
      if (!cut && t0.time > 6) {
        cut = true;
        at = t0.m.time;
        (t0.m as any).cut(s, t0.m.seats.find(2)!, 4, [s.b.x, s.b.y, s.b.z], false);
      }
      const n = (d.hang.length - 3) / 3;
      if (was.n > n) {
        for (const l of sky.loose) {
          const a = sky.fall(l);
          most = Math.max(most, Math.hypot(a.x - was.x, a.y - was.y, a.z - was.z));
        }
      }
      if (n) Object.assign(was, { n, x: d.hang.at(-3)!, y: d.hang.at(-2)!, z: d.hang.at(-1)! });
    },
    3,
    t => {
      t0 = t;
      t.m.seats.find(3)!.kinds = [0, 1, 2, 3, 0];
    },
  );
  const [e] = told.filter(([e]) => e === 'cut');
  assert.ok(e && e[1] >= at - TICK && e[1] < at + 0.1, `at ${e?.[1]}, and it was at ${at}`);
  assert.equal(sky.shown!.players.find(p => p.id === 3)!.kinds.length, 4);
  assert.ok(was.n === 4 && most >= 0 && most < 0.5, `${most} m from where it hung`);
});
test('a new player takes over a plane where it was, line and all', () => {
  const t = setup(3);
  const sky = new Aloft(1, { happened() {}, renamed: (a, b) => names.push([a, b]), gone() {} });
  const names: number[][] = [];
  const j = jolts();
  let now = 0;
  t.m.seats.find(3)!.kinds = [0, 1, 2, 3, 0, 1];
  for (let i = 0; i < 240; i++) {
    now += TICK;
    t.tick();
    if (i === 180) {
      (t.m as any).ctx.settings.robots = 3;
      t.remove(3);
    }
    if (i % 2) {
      const [s] = t.seen(1);
      sky.view(s.view, s.own, now);
    } else if (!sky.shown) continue;
    sky.frame(now, TICK, 0.5, true);
    const d = [...sky.all].find(([id]) => id !== 1 && id !== 2)?.[1];
    if (i > 120) {
      j.add('plane', d!.x, d!.y, d!.z);
      j.add('last', ...d!.hang.slice(-3));
    }
  }
  assert.equal(names.length, 1);
  assert.ok(j.worst < 0.07, `${j.worst} m`);
});
test('someone whose controls are late waits in front of a hill, and isn’t seen inside it', () => {
  let a = 0;
  while (ground(Math.sin(a) * 300, Math.cos(a) * 300) <= 90) a += 0.05;
  const b = physics.newBody(Math.sin(a) * 520, 60, Math.cos(a) * 520, a);
  const c = new Controls();
  let deepest = 0;
  let crashed = 0;
  // Theirs come half a second late, thirty at a time.
  for (let i = 1; i < 900 && !crashed; i++) {
    if (i % 28 === 0) {
      for (let k = i - 27; k <= i; k++) c.push(k, physics.IDLE);
    }
    if (c.fly(b).crashed) crashed = i;
    else deepest = Math.max(deepest, ground(b.x, b.z) - b.y);
  }
  assert.ok(crashed, 'it still crashes');
  assert.ok(deepest < 1.5, `${deepest} m inside`);
});
test('when the server loses time, others are back where they were a few seconds later, without a jump', () => {
  for (const lost of [0.25, 0.5]) {
    const t = setup(2);
    const sky = new Aloft(1, { happened() {}, renamed() {}, gone() {} });
    const j = jolts();
    const { b } = t.m.seats.find(2)!;
    const way: number[][] = [];
    let now = 0;
    let off = 0;
    for (let i = 0; i < 60 * 15; i++) {
      now += TICK + (i === 300 ? lost : 0);
      t.input(2, { seq: i + 1, ...physics.IDLE, x: Math.sin((i / 60) * 1.7) > 0 ? 1 : -1 });
      t.tick();
      b.y = 240;
      b.pitch = 0;
      way.push([b.x, b.z]);
      if (way.length > 20) way.shift();
      if (i % 2) {
        const [s] = t.seen(1);
        sky.view(s.view, s.own, now);
      } else if (!sky.shown) continue;
      sky.frame(now, TICK, 0.5, true);
      const d = sky.all.get(2)!;
      if (i > 330) j.add('plane', d.x, d.z);
      if (i > 60 * 11) off = Math.max(off, Math.min(...way.map(([x, z]) => Math.hypot(x - d.x, z - d.z))));
    }
    assert.ok(off < 0.5, `${off} m from anywhere they were, having lost ${lost} s`);
    assert.ok(j.worst < 0.35, `${j.worst} m, having lost ${lost} s`);
  }
});
test('what falls is caught as you reach it, once, unless somebody else had it first', () => {
  for (const denied of [false, true]) {
    let begun = false;
    let near = 0;
    let got = 0;
    const { told, sky, t } = fly(
      POOR,
      6,
      () => ({}),
      (sky, now) => {
        const { m } = t0;
        const { b, kinds } = m.seats.find(1)!;
        const d = sky.all.get(1)!;
        const l = sky.loose.find(l => l.id === 900);
        if (!begun) {
          begun = true;
          m.loose.push({ id: 900, kind: 3, x: b.x, y: b.y + 9, z: b.z - 90, vx: 0, vz: 0, t: m.time, by: 2, rest: 0 });
          (m as unknown as { changed: boolean }).changed = true;
        }
        if (!near && l) {
          const a = sky.fall(l);
          if (Math.hypot(a.x - d.x, a.y - d.y, a.z - d.z) < rules.CATCH - 1.5) near = now;
        }
        if (!got && sky.shown!.players[0].kinds) {
          got = now;
          assert.ok(!sky.loose.some(l => l.id === 900), 'and falls no more');
        }
        const i = m.loose.findIndex(l => l.id === 900);
        const a = i < 0 ? null : falling(m.loose[i], m.time);
        if (denied && a && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < rules.CATCH + 1.5) {
          m.loose.splice(i, 1);
          (m as unknown as { changed: boolean }).changed = true;
        }
        assert.ok(kinds.length < 2);
      },
      2,
      t => {
        t0 = t;
      },
    );
    assert.equal(told.filter(([e]) => e === 'catch').length, 1);
    assert.ok(got && (!near || got <= near + 0.02), `${got - near} s late`);
    assert.equal(t.m.seats.find(1)!.kinds.join(''), denied ? '' : '3');
    assert.equal(sky.shown!.players[0].kinds, denied ? '' : '3');
  }
});
test('laundry is delivered as you reach the hoop, once, and only if the server says so in the end', () => {
  const h = spots()[0];
  const s = Math.sin(h.yaw);
  const c = Math.cos(h.yaw);
  for (const cut of [false, true]) {
    let first = 0;
    let least = Infinity;
    const scores = new Set<number>();
    const { told, sky, t } = fly(
      POOR,
      6,
      () => ({}),
      (sky, now) => {
        const d = sky.all.get(1)!;
        const me = sky.shown!.players[0];
        const { b, kinds } = t0.m.seats.find(1)!;
        const far = Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z);
        scores.add(me.score);
        if (me.score && !first) {
          first = now;
          least = far;
          assert.equal(me.kinds, '');
        }
        // Somebody has it all just before the server has us there.
        if (cut && Math.hypot(b.x - h.x, b.y - h.y, b.z - h.z) < HOOP + 2) kinds.length = 0;
      },
      2,
      t => {
        t0 = t;
        const q = t.m.seats.find(1)!;
        q.b = physics.newBody(h.x + s * 200, h.y, h.z + c * 200, h.yaw);
        q.kinds = [1, 2, 3, 4, 5, 6];
        Object.assign(t.m.hoop, { at: 0, left: 60 });
      },
    );
    assert.equal(told.filter(([e]) => e === 'bank').length, 1);
    assert.ok(first && least > HOOP - 2.5, `${least} m from it`);
    assert.deepEqual([...scores], [0, 6]);
    assert.equal(sky.shown!.players[0].score, cut ? 0 : 6);
    assert.equal(t.m.seats.find(1)!.score, cut ? 0 : 6);
    assert.equal(sky.shown!.players[0].kinds, '');
  }
});
test('nothing is delivered to a hoop that will be gone by then', () => {
  const h = spots()[0];
  const s = Math.sin(h.yaw);
  const c = Math.cos(h.yaw);
  const given = new Set<boolean>();
  for (let early = 0; early < 16; early++) {
    const { told, t } = fly(
      { delay: 0.1 },
      5,
      () => ({}),
      () => {},
      1,
      t => {
        const q = t.m.seats.find(1)!;
        q.b = physics.newBody(h.x + s * 150, h.y, h.z + c * 150, h.yaw);
        q.kinds = [1, 2];
        Object.assign(t.m.hoop, { at: 0, next: 3, left: 2.7 + early / 30 });
      },
    );
    const got = t.m.seats.find(1)!.score > 0;
    given.add(got);
    assert.equal(told.filter(([e]) => e === 'bank').length, +got);
  }
  assert.equal(given.size, 2, 'some come in time, and some don’t');
});
test('a delivery raises your team’s score as soon as yours', () => {
  const h = spots()[0];
  const seen = new Set<string>();
  fly(
    { delay: 0.1 },
    5,
    () => ({}),
    sky => {
      const {
        players: [me],
        teams,
      } = sky.shown!;
      seen.add(`${me.score} ${teams[me.team]}`);
    },
    2,
    t => {
      const q = t.m.seats.find(1)!;
      q.b = physics.newBody(h.x + Math.sin(h.yaw) * 150, h.y, h.z + Math.cos(h.yaw) * 150, h.yaw);
      q.kinds = [1, 2];
      Object.assign(t.m.hoop, { at: 0, left: 60 });
    },
    1,
  );
  assert.deepEqual([...seen], ['0 0', '2 2']);
});
test('a line that is full takes no more', () => {
  const { pegs } = strung()[1];
  const [a, z] = [pegs[0], pegs[PEGS - 1]];
  const l = Math.hypot(z.x - a.x, z.z - a.z);
  const dx = (z.x - a.x) / l;
  const dz = (z.z - a.z) / l;
  let most = 0;
  const { told } = fly(
    { delay: 0.1 },
    5,
    () => ({}),
    sky => {
      most = Math.max(most, sky.shown!.players[0].kinds.length);
    },
    1,
    t => {
      const s = t.m.seats.find(1)!;
      s.b = physics.newBody(a.x - dx * 150, a.y, a.z - dz * 150, Math.atan2(-dx, -dz));
      s.kinds = Array(rules.FULL - 1).fill(0);
    },
  );
  assert.equal(told.filter(([e]) => e === 'take').length, 1);
  assert.equal(most, rules.FULL);
});
test('what is cut off you isn’t yours to catch at once', () => {
  let near = Infinity;
  const { told } = fly(
    { delay: 0.1 },
    4,
    () => ({}),
    (sky, now) => {
      const { m } = t0;
      const s = m.seats.find(1)!;
      const d = sky.all.get(1)!;
      if (now > 2 && s.kinds.length === 3) {
        (m as any).cut(s, m.seats.find(2)!, 1, [s.b.x, s.b.y, s.b.z], false);
        for (const l of m.loose) Object.assign(l, { x: s.b.x, y: s.b.y + 3, z: s.b.z - 26, vx: 0, vz: 0 });
      }
      for (const l of sky.loose) {
        const a = sky.fall(l);
        near = Math.min(near, Math.hypot(a.x - d.x, a.y - d.y, a.z - d.z));
      }
    },
    2,
    t => {
      t0 = t;
      t.m.seats.find(1)!.kinds = [1, 2, 3];
    },
  );
  assert.ok(near < rules.CATCH - 1, `${near} m from it`);
  assert.equal(told.filter(([e]) => e === 'catch').length, 0);
});
test('what is cut off you falls from where it hung, though something the server doesn’t know of yet hangs behind it', () => {
  let was: number[] = [];
  let worst = -1;
  let cut = false;
  const { told } = fly(
    { delay: 0.1 },
    4,
    () => ({}),
    sky => {
      const { m } = t0;
      const s = m.seats.find(1)!;
      const d = sky.all.get(1)!;
      const fell = sky.loose.filter(l => l.id !== 900);
      if (!m.loose.length && !cut) {
        m.loose.push({
          id: 900,
          kind: 3,
          x: s.b.x,
          y: s.b.y + 5,
          z: s.b.z - 60,
          vx: 0,
          vz: 0,
          t: m.time,
          by: 2,
          rest: 0,
        });
        (m as any).changed = true;
      }
      if (!cut && sky.shown!.players[0].kinds.length === 7) {
        cut = true;
        assert.equal(s.kinds.length, 6);
        (m as any).cut(s, m.seats.find(2)!, 4, [s.b.x, s.b.y, s.b.z], false);
      }
      if (fell.length && worst < 0) {
        for (const [j, l] of fell.entries()) {
          const a = sky.fall(l);
          const o = 3 + (4 + j) * 3;
          worst = Math.max(worst, Math.hypot(a.x - was[o], a.y - was[o + 1], a.z - was[o + 2]));
        }
      }
      was = [...d.hang];
    },
    2,
    t => {
      t0 = t;
      const s = t.m.seats.find(1)!;
      s.kinds = [0, 1, 2, 3, 4, 5];
      for (let z = 580; z >= 480; z--) s.trail.push(s.b.x, s.b.y, z);
    },
  );
  assert.equal(told.find(([e]) => e === 'cut')![2], 1);
  assert.ok(worst >= 0 && worst < 1.2, `${worst} m from where it hung`);
});
test('laundry reached as the match ends stays only if the server gave it', () => {
  const { pegs } = strung()[1];
  const [a, z] = [pegs[0], pegs[PEGS - 1]];
  const l = Math.hypot(z.x - a.x, z.z - a.z);
  const dx = (z.x - a.x) / l;
  const dz = (z.z - a.z) / l;
  for (let early = 0; early < 12; early++) {
    const { sky, t } = fly(
      { delay: 0.1 },
      5,
      () => ({}),
      () => {},
      1,
      t => {
        const s = t.m.seats.find(1)!;
        s.b = physics.newBody(a.x - dx * 60, a.y, a.z - dz * 60, Math.atan2(-dx, -dz));
        t.m.phase.left = 1.35 - early / 60;
      },
    );
    assert.equal(sky.shown!.phase, 'over');
    assert.equal(sky.shown!.players[0].kinds.length, t.m.seats.find(1)!.kinds.length);
  }
});
test('the same view twice changes nothing', () => {
  const t = new Track();
  const at = (x: number): rules.Plane => ({ ...plane, p: [x, 50, 0, 0, 0, 0, 0] });
  const out = place();
  const plane = setup(1).view().players[0];
  for (const n of [0, 1, 2, 2, 2]) t.add(n / 30, at(n * 2), n / 30);
  assert.ok(t.draw(0.08, TICK, out));
  assert.ok(Math.abs(out.x - 4.8) < 0.2, `${out.x}`);
});
