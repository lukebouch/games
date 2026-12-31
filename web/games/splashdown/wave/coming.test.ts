import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guideOf } from '../../../engine/nav.ts';
import { seeded } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as messages from '../fight/messages.ts';
import * as guns from '../fight/guns.ts';
import * as numbers from '../fight/numbers.ts';
import { groundAt, lieAt, sunk, type World } from '../../../engine/world.ts';
import { step, type Jumper } from '../drop.ts';
import { PROP } from '../arms/rules.ts';
import { itemOf } from '../slots.ts';
import { pocket } from '../arms/pocket.ts';
import { gunWith } from '../gear.ts';
import { Splashdown } from '../match.ts';
import * as rules from '../rules.ts';
import { seaAt } from '../sea/surface.ts';
import type { coming } from './coming.ts';
import { LASTS } from './wave.ts';
const DUCK = itemOf('duck');

const NORTH = 8;
function setup(settings: Partial<rules.Settings> = {}, seed = 5) {
  const all = [{ id: 1, name: 'P', color: 0, connected: true }];
  const m = new Splashdown(
    {
      settings: { ...rules.defaults(), ...settings },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    seeded(seed),
  );
  let seq = 0;
  const go = (seconds: number, k: Partial<messages.Control> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      m.input(1, { a: 'run', k: [messages.pack(++seq, messages.tidy({ ...messages.IDLE, ...k }))] } as never);
      m.tick();
    }
  };
  const me = m.find(1)!;
  const body = me.body as Jumper;
  const wave = m.parts.find(p => 'send' in p) as ReturnType<typeof coming>;
  return { m, go, me, body, wave };
}
/** Down on the ground at a spot, with a rifle as well as the pistol. */
function at(x: number, z: number) {
  const it = setup({ fill: 0 });
  for (let i = 0; i < 400 && (it.body.aboard || it.body.air); i++) it.go(0.5, { pitch: -1 });
  Object.assign(it.body, { x, z, y: lieAt(it.m.world, x, z), vx: 0, vy: 0, vz: 0 });
  guns.draw(it.me.weapon, [...it.me.weapon.bag!, gunWith(numbers.RIFLE)], numbers.RIFLE);
  return it;
}

test('someone caught on the beach is rolled along and loses the gun in their hands, but lives', () => {
  const { go, me, body, wave, m } = at(150, 235);
  wave.send(NORTH, 1);
  go(40);
  assert.ok(!('tumble' in body), 'nothing happens until it gets there');
  const { z } = body;
  let rolled = 0;
  let least = Infinity;
  let north = Infinity;
  for (let i = 0; i < 40 / TICK; i++) {
    go(TICK);
    if ((body.tumble?.t ?? -1) >= 0) {
      rolled++;
      assert.ok(m.view().tumbling.includes(1));
    }
    least = Math.min(least, body.breath ?? Infinity);
    north = Math.min(north, body.z);
  }
  assert.ok(rolled > 60 && north < z - 3, 'it carries them inland');
  assert.ok(least > 0 && least < Infinity, 'it costs them breath, and not all of it');
  assert.ok(me.alive);
  assert.deepEqual(
    guns.bagOf(me.weapon).map(h => h.gun),
    [numbers.PISTOL],
  );
  // Wherever the ring closes on, it is not what this is about.
  for (const s of m.ring!.stages!) Object.assign(s, { x: body.x, z: body.z });
  go(LASTS);
  assert.equal(body.tide, undefined);
  assert.equal(m.view().wave.length, 0);
  assert.ok(
    m.finds.dropped.some(d => d.kind === 'rifle' && groundAt(m.world, d.p[0], d.p[2]) > -1.2),
    'it is left lying where they can wade to it',
  );
});
test('no gun fires while the water has them off their feet', () => {
  const { go, me, body, wave } = at(150, 235);
  wave.send(NORTH, 1);
  go(40);
  let ammo = -1;
  for (let i = 0; i < 12 / TICK; i++) {
    const rolling = (body.tumble?.t ?? -1) >= 1;
    ammo = me.weapon.ammo;
    const gun = me.weapon.gun;
    go(TICK, { b: messages.FIRE | messages.holding(gun) });
    if (rolling && (body.tumble?.t ?? -1) >= 1 && me.weapon.gun === gun) assert.ok(me.weapon.ammo >= ammo);
  }
});
test('nor can they throw or set down what is in their pocket', () => {
  const { go, m, body, wave, me } = at(150, 235);
  wave.send(NORTH, 1);
  go(40);
  let tried = 0;
  // Not to the last of it, when they are let go and may.
  for (let i = 0; i < 12 / TICK && tried <= 60; i++) {
    const rolling = (body.tumble?.t ?? -1) >= 1;
    if (rolling) {
      pocket(me, tried & 1 ? 'duck' : 'grenades', 1);
      tried++;
    }
    go(TICK, { b: messages.holding(tried & 1 ? numbers.GRENADE : DUCK) | (rolling ? messages.USE : 0) });
    // The tick that has them back on their feet, they may.
    if (rolling && (body.tumble?.t ?? -1) >= 0) {
      assert.ok(me.grenades || body.things);
      assert.equal(m.view().props.length + m.view().tossed.length, 0);
    }
  }
  assert.ok(tried > 60);
});
test('nothing happens to anyone who got up out of its way', () => {
  const { go, me, body, wave } = at(164, 215);
  const y = 10.5;
  Object.assign(body, { y });
  go(0.5);
  const from = { x: body.x, y: body.y, z: body.z };
  wave.send(NORTH, 1);
  go(80);
  assert.ok(Math.hypot(body.x - from.x, body.y - from.y, body.z - from.z) < 0.01);
  assert.equal(me.weapon.gun, numbers.RIFLE);
  assert.equal(body.breath, undefined);
});
test('a browser that runs the same controls has them end up in the very same place', () => {
  const { m, go, me, body, wave } = at(150, 238);
  wave.send(NORTH, 1);
  go(40, { fwd: 0.3 });
  const land = (m as unknown as { land: World }).land;
  const copy = structuredClone(body);
  const gun = structuredClone(me.weapon);
  let rolled = false;
  for (let i = 0; i < 20 / TICK; i++) {
    const k = messages.tidy({
      ...messages.IDLE,
      b: messages.holding(me.weapon.gun) | (i % 70 < 3 ? messages.JUMP : 0),
      side: Math.sin(i / 50),
      fwd: Math.cos(i / 80),
      yaw: i / 300,
    });
    step(land, copy, gun, k, false);
    go(TICK, k);
    // Only the server tears a gun away or picks one up, and says so, along with how fast that leaves them.
    if (
      gun.gun !== me.weapon.gun ||
      guns.bagOf(gun).length !== guns.bagOf(me.weapon).length ||
      copy.pack !== body.pack
    ) {
      Object.assign(gun, structuredClone(me.weapon));
      copy.slots = body.slots;
      copy.pace = body.pace;
      if (body.pack !== undefined) copy.pack = body.pack;
    }
    rolled ||= (copy.tumble?.t ?? -1) >= 0;
    // Nor does a browser know what they carry in their pack, or what there is to drive nearby, but from the server.
    copy.pack = body.pack;
    if (body.near) copy.near = body.near;
    else delete copy.near;
    assert.deepEqual(copy, body, `tick ${i}`);
  }
  assert.ok(rolled);
});
test('the sea goes out before it comes in, and lies as it was once it is over', () => {
  const { m, go, body, wave } = at(164, 215);
  const w = m.world;
  const x = 150;
  const z = 262;
  const still = seaAt(w, x, z)!.y;
  Object.assign(body, { y: 10.5 });
  wave.send(NORTH, 1);
  let low = Infinity;
  let high = -Infinity;
  let first = 0;
  for (let i = 0; i < LASTS - 1; i++) {
    go(1);
    const s = seaAt(w, x, z, body.tide);
    const y = s ? s.y : groundAt(w, x, z);
    if (y < low && high < still + 0.5) low = y;
    if (y > high) {
      high = y;
      if (high > still + 1 && !first) first = i;
    }
  }
  assert.ok(low < still - 1.5);
  assert.ok(high > still + 2);
  assert.ok(first > 30 && first < 50, `it takes ${first} s`);
  go(2);
  assert.deepEqual(seaAt(w, x, z, body.tide), { y: still, vx: 0, vz: 0 });
});
test('on the bared bed people can be seen, and heard, and shot at, as nobody under water can', () => {
  const { m, go, body, wave } = at(164, 215);
  const w = m.world;
  const x = 150;
  let z = 236;
  while (groundAt(w, x, z) > seaAt(w, x, 275)!.y - 1) z++;
  const eyes = groundAt(w, x, z) + 0.5;
  const before = sunk(w, x, eyes, z);
  assert.ok(before > 0);
  Object.assign(body, { y: 10.5 });
  wave.send(NORTH, 1);
  let dry = 0;
  let most = 0;
  for (let i = 0; i < 60; i++) {
    go(1);
    const deep = sunk(w, x, eyes, z);
    if (!deep) dry++;
    most = Math.max(most, deep);
  }
  assert.ok(dry > 5, `it is dry for ${dry} s`);
  assert.ok(most > before + 1);
  go(LASTS - 58);
  assert.equal(sunk(w, x, eyes, z), before);
});
test('it carries off what lies about, and all of it comes to lie somewhere else, but for what is out of reach', () => {
  const { m, go, wave, body } = at(164, 215);
  Object.assign(body, { y: 10.5 });
  m.finds.loot.fill(0);
  m.finds.dropped = [
    [150, 1, 235, 'wings'],
    [165, 1, 240, 'radar'],
    [164, 10.5, 217.5, 'boots'],
  ].map(([x, y, z, kind], i) => ({ id: 900 + i, kind, p: [x, y, z] })) as typeof m.finds.dropped;
  wave.send(NORTH, 1);
  go(60);
  assert.ok(m.view().adrift.length > 0);
  go(LASTS - 58);
  const of = (kind: string) => m.finds.dropped.filter(d => d.kind === kind);
  assert.equal(m.view().adrift.length, 0);
  for (const [kind, x, z] of [
    ['wings', 150, 235],
    ['radar', 165, 240],
  ] as const) {
    assert.ok(of(kind).length >= 1);
    assert.ok(of(kind).every(d => Math.hypot(d.p[0] - x, d.p[2] - z) > 3));
  }
  assert.ok(of('boots').some(d => d.p[0] === 164 && d.p[1] === 10.5 && d.p[2] === 217.5));
});
test('paint it covers is washed off, and sentries it catches break', () => {
  const { m, go, wave, body } = at(164, 215);
  Object.assign(body, { y: 10.5 });
  const mark = (b: number, x: number, y: number, z: number) =>
    (m as unknown as { mark(p: messages.Paint): void }).mark({ b, by: 1, c: 0, at: [x, y, z], n: [0, 1, 0] });
  mark(9001, 150, lieAt(m.world, 150, 235), 235);
  mark(9002, 120, 7.5, 173);
  m.sentries.push({
    id: 77,
    by: 1,
    x: 150,
    y: lieAt(m.world, 150, 232),
    z: 232,
    yaw: 0,
    aim: 0,
    pitch: 0,
    cool: 0,
    hp: numbers.SENTRY_HP,
  } as never);
  wave.send(NORTH, 1);
  go(60);
  assert.deepEqual(
    (m as unknown as { marks: { all: messages.Paint[] } }).marks.all.map(p => p.b),
    [9002],
  );
  assert.equal(m.sentries.length, 0);
});
test('it carries off whatever else is set down where it is rough, and leaves what is out of its reach', () => {
  const { m, go, wave, body, me } = at(164, 215);
  const stands = (z: number, y = lieAt(m.world, body.x, z)) => {
    Object.assign(body, { z, y, ground: true });
    go(0.8, { b: messages.holding(DUCK) });
    pocket(me, 'duck', 1);
    go(TICK, { b: messages.holding(DUCK) | messages.USE, pitch: -1.4 });
    go(1.5);
  };
  // They last 45 seconds by themselves.
  wave.send(NORTH, 1);
  go(28);
  stands(235);
  stands(215, 10.5);
  assert.equal(m.view().props.length, PROP * 2, 'not before it is there');
  go(16);
  assert.equal(m.view().props.length, PROP);
  assert.ok(m.view().props[5] > 9);
});
test('robots on the shore make for higher ground in time, most of them', { timeout: 60_000 }, () => {
  const { m, go, wave } = setup({ fill: 3 });
  // Live rooms learn the map in slices of wall time. Finish it before advancing this match's
  // clock so the same robots reach the beach with the same plans, even on a busy machine.
  assert.ok(guideOf(m.world, Infinity));
  const robots = () => m.players.filter(p => p.alive && p.id !== 1);
  go(75);
  // Along the beach and in the park behind it.
  robots().forEach((p, i) => {
    const x = 130 + (i % 8) * 13;
    const z = 175 + Math.floor(i / 8) * 18;
    delete (p.body as Jumper).air;
    delete (p.body as Jumper).aboard;
    Object.assign(p.body, { x, z, y: lieAt(m.world, x, z), vx: 0, vy: 0, vz: 0, ground: true });
  });
  wave.send(NORTH, 1);
  go(1);
  const rolled = new Set<number>();
  const were = robots().length;
  for (let i = 0; i < 60 * 10; i++) {
    go(0.1);
    for (const id of m.view().tumbling) {
      if (id !== 1) rolled.add(id);
    }
  }
  assert.ok(were > 15);
  assert.ok(rolled.size < were * 0.5, `${rolled.size} of ${were} were caught`);
});
test('a robot that has gone up out of its way stays up until it is over, and goes from one dry place to the next', () => {
  const { m, go, body, wave } = at(150, 215);
  const robot = { ...m.find(1)!, id: -3 } as never;
  const inland = { x: 8, y: 11, z: -21 };
  const where = () => wave.heed!(robot, inland)!;
  wave.send(NORTH, 1);
  go(12);
  const first = where();
  const been = [first];
  assert.notDeepEqual(first, inland);
  // Nearly there, their own feet are dry already.
  Object.assign(body, { x: first.x + 5, y: first.y, z: first.z });
  assert.equal(where(), first);
  for (let i = 0; i < 4; i++) {
    const last = been.at(-1)!;
    Object.assign(body, { x: last.x, y: last.y, z: last.z });
    const next = where();
    assert.ok(
      been.every(q => Math.hypot(q.x - next.x, q.z - next.z) > 0.5),
      'never back to the same place',
    );
    assert.equal(where(), next);
    been.push(next);
  }
  // One they never get to is given up.
  const last = been.at(-1)!;
  Object.assign(body, { x: last.x + 30 });
  assert.equal(where(), last);
  // The further off it was, the longer they are given.
  for (let s = 0; s < 40 && where() === last; s++) go(1);
  assert.notEqual(where(), last);
  assert.notEqual(where(), inland, 'and while it is still on');
  go(LASTS);
  assert.equal(where(), inland);
});
test(
  'one comes in every match, at a different time and from a different side, once people are down, unless there is a twister in its place',
  { timeout: 120_000 },
  () => {
    const sides = new Set<number>();
    const times = new Set<number>();
    for (let seed = 1; seed < 7; seed++) {
      const { m, go } = setup({ fill: 0, minutes: 7 }, seed);
      let came = 0;
      let twister = false;
      for (let i = 0; i < 160 && !came; i++) {
        go(1);
        if (m.view().wave.length) came = i;
        twister ||= m.view().twister.length > 0;
      }
      if (twister) {
        assert.equal(came, 0);
        continue;
      }
      assert.ok(came > 60 && came < 145, `after ${came} s`);
      sides.add(m.view().wave[2]);
      times.add(came);
    }
    assert.ok(sides.size > 2 && times.size > 2);
  },
);
