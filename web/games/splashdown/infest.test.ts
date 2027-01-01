import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from './rules.ts';
import * as G from './fight/numbers.ts';
import type { Player } from './fight/players.ts';
import type { Jumper } from './drop.ts';
import { gunWith } from './gear.ts';
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../../kit/robots.ts';
import { setup } from './testing.ts';

const LIE = R.LIES * TICK;
/** An infestation, under way, with everyone standing about in the open and `me` on Red. */
function infestation(settings: Partial<R.Settings> = {}, people = 4) {
  const it = setup({ party: R.SIDES, mode: R.INFEST, fill: 0, ...settings }, people);
  const { m, go } = it;
  go(G.COUNTDOWN + 0.1);
  for (const p of m.players) {
    const b = p.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x: m.ring.x + p.id * 3, y: 60, z: m.ring.z });
  }
  /** Soaks `on` through, with water of `by`'s. */
  const soak = (by: Player, on: Player) => {
    for (let i = 0; i < 200 && on.alive; i++) {
      on.shield = 0;
      m.strike({ b: i, by: by.id, team: by.team, gun: G.RIFLE, from: by.body }, on, [0, 0, 0], [0, 1, 0]);
    }
    assert.ok(!on.alive);
  };
  const mate = (p: Player) => m.players.find(q => q !== p && q.team === p.team)!;
  const foes = (p: Player) => m.players.filter(q => q.team !== p.team);
  return { ...it, soak, mate, foes };
}

test('whoever is soaked through gets up where they fell, on the side that did it', () => {
  const { m, go, me, soak, foes } = infestation();
  const [foe] = foes(me);
  foe.weapon.bag = [gunWith(G.PISTOL), gunWith(G.MACHINE)];
  soak(me, foe);
  assert.equal(foe.fate, '');
  assert.equal(foe.team, me.team);
  assert.equal(me.splats, 1);
  assert.equal(m.left[me.team], 3);
  assert.ok(m.finds.dropped.length, 'what they had is there for anyone');
  const own = m.viewFor(foe.id);
  assert.ok(own.down && !own.me && !own.out && own.by === me.id);
  const { x, z } = foe.body;
  const { life } = foe;
  // Coming back on the way neither puts them in the plane nor gets them up sooner.
  m.leave(foe.id);
  m.join(foe.id, foe.color);
  assert.ok(!foe.alive);
  go(LIE + 0.05);
  assert.ok(foe.alive && foe.shield > 0);
  assert.equal(foe.life, life + 1);
  assert.equal(foe.body.side, me.team);
  assert.ok(!(foe.body as Jumper).aboard && Math.hypot(foe.body.x - x, foe.body.z - z) < 1);
  assert.equal(m.wetness(foe), 0);
  assert.equal(m.view().players.find(p => p.id === foe.id)!.out, 1);
  assert.ok(m.phase.is('play'));
});

test('they can be won back, and it is over once everyone is on one side', () => {
  const { m, go, me, soak, mate, foes } = infestation();
  const friend = mate(me);
  const [a, b] = foes(me);
  soak(me, a);
  go(LIE + 0.05);
  soak(b, a);
  assert.equal(a.team, b.team);
  assert.equal(a.turned, 2);
  go(LIE + 0.05);
  soak(me, a);
  soak(friend, b);
  m.tick();
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, [G.TEAM_NAMES[me.team]]);
});

test('once time is up the bigger side wins, and level sides play on', () => {
  const { m, go, me, soak, foes } = infestation();
  m.phase.left = 1;
  go(0.2);
  assert.ok(m.phase.is('play'), 'two a side');
  soak(me, foes(me)[0]);
  m.tick();
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, [G.TEAM_NAMES[me.team]]);
});

test('the ring still puts them out for good', () => {
  const { m, go, me } = infestation();
  // The ring has nearly closed by then.
  m.phase.left = G.ticks(40);
  Object.assign(me.body, { x: m.ring.x + 100 });
  go(G.RING_OUT * TICK + 0.1);
  assert.equal(me.fate, 'ring');
  go(LIE + 1);
  assert.ok(!me.alive && m.viewFor(1).out === 'ring');
});

test('a robot fights for the side it is on now', () => {
  const { m, go, me, soak } = infestation({ party: R.TOGETHER, fill: 1 }, 1);
  const bot = m.players.find(p => isRobot(p.id) && p.team !== me.team)!;
  soak(me, bot);
  go(LIE + 0.05);
  assert.ok(bot.alive);
  assert.equal(m.crew!.robot(bot).team, me.team);
  assert.ok(m.crew!.mates(bot).includes(me));
});

test('otherwise one life is all there is', () => {
  const { me, soak, foes } = infestation({ mode: R.LAST });
  const [foe] = foes(me);
  // Once down and once for good (rescue/).
  soak(me, foe);
  assert.equal(foe.fate, 'splat');
  assert.notEqual(foe.team, me.team);
  assert.equal(me.splats, 1);
});

// ---- With every one of them standing alone at first
const alone = (settings: Partial<R.Settings> = {}, people = 4) => infestation({ party: R.SOLO, ...settings }, people);

test('alone, each begins a side of their own, and whoever they soak through joins it', () => {
  const { m, go, me, soak, foes } = alone();
  assert.ok(m.infests);
  assert.equal(new Set(m.players.map(p => p.team)).size, 4);
  assert.equal(m.view().teams, undefined);
  assert.deepEqual(
    m.view().camps!.map(c => [c.name, c.left]),
    [1, 2, 3, 4].map(n => [`P${n}’s side`, 1]),
  );
  const [a, b] = foes(me);
  soak(me, a);
  assert.equal(a.fate, '');
  assert.equal(a.team, me.team);
  go(LIE + 0.05);
  assert.ok(a.alive);
  assert.equal(a.body.side, me.team);
  const [first] = m.view().camps!;
  assert.deepEqual([first.name, first.left], ['P1’s side', 2]);
  // Whoever joined brings others over to the same side.
  soak(a, b);
  assert.equal(b.team, me.team);
  assert.ok(m.phase.is('play'));
});

test('alone, it is over once everyone is on one side, which wins by the name of whoever began it', () => {
  const { m, me, soak, foes } = alone({}, 3);
  const [a, b] = foes(me);
  soak(me, a);
  soak(me, b);
  m.tick();
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, ['P1’s side']);
});

test('alone, the biggest side wins once time is up, and level ones play on', () => {
  const { m, go, me, soak, foes } = alone();
  m.phase.left = 1;
  go(0.2);
  assert.ok(m.phase.is('play'), 'one a side');
  soak(me, foes(me)[0]);
  m.tick();
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, ['P1’s side']);
});

test('alone, robots begin sides too, and fight for the one they are on', () => {
  const { m, go, me, soak } = alone({ fill: 1 }, 1);
  assert.equal(new Set(m.players.map(p => p.team)).size, m.players.length);
  for (const p of m.players) if (isRobot(p.id)) assert.equal(m.crew!.robot(p).team, p.team);
  const bot = m.players.find(p => isRobot(p.id))!;
  soak(me, bot);
  go(LIE + 0.05);
  assert.equal(m.crew!.robot(bot).team, me.team);
  assert.ok(m.crew!.mates(bot).includes(me));
});

test('alone, whoever comes before it starts gets a side as well', () => {
  const { m } = setup({ party: R.SOLO, mode: R.INFEST, fill: 1 }, 1);
  m.join(9, 3);
  assert.equal(new Set(m.players.map(p => p.team)).size, m.players.length);
  for (const p of m.players) {
    assert.equal(p.body.side, p.team);
    if (isRobot(p.id)) assert.equal(m.crew!.robot(p).team, p.team);
  }
});
