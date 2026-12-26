import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import { PISTOL, SNIPER } from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import { lieAt } from '../../../engine/world.ts';
import { GUN_OF, KINDS, isGold } from '../gear.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { ANY, DAYS, NONE, dayFor } from './days.ts';
import { BALLOONS, COMING, FLOAT, SIZE, TOUGH, balloonAt, meets, routeOver, starAt } from './sky.ts';

const seeded = (seed: number) => {
  let r = seed * 7919 + 1;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
const dayOf = (name: string) => {
  const n = DAYS.findIndex(d => d.name === name);
  assert.ok(n > 0, name);
  return n;
};
function setup(name: string, settings: Partial<R.Settings> = {}, people = 1, seed = 3) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), fill: 0, twist: dayOf(name), ...settings },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const m = new Splashdown(ctx, seeded(seed));
  const go = (seconds: number) => {
    for (let i = 0; i < seconds / TICK; i++) m.tick();
  };
  /** Standing somewhere, and nothing done to them by the ring. */
  const put = (id: number, x: number, y: number, z: number) => {
    const b = m.find(id)!.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
    return b;
  };
  return { m, go, put, body: (id: number) => m.find(id)!.body as Jumper };
}

test('any day may come up, most of them with a surprise, and one that is asked for is the one they get', () => {
  const rnd = seeded(1);
  const n = DAYS.map(() => 0);
  for (let i = 0; i < 4000; i++) n[dayFor(ANY, rnd)]++;
  assert.ok(
    n.every(k => k > 150),
    n.join(),
  );
  assert.ok(n[NONE] < 700);
  for (let i = 0; i < DAYS.length; i++) assert.equal(dayFor(i, rnd), i);
  assert.equal(dayFor(99, rnd), NONE);
});

test('what everyone has on a day is on them from the start, and isn’t left lying about when they go out', () => {
  for (const [name, worn] of [
    ['Wings Day', 'wings'],
    ['Spring Day', 'boots'],
    ['Hook Day', 'hook'],
    ['Jetpack Day', 'jets'],
  ] as const) {
    const { m, go, put } = setup(name, { party: R.SOLO }, 3);
    const [x, y, z] = [0, 60, 0];
    go(4);
    for (const p of m.players) assert.ok((p.body as Jumper)[worn], name);
    const b = put(1, x, lieAt(m.world, x, z), z);
    assert.ok(y && b[worn]);
    m.finds.loot.fill(0);
    m.finds.dropped = [];
    (m as unknown as { eliminate(p: unknown, fate: string): void }).eliminate(m.find(1), 'splat');
    assert.ok(!m.finds.dropped.some(f => f.kind === worn), name);
  }
  assert.ok(setup('Balloon Fight').m.players.every(p => p.grenades === 6));
});

test('what lies about goes by the day', () => {
  const kinds = (name: string) =>
    setup(name)
      .m.finds.loot.filter(Boolean)
      .map(n => KINDS[n - 1]);
  const gold = kinds('Gold Rush').filter(k => GUN_OF[k] !== undefined);
  assert.ok(gold.length > 20 && gold.filter(k => !isGold(k)).every(k => k === 'rpg'));
  assert.ok(
    kinds('Sharpshooters’ Day').every(k => GUN_OF[k] === undefined || GUN_OF[k] === SNIPER || GUN_OF[k] === PISTOL),
  );
});

test('a falling star is seen coming, lands where it said it would, throws whoever stands by and leaves something', () => {
  const { m, go, put } = setup('Falling Stars', { party: R.SOLO }, 2);
  go(4);
  for (let i = 0; i < 120 && !m.view().stars!.length; i++) {
    m.phase.left = Math.max(m.phase.left, 20_000);
    go(0.5);
  }
  const s = m.view().stars![0];
  assert.ok(s);
  const far = starAt(s, m.ticks);
  assert.ok(far.y > s.p[1] + 100);
  assert.ok(s.at - m.ticks > COMING * 0.8);
  // Only by where it lands: the animals and the shows leave things elsewhere on the island meanwhile.
  const by = () => m.finds.dropped.filter(d => Math.hypot(d.p[0] - s.p[0], d.p[2] - s.p[2]) < 6).length;
  const b = put(1, s.p[0] + 2, s.p[1], s.p[2]);
  const lying = by();
  while (m.ticks < s.at) {
    Object.assign(b, { x: s.p[0] + 2, y: s.p[1], z: s.p[2], vx: 0, vy: 0, vz: 0 });
    m.tick();
  }
  assert.ok(b.vy > 3 && b.vx > 0, `${b.vx} ${b.vy}`);
  assert.equal(by(), lying + 3);
  assert.equal(starAt(s, m.ticks).far, 0);
});

test('robots go to a star that has landed only while something they could use lies by it', () => {
  const { m, go, put } = setup('Falling Stars', { party: R.SOLO }, 2, 4);
  go(4);
  while (!m.view().stars!.length) {
    m.phase.left = Math.max(m.phase.left, 20_000);
    go(0.5);
  }
  const s = m.view().stars![0];
  const me = m.find(1)!;
  const to = () => m.parts.find(p => 'stars' in p.view())!.quest!(me);
  put(1, s.p[0] + 20, s.p[1], s.p[2]);
  assert.equal(to(), null, 'not before it is down');
  while (m.ticks <= s.at) m.tick();
  put(1, s.p[0] + 20, s.p[1], s.p[2]);
  assert.deepEqual(to(), { x: s.p[0], y: s.p[1], z: s.p[2] });
  for (const f of m.finds.dropped) {
    f.kind = 'pistol';
    f.n = 0;
  }
  assert.equal(to(), null, 'only an empty pistol is left');
});
test('the parade’s balloons clear everything under them, and one hit often enough bursts and lets its prize down', () => {
  const w = island();
  const r = routeOver(w);
  for (let n = 0; n < BALLOONS.length; n++) {
    for (let t = 0; t < 60 * 60 * 8; t += 300) {
      const b = balloonAt(r, n, t);
      assert.ok(b.y - SIZE[1] - 4 > lieAt(w, b.x, b.z), `${n} at ${t}`);
    }
  }
  const { m, go } = setup('Runaway Parade');
  go(5);
  const at = () => balloonAt(r, 2, m.ticks);
  const parts = m.parts;
  const by = m.find(1)!;
  const t = meets(at(), at().x, at().y + 20, at().z, 0, -40, 0)!;
  assert.ok(Math.abs(20 - SIZE[1] - 40 * t) < 0.01);
  assert.equal(meets(at(), at().x + 20, at().y, at().z + 20, 0, -40, 0), null);
  for (let i = 0; i < TOUGH; i++) {
    assert.equal(m.view().prizes!.length, 0);
    for (const p of parts) p.hit?.(by, [at().x, at().y, at().z] as K.Vec);
  }
  assert.deepEqual(
    m.view().parade,
    BALLOONS.map((_, i) => (i === 2 ? 0 : TOUGH)),
  );
  // Only by where it comes down, as the animals and the shows leave things elsewhere on the island meanwhile.
  const [x, , z] = m.view().prizes![0].p;
  const near = () => m.finds.dropped.filter(d => Math.hypot(d.p[0] - x, d.p[2] - z) < 6).length;
  const lying = near();
  m.phase.left = 20_000;
  go(FLOAT * TICK + 0.1);
  assert.equal(near(), lying + 4);
});

test('whoever has most splats is wanted, and leaves gold where they go out', () => {
  const { m, go, put } = setup('Most Wanted', { party: R.SOLO }, 3);
  go(4);
  assert.equal(m.view().wanted, 0);
  const b = put(2, 0, lieAt(m.world, 0, 0), 0);
  m.find(2)!.splats = 3;
  m.finds.loot.fill(0);
  go(1);
  assert.equal(m.view().wanted, 2);
  m.find(3)!.splats = 3;
  go(1);
  assert.equal(m.view().wanted, 2, 'no sooner than they are passed');
  (m as unknown as { eliminate(p: unknown, fate: string): void }).eliminate(m.find(2), 'splat');
  assert.ok(m.finds.dropped.some(f => isGold(f.kind) && Math.hypot(f.p[0] - b.x, f.p[2] - b.z) < 2));
});

test('on Airmail Day there are more supply drops than on another', () => {
  const { m, go } = setup('Airmail Day', { party: R.SOLO }, 2);
  go(4);
  for (const p of m.players) p.shield = 1e9;
  for (let i = 0; i < 150; i++) {
    go(1);
    for (const p of m.players) Object.assign(p.body, { x: m.ring!.x, z: m.ring!.z });
  }
  assert.ok(m.view().crates.length >= 4, `${m.view().crates.length}`);
});

test('no two parts tell the same thing by one name, on any sort of day', () => {
  for (const { name } of DAYS.slice(1)) {
    const { m, go } = setup(name);
    go(0.2);
    for (const what of ['view', 'own'] as const) {
      const all = m.parts.flatMap(q => Object.keys((what === 'view' ? q.view?.() : q.own?.(1)) ?? {}));
      const twice = all.filter((k, i) => all.indexOf(k) !== i);
      assert.deepEqual(twice, [], `${what} on ${name}`);
    }
  }
});
