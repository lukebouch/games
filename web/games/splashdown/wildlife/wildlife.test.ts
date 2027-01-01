import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { TICK } from '../../../shared/protocol.ts';
import { deal, withTown } from '../visitors/town.ts';
import { dread } from '../tempest/great.ts';
import { Herds, REACT, type Animal, type Herd } from './herds.ts';
import { KINDS, YOUNG, type Kind, type Name } from './kinds.ts';
import { around, can, cellAt, floorAt, landOf, restAt, route, walks } from './land.ts';
import { L, W, seeded, setup } from './trial.ts';
import { BALL, BOLT, CALM, CHARGE, FLY, HIDE, LEAP, LOOK, SOAR, SWARM, WARN, newAt, where } from './way.ts';
import { wildlife } from './wildlife.ts';

const acts = (w: Herds) => new Set(w.all.map(a => a.act[0]));
const fire = (w: Herds, a: Animal) => {
  const [x, y, z] = [a.at.x, a.at.y + a.k.size[2] * 0.5, a.at.z];
  const f = w.blocks(x - 5, y, z, 10, 0, 0);
  assert.ok(f !== null, 'it stops a ball');
  return [x - 5 + 10 * f, y, z] as const;
};

test('every kind finds a home on the island, on ground it can stand on', () => {
  for (const k of KINDS as readonly Kind[]) {
    const { w } = setup([k.name as Name], 3);
    assert.ok(w.all.length >= k.herd[0], `${k.name}: ${w.all.length}`);
    for (const a of w.all) {
      if (k.life !== 'perch' && k.life !== 'cave' && k.life !== 'soar')
        assert.ok(can(L, k.needs, cellAt(L, a.at.x, a.at.z)), `${k.name} at ${a.at.x}, ${a.at.z}`);
    }
  }
});
test("the ground they walk has this match's visitors on it, and is the same on both sides", () => {
  const town = deal(seeded(4));
  const w = withTown(W, town);
  const l = landOf(w);
  const again = landOf(withTown(W, town));
  assert.equal(landOf({ ...w }), l);
  assert.notEqual(l, L);
  assert.deepEqual(again, l);
  // Nothing walks through their tents.
  assert.ok(L.wide.filter((n, c) => n && !l.wide[c]).length > 50);
});
test('they go round what has been set down in their way', () => {
  const n = { wide: 1, tall: 20, step: 0.56, wade: 0.5 };
  // Ten metres in the open, and something in the middle of it.
  const rnd = seeded(8);
  let x = 0;
  let z = 0;
  do {
    x = rnd() * 500 - 250;
    z = rnd() * 400 - 200;
  } while (walks(L, { ...n, wide: 4 }, x, z, x + 10, z) < 1 || !can(L, { ...n, wide: 6 }, cellAt(L, x + 5, z)));
  const l = around(L, [[x + 5, z, 0.6]], () => false);
  const way = route(l, n, x, z, x + 10, z);
  assert.ok(walks(l, n, x, z, x + 10, z) < 1);
  assert.ok(way && way.length > 2, `${way}`);
  assert.equal(l.y, L.y);
  assert.deepEqual(around(L, [[x, z, 0.6]], () => true).wide, L.wide);
});
test('which are about differs from match to match, and there are never too many', () => {
  const kinds = [1, 2, 3, 4]
    .map(seed =>
      setup(
        KINDS.map(k => k.name),
        seed,
      ),
    )
    .map(({ host }) => finish(Herds.settled(host)))
    .map(w => {
      assert.ok(w.all.length <= 96 && w.herds.length > 12, `${w.all.length} in ${w.herds.length}`);
      return [...new Set(w.herds.map(h => h.k.name))].sort().join();
    });
  assert.equal(new Set(kinds).size, kinds.length);
});
test('left alone they go about on foot for minutes without ever being in a wall or stepping off an edge', () => {
  const { w, go } = setup(
    ['bison', 'elk', 'deer', 'fox', 'cow', 'hen', 'moose', 'rabbit', 'crab', 'seal', 'beaver'],
    5,
  );
  const from = w.all.map(a => [a.at.x, a.at.z]);
  const was = w.all.map(a => ({ ...a.at }));
  const told = w.all.map(a => [a.act, a.act]);
  let moved = 0;
  go(150, () =>
    w.all.forEach((a, i) => {
      assert.ok(can(L, { ...a.k.needs, wide: 0 }, cellAt(L, a.at.x, a.at.z)), `${a.k.name} at ${a.at.x}, ${a.at.z}`);
      // Over a corner where four squares of ground meet it takes two steps at once, by way of one of the other two.
      // Told to do something new it is put where it will set off from, which the next test but one is about.
      const p = was[i];
      const [before, now] = told[i];
      const by = (y: number) => Math.max(Math.abs(y - p.y), Math.abs(a.at.y - y)) <= a.k.needs.step + 0.01;
      if (before === now)
        assert.ok(
          by(p.y) || by(restAt(L, a.k.needs, a.at.x, p.z)) || by(restAt(L, a.k.needs, p.x, a.at.z)),
          `${a.k.name} steps ${a.at.y - p.y} at ${a.at.x}, ${a.at.z}`,
        );
      was[i] = { ...a.at };
      told[i] = [now, a.act];
    }),
  );
  w.all.forEach((a, i) => {
    if (Math.hypot(a.at.x - from[i][0], a.at.z - from[i][1]) > 3) moved++;
  });
  assert.ok(moved > w.all.length / 3, `${moved} of ${w.all.length} went anywhere`);
});
test('a herd stays together over a whole match', () => {
  const { w, go } = setup(['elk', 'bison'], 2);
  go(240);
  for (const h of w.herds) {
    for (const a of h.all)
      assert.ok(
        Math.hypot(a.at.x - h.x, a.at.z - h.z) < 26,
        `${a.k.name} is ${Math.hypot(a.at.x - h.x, a.at.z - h.z)} m off`,
      );
  }
});
test('nothing it is told to do starts before word of it can have reached everybody, and it goes on from where it was', () => {
  const { w, go, near, state } = setup(['deer', 'goose', 'goat'], 4);
  const at = newAt();
  const was = newAt();
  go(6);
  const last = w.all.map(a => w.told(a));
  near(
    w.all.find(a => a.k.name === 'deer')!,
    8,
  );
  go(20, () =>
    w.all.forEach((a, i) => {
      const act = w.told(a);
      if (act === last[i]) return;
      assert.ok(act[1] >= state.ticks + REACT, `${act[1] - state.ticks} ticks ahead`);
      where(L, a.k.needs, a.k.pace, last[i], a.i, act[1], was);
      where(L, a.k.needs, a.k.pace, act, a.i, act[1], at);
      assert.ok(
        Math.hypot(at.x - was.x, at.z - was.z) < 0.2 && Math.abs(at.y - was.y) < 1.3,
        `${a.k.name} jumps ${Math.hypot(at.x - was.x, at.z - was.z)}, ${at.y - was.y}, from ${last[i][0]} to ${act[0]}`,
      );
      last[i] = act;
    }),
  );
});
test('none of them skips ahead when it makes up its mind to go somewhere else, however long before it sets off', () => {
  let changes = 0;
  for (const seed of [7, 14, 71]) {
    const { w, go, state, put } = setup(['deer', 'rabbit', 'bison', 'elk'], seed);
    const rnd = seeded(seed);
    const was = w.all.map(a => ({ x: a.at.x, z: a.at.z, act: a.act }));
    go(40, () => {
      if (state.ticks % 90 === 0) {
        const a = w.all[Math.floor(rnd() * w.all.length)];
        const t = rnd() * 6.28;
        put(a.at.x + Math.sin(t) * 7, a.at.z + Math.cos(t) * 7);
      }
      w.all.forEach((a, i) => {
        // As far as it runs before word of what it does next has got round, and a little over.
        const far = Math.hypot(a.at.x - was[i].x, a.at.z - was[i].z);
        const most = (a.k.pace.charge ?? a.k.pace.run) * TICK * (REACT + 2) + 0.2;
        if (a.act !== was[i].act) changes++;
        assert.ok(far < most, `${a.k.name} skips ${far.toFixed(1)} m at ${state.ticks} in match ${seed}`);
        was[i] = { x: a.at.x, z: a.at.z, act: a.act };
      });
    });
  }
  assert.ok(changes > 100, `${changes} changes of mind`);
});
test('no way there is has a higher step in it than whoever is to walk it can take, wherever in a metre it sets off from', () => {
  const rnd = seeded(12);
  let long = 0;
  for (let i = 0; i < 40000 && long < 700; i++) {
    const n = KINDS[i % KINDS.length].needs;
    const near = (at: number, by: number) => Math.round((at + (rnd() - 0.5) * by) * 10) / 10;
    const x0 = near(0, 560);
    const z0 = near(0, 480);
    const x1 = near(x0, 24);
    const z1 = near(z0, 24);
    if (!can(L, n, cellAt(L, x0, z0)) || !can(L, n, cellAt(L, x1, z1))) continue;
    const way = route(L, n, x0, z0, x1, z1);
    if (!way || way.length < 6) continue;
    long++;
    for (let k = 0, x = x0, z = z0; k < way.length; k += 2) {
      assert.equal(
        walks(L, n, x, z, way[k], way[k + 1]),
        1,
        `from ${x}, ${z} to ${way[k]}, ${way[k + 1]}, ${k / 2} corners along`,
      );
      x = way[k];
      z = way[k + 1];
    }
  }
  assert.ok(long > 400, `${long} ways with corners`);
});
test("a way that ends on the very line where a bank begins doesn't get there", () => {
  // Flat, with a bank a metre high along the south of it.
  const N = 24;
  const all = N * N;
  const l = {
    w: N,
    d: N,
    y: Float32Array.from({ length: all }, (_, c) => (c >= 18 * N ? 1 : 0)),
    head: new Uint8Array(all).fill(255),
    wide: new Uint8Array(all).fill(6),
    open: new Uint8Array(all).fill(6),
    water: new Float32Array(all).fill(-1000),
    of: new Uint8Array(all),
    thick: new Uint8Array(all),
  };
  const n = { wide: 0, tall: 8, step: 0.56, wade: 0.5 };
  for (let x = 0; x < 40; x++) {
    for (let z = 0; z < 40; z++)
      assert.ok(walks(l, n, x / 10 - 4, z / 10 - 4, 3.2, 6) < 1, `from ${x / 10 - 4}, ${z / 10 - 4}`);
  }
});
test('those that go to ground come up again without going through anything or up a bank', () => {
  let up = 0;
  for (const seed of [76, 77, 299]) {
    const { w, go, state, put } = setup(['rabbit', 'crab', 'marmot'], seed);
    const rnd = seeded(seed + 7);
    const acts = w.all.map(a => a.act);
    go(60, () => {
      if (state.ticks % 420 === 0) {
        const a = w.all[Math.floor(rnd() * w.all.length)];
        const t = rnd() * 6.28;
        put(a.at.x + Math.sin(t) * 5, a.at.z + Math.cos(t) * 5);
      } else if (state.ticks % 420 === 90) put(300, 270);
      w.all.forEach((a, i) => {
        if (a.act === acts[i]) return;
        if (acts[i][0] === HIDE && a.act[0] === CALM) {
          up++;
          for (let k = 2; k + 3 < a.act.length; k += 2)
            assert.equal(
              walks(L, a.k.needs, a.act[k] / 10, a.act[k + 1] / 10, a.act[k + 2] / 10, a.act[k + 3] / 10),
              1,
              `${a.k.name} in match ${seed}: ${a.act}`,
            );
        }
        acts[i] = a.act;
      });
    });
  }
  assert.ok(up > 20, `${up} came up`);
});
test('deer look up at somebody a way off, and run from them close by', () => {
  const { w, go, near } = setup(['deer'], 3);
  const a = w.all[0];
  near(a, 24);
  go(2);
  assert.ok(acts(w).has(LOOK));
  near(a, 9);
  const at = { ...a.at };
  go(4);
  assert.ok(Math.hypot(a.at.x - at.x, a.at.z - at.z) > 8, 'off it goes');
});
test('sneaking up on them works for longer than running', () => {
  const run = setup(['deer'], 3);
  const sneak = setup(['deer'], 3);
  for (const { near, w, p, go } of [run, sneak]) {
    near(w.all[0], 13);
    p.body.crouch = p === sneak.p;
    p.body.vx = p === sneak.p ? 1 : 5;
    go(0.6);
  }
  assert.ok(acts(run.w).has(BOLT) && !acts(sneak.w).has(BOLT));
});
test('the whole flock bursts into the air when somebody comes near, and comes down again somewhere it can stand', () => {
  for (const name of ['goose', 'crow', 'pelican', 'macaw'] as const) {
    const { w, go, p } = setup([name], 2);
    const h = w.herds[0];
    const a = h.all[0];
    Object.assign(p.body, { x: a.at.x + 4, z: a.at.z, y: a.at.y });
    go(0.5);
    assert.ok(
      h.all.every(b => b.act[0] === FLY),
      name,
    );
    let high = 0;
    go(3.5, () => {
      high = Math.max(high, a.at.y - floorAt(L, a.at.x, a.at.z));
    });
    assert.ok(high > 6, `${name} only gets ${high} m up`);
    p.body.x = 300;
    p.body.z = 270;
    go(18);
    for (const b of h.all)
      assert.ok(
        !b.at.off && (name === 'macaw' || Math.abs(b.at.y - restAt(L, b.k.needs, b.at.x, b.at.z)) < 0.1),
        `${name} is down`,
      );
  }
});
test('ducks do not leave their ducklings behind', () => {
  for (let seed = 1; seed < 9; seed++) {
    const { w, go, near, put } = setup(['duck'], seed);
    const h = w.herds[0];
    const young = h.all.filter(a => a.look === YOUNG);
    if (!young.length) continue;
    near(h.all[0], 5);
    go(1);
    put(300, 270);
    go(22);
    for (const a of h.all) assert.ok(young.some(y => Math.hypot(y.at.x - a.at.x, y.at.z - a.at.z) < 25));
    return;
  }
  assert.fail('no ducklings in eight matches');
});
test('paint stays on a coat in the colour of whoever fired it, and off the animal goes', () => {
  const { w, go, p } = setup(['deer'], 3);
  const a = w.all[0];
  go(1);
  const at = fire(w, a);
  w.hit(p, at);
  assert.equal(w.coat[a.i].length, 1);
  assert.equal(w.coat[a.i][0] & 31, p.team);
  const x = a.at.x;
  const z = a.at.z;
  go(3);
  assert.ok(Math.hypot(a.at.x - x, a.at.z - z) > 8);
  go(60);
  assert.equal(w.coat[a.i].length, 1, 'it is still there later');
  for (let i = 0; i < 60; i++) w.hit(p, at);
  assert.ok(w.coat[a.i].length <= 7);
});
test('a bison crowded for a moment paws the ground, then charges and throws them, and puts nobody out', () => {
  const { w, go, near, p } = setup(['bison'], 2);
  const a = w.all.find(a => a.look !== YOUNG)!;
  go(1);
  near(a, 3.5);
  let warned = 0;
  let thrown = 0;
  let charged = 0;
  for (let i = 0; i < 12 / TICK && !thrown; i++) {
    go(TICK);
    if (w.all.some(b => b.act[0] === WARN)) warned++;
    if (w.all.some(b => b.act[0] === CHARGE)) charged++;
    if (p.body.vy > 4) thrown = i;
  }
  assert.ok(warned * TICK > 1, `seen coming for ${warned * TICK} s`);
  assert.ok(charged && thrown, 'and then met');
  assert.ok(Math.hypot(p.body.vx, p.body.vz) > 8 && !p.body.ground && p.alive);
});
test('stepping out of the way of a charge is enough', () => {
  const { w, go, near, p, put } = setup(['bison'], 2);
  const a = w.all.find(a => a.look !== YOUNG)!;
  go(1);
  near(a, 3.5);
  for (let i = 0; i < 6 / TICK && !w.all.some(b => b.act[0] === CHARGE); i++) go(TICK);
  const c = w.all.find(b => b.act[0] === CHARGE)!;
  assert.ok(c);
  const x = p.body.x - c.at.dz * 3.4;
  const z = p.body.z + c.at.dx * 3.4;
  put(x, z);
  let thrown = false;
  go(1.4, () => {
    if (p.body.vy > 1) thrown = true;
  });
  assert.ok(!thrown);
});
test('a robot in the way of a charge steps aside, and does nothing about animals that are not coming at it', () => {
  const { host, p, near, go, w: calm, state } = setup(['bison'], 2);
  const part = finish(wildlife(host, ['bison']));
  const w = part.herds;
  const a = w.all.find(a => a.look !== YOUNG)!;
  void go;
  void calm;
  void near;
  const tick = () => {
    state.ticks++;
    part.tick!();
  };
  tick();
  assert.equal(part.steps!(p), null);
  Object.assign(p.body, { x: a.at.x + 3.4, z: a.at.z, y: a.at.y });
  let steps = null;
  for (let i = 0; i < 9 / TICK && !steps; i++) {
    tick();
    steps = part.steps!(p);
  }
  assert.ok(steps && (steps[0].k.fwd || steps[0].k.side));
});
test('marmots and crabs go to ground, where nothing can hit them, and come out again', () => {
  for (const name of ['marmot', 'crab'] as const) {
    // One with somebody between it and its burrow runs for it instead, so it is tried in a few matches.
    let hid = 0;
    for (let seed = 1; seed < 9; seed++) {
      const { w, go, beside, put } = setup([name], seed);
      if (!beside(w.all[0], 4)) continue;
      go(5.5);
      const b = w.all.find(b => b.under);
      if (!b) continue;
      hid++;
      for (const o of w.all) {
        if (o !== b) o.at.x = 999;
      }
      assert.equal(w.blocks(b.at.x - 5, b.at.y + 0.2, b.at.z, 10, 0, 0), null);
      put(300, 270);
      go(20);
      assert.ok(
        w.all.some(b => !b.under),
        name,
      );
    }
    assert.ok(hid >= 3, `${name} hid ${hid} times`);
  }
});
test('goats spring from ledge to ledge and are always on one', () => {
  const { w, go, near } = setup(['goat'], 3);
  const a = w.all[0];
  go(2);
  near(a, 5);
  go(0.6);
  assert.ok(acts(w).has(LEAP) || acts(w).has(WARN));
  go(30, () => {
    for (const b of w.all) {
      if (!b.at.off) assert.ok(Math.abs(b.at.y - floorAt(L, b.at.x, b.at.z)) < 0.05);
    }
  });
});
test('an armadillo rolls up, and rolls away when it is hit', () => {
  const { w, go, near, p } = setup(['armadillo'], 3);
  const a = w.all[0];
  near(a, 4);
  go(1);
  assert.equal(a.act[0], BALL);
  w.hit(p, fire(w, a));
  go(0.2);
  assert.equal(a.act[0], BOLT);
});
test('bats pour out of their cave and all come back to the roof', () => {
  const { w, go, p, put } = setup(['bat'], 3);
  const h = w.herds[0];
  const a = h.all[0];
  const from = h.all.map(b => ({ ...b.at }));
  Object.assign(p.body, { x: a.at.x + 2, z: a.at.z, y: floorAt(L, a.at.x, a.at.z) });
  go(0.6);
  assert.ok(h.all.every(b => b.act[0] === SWARM));
  let out = 0;
  go(9, () => {
    out = Math.max(out, ...h.all.map((b, i) => Math.hypot(b.at.x - from[i].x, b.at.z - from[i].z)));
  });
  assert.ok(out > 5, `only ${out} m from their perches`);
  put(300, 270);
  go(20);
  h.all.forEach((b, i) => assert.ok(Math.hypot(b.at.x - from[i].x, b.at.y - from[i].y, b.at.z - from[i].z) < 0.2));
});
test('condors come to circle over where somebody went out, and go home after a while', () => {
  const { w, go } = setup(['condor'], 3);
  const a = w.all[0];
  const x = 40;
  const z = 60;
  const far = () => Math.hypot(a.at.x - x, a.at.z - z);
  assert.equal(a.act[0], SOAR);
  w.fallen(x, z);
  go(20);
  assert.ok(far() < 25, `${far()} m off`);
  go(60);
  assert.ok(far() > 40);
});
test('a raccoon makes off with what is lying about, and drops it when it is splatted', () => {
  let stole = 0;
  let dropped = 0;
  let hoarded = 0;
  for (let seed = 1; seed < 9; seed++) {
    const { w, go, laid, state, p } = setup(['raccoon'], seed);
    const a = w.all[0];
    const h = a.h;
    state.ticks = 800;
    const spot = [6, -6, 9, -9, 12]
      .map(d => ({ x: a.at.x + d, z: a.at.z + d / 2 }))
      .find(
        q =>
          can(L, a.k.needs, cellAt(L, q.x, q.z)) &&
          route(L, a.k.needs, a.at.x, a.at.z, q.x, q.z) &&
          Math.hypot(q.x - h.den!.x, q.z - h.den!.z) > 5,
      );
    if (!spot) continue;
    laid.push({ kind: 'smock', n: 0, p: [spot.x, floorAt(L, spot.x, spot.z), spot.z] });
    for (let i = 0; i < 60 / TICK && !a.load; i++) go(TICK);
    if (!a.load) continue;
    stole++;
    assert.equal(laid.length, 0);
    if (seed % 2) {
      w.hit(p, fire(w, a));
      assert.equal(a.load, null);
      assert.equal(laid.length, 1);
      dropped++;
    } else {
      go(30);
      assert.equal(laid.length, 1);
      assert.ok(Math.hypot(laid[0].p[0] - h.den!.x, laid[0].p[2] - h.den!.z) < 4, 'on its heap');
      hoarded++;
    }
  }
  assert.ok(stole >= 3 && dropped && hoarded, `${stole} stole, ${dropped} dropped, ${hoarded} hoarded`);
});
test('they know the great wave is coming before it is here, and go uphill until it is over', () => {
  let low = 0;
  let up = 0;
  for (const seed of [1, 2, 3, 4]) {
    const { w, host, go } = setup(['deer', 'fox', 'rabbit', 'raccoon', 'goose'], seed);
    const high = (h: Herd) => floorAt(L, h.x, h.z);
    go(2);
    const was = w.herds.map(h => ({ h, y: high(h), home: h.home }));
    Object.assign(host, { world: { ...W, surge: () => undefined } });
    go(30);
    for (const { h, y } of was) {
      if (y < 9) {
        low++;
        if (high(h) >= 9 || high(h) > y + 1) up++;
      }
    }
    Object.assign(host, { world: W });
    go(1);
    for (const { h, home } of was) assert.equal(h.home, home);
  }
  assert.ok(low > 3 && up / low > 0.6, `${up} of ${low}`);
});
test('a shot sends birds up from much further off than walking does', () => {
  const { w, go } = setup(['crow'], 2);
  const a = w.all[0];
  go(1);
  w.shot(a.at.x + 90, a.at.z);
  go(0.3);
  assert.ok(!acts(w).has(FLY));
  w.shot(a.at.x + 28, a.at.z);
  go(0.3);
  assert.ok(acts(w).has(FLY));
});
test('nothing waits about for a twister or an avalanche, and whoever stands where snow has come down stands on it', () => {
  for (const name of ['deer', 'rabbit', 'goose', 'crow'] as const) {
    const { w, host, go } = setup([name], 2);
    const h = w.herds[0];
    go(2);
    const were = h.all.map(a => ({ ...a.at }));
    dread(host.world, { x: h.x + 8, z: h.z, r: 40 });
    go(3);
    dread(host.world, null);
    assert.ok(
      h.all.filter((a, i) => a.under || Math.hypot(a.at.x - were[i].x, a.at.y - were[i].y, a.at.z - were[i].z) > 3)
        .length >
        h.all.length / 2,
      name,
    );
  }
  const { w, host, go } = setup(['cow'], 2);
  const a = w.all[0];
  go(1);
  const { y } = a.at;
  Object.assign(host, { world: { ...W, high: W.terrain.h.map(h => h + 1) } });
  go(0.2);
  assert.ok(Math.abs(a.at.y - y - 1) < 0.3, `${a.at.y - y} m up`);
});
