import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, type SimClass } from './engine.ts';
import { lastWizardStanding } from './match.ts';
import { CLOSING, MAPS, OPENING, SEATED, type View } from './rules.ts';
import './play/code/mirror.js';
import { coverageOf, type Seen } from './coverage.ts';
import { feed, opening } from './feed.ts';
import { testMatch } from '../../kit/testing/match.ts';

const setup = (n: number, settings = {}) => {
  const t = testMatch(lastWizardStanding, n, { map: 1, ...settings });
  const seat = (id: number) => t.view().players.find((p: View['players'][number]) => p.id === id)?.seat as number;
  return {
    t,
    m: t.m,
    seat,
    go() {
      for (const p of t.people) t.input(p.id, { a: 'ready' });
      t.tick();
    },
  };
};
const RIGHT = 15;
const AHEAD = 30;
/** Running straight ahead. */
const run = (seq: number, yaw = 0) => ({ a: 'run', seq, keys: AHEAD | (RIGHT << 5), yaw, pitch: 0, seen: seq });

test('every map can be fought on, by two different peoples', () => {
  for (let map = 1; map <= MAPS.length; map++) {
    const { t, m, go } = setup(1, { map });
    go();
    t.run(3);
    const v: View = t.view();
    assert.equal(v.map, MAPS[map - 1].id);
    assert.notEqual(v.kinds[0], v.kinds[1]);
    assert.equal(m.phase, 'play');
  }
});
test('the battle starts once everyone has seen the opening, or it has gone on long enough', () => {
  const { t, m } = setup(2);
  t.input(1, { a: 'ready' });
  t.run(2);
  assert.equal(m.phase, 'opening');
  t.input(2, { a: 'ready' });
  t.tick();
  assert.equal(m.phase, 'play');
  const slow = setup(1);
  assert.ok(slow.t.until(q => q.phase === 'play', OPENING + 1));
  assert.ok(slow.t.time > OPENING - 1);
});
test('people are shared out evenly, and robots fill the other places', () => {
  for (const n of [1, 2, 5, 8, SEATED]) {
    const { t } = setup(n);
    const { players }: View = t.view();
    assert.equal(players.length, SEATED);
    const on = [0, 1].map(team => players.filter(p => p.id > 0 && +(p.seat > 5) === team).length);
    assert.equal(on[0] + on[1], n);
    assert.ok(Math.abs(on[0] - on[1]) <= 1, on.join());
  }
});
test('a team without wizards has lost, and the room is told after a moment', () => {
  const { t, m, go } = setup(1);
  go();
  m.sim.win(1, 'wizards');
  t.tick();
  assert.equal(m.phase, 'over');
  assert.deepEqual(t.view().won, [1, 'wizards']);
  assert.equal(m.accepting(), false);
  t.run(CLOSING - 1);
  assert.equal(m.result, null);
  t.run(1.1);
  assert.equal(m.result, `The ${G.FOLK[m.sim.kinds[1]].name} win!`);
  assert.equal(t.music.cues.at(-1)!.mode, 'lobby');
});
test('someone moves by their own controls, and a robot fights for them while they say nothing', () => {
  const { t, m, go, seat } = setup(1);
  go();
  const me = m.sim.players[seat(1)];
  const from = { x: me.x, z: me.z };
  for (let seq = 1; seq <= 60; seq++) {
    t.input(1, run(seq, me.yaw));
    t.tick();
  }
  assert.ok(Math.hypot(me.x - from.x, me.z - from.z) > 2);
  assert.ok(t.own(1).ack >= 58);
  const robots = () => (m as unknown as { robots: { id: number }[] }).robots.some(r => r.id === me.id);
  assert.equal(robots(), false);
  t.run(21);
  assert.equal(robots(), true);
  t.input(1, run(61, me.yaw));
  assert.equal(robots(), false);
});
test('someone who can’t play on what they have leaves it to a robot at once', () => {
  const { t, m, go, seat } = setup(1);
  t.input(1, { a: 'rest' });
  go();
  assert.ok((m as unknown as { robots: { id: number }[] }).robots.some(r => r.id === seat(1)));
});
test('a robot that takes over a place gets a name of its own', () => {
  const { t, m, go, seat } = setup(2);
  go();
  const at = seat(1);
  t.view();
  assert.equal(m.sim.players[at].name, 'p1');
  t.remove(1);
  t.tick();
  const names = m.sim.players.map(p => p.name);
  assert.ok(!names.includes('p1'));
  assert.equal(new Set(names).size, SEATED);
});
test('the battle a browser is fed is the one on the server', () => {
  const { t, m, go } = setup(1);
  const { Mirror } = globalThis as unknown as {
    Mirror: new (
      m: object,
      send: (s: string) => void,
      clock: () => number,
    ) => {
      sim: SimClass;
      live: boolean;
      update(m: object): void;
      go(tick: number): void;
      frame(dt: number): { t: string }[];
    };
  };
  const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v));
  const f = feed();
  const first = wire(t.seen(1)[0]);
  const copy = new Mirror(
    opening(first.view, first.own, true),
    () => {},
    () => t.time * 1000,
  );
  f.from(first.view);
  go();
  let heard = 0;
  let happened = 0;
  for (let i = 0; i < 60 * 40 && m.phase === 'play'; i++) {
    t.tick();
    if (i % 2) continue;
    const { view, own } = wire(t.seen(1)[0]);
    happened += view.events.length;
    copy.update(f.next(view, own, true));
    if (!copy.live) copy.go(view.tick);
    heard += copy.frame(1 / 30).length;
  }
  for (const p of m.sim.players) {
    const q = copy.sim.players[p.id];
    assert.equal(q.name, p.name);
    assert.equal(q.role, p.role);
    // It is shown a moment late.
    if (p.alive && q.alive) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 3, `${p.name} is elsewhere`);
  }
  assert.ok(happened > 50 && heard > happened * 0.9, `${heard} of ${happened}`);
  assert.ok(copy.sim.shots.length <= m.sim.shots.length + 12);
});
test('a TV is told who has wizards left, who holds a Wellspring and who won', () => {
  const { t, m, go } = setup(1);
  go();
  const peoples = G.FOLK.map(({ name }, i) => ({ name, one: name.toLowerCase(), ui: `#${i}` }));
  const show = (v: Partial<View> = {}) =>
    coverageOf({ ...t.view(), ...v }, m.sim.players as unknown as Seen[], peoples);
  const [a, b] = m.sim.kinds.map(k => peoples[k]);
  for (const p of m.sim.players) p.alive = true;
  assert.equal(show().title, `Wizards left: ${a.name} 3, ${b.name} 3`);
  assert.equal(show().rows.length, SEATED);

  const [gone, back] = m.sim.players;
  gone.alive = back.alive = false;
  Object.assign(back, { limbo: true });
  m.sim.players[3].alive = false;
  const { title, rows } = show();
  const row = (id: number) => rows.find(r => r.id === id)!;
  assert.equal(title, `Wizards left: ${a.name} 2, ${b.name} 3`);
  assert.deepEqual([row(0).out, row(1).out, row(3).out], [true, false, false]);
  assert.match(row(1).stat, /Down$/);
  assert.match(row(3).stat, /^Warrior .* Down$/);
  assert.deepEqual([row(0).color, row(6).color], [a.ui, b.ui]);

  assert.equal(show({ held: { team: 1, left: 41.2 } }).title, `${b.name} hold the ${a.one} Wellspring · 0:42`);
  assert.equal(show({ won: [1, 'zone'] }).title, `The ${b.name} win!`);
});
