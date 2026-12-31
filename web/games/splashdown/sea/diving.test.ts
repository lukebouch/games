import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import { SOLO, defaults, type Settings } from '../rules.ts';
import { CROUCH, IDLE, pack, tidy, type Control } from '../fight/messages.ts';
import { COUNTDOWN, EYE_LOW, PISTOL, RIFLE, SNIPER } from '../fight/numbers.ts';
import { fits, shot, stepBall } from '../fight/guns.ts';
import { guideOf } from '../../../engine/nav.ts';
import { plain } from '../robots/sight.ts';
import { cast, groundAt, HIDDEN } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper } from '../jumper.ts';
import { ashoreOf, covered, stranded, towards } from './ashore.ts';
import { BREATH, LAST } from './swim.ts';

const SEA = -0.6;
const BAY = { x: 175, z: 10 };
/** A match under way, with nobody left in the plane. */
function setup(settings: Partial<Settings> = {}, people = 1) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const ctx = {
    settings: { ...defaults(), ...settings },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  let r = 77;
  const m = new Splashdown(
    ctx,
    () => ((r = (Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0) >>> 0) / 2 ** 32,
    undefined,
    undefined,
    0,
  );
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [pack(n, tidy({ ...IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, k: Partial<Control> = {}) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      for (const p of all) press(p.id, k);
      m.tick();
    }
  };
  go(COUNTDOWN + 0.1);
  for (const [i, p] of m.players.entries()) put(p, 8 + i * 1.5, 40, -21);
  return { m, go, me: m.find(1)!, you: m.find(2)! };
}
const body = (p: Player) => p.body as Jumper;
function put(p: Player, x: number, y: number, z: number, more: Partial<Jumper> = {}) {
  const b = body(p);
  delete b.aboard;
  delete b.air;
  delete b.swim;
  delete b.breath;
  Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: false, crouch: false }, more);
  p.shield = 0;
}
const UNDER = { swim: { under: true, t: 0 }, crouch: true } as const;

test('everyone is told who is swimming and who is under', () => {
  const { m, go, me } = setup({ fill: 0 });
  assert.deepEqual(m.view().swimmers, []);
  put(me, BAY.x, SEA - 1.3, BAY.z);
  go(1);
  assert.deepEqual(m.view().swimmers, [1, 0]);
  go(2, { fwd: 1, pitch: -1.2 });
  assert.deepEqual(m.view().swimmers, [1, 1]);
  assert.ok(body(me).y < SEA - 4);
});
test('whoever has no way up drowns, and is out for good, and nobody else does', () => {
  const { go, me, you } = setup({ fill: 0, party: SOLO }, 2);
  put(me, BAY.x, -8, BAY.z, { ...UNDER, breath: 60 - LAST });
  put(you, BAY.x + 5, -8, BAY.z, { ...UNDER, breath: 60 });
  // As if there were a roof over them for the last of it.
  go(0.5);
  assert.ok(me.alive);
  body(me).breath = -LAST;
  go(TICK);
  assert.ok(!me.alive);
  assert.equal(me.fate, 'sea');
  assert.ok(you.alive && (body(you).breath ?? BREATH) > 0);
});
test('what a swimmer had sinks to the bed under them, where another can dive for it', () => {
  const { m, go, me, you } = setup({ fill: 0, party: SOLO }, 3);
  put(me, BAY.x, -4, BAY.z, UNDER);
  body(me).fins = true;
  put(you, BAY.x + 20, SEA - 1.3, BAY.z);
  go(0.2);
  body(me).breath = -LAST;
  go(TICK);
  const f = m.view().dropped.find(f => f.kind === 'fins')!;
  assert.ok(f);
  assert.ok(Math.abs(f.p[1] - cast(m.world, f.p[0], -2, f.p[2], 0, -1, 0, 40)!.y) < 0.02, `lies at ${f.p[1]}`);
  put(you, f.p[0], f.p[1] + 0.5, f.p[2], UNDER);
  go(0.4, { b: CROUCH });
  assert.ok(body(you).fins);
});
test('paint reaches about 15 m through the water from any gun, sinks, and is gone', () => {
  const { m } = setup({ fill: 0 });
  for (const gun of [PISTOL, RIFLE, SNIPER] as const) {
    for (const pitch of [0, 0.3]) {
      const b = shot(BAY.x - 20, -5, BAY.z, -Math.PI / 2, pitch, 1, 1, gun);
      let n = 0;
      while (!stepBall(m.world, b) && n < 2000) n++;
      const far = Math.hypot(b.x - BAY.x + 20, b.y + 5);
      assert.ok(far > 9 && far < 21, `gun ${gun}: ${far.toFixed(1)} m`);
      assert.ok(n * TICK < 3.5, `${n} ticks`);
    }
  }
  const b = shot(BAY.x, 8, BAY.z, 0, -1.2, 1, 1, RIFLE);
  let n = 0;
  while (!stepBall(m.world, b) && n < 2000) n++;
  assert.ok(b.y < -4 && b.y > -13.1, `from above, down to ${b.y}`);
});
test('someone well under is hidden from anyone above, and seen by whoever is down there and near', () => {
  const { m, me, you } = setup({ fill: 0, party: SOLO }, 2);
  const sees = () => plain(m, me, you);
  put(me, BAY.x, SEA - 1.3, BAY.z);
  put(you, BAY.x + 6, SEA - 1.3, BAY.z);
  assert.ok(sees());
  put(you, BAY.x + 6, SEA - HIDDEN - EYE_LOW - 0.5, BAY.z, UNDER);
  assert.ok(!sees());
  put(me, BAY.x, -7, BAY.z, UNDER);
  assert.ok(sees());
  put(you, BAY.x + 34, -7, BAY.z, UNDER);
  assert.ok(!sees(), 'too far to see down there');
});
test(
  'robots that end up in deep water make for the nearest way out at once, from anywhere, and carry on',
  { timeout: 120_000 },
  () => {
    const { m, go } = setup({ fill: 3 });
    const w = m.world;
    while (!guideOf(w, 50));
    const t = performance.now();
    const a = ashoreOf(w, guideOf(w, 1)!);
    assert.ok(performance.now() - t < 1500, `${performance.now() - t} ms`);
    const bots = m.players.filter(p => isRobot(p.id));
    let r = 5;
    const rnd = () => ((r = (Math.imul(r ^ (r >>> 13), 0x5bd1e995) + 12345) | 0) >>> 0) / 2 ** 32;
    for (const [i, p] of bots.entries()) {
      let x = 0;
      let z = 0;
      let near;
      do {
        x = (rnd() - 0.5) * (w.w - 30);
        z = (rnd() - 0.5) * (w.d - 30);
        near = groundAt(w, x, z) < -3 ? towards(w, a, x, z) : null;
      } while (!near || !fits(w, x, -2, z));
      put(p, x, i % 2 ? 12 : -4, z, i % 2 ? {} : UNDER);
      (p as { shield: number }).shield = 1e6;
    }
    const from = bots.map(p => ({ x: p.body.x, z: p.body.z }));
    const out = new Map<number, number>();
    for (let s = 0; s < 80 && out.size < bots.length; s++) {
      go(1);
      for (const p of bots) {
        if (!out.has(p.id) && (!p.alive || p.body.ground)) out.set(p.id, s);
      }
    }
    const left = bots.map((p, i) => ({ p, i })).filter(({ p }) => !out.has(p.id));
    assert.deepEqual(
      left.map(({ p, i }) => [from[i], p.body.x, p.body.y, p.body.z]),
      [],
    );
    assert.ok(bots.every(p => p.alive || p.fate !== 'sea'));
  },
);
test('robots standing in shallows below a bank too high to walk up climb out onto it', { timeout: 120_000 }, () => {
  const { m, go } = setup({ fill: 3 });
  const w = m.world;
  while (!guideOf(w, 50));
  const { nav, good } = guideOf(w, 0)!;
  const low: number[] = [];
  const bots = m.players.filter(p => isRobot(p.id));
  const out = new Set<number>();
  for (let i = 0; i < nav.x.length; i++) {
    if (nav.wet[i] && !good[i] && !nav.low[i] && nav.y[i] < SEA - 0.5) low.push(i);
  }
  const from = bots.map((p, k) => {
    const i = low[Math.floor(((k + 0.5) / bots.length) * low.length)];
    put(p, nav.x[i], nav.y[i], nav.z[i], { ground: true });
    (p as { shield: number }).shield = 1e6;
    return [nav.x[i], nav.z[i]];
  });
  for (let s = 0; s < 60 && out.size < bots.length; s++) {
    go(1);
    for (const p of bots) {
      if (!p.alive || (p.body.ground && p.body.y > SEA)) out.add(p.id);
    }
  }
  assert.deepEqual(
    from.filter((_, i) => !out.has(bots[i].id)),
    [],
  );
  assert.ok(bots.every(p => p.alive || p.fate !== 'sea'));
});
test('robots at the very edge of such shallows, with their middle out over deeper water, still know to swim for it', () => {
  const { m } = setup({ fill: 1 });
  const w = m.world;
  while (!guideOf(w, 50));
  const guide = guideOf(w, 0)!;
  const { nav } = guide;
  const sea = ashoreOf(w, guide);
  let edges = 0;
  for (let i = 0; i < nav.x.length; i++) {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = Math.floor(nav.x[i]) + 0.5;
      const z = Math.floor(nav.z[i]) + 0.5;
      if (!nav.wet[i] || !stranded(w, sea, x, z) || groundAt(w, x + dx, z + dz) > SEA - 1.3) continue;
      edges++;
      assert.ok(stranded(w, sea, x + dx * 0.6, z + dz * 0.6), `${x} ${z}`);
    }
  }
  assert.ok(edges > 200, `${edges}`);
});
for (const [how, breath] of [
  ['', BREATH],
  [', even with hardly any breath left', 30],
] as const)
  test(
    `robots beneath a dock, with boats moored at it, find their way out from under it${how}`,
    { timeout: 120_000 },
    () => {
      const { m, go } = setup({ fill: 3 });
      const w = m.world;
      const bots = m.players.filter(p => isRobot(p.id));
      const docks = [
        [107, 44],
        [152, -80],
        [110, -192],
        [-139, -240],
        [-60, 222],
        [206, 111],
      ] as const;
      while (!guideOf(w, 50));
      const from = bots.map((p, i) => {
        const [X, Z] = docks[i % docks.length];
        let x = X;
        let z = Z;
        for (let k = 0; k < 90 && (groundAt(w, x, z) > -3 || fits(w, x, -1.8, z) || !fits(w, x, -2.4, z, 1.2)); k++) {
          const a = i * 2.4 + k * 0.7;
          const d = (i * 3.1 + k * 2.3) % 12;
          x = X + Math.cos(a) * d;
          z = Z + Math.sin(a) * d;
        }
        put(p, x, -2.4, z, { ...UNDER, breath });
        Object.assign(p.body, { x, y: -2.4, z, crouch: true });
        // Some with their heads up in what air there is beneath the boards.
        if (i % 4 === 3) Object.assign(p.body, { y: -2.04, swim: { t: 0 } });
        (p as { shield: number }).shield = 1e6;
        return { x, z, beneath: !fits(w, x, -1.8, z) };
      });
      const out = new Set<number>();
      assert.ok(from.filter(f => f.beneath).length > bots.length / 2, 'most of them have a dock over them');
      for (let s = 0; s < 70 && out.size < bots.length; s++) {
        go(1);
        for (const p of bots) {
          if (p.alive && p.body.ground) out.add(p.id);
        }
      }
      assert.deepEqual(
        bots.flatMap((p, i) => (out.has(p.id) ? [] : [[from[i], p.body.x, p.body.y, p.body.z]])),
        [],
      );
    },
  );

test('a robot clears the boards before turning back to climb out between moored boats', () => {
  const { m, go } = setup({ fill: 1 });
  while (!guideOf(m.world, 50));
  const sea = ashoreOf(m.world, guideOf(m.world, 0)!);
  const p = m.players.find(p => isRobot(p.id))!;
  // East end of the dock between the speedboat and the jet ski. Aiming straight back at the edge as
  // soon as its centre clears the dock sends it back under before it can surface.
  put(p, 115.7, -2.4, 44.15, { ...UNDER, breath: BREATH });
  p.shield = 1e6;
  let clear = false;
  for (let i = 0; i < 8 * 60 && !p.body.ground; i++) {
    go(TICK);
    const b = body(p);
    if (!b.swim?.under) continue;
    const low = covered(m.world, sea, b.x, b.z);
    assert.ok(!clear || !low, 'swam back under the boards before surfacing');
    if (!low) clear = true;
  }
  assert.ok(clear);
  assert.ok(p.alive && p.body.ground, JSON.stringify(p.body));
});
