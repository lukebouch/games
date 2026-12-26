import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';

import { crewOf, inside, learn, setup, walled, yard, yawOf } from './testing/robots.ts';

test('paint from behind startles them: no instant turn, then some spin round to face it and some run for it', async () => {
  await learn(yard);
  let spun = 0;
  let ran = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const crew = crewOf(m);
    const steps = crew.steps.bind(crew);
    let last: K.Control = K.IDLE;
    crew.steps = p => {
      const s = steps(p);
      last = s[0].k;
      return s;
    };
    t.go(30);
    Object.assign(r.body, { x: 12, y: 0, z: -22, vx: 0, vz: 0 });
    // Behind them, and too low to be seen past.
    Object.assign(me.body, {
      x: 12 + Math.sin(last.yaw) * 7,
      y: 0,
      z: -22 + Math.cos(last.yaw) * 7,
      vx: 0,
      vz: 0,
      crouch: true,
    });
    me.shield = 100;
    // Paint landing on them, stopped by their shield, as if from nowhere.
    crew.paint([r.body.x, r.body.y + 1, r.body.z], me, me.body);
    const at = { ...r.body };
    for (let i = 0; i < 4; i++) {
      t.go(1);
      assert.ok(yawOf(last, r.body, me.body) > 1.2, 'turned at once');
    }
    let faced = false;
    for (let i = 0; i < 60; i++) {
      me.body.vx = me.body.vz = 0;
      t.go(1);
      faced ||= yawOf(last, r.body, me.body) < 0.8;
    }
    if (faced) spun++;
    else if (Math.hypot(r.body.x - at.x, r.body.z - at.z) > 1.5) ran++;
  }
  assert.ok(spun && ran, `spun ${spun}, ran ${ran}`);
});

test('paint going past their head from behind is felt though it lands far off; paint well wide isn’t', async () => {
  await learn(yard);
  const felt = (wide: number) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 1);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const crew = crewOf(m);
    const { hand, memory } = inside(crew.robot(r));
    t.go(30);
    let seq = 0;
    // Facing away, along the open middle, with me well behind them and out of sight.
    const hold = () => {
      Object.assign(r.body, { x: 0, y: 0, z: -10, vx: 0, vz: 0 });
      hand.yaw = 0;
      Object.assign(me.body, { x: 0, y: 0, z: 14, vx: 0, vz: 0, crouch: false });
      me.shield = r.shield = 100;
    };
    hold();
    const yaw = Math.atan2(-wide, 24);
    m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, b: K.FIRE, yaw, pitch: 0 }))] });
    for (let i = 0; i < 40 && !memory.trace?.felt; i++) {
      hold();
      t.go(1);
    }
    return !!memory.trace?.felt;
  };
  assert.equal(felt(1), true, 'a near miss went unfelt');
  assert.equal(felt(6), false);
});

test('a gun going off out of sight 35 m away is heard, and they look that way rather than go', async () => {
  await learn(yard);
  const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 1);
  const { m } = t;
  const me = m.find(1)!;
  const r = t.robots()[0];
  const crew = crewOf(m);
  const { hand, memory } = inside(crew.robot(r));
  t.go(30);
  // Facing away, with me far behind them, firing into the air.
  const hold = () => {
    Object.assign(r.body, { x: 0, y: 0, z: -14, vx: 0, vz: 0 });
    hand.yaw = 0;
    Object.assign(me.body, { x: 0, y: 0, z: 21, vx: 0, vz: 0 });
    me.shield = r.shield = 100;
  };
  hold();
  m.input(1, { a: 'run', k: [K.pack(1, K.tidy({ ...K.IDLE, b: K.FIRE, yaw: 0, pitch: 1.2 }))] });
  hold();
  t.go(1);
  assert.ok(
    memory.intel.some(s => Math.hypot(s.x - me.body.x, s.z - me.body.z) < 5),
    'never heard',
  );
  assert.equal(memory.rumour, null);
});

test('someone out of sight behind a wall for a moment is still the one they are on, and someone gone for longer is let go', async () => {
  await learn(walled);
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 0;
    inside(bot).hand.yaw = -Math.PI / 2;
    // In the open at (20, -2), or behind the wall from them at (20, 4).
    const at = (z: number) => {
      me.shield = 100;
      Object.assign(me.body, { x: 20, y: 0, z, vx: 0, vz: 0 });
      Object.assign(r.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
      r.shield = 100;
    };
    for (let i = 0; i < 300 && !bot.foe; i++) {
      at(-2);
      t.go(1);
    }
    assert.equal(bot.foe, me.id, 'never saw them');
    for (let i = 0; i < 30; i++) {
      at(-2);
      t.go(1);
    }
    for (let i = 0; i < 12; i++) {
      at(4);
      t.go(1);
      assert.equal(bot.foe, me.id, 'let go at once');
      assert.equal(bot.doing, 'fight');
    }
    for (let i = 0; i < 12; i++) {
      at(-2);
      t.go(1);
      assert.equal(bot.foe, me.id);
    }
    for (let i = 0; i < 60; i++) {
      at(4);
      t.go(1);
    }
    assert.equal(bot.foe, 0, 'never let go');
  }
});

test('who they go after: whoever splatted them last, over someone a little nearer', async () => {
  await learn(yard);
  const first = (grudge: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 5);
    t.come(2); // two people and a robot
    const { m } = t;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    const a = m.find(1)!;
    const b = m.find(2)!;
    t.go(1);
    if (grudge) {
      bot.mood.by = 2;
      bot.mood.sore = 1;
    }
    (bot.skill as { notice: number }).notice = 0.01;
    const yaw = inside(bot).hand.yaw;
    for (let i = 0; i < 12 && !bot.foe; i++) {
      Object.assign(r.body, { x: 12, y: 0, z: -24, vx: 0, vz: 0 });
      for (const [p, d, s] of [
        [a, 8, 0.25],
        [b, 11, -0.25],
      ] as const) {
        Object.assign(p.body, { x: 12 - Math.sin(yaw + s) * d, y: 0, z: -24 - Math.cos(yaw + s) * d, vx: 0, vz: 0 });
        p.shield = 100;
        p.yaw = Math.atan2(p.body.x - 12, p.body.z + 24);
      }
      t.go(1);
    }
    return bot.foe;
  };
  assert.equal(first(false), 1);
  assert.equal(first(true), 2);
});

test('someone running close behind them is heard; someone creeping, crouched, isn’t', async () => {
  await learn(yard);
  const heard = (creep: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 3);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    const { hand, memory } = inside(bot);
    t.go(30);
    memory.watch = null;
    for (let i = 0; i < 60; i++) {
      const { yaw } = hand;
      Object.assign(r.body, { x: 12, y: 0, z: -22, vx: 0, vz: 0 });
      Object.assign(me.body, {
        x: 12 + Math.sin(yaw) * 5,
        y: 0,
        z: -22 + Math.cos(yaw) * 5,
        vx: creep ? 1.5 : 6,
        vz: 0,
        crouch: creep,
        ground: true,
      });
      me.shield = 100;
      t.go(1);
      if (bot.foe) return false;
    }
    return !!memory.watch;
  };
  assert.equal(heard(false), true);
  assert.equal(heard(true), false);
});

test('a robot that spots someone shouts it, and a teammate who can’t see them soon knows where they are', async () => {
  await learn(walled);
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const [a, b] = t.robots().filter(p => p.team !== me.team);
  const A = crew.robot(a);
  const B = crew.robot(b);
  (A.skill as { notice: number }).notice = 0.01;
  (B.skill as { notice: number }).notice = 100;
  const hold = () => {
    Object.assign(a.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
    Object.assign(b.body, { x: -12, y: 0, z: -14, vx: 0, vz: 0 });
    Object.assign(me.body, { x: 10, y: 0, z: 0, vx: 0, vz: 0 });
    me.shield = 100;
    inside(A).hand.yaw = -Math.PI / 2;
  };
  for (let i = 0; i < 120 && A.foe !== me.id; i++) {
    hold();
    t.go(1);
  }
  assert.equal(A.foe, me.id, 'never saw them');
  const knows = () => inside(B).memory.intel.some(s => Math.hypot(s.x - 10, s.z) < 3);
  assert.ok(!knows());
  for (let i = 0; i < 120 && !knows(); i++) {
    hold();
    t.go(1);
  }
  assert.ok(knows(), 'never heard');
  assert.equal(B.foe, 0);
});

test('a Sniper going off is seen from further than they can see someone standing still, and a splat tells teammates where it came from', async () => {
  await learn(walled);
  const spotted = (firing: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, skill: 2 }, walled, 3);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    Object.assign(bot.skill, { notice: 0.01, far: 40 });
    r.weapon.gun = G.RIFLE;
    me.weapon.gun = G.SNIPER;
    for (let i = 0; i < 120 && !bot.foe; i++) {
      Object.assign(r.body, { x: -28, y: 0, z: -20, vx: 0, vz: 0 });
      Object.assign(me.body, { x: 28, y: 0, z: 20, vx: 0, vz: 0 });
      me.shield = 100;
      inside(bot).hand.yaw = Math.atan2(-56, -40);
      me.weapon.cool = firing ? 30 : 0;
      t.go(1);
    }
    return bot.foe === me.id;
  };
  assert.equal(spotted(false), false, 'seen standing still 69 m off');
  assert.equal(spotted(true), true, 'a Sniper going off 69 m off unseen');
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const [a, b] = t.robots().filter(p => p.team !== me.team);
  const B = crew.robot(b);
  Object.assign(me.body, { x: 25, y: 0, z: 20 });
  Object.assign(a.body, { x: -20, y: 0, z: 0 });
  Object.assign(b.body, { x: -25, y: 0, z: -20 });
  t.go(1);
  a.alive = false;
  a.by = me.id;
  a.back = 600;
  const knows = () => inside(B).memory.intel.some(s => Math.hypot(s.x - 25, s.z - 20) < 3);
  for (let i = 0; i < 120 && !knows(); i++) {
    Object.assign(me.body, { x: 25, y: 0, z: 20, vx: 0, vz: 0 });
    me.shield = 100;
    t.go(1);
  }
  assert.ok(knows(), 'never heard where it came from');
});
