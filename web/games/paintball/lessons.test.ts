import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import { climbable } from '../../engine/screen/lessons.ts';
import { LESSONS, Lessons, lessonsIn, words, type Lesson, type Now } from './lessons.ts';

const NOW: Now = {
  gun: G.RIFLE,
  item: G.RIFLE,
  ammo: 30,
  hopper: 30,
  reload: 0,
  safe: false,
  choosing: false,
  grenades: 0,
  sentries: 0,
  room: true,
  near: null,
  close: false,
  onHill: false,
  contested: false,
};
const BASICS: Lesson[] = ['move', 'fire', 'reload', 'zoom', 'climb'];
/** Which lesson is up, given those done and how things are. */
const up = (done: Lesson[], o: Partial<Now> = {}) => {
  const s = { ...NOW, ...o };
  const said = new Lessons(done, () => {}).ask(s, 'keys', 10);
  return said && LESSONS.find(l => words(l, s, 'keys') === said);
};

test('the basics are asked in order, each until it is done, with a breath between', () => {
  let kept: Lesson[] = [];
  let t = 0;
  const l = new Lessons([], d => {
    kept = d;
  });
  const s: Now = { ...NOW, ammo: 20, near: 'wall' };
  for (const b of BASICS) {
    assert.equal(l.ask(s, 'keys', (t += 1)), words(b, s, 'keys'));
    l.did(b);
    assert.equal(l.ask(s, 'keys', (t += 0.1)), null);
  }
  assert.equal(l.ask(s, 'keys', (t += 1)), null);
  assert.deepEqual(kept, BASICS);
  assert.equal(new Lessons(kept, () => {}).ask(s, 'keys', 1), null);
});

test('what can’t be done now is passed over', () => {
  assert.equal(up(['move', 'fire']), 'zoom');
  assert.equal(up(['move', 'fire'], { ammo: 29 }), 'reload');
  assert.equal(up(['move', 'fire'], { ammo: 0, reload: 60 }), null);
  assert.equal(up(['move', 'fire', 'reload', 'zoom']), null);
  assert.equal(up(['move'], { safe: true }), 'zoom');
  assert.equal(up(['move'], { item: G.THERMAL }), null);
});

test('the bucket comes up only while someone is close and paint can leave', () => {
  assert.equal(up([], { close: true }), 'slosh');
  assert.equal(up([], { close: true, safe: true }), 'move');
  assert.equal(up(['slosh'], { close: true }), 'move');
});

test('only moving is worth hiding how to change guns for', () => {
  assert.equal(up([], { choosing: true, grenades: 1 }), 'move');
  assert.equal(up(['move'], { choosing: true, grenades: 1 }), null);
});

test('grenades, sentries and the hill come up only when they matter, ahead of the basics', () => {
  assert.equal(up([], { grenades: 1 }), 'grenade');
  assert.equal(up([], { grenades: 1, safe: true }), 'move');
  assert.equal(up([], { sentries: 1 }), 'sentry');
  assert.equal(up([], { sentries: 1, room: false }), 'move');
  assert.equal(up([], { onHill: true, contested: true }), 'hill');
  assert.equal(up([], { contested: true }), 'move');
  assert.equal(up([], { onHill: true }), 'move');
});

test('one that is ignored lets the others have a turn', () => {
  const l = new Lessons(['move'], () => {});
  const s = { ...NOW, grenades: 1 };
  const seen = new Set<string | null>();
  for (let t = 0; t < 30; t += 0.1) seen.add(l.ask(s, 'keys', t));
  assert.deepEqual([...seen], [words('grenade', s, 'keys'), words('fire', s, 'keys'), words('zoom', s, 'keys')]);
});

test('the hill is learned by winning it back or reading for a while, not by being splatted', () => {
  const on = { ...NOW, onHill: true, contested: true };
  const l = new Lessons([], () => {});
  l.ask(on, 'keys', 1);
  l.ask(null, 'keys', 1.2);
  l.ask(NOW, 'keys', 5);
  assert.ok(!l.has('hill'));
  l.ask(on, 'keys', 6);
  l.ask({ ...on, contested: false }, 'keys', 6.1);
  assert.ok(l.has('hill'));
  const r = new Lessons([], () => {});
  for (let t = 0; t < 7; t += 0.1) r.ask(on, 'keys', t);
  assert.ok(r.has('hill'));
});

test('playing teaches: moving, firing, reloading by hand, zooming and climbing', () => {
  const l = new Lessons([], () => {});
  const m = { ...P.newBody(0, 0, 0), ...P.newWeapon(), ground: true };
  const k = (o: Partial<K.Control>) => ({ ...K.IDLE, ...o });
  for (let i = 0; i < 30; i++) l.watch(k({ fwd: 1 }), m, false, false);
  assert.ok(!l.has('move'), 'pushing at a wall is not moving');
  for (let i = 0; i < 30; i++) l.watch(k({ fwd: 1 }), { ...m, vx: 6 }, false, false);
  assert.ok(l.has('move'));
  l.watch(k({ b: K.FIRE }), { ...m, ammo: 0, reload: 120 }, true, false);
  assert.ok(l.has('fire') && !l.has('reload'));
  l.watch(k({ b: K.RELOAD }), { ...m, reload: 119 }, false, true);
  assert.ok(!l.has('reload'), 'it was already reloading by itself');
  l.watch(k({ b: K.RELOAD }), { ...m, reload: 120 }, false, false);
  assert.ok(l.has('reload'));
  l.watch(k({ b: K.ZOOM | K.holding(G.THERMAL) }), m, false, false);
  assert.ok(!l.has('zoom'));
  l.watch(k({ b: K.ZOOM | K.holding(G.RIFLE) }), m, false, false);
  assert.ok(l.has('zoom'));
  for (let i = 0; i < 10; i++) l.watch(k({}), { ...m, ground: false, climb: true, vy: G.CLIMB }, false, false);
  l.watch(k({}), m, false, false);
  for (let i = 0; i < 10; i++) l.watch(k({}), { ...m, ground: false, climb: true, vy: G.CLIMB }, false, false);
  assert.ok(!l.has('climb'), 'two hops are not a climb');
  for (let i = 0; i < 10; i++) l.watch(k({}), { ...m, ground: false, climb: true, vy: G.CLIMB }, false, false);
  assert.ok(l.has('climb'));
});

test('every device has its own words, which change once the thing is in hand', () => {
  for (const l of LESSONS) {
    if (l !== 'hill') assert.equal(new Set((['keys', 'pad', 'touch'] as const).map(d => words(l, NOW, d))).size, 3, l);
  }
  assert.equal(words('grenade', NOW, 'keys'), 'Press 2, then click to throw your grenade');
  assert.equal(words('grenade', { ...NOW, item: G.GRENADE }, 'keys'), 'Click to throw your grenade');
});

test('what was stored is only believed where it makes sense', () => {
  assert.equal(lessonsIn('move'), undefined);
  assert.deepEqual(lessonsIn(['zoom', 7, 'gone', 'move']), ['move', 'zoom']);
});

test('climbable is a ladder or a wall in front, with somewhere to get to', () => {
  const E = -Math.PI / 2;
  const W = Math.PI / 2;
  const world = (f: (k: Kit) => void) => {
    const k = new Kit({ name: 't', w: 20, d: 20 });
    k.zone(0, 0, 0, 2, 2);
    f(k);
    return k.done();
  };
  const at = (x: number) => ({ ...P.newBody(x, 0, 0), ground: true });
  const box = (h: number) => world(k => k.box(4, h, 4, '#fff', 4, 0, 0));
  assert.equal(climbable(box(3), at(1), E), 'wall');
  assert.equal(climbable({ ...box(3), sheer: true }, at(1), E), null, "walls here can't be climbed");
  assert.equal(climbable(box(3), at(1), W), null, 'behind them');
  assert.equal(climbable(box(3), at(-1), E), null, 'too far off');
  assert.equal(climbable(box(1), at(1), E), null, 'a jump does it');
  assert.equal(climbable(box(12), at(1), E), null, 'too tall');
  assert.equal(climbable(box(3), { ...at(1), ground: false }, E), null);
  assert.equal(
    climbable(
      world(k => {
        k.box(4, 3, 4, '#fff', 4, 0, 0);
        k.box(10, 1, 10, '#fff', 2, 2.5, 0);
      }),
      at(1),
      E,
    ),
    null,
    'a ceiling in the way',
  );
  const l = world(k => {
    k.box(4, 4, 4, '#fff', 4, 0, 0);
    k.ladder(2, 0, 0, 4, 'w');
  });
  assert.equal(climbable(l, at(0.5), E), 'ladder');
  assert.equal(climbable(l, at(0.5), W), null);
});
