import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import type { World } from '../../engine/world.ts';
import { testYard } from './maps/test-yard.ts';

const make = (f: (k: Kit) => void): World => {
  const k = new Kit({ name: 't', w: 20, d: 20 });
  k.zone(0, 0, 0, 2, 2);
  f(k);
  return k.done();
};
const E = -Math.PI / 2; // looking east
const run = (w: World, b: P.Body, n: number, k: Partial<K.Control> = {}, each?: () => void) => {
  const c = K.tidy({ ...K.IDLE, ...k });
  for (let i = 0; i < n; i++) {
    P.step(w, b, c);
    each?.();
  }
  return b;
};
const close = (a: number, b: number, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

test('runs at 6 m/s, crouches at 2, and no faster diagonally', () => {
  const w = make(() => {});
  const b = P.newBody(-9, 0, 0);
  run(w, b, 30, { fwd: 1, yaw: E });
  close(b.vx, 6, 0.01);
  close(b.z, 0);
  run(w, b, 30, { fwd: 1, side: 1, yaw: E });
  close(Math.hypot(b.vx, b.vz), 6, 0.01);
  assert.ok(b.vz > 4);
  run(w, b, 30, { fwd: 1, yaw: Math.PI / 2, b: K.CROUCH });
  close(b.vx, -2, 0.01);
  assert.ok(b.crouch);
});

test('a jump clears 1.15 m but not much more, and steps are climbed without one', () => {
  for (const [h, jump, over] of [
    [1.15, true, true],
    [1.25, true, false],
    [0.55, false, true],
    [0.6, false, false],
  ] as const) {
    const w = make(k => k.box(4, h, 4, '#fff', 5, 0, 0));
    const b = P.newBody(0, 0, 0);
    run(w, b, 12, { fwd: 1, yaw: E });
    run(w, b, 5, { fwd: 1, yaw: E, b: jump ? K.JUMP : 0 });
    run(w, b, 75, { fwd: 1, yaw: E }, () => {
      if (b.x > 4 && !over) assert.fail(`got onto ${h}`);
    });
    if (over) assert.ok(b.x > 3.5, `stopped at ${b.x} by ${h}`);
  }
});

test('stairs go up and down without leaving the floor', () => {
  const w = make(k => {
    k.stairs(0, 0, 0, 2, 6, 'e');
    k.box(4, 3, 4, '#fff', 5.3, 0, 0);
  });
  const b = P.newBody(-3, 0, 0);
  run(w, b, 5);
  run(w, b, 75, { fwd: 1, yaw: E }, () => assert.ok(b.ground));
  close(b.y, 3);
  run(w, b, 75, { fwd: 1, yaw: -E }, () => assert.ok(b.ground));
  close(b.y, 0);
});

test('a runner keeps moving under a roof edge only if the step down gives enough headroom', () => {
  for (const ceiling of [2.2, 1.7]) {
    const w = make(k => {
      k.box(3, 0.5, 2, '#fff', 1.8, 0, 0);
      k.box(3, 0.3, 2, '#fff', -1.8, ceiling, 0);
    });
    // Halfway through the stride the heels leave the step and the head reaches the roof.
    const b = { ...P.newBody(0.05, 0.5, 0), ground: true, vx: -G.RUN };
    run(w, b, 1, { side: -1 });
    assert.ok(b.ground && P.fits(w, b.x, b.y, b.z));
    close(b.y, 0);
    close(b.x, ceiling > G.TALL ? -0.05 : 0);
    close(b.vx, ceiling > G.TALL ? -G.RUN : 0);
  }
});

test('nobody stands up under something low', () => {
  const w = make(k => k.box(4, 1, 4, '#fff', 4, 1.3, 0));
  const b = P.newBody(0, 0, 0);
  run(w, b, 60, { fwd: 1, yaw: E });
  close(b.x, 1.7);
  run(w, b, 60, { fwd: 1, yaw: E, b: K.CROUCH });
  assert.ok(b.x > 3);
  run(w, b, 10);
  assert.ok(b.crouch && b.ground);
  run(w, b, 90, { fwd: 1, yaw: E });
  assert.ok(!b.crouch && b.x > 6);
});

test('walls, trench walls and the edge of the world hold', () => {
  const w = make(k => k.dig(-2, -5, 2, 5, -3));
  const b = P.newBody(0, -3, 0);
  run(w, b, 120, { fwd: 1, yaw: E });
  close(b.x, 1.7);
  assert.ok(b.y < 0);
  run(w, b, 90, { fwd: 1, yaw: E, b: K.JUMP });
  assert.ok(b.x > 2 && b.y >= 0);
  const c = P.newBody(5, 0, 5);
  run(w, c, 300, { fwd: 1, yaw: E, b: K.JUMP });
  close(c.x, 10 - G.EDGE);
});

test('holding forward and jump climbs a wall at any pitch', () => {
  const w = make(k => k.box(4, 5, 4, '#fff', 0, 0, 0));
  for (const pitch of [-0.6, 0, 0.6]) {
    for (const yaw of [0, E, -E, Math.PI]) {
      const b = P.newBody(4 * Math.sin(yaw), 0, 4 * Math.cos(yaw));
      const k = { yaw, fwd: 1, pitch, b: K.JUMP };
      run(w, b, 50, k);
      assert.ok(b.climb && b.y > G.JUMP_UP);
      for (let i = 0; i < 100 && b.y < 5; i++) run(w, b, 1, k);
      run(w, b, 12, k);
      run(w, b, 35);
      assert.ok(b.ground && !b.climb);
      close(b.y, 5);
    }
  }
});

test('wall climbing needs contact, stops on release and respects ceilings', () => {
  const w = make(k => {
    k.box(4, 8, 4, '#fff', 4, 0, 0);
    k.box(4, 1, 4, '#fff', 0, 5, 0);
  });
  const k = { yaw: E, fwd: 1, pitch: 0.6, b: K.JUMP };
  const b = run(w, P.newBody(0, 0, 0), 100, k);
  close(b.y, 5 - G.TALL);
  assert.ok(b.climb);
  run(w, b, 50, { ...k, b: 0 });
  assert.ok(b.ground && !b.climb);
  close(b.y, 0);
  const edge = P.newBody(8, 0, 0);
  run(w, edge, 100, k, () => assert.ok(!edge.climb));
});

test('sheer walls can only be jumped at, but ladders still climb', () => {
  const w = {
    ...make(k => {
      k.box(4, 5, 4, '#fff', 4, 0, 0);
      k.box(4, 4, 4, '#fff', -6, 0, 0);
      k.ladder(-4, 0, 0, 4, 'e');
    }),
    sheer: true as const,
  };
  const b = P.newBody(0, 0, 0);
  let top = 0;
  run(w, b, 200, { yaw: E, fwd: 1, b: K.JUMP }, () => {
    assert.ok(!b.climb);
    top = Math.max(top, b.y);
  });
  assert.ok(top > 0.5 && top < 2, `${top}`);
  const l = run(w, P.newBody(-3, 0, 0), 60, { fwd: 1, yaw: -E });
  assert.ok(l.climb && l.y > 1);
});

test('catching the edge of a ladder at an angle carries you onto the platform', () => {
  const w = make(k => {
    k.box(4, 4, 4, '#fff', 4, 0, 0);
    k.ladder(2, 0, 0, 4, 'w');
  });
  const b = P.newBody(1.5, 0, 0.7);
  run(w, b, 90, { fwd: 1, side: 0.5, yaw: E });
  assert.ok(b.ground && b.x > 2);
  close(b.y, 4);
});

test('a ladder is climbed by walking at it, held on to, and climbed down', () => {
  const w = make(k => {
    k.box(4, 4, 4, '#fff', 4, 0, 0);
    k.ladder(2, 0, 0, 4, 'w');
  });
  const b = P.newBody(0, 0, 0);
  run(w, b, 50, { fwd: 1, yaw: E });
  assert.ok(b.climb && b.y > 1 && b.y < 3);
  const y = b.y;
  run(w, b, 30);
  close(b.y, y);
  run(w, b, 10, { b: K.CROUCH });
  assert.ok(b.y < y - 0.4);
  for (let i = 0; i < 120 && b.x < 2.5; i++) run(w, b, 1, { fwd: 1, yaw: E });
  assert.ok(b.x > 2.3);
  close(b.y, 4);
  run(w, b, 5, { fwd: 0 });
  run(w, b, 70, { fwd: -1, yaw: E });
  assert.ok(b.y < 4);
});

test('the Pistol runs faster, and moving loosens its aim less', () => {
  const w = make(() => {});
  const b = P.newBody(-9, 0, 0);
  const c = K.tidy({ ...K.IDLE, fwd: 1, yaw: E });
  for (let i = 0; i < 30; i++) P.step(w, b, c, G.PISTOL);
  close(b.vx, G.RUN * G.GUNS[G.PISTOL].pace, 0.01);
  assert.ok(b.vx > G.RUN);
  const L = G.LOOSE;
  const at = (o: Partial<P.Body>, gun: G.Gun) => P.looseOf({ ...P.newBody(0, 0, 0), ground: true, ...o }, gun, false);
  assert.equal(at({}, G.PISTOL), L.still);
  for (const o of [{ vx: 6 }, { ground: false }])
    assert.ok(at(o, G.PISTOL) / at({}, G.PISTOL) < at(o, G.RIFLE) / at({}, G.RIFLE));
  assert.ok(G.reachOf(G.PISTOL) < G.reachOf(G.RIFLE) / 2);
});
test('the Machine Gun walks slower, fires faster', () => {
  const w = make(() => {});
  const b = P.newBody(-9, 0, 0);
  const c = K.tidy({ ...K.IDLE, fwd: 1, yaw: E });
  for (let i = 0; i < 30; i++) P.step(w, b, c, G.MACHINE);
  close(b.vx, G.RUN * G.GUNS[G.MACHINE].pace, 0.01);
  assert.ok(b.vx < G.RUN * 0.7);
  const stood = { ...P.newBody(0, 0, 0), ground: true };
  const burst = (gun: G.Gun, n: number) => {
    const m = P.newWeapon(gun);
    const k = { ...K.IDLE, b: K.FIRE | K.holding(gun) };
    let shots = 0;
    for (let i = 0; i < n; i++) {
      if (P.trigger(m, k, stood)) shots++;
    }
    return { m, shots };
  };
  const mg = burst(G.MACHINE, 60);
  const st = burst(G.RIFLE, 60);
  assert.ok(mg.shots >= st.shots * 2, `${mg.shots} against ${st.shots}`);
  assert.ok(G.GUNS[G.MACHINE].hopper >= 2 * G.HOPPER);
  for (const g of [G.RIFLE, G.SNIPER, G.PISTOL, G.MACHINE] as const)
    assert.equal(K.gunOf(K.gunBits(g) | K.ALIVE | K.GUN_GLARE | K.GLARE), g);
});

test('water slows, and going off things falls', () => {
  const w = make(k => {
    k.dig(-10, -10, 10, 10, -1);
    k.water(-10, -10, 10, 10, -0.6);
    k.box(2, 3, 2, '#fff', -8, -1, 0);
  });
  const b = P.newBody(-8, 2, 0);
  run(w, b, 90, { fwd: 1, yaw: E });
  close(b.y, -1);
  assert.ok(b.wade);
  close(b.vx, G.RUN * G.WADE, 0.01);
});

test('a body inside something is put somewhere clear', () => {
  const w = make(k => k.box(4, 4, 4, '#fff', 0, 0, 0));
  const b = P.newBody(0.5, 1, 0);
  run(w, b, 2);
  assert.ok(P.fits(w, b.x, b.y, b.z));
  assert.ok(Math.hypot(b.x, b.z) < 6);
});

test('replaying from a JSON copy gives exactly the same, and is cheap', () => {
  const w = testYard();
  const at = w.spawns[0];
  const a = P.newBody(at.x, at.y, at.z);
  let seed = 3;
  let k: K.Control = K.IDLE;
  let b: P.Body | null = null;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = performance.now();
  for (let i = 0; i < 20000; i++) {
    if (i % 20 === 0)
      k = K.tidy({ b: Math.floor(rnd() * 4), side: rnd() * 2 - 1, fwd: 1, yaw: rnd() * 6.28, pitch: rnd() - 0.5 });
    if (i % 1000 === 0) b = JSON.parse(JSON.stringify(a));
    P.step(w, a, k);
    P.step(w, b!, k);
    assert.deepEqual({ ...b }, { ...a });
    assert.ok(P.fits(w, a.x, a.y, a.z, P.heightOf(a)), `inside something at ${a.x}, ${a.y}, ${a.z}`);
  }
  assert.ok(performance.now() - t < 4000);
});

test('controls survive packing, and nonsense is refused', () => {
  const k = K.tidy({ b: K.FIRE | K.JUMP, side: 0.123, fwd: -5, yaw: 9.87654, pitch: 8 });
  assert.deepEqual(K.unpack(JSON.parse(JSON.stringify(K.pack(7, k)))), { seq: 7, k });
  for (const bad of [
    null,
    [],
    [1, 2, 3, 4, 5],
    [0, 0, 0, 0, 0, 0],
    [1, K.BUTTONS + 1, 0, 0, 0, 0],
    [1, 0, 101, 0, 0, 0],
    [1, 0, 0, 0, NaN, 0],
    [1, 0, 0, 0, 0, '0'],
  ])
    assert.equal(K.unpack(bad), null);
});

const stood: P.Body = { ...P.newBody(0, 0, 0), ground: true };
const steady = P.newWeapon();
test('the rifle fires 6 a second, empties after 30 and reloads by itself', () => {
  const m = P.newWeapon();
  const k = { ...K.IDLE, b: K.FIRE };
  const at: number[] = [];
  for (let i = 0; i < 440; i++) {
    if (P.trigger(m, k, stood)) at.push(i);
  }
  assert.equal(at[1] - at[0], 10);
  assert.equal(at[30] - at[29], G.RELOAD_TICKS);
  const n = P.newWeapon();
  P.trigger(n, k, stood);
  for (let i = 0; i < G.RELOAD_TICKS + 1; i++) P.trigger(n, { ...k, b: K.RELOAD }, stood);
  assert.equal(n.ammo, G.HOPPER);
});

test('balls drop, hit walls and players swept, and run out', () => {
  const w = make(k => k.box(0.1, 4, 8, '#fff', 8, 0, 0));
  const k = K.tidy({ ...K.IDLE, yaw: E });
  const me = P.newBody(-8, 0, 0);
  const ball = P.fire(me, steady, k, 1, 5);
  assert.deepEqual(P.fire(me, steady, k, 1, 5), ball);
  let n = 0;
  let hit: ReturnType<typeof P.stepBall> = null;
  while (!hit) {
    hit = P.stepBall(w, ball);
    n++;
  }
  assert.ok(hit !== 'gone' && hit.on === null && hit.nx === -1 && hit.y < 1.65);
  close(n, (16 / G.GUNS[G.RIFLE].speed) * 60, 1.5);
  const b = P.fire(me, steady, k, 1, 5);
  let who: ReturnType<typeof P.stepBall> = null;
  while (!who) who = P.stepBall(w, b, [{ id: 4, x: 2, y: 0, z: 0, crouch: false }]);
  assert.ok(who !== 'gone' && who.on === 4 && who.x < 2);
  const c = P.fire(me, steady, k, 1, 5);
  let over: ReturnType<typeof P.stepBall> = null;
  while (!over) over = P.stepBall(w, c, [{ id: 4, x: 2, y: 0, z: 0, crouch: true }]);
  assert.ok(over !== 'gone' && over.on === null); // over a crouched head
  const up = P.fire(me, steady, K.tidy({ ...k, pitch: 1.5 }), 1, 5);
  let last: ReturnType<typeof P.stepBall> = null;
  let ticks = 0;
  while (!last) {
    last = P.stepBall(w, up);
    ticks++;
  }
  assert.equal(last, 'gone');
  assert.equal(ticks, G.BALL_TICKS);
});

test('how they stand decides how far paint strays, and it settles in about 0.3 seconds', () => {
  const L = G.LOOSE;
  const loose = (b: Partial<P.Body>, zoom = false, gun: G.Gun = G.RIFLE) => P.looseOf({ ...stood, ...b }, gun, zoom);
  const run = { vx: 6 };
  const creep = { vx: 2, crouch: true };
  assert.deepEqual(
    [{ crouch: true }, {}, creep, run, { ground: false }, { climb: true }].map(b => loose(b)),
    [L.still, L.still, L.move, L.move, L.air, L.air],
  );
  assert.ok(loose({}, true) < loose({}));
  assert.equal(loose({ ground: false }, true), L.air);
  assert.deepEqual(
    [loose({}, true, G.SNIPER), loose({}, false, G.SNIPER), loose(run, false, G.SNIPER)],
    [0, L.still, L.move],
  );
  const m = P.newWeapon();
  P.trigger(m, K.IDLE, { ...stood, ...run });
  assert.equal(m.loose, L.move);
  P.trigger(m, K.IDLE, stood);
  assert.ok(m.loose > L.move - (L.move - L.still) * 0.2);
  for (let i = 0; i < 18; i++) P.trigger(m, K.IDLE, stood);
  assert.ok(m.loose < L.still * 1.1);
  const s = P.newWeapon(G.SNIPER);
  const zoom = { ...K.IDLE, b: K.ZOOM | K.holding(G.SNIPER) };
  for (let i = 0; i < 30; i++) P.trigger(s, zoom, stood);
  assert.equal(P.spreadOf(s), 0);
  P.trigger(s, K.IDLE, stood);
  assert.equal(P.spreadOf(s), L.still);
  s.reload = 9;
  P.trigger(s, zoom, stood);
  assert.equal(s.loose, L.still);
});
test('in Capture the Flag a gun put down leaves them twice as fast and unable to fire, until they pick it up by it', () => {
  const w = make(() => {});
  const b = P.newBody(-9, 0, 0);
  const m = P.newWeapon(G.PISTOL);
  const go = (k: Partial<K.Control>, n = 1, drops = true) => {
    let shots = 0;
    for (let i = 0; i < n; i++)
      shots += +P.stepAndTrigger(
        w,
        b,
        m,
        K.tidy({ ...K.IDLE, b: K.holding(G.PISTOL), ...k, ...(k.b ? { b: k.b | K.holding(G.PISTOL) } : {}) }),
        false,
        undefined,
        drops,
      );
    return shots;
  };
  go({}, 10);
  go({ b: K.DROP }, 1, false);
  assert.equal(m.down, undefined, 'only where guns may be put down');
  go({ b: K.DROP });
  assert.ok(m.down);
  close(m.down![1], 0);
  go({ fwd: 1, yaw: E }, 30);
  close(b.vx, G.RUN * G.BARE_PACE, 0.01);
  assert.equal(go({ b: K.FIRE }, 30), 0);
  go({ b: K.DROP });
  assert.ok(m.down, 'too far away to pick it up');
  go({ fwd: 1, yaw: -E }, 60);
  while (!P.reaches(b, m)) go({ fwd: 0.3, yaw: b.x > m.down![0] ? -E : E });
  go({ b: K.DROP });
  assert.equal(m.down, undefined);
  go({ fwd: 1, yaw: E }, 30);
  close(b.vx, G.RUN * G.GUNS[G.PISTOL].pace, 0.01);
  assert.ok(go({ b: K.FIRE }, 30) > 0);
});

test('with a flag, someone without their gun runs at normal speed, and someone with one runs as that gun has them', () => {
  const w = make(() => {});
  const speed = (gun: G.Gun, bare: boolean, laden: boolean) => {
    const b = P.newBody(-9, 0, 0);
    const m = { ...P.newWeapon(gun), ...(bare && { down: [-9, 0, 0] as [number, number, number] }) };
    if (laden) m.laden = true;
    const k = K.tidy({ ...K.IDLE, b: K.holding(gun), fwd: 1, yaw: E });
    for (let i = 0; i < 30; i++) P.stepAndTrigger(w, b, m, k, false, undefined, true);
    return b.vx;
  };
  for (const gun of [G.RIFLE, G.SNIPER, G.PISTOL, G.MACHINE] as const) {
    close(speed(gun, true, false), G.RUN * G.BARE_PACE, 0.01);
    close(speed(gun, true, true), G.RUN, 0.01);
    assert.equal(speed(gun, false, true), speed(gun, false, false));
  }
});
