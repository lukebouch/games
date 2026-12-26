import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { lieAt } from '../../engine/world.ts';
import { Kit } from '../../engine/kit.ts';

import { bench, crewOf, inside, learn, open, setup, walled } from './testing/robots.ts';

test('on every map some lives are played with the Sniper, fought from further off, and they still splat people with it', async () => {
  const far = G.GUNS.map(() => 0);
  const ticks = G.GUNS.map(() => 0);
  const lives = G.GUNS.map(() => new Set<string>());
  const splats = G.GUNS.map(() => 0);
  for (const [map] of MAPS.entries()) {
    for (const seed of [2, 3]) {
      const w = worldOf(map);
      await learn(w);
      const { m } = setup(
        1,
        { map, mode: (map + seed) % 2 ? G.FREE_FOR_ALL : G.TEAM_BATTLE, fill: 3, minutes: 3 },
        w,
        seed,
      );
      const crew = crewOf(m);
      const steps = crew.steps.bind(crew);
      const chose = new Map<number, string>();
      crew.steps = p => {
        // The gun they chose a tick ago took.
        if (chose.get(p.id)?.startsWith(`${p.life} `)) assert.equal(chose.get(p.id), `${p.life} ${p.weapon.gun}`);
        const s = steps(p);
        const k = s[0].k;
        const r = crew.robot(p);
        const o = r.foe ? m.find(r.foe) : undefined;
        const g = r.gun;
        chose.set(p.id, `${p.life} ${g}`);
        if (m.phase.is('play') && p.alive) {
          lives[g].add(`${map} ${seed} ${p.id} ${p.life}`);
          // In hand is that or something to throw or put down, so nothing sent could change it by mistake.
          assert.ok(K.itemOf(k) === g || K.itemOf(k) >= G.GRENADE);
          if (o) {
            far[g] += Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z);
            ticks[g]++;
          }
        }
        return s;
      };
      while (m.phase.is('play')) {
        m.tick();
        for (const e of m.view().events) {
          if (e.e === 'out' && e.by < 0) splats[m.find(e.by)!.weapon.gun]++;
        }
      }
    }
  }
  assert.ok(lives[G.SNIPER].size >= 8 && lives[G.SNIPER].size < lives[G.RIFLE].size, `lives ${lives.map(l => l.size)}`);
  assert.ok(
    far[G.SNIPER] / ticks[G.SNIPER] > (far[G.RIFLE] / ticks[G.RIFLE]) * 1.1,
    `fought from ${far[0] / ticks[0]} with the Rifle, ${far[1] / ticks[1]} with the Sniper`,
  );
  assert.ok(
    splats[G.SNIPER] >= lives[G.SNIPER].size / 3,
    `${splats[G.SNIPER]} Sniper splats in ${lives[G.SNIPER].size} lives`,
  );
  // Now and then one takes the RPG, and lobs it to some effect.
  assert.ok(lives[G.RPG].size >= 2 && splats[G.RPG] >= 1, `${splats[G.RPG]} RPG splats in ${lives[G.RPG].size} lives`);
});

test('a robot with a grenade lobs it after someone who ducks out of sight, near enough to catch them, and never on itself', async () => {
  await learn(walled);
  let thrown = 0;
  let near = 0;
  const off: number[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 1;
    bot.temper.grenades = 1;
    inside(bot).hand.yaw = -Math.PI / 2;
    const at = (x: number, z: number, vx = 0, vz = 0) => Object.assign(me.body, { x, y: 0, z, vx, vz });
    // In the open in front of them until they are on it, then round behind the wall.
    for (let i = 0; i < 300 && !bot.foe; i++) {
      me.shield = 100;
      at(12, 0);
      Object.assign(r.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
      t.go(1);
    }
    assert.ok(bot.foe, 'never saw them');
    for (let z = 0; z < 4; z += 0.1) {
      me.shield = 100;
      at(12, z, 0, 6);
      t.go(1);
    }
    for (let x = 12; x < 16; x += 0.1) {
      me.shield = 100;
      at(x, 4, 6, 0);
      t.go(1);
    }
    let boom: K.Vec | undefined;
    for (let i = 0; i < 240 && !boom; i++) {
      me.shield = 0;
      at(16, 4);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'boom') boom = e.at;
      }
    }
    assert.ok(r.alive);
    if (!boom) continue;
    thrown++;
    assert.ok(Math.hypot(boom[0] - r.body.x, boom[2] - r.body.z) > G.BLAST, 'at their own feet');
    off.push(Math.hypot(boom[0] - 16, boom[2] - 4));
    if (off.at(-1)! < G.BLAST) near++;
  }
  assert.ok(thrown >= 4, `threw ${thrown} of 6`);
  // Judged by eye, so no two land alike.
  assert.ok(
    near >= thrown / 2 && Math.max(...off) - Math.min(...off) > 1,
    `${near} of ${thrown} near enough, landing ${off.map(d => d.toFixed(1))} m off`,
  );
});

test('a robot with a grenade that loses someone too far off to throw at goes after them and throws once near enough', async () => {
  await learn(walled);
  let thrown = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, skill: 2 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 1;
    r.weapon.gun = G.RIFLE;
    Object.assign(bot.temper, { grenades: 1, bold: 1, patient: 0 });
    inside(bot).hand.yaw = -Math.PI / 2;
    const at = (z: number) => {
      me.shield = 100;
      Object.assign(me.body, { x: 16, y: 0, z, vx: 0, vz: 0 });
    };
    // Seen in the open 30 m off, then behind the wall.
    for (let i = 0; i < 300 && !bot.foe; i++) {
      at(-3);
      Object.assign(r.body, { x: -14, y: 0, z: 0, vx: 0, vz: 0 });
      t.go(1);
    }
    assert.ok(bot.foe, 'never saw them');
    let from = Infinity;
    for (let i = 0; i < G.ticks(10) && from === Infinity; i++) {
      at(4);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'toss' && e.by === r.id) from = Math.hypot(e.at[0] - 16, e.at[2] - 4);
      }
    }
    if (from === Infinity) continue;
    thrown++;
    assert.ok(from < 25 && from > G.BLAST, `thrown from ${from} m`);
  }
  assert.ok(thrown >= 3, `threw ${thrown} of 6`);
});

test('a robot with a sentry on the hill modes puts it down covering the hill', async () => {
  for (const map of [0, 2]) {
    for (const seed of [1, 2, 3]) {
      const w = worldOf(map);
      await learn(w);
      const t = setup(1, { map, mode: G.KING_HILL, fill: 1 }, w, seed);
      const { m } = t;
      const r = t.robots()[0];
      m.leave(1);
      r.sentries = 1;
      for (let i = 0; i < G.ticks(40) && !m.sentries.length; i++) t.go(1);
      const s = m.sentries[0];
      const z = w.zone;
      assert.ok(s, 'never put it down');
      const d = Math.hypot(z.x - s.x, z.z - s.z);
      const off = Math.atan2(
        Math.sin(Math.atan2(s.x - z.x, s.z - z.z) - s.yaw),
        Math.cos(Math.atan2(s.x - z.x, s.z - z.z) - s.yaw),
      );
      assert.ok(d > 3 && d < G.SENTRY_RANGE - 3 && Math.abs(off) < G.SENTRY_ARC, `${d} m off, ${off} from facing it`);
    }
  }
});

test('a robot shoots past a teammate between it and someone, as paint goes through its own side', async () => {
  await learn(walled);
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2, skill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const steps = crew.steps.bind(crew);
  const [front, rear] = t.robots().filter(p => p.team !== me.team);
  const R = crew.robot(rear);
  for (const p of [front, rear]) {
    (crew.robot(p).skill as { notice: number }).notice = 0.01;
    inside(crew.robot(p)).hand.yaw = -Math.PI / 2;
    p.weapon.gun = G.RIFLE;
  }
  let fired = 0;
  crew.steps = p => {
    const s = steps(p);
    if (p === rear && s[0].k.b & K.FIRE) fired++;
    return s;
  };
  for (let i = 0; i < G.ticks(3) && !fired; i++) {
    // Shielded people aren't shot at, so they are put back on their feet instead.
    if (!me.alive) {
      me.alive = true;
      me.back = 0;
    }
    me.shield = 0;
    front.shield = rear.shield = 100;
    Object.assign(me.body, { x: 12, y: 0, z: -10, vx: 0, vz: 0 });
    Object.assign(front.body, { x: 6, y: 0, z: -10, vx: 0, vz: 0 });
    Object.assign(rear.body, { x: 0, y: 0, z: -10, vx: 0, vz: 0 });
    t.go(1);
  }
  assert.equal(R.foe, me.id, 'never saw them');
  assert.ok(fired, 'held fire for a teammate');
});

test('a robot with a sentry puts it down watching where the other side has lately been', async () => {
  await learn(open);
  let watching = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, open, seed);
    const { m } = t;
    const r = t.robots()[0];
    const crew = crewOf(m);
    bench(m);
    t.go(2);
    // Seen there a few times already.
    crew.traffic!.add(r.team, 15, -10, 10);
    r.sentries = 1;
    for (let i = 0; i < G.ticks(30) && !m.sentries.length; i++) {
      crew.traffic!.add(r.team, 15, -10, 1);
      bench(m);
      t.go(1);
    }
    const s = m.sentries.find(o => o.by === r.id);
    assert.ok(s, 'never put one down');
    const d = Math.hypot(15 - s.x, -10 - s.z);
    const off = Math.atan2(s.x - 15, s.z + 10) - s.yaw;
    if (d < G.SENTRY_RANGE && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < G.SENTRY_ARC + 0.3) watching++;
  }
  assert.ok(watching >= 3, `${watching} of 4 watched it`);
});

test('a robot that sees a sentry of the other side breaks it from where it can’t be shot', async () => {
  await learn(open);
  let broke = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, open, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    // Facing east, so a robot to the west is behind it.
    m.sentries.push({
      id: 900,
      by: me.id,
      x: 0,
      y: 0,
      z: 0,
      yaw: -Math.PI / 2,
      aim: -Math.PI / 2,
      pitch: 0,
      cool: 0,
      hp: G.SENTRY_HP,
    });
    bench(m);
    Object.assign(r.body, { x: -22, y: 0, z: 0, vx: 0, vz: 0 });
    r.shield = 0;
    r.weapon.gun = G.RIFLE;
    inside(bot).hand.yaw = -Math.PI / 2;
    let by = 0;
    for (let i = 0; i < G.ticks(30) && !by; i++) {
      bench(m);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'wreck') by = e.by;
      }
    }
    if (by === r.id) broke++;
    assert.ok(r.alive, 'it shot them');
  }
  assert.ok(broke >= 3, `broke ${broke} of 4`);
});

test('a robot with the elytra flies somewhere far, firing straight down to climb, and lands to walk on', async () => {
  const wide = (() => {
    const k = new Kit({ name: 'wide', w: 120, d: 40 });
    k.zone(-50, 0, 0, 6, 6);
    for (let i = 0; i < 4; i++) {
      k.spawn(0, -55, -6 + i * 4);
      k.spawn(1, 55, -6 + i * 4);
    }
    return k.done();
  })();
  await learn(wide);
  let flew = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, elytra: 1 }, wide, seed);
    const { m } = t;
    const r = t.robots()[0];
    r.weapon.gun = G.RIFLE;
    let high = 0;
    let shots = 0;
    let landed = false;
    for (let i = 0; i < G.ticks(40) && !landed; i++) {
      bench(m);
      r.shield = 0;
      t.go(1);
      const b = r.body;
      const h = b.y - lieAt(wide, b.x, b.z);
      if (b.glide) {
        high = Math.max(high, h);
        if (r.fired) shots++;
      }
      if (high > 4 && b.ground) landed = true;
    }
    if (high > 4 && shots && landed) flew++;
  }
  assert.ok(flew >= 2, `flew ${flew} of 4`);
});
