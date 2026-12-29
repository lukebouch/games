import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Predictor } from './predict.ts';
import { Rig } from '../../kit/three/rig.ts';
import { HAND_BOXES } from './guns.ts';
import { hands } from './models.ts';
import { AT_REST } from '../../engine/screen/in-hand.ts';
import { Kit } from '../../engine/kit.ts';
import type { World } from '../../engine/world.ts';
import { begin, field, matchOn, place, pressing } from './testing/match.ts';

/** Looking along x, from 1 at 2. */
const E = -Math.PI / 2;
const { MELEE, FIRE, RELOAD } = K;
function setup(change: Partial<G.Settings> = {}, w = field(), n = 2) {
  const t = matchOn(w, n, { mode: G.FREE_FOR_ALL, fill: 0, melee: 1, ...change });
  const { m } = t;
  begin(t);
  const { go } = pressing(t);
  const put = (id: number, x: number, z: number, yaw = E) => {
    const p = Object.assign(place(m.find(id)!, x, z), { alive: true, back: 0, yaw });
    p.weapon = P.newWeapon();
    return p;
  };
  /** One swipe, pressed once, until it has landed. */
  const swipe = (k: Partial<K.Control> = {}, id = 1) => {
    go({ [id]: { b: MELEE, yaw: E, ...k } });
    go({ [id]: { yaw: E, ...k, b: 0 } }, G.BRUSH_WIND);
  };
  return { m, go, put, swipe };
}
const events = (m: ReturnType<typeof setup>['m']) => m.view().events;

test('a swipe splats someone within reach once it has wound up, and nobody else', () => {
  const { m, go, put } = setup();
  const p = put(1, 0, 0);
  const q = put(2, 1.8, 0);
  go({ 1: { b: MELEE, yaw: E } });
  go({}, G.BRUSH_WIND - 1);
  assert.ok(q.alive);
  go({}, 1);
  assert.deepEqual([q.alive, p.splats, p.alive], [false, 1, true]);
  const told = events(m);
  assert.ok(told.some(e => e.e === 'swipe' && e.by === 1));
  assert.ok(told.some(e => e.e === 'hit' && e.brush && !e.safe));
  assert.ok(told.some(e => e.e === 'out' && e.brush && e.on === 2));
});

test('it misses whoever is too far off, to one side, behind, above or past a wall', () => {
  for (const [x, z] of [
    [2.6, 0],
    [0, 1.5],
    [-1, 0],
  ]) {
    const { m, put, swipe } = setup();
    put(1, 0, 0);
    put(2, x, z);
    swipe();
    assert.ok(m.find(2)!.alive, `${x}, ${z}`);
  }
  const above = setup();
  above.put(1, 0, 0);
  above.put(2, 1.2, 0);
  above.swipe({ pitch: 1.5 });
  assert.ok(above.m.find(2)!.alive);
  const walled = setup(
    {},
    field(k => k.box(0.2, 3, 6, '#fff', 0.9, 0, 0)),
  );
  walled.put(1, 0, 0);
  walled.put(2, 1.6, 0);
  walled.swipe();
  assert.ok(walled.m.find(2)!.alive);
  assert.ok(events(walled.m).filter(e => e.e === 'paint').length >= 3, 'a streak on the wall');
});

test('nothing is fired, loaded or thrown until a swipe is over, and holding the button is one swipe', () => {
  const { m, go, put } = setup();
  const p = put(1, 0, 0);
  put(2, 20, 20);
  p.weapon.ammo = 5;
  go({ 1: { b: RELOAD, yaw: E } });
  assert.ok(p.weapon.reload > 0);
  go({ 1: { b: MELEE, yaw: E } });
  assert.equal(p.weapon.reload, 0);
  p.grenades = 1;
  go({ 1: { b: K.USE | K.holding(G.GRENADE), yaw: E } });
  assert.equal(p.grenades, 1);
  let n = 1;
  while (p.weapon.swing > 0) {
    go({ 1: { b: FIRE | RELOAD, yaw: E } });
    n++;
    if (p.weapon.swing) assert.deepEqual([m.balls.length, p.weapon.ammo, p.weapon.reload], [0, 5, 0]);
  }
  assert.equal(n, G.BRUSH_WIND + G.BRUSH_REST);
});

test('a shield, a teammate and Explore keep people from harm, and a swipe gives up its own shield', () => {
  const shield = setup();
  const p = shield.put(1, 0, 0);
  const q = shield.put(2, 1.5, 0);
  p.shield = q.shield = 500;
  shield.swipe();
  assert.deepEqual([q.alive, p.shield], [true, 0]);
  assert.ok(events(shield.m).some(e => e.e === 'hit' && e.safe));

  const team = setup({ mode: G.TEAM_BATTLE });
  team.put(1, 0, 0);
  team.put(2, 1.5, 0).team = team.m.find(1)!.team;
  team.swipe();
  assert.ok(team.m.find(2)!.alive);

  const roam = setup({ mode: G.EXPLORE });
  roam.put(1, 0, 0);
  roam.put(2, 1.5, 0);
  roam.swipe();
  assert.ok(roam.m.find(2)!.alive);
});

/** Bases at both ends, that nobody of the other side may paint into. */
function yard(): World {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  k.spawn(0, -28, 0);
  k.spawn(1, 28, 0);
  k.base(0, -20, 0, 'e');
  k.base(1, 20, 0, 'w');
  return k.done();
}
test('it does not reach into or out of a base', () => {
  const w = yard();
  const edge = w.bases.find(b => b.side === 1)!.x0;
  const { m, go, put } = setup({ mode: G.TEAM_BATTLE }, w);
  const [a, b] = [m.players.find(p => p.team === 0)!.id, m.players.find(p => p.team === 1)!.id];
  put(a, edge - 0.6, 0);
  put(b, edge + 0.6, 0, -E);
  go({ [a]: { b: MELEE, yaw: E }, [b]: { b: MELEE, yaw: -E } });
  go({}, G.BRUSH_WIND);
  assert.deepEqual([m.find(a)!.alive, m.find(b)!.alive], [true, true]);
});

test('from behind it earns more', () => {
  const points = (yaw: number) => {
    const { m, put, swipe } = setup();
    const p = put(1, 0, 0);
    put(2, 1.5, 0, yaw);
    swipe();
    const out = events(m).find(e => e.e === 'out');
    return [p.points, out?.e === 'out' && !!out.behind];
  };
  assert.deepEqual(points(E), [G.POINTS.splat + G.POINTS.behind, true]);
  assert.deepEqual(points(-E), [G.POINTS.splat, false]);
});

test('two people can get each other', () => {
  const { m, go, put } = setup();
  put(1, 0, 0);
  put(2, 1.5, 0, -E);
  go({ 1: { b: MELEE, yaw: E }, 2: { b: MELEE, yaw: -E } });
  go({}, G.BRUSH_WIND);
  assert.deepEqual([m.find(1)!.alive, m.find(2)!.alive], [false, false]);
});

test('a sentry of the other side takes a chunk, and breaks in the end', () => {
  const { m, go, put, swipe } = setup();
  const q = put(2, 0, 10);
  q.sentries = 1;
  go({ 2: { b: K.USE | K.holding(G.SENTRY), yaw: E } });
  const [s] = m.sentries;
  // From its back, where it doesn't look, with its owner out of the way.
  put(2, 0, 20);
  put(1, s.x - 1.4, s.z);
  swipe();
  assert.equal(s.hp, G.SENTRY_HP - G.SENTRY_BRUSH);
  for (let i = 0; i < 2; i++) {
    go({}, G.BRUSH_REST);
    swipe();
  }
  assert.equal(m.sentries.length, 0);
});

test('with their gun put down they can still swipe, but it winds up for longer', () => {
  const { m, go, put } = setup(
    { mode: G.CAPTURE_FLAG },
    field(k => {
      k.stand(0, -20, 10);
      k.stand(1, 20, 10);
    }),
  );
  const p = put(1, 0, 0);
  const q = put(2, 1.5, 0);
  q.team = 1 - p.team;
  go({ 1: { b: K.DROP, yaw: E } });
  assert.ok(p.weapon.down);
  go({ 1: { b: MELEE, yaw: E } });
  go({}, G.BRUSH_WIND);
  assert.ok(q.alive);
  go({}, G.BRUSH_WIND_BARE - G.BRUSH_WIND);
  assert.ok(!m.find(2)!.alive);
});

test('your browser’s guess of a swipe is the server’s', () => {
  const w = field();
  const ahead = new Predictor(false, false, true);
  const server = { ...P.newBody(0, 0, 0), ...P.newWeapon(), ground: true };
  ahead.snap(w, { ack: 0, me: { ...server }, life: 1 }, true);
  for (let i = 0; i < 200; i++) {
    const k = K.tidy({ ...K.IDLE, b: (i % 60 === 7 ? MELEE : 0) | (i % 3 ? FIRE : 0), fwd: 1 });
    const theirs = P.stepAndTrigger(w, server, server, k, false, undefined, false, true);
    assert.equal(!!ahead.tick(w, k, true, 1), theirs);
    if (i % 10 === 0) ahead.snap(w, { ack: i + 1, me: { ...server }, life: 1 }, true);
    assert.deepEqual([ahead.me!.swing, ahead.me!.ammo], [server.swing, server.ammo]);
  }
});

test('a swipe and any gun fit in the hands’ mesh', () => {
  for (const item of [G.RIFLE, G.SNIPER, G.PISTOL, G.MACHINE] as const) {
    let n = 0;
    hands(new Rig(() => n++), { ...AT_REST, outfit: 0, item, ammo: G.GUNS[item].hopper, torch: true, swipe: 0 });
    assert.ok(n <= HAND_BOXES, `${n} boxes`);
  }
});

test('its streak is as wide on the ground, looking down, as on a wall', () => {
  const { m, put, swipe } = setup();
  put(1, 0, 0);
  put(2, 20, 20);
  swipe({ yaw: E, pitch: -1.4 });
  const marks = events(m).flatMap(e => (e.e === 'paint' ? [e.at] : []));
  assert.equal(marks.length, 5);
  const [a, b] = [marks[0]!, marks.at(-1)!];
  assert.ok(Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!) > 1, 'spread across the view');
});
