import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { dice } from '../../../kit/testing/match.ts';
import { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { groundAt, segment, waterAt } from '../../../engine/world.ts';
import { codeOf, named } from '../dress/deal.ts';
import { PLACES } from '../dress/places.ts';
import { withDress } from '../dress/world.ts';
import { GIVE } from '../folk/act.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import type { Host } from '../parts.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { cellAt, landOf } from '../wildlife/land.ts';
import { FINDS, dealFinds, numberOf } from './finds.ts';
import { onto } from './judge.ts';
import { APART, choose } from './lie.ts';
import * as M from './models.ts';
import { sketch } from './pen/ink.ts';
import { plot } from './pen/plot.ts';
import { LAND } from './pen/raster.ts';
import { rising } from './rising.ts';
import { hunt, scoutHunt } from './server.ts';
import { BOTTLE, CLUE, CRAB, DIGS, EMPTIED, HOLE, KEPT, LOOSE, PINNED, STROKE, type Mine, type Told } from './told.ts';
import { diggable, dressed, stands, viewsOf } from './views.ts';

const world = island();
const land = landOf(world);
scoutHunt(world, Infinity);
const views = viewsOf(world);
const robot = -1;
const someone = (id: number, x = 0, y = 500, z = 0) =>
  ({
    id,
    team: -1,
    alive: true,
    away: false,
    yaw: 0,
    pitch: 0,
    near: new Map(),
    weapon: P.newWeapon(G.PISTOL),
    body: { ...P.newBody(x, y, z), ground: true },
  }) as unknown as Player & { body: Jumper };
/** Somebody who lives there, whose crate is at `x`, `z`. */
const local = (who: number, x: number, z: number) => {
  const l = Array<number>(18).fill(0);
  l[0] = who;
  l[5] = x * 10;
  l[6] = groundAt(world, x, z) * 10;
  l[7] = z * 10;
  const f = { who: l, acts: [[0, 0]] };
  return { f, view: () => ({ folk: f }) as never };
};
function match({
  only = undefined as number[] | undefined,
  people = [someone(1)],
  seed = 3,
  folk = null as ReturnType<typeof local> | null,
  inside = () => true as boolean,
  on = world,
} = {}) {
  const deeds: [number, string, number][] = [];
  const laid: { kind: string; at: readonly number[] }[] = [];
  const h = {
    world: on,
    players: people,
    rnd: dice(seed),
    ticks: 100,
    played: 200,
    over: false,
    ring: null,
    inside,
    reached: () => [],
    find: (id: number) => people.find(p => p.id === id),
    did: (p: Player, what: string, n: number) => {
      deeds.push([p.id, what, n]);
    },
    lay: (kind: string, at: readonly number[]) => laid.push({ kind, at }),
  };
  const part = finish(hunt(h as unknown as Host, world, [{ x: seed, z: 0, room: 1 }], folk, only));
  const told = () => part.view() as Told;
  const own = (id = 1) => part.own!(id) as Mine;
  return {
    h,
    part,
    deeds,
    laid,
    people,
    me: people[0],
    told,
    own,
    wait(seconds: number, each?: () => void) {
      for (let i = 0; i < seconds / TICK; i++) {
        h.ticks++;
        each?.();
        part.tick!();
      }
    },
    stand(p: Player, at: { x: number; y: number; z: number }) {
      Object.assign(p.body, { x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, ground: true });
    },
    /** Has them walk up to the first clue there is. */ take(p: Player, n = 0) {
      const c = part.clues[n];
      this.stand(p, {
        x: c.x + Math.sin(c.yaw) * (c.how === PINNED ? 0.6 : 0),
        y: c.how === PINNED ? c.y - 1.5 : c.y,
        z: c.z + Math.cos(c.yaw) * (c.how === PINNED ? 0.6 : 0),
      });
      this.wait(0.2);
    },
    /** Digs until something is up, a press for each spadeful. */ dig(p: Player) {
      for (let i = 0; i < DIGS; i++) {
        assert.ok(part.press!(p), `spadeful ${i + 1}`);
        this.wait((STROKE + 1) * TICK);
      }
    },
  };
}
const crossOf = (l: readonly number[]) => ({ x: l[6], y: l[7], z: l[8] });

test('there are plenty of places worth a sketch, all over the island, each with its cross on open ground in plain sight and something to know it by', () => {
  assert.ok(views.length >= 55, `${views.length}`);
  assert.ok(new Set(views.map(v => v.of)).size >= 32);
  for (const quarter of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    assert.ok(views.filter(v => v.cross.x * quarter[0] > 0 && v.cross.z * quarter[1] > 0).length >= 6, `${quarter}`);
  for (const v of views) {
    const what = `${v.of} at ${v.cross.x}, ${v.cross.z}`;
    const [x, y] = onto(v, v.cross, 880, 640);
    assert.ok(diggable(world, land, v.cross.x, v.cross.z), what);
    assert.ok(x > 60 && x < 820 && y > 40 && y < 600, what);
    assert.equal(segment(world, v.x, v.y, v.z, v.cross.x, v.cross.y + 0.2, v.cross.z), null, what);
    assert.ok(P.fits(world, v.cross.x, v.cross.y + 0.02, v.cross.z), what);
  }
});
test('a sketch comes out the same every time, a little at a time, with ink on it and a red cross where its cross is', () => {
  const v = views[0];
  const draw = () => {
    const g = sketch(world, { ...v, seed: 5 }, 330, 240);
    let n = 0;
    for (;;) {
      const q = g.next();
      n++;
      if (q.done) return { p: q.value, n };
    }
  };
  const a = draw();
  const b = draw();
  assert.ok(a.n > 20);
  assert.deepEqual(a.p.data, b.p.data);
  const [x, y] = onto(v, v.cross, 330, 240);
  const i = (Math.round(y) * 330 + Math.round(x)) * 4;
  assert.ok(a.p.data[i] > 150 && a.p.data[i + 1] < 90, 'red there');
  let dark = 0;
  for (let o = 0; o < a.p.data.length; o += 4) {
    if (a.p.data[o + 3] > 200 && a.p.data[o] < 130 && a.p.data[o + 2] > 40) dark++;
  }
  assert.ok(dark > 1500, `${dark} dots of ink`);
});
/** The island with every place that can be found in another state in one, for as many states as any has. */
const others = [1, 2, 3]
  .map(n => codeOf(PLACES.map(p => (p.states[n - 1] ? n : 0))))
  .filter(Boolean)
  .map(code => withDress(world, code));
test('wherever a place is found in another state, nobody is sent to dig under what is there now, or given a sketch with it in the way', () => {
  let less = 0;
  for (const w of others) {
    const l = landOf(w);
    const will = views.filter(v => stands(w, l, v));
    less += views.length - will.length;
    assert.ok(will.length >= views.length * 0.8, `${will.length} of ${views.length} will do`);
    for (const v of will) {
      const what = `${v.of} at ${v.cross.x}, ${v.cross.z}`;
      const [x, y, far] = onto(v, v.cross, 96, 70);
      const draw = plot(w, v, 96, 70, { shaded: false, far: 60 });
      assert.ok(
        P.fits(w, v.cross.x, v.cross.y + 0.02, v.cross.z) && groundAt(w, v.cross.x, v.cross.z) === v.cross.y,
        what,
      );
      assert.equal(waterAt(w, v.cross.x, v.cross.y + 0.1, v.cross.z), undefined, what);
      let q = draw.next();
      while (!q.done) q = draw.next();
      let fresh = 0;
      for (const p of q.value.page.part) {
        if (p > world.boxes.length) fresh++;
      }
      assert.ok(fresh < 96 * 70 * 0.2, `${what} has ${fresh} dots of what is new in it`);
      for (const [i, k] of [
        [0, 0],
        [-4, 0],
        [4, 0],
        [0, -2],
        [0, 2],
      ]) {
        const o = Math.round(y + k) * 96 + Math.round(x + i);
        assert.ok(q.value.page.kind[o] === LAND && Math.abs(1 / q.value.page.near[o] - far) < 5.6, `${what} is hidden`);
      }
    }
    for (let seed = 1; seed <= 12; seed++) {
      const m = match({ on: w, only: [BOTTLE, PINNED, CRAB], seed });
      assert.ok(m.part.clues.length >= 2);
      for (const c of m.part.clues) assert.ok(!dressed(w, c.x, c.y, c.z, 0.3), `clue ${c.how} at ${c.x}, ${c.z}`);
      m.take(m.me);
      const { x, z } = crossOf(m.own().sketch!);
      assert.ok(
        will.some(v => v.cross.x === x && v.cross.z === z),
        `sent to ${x}, ${z}`,
      );
    }
  }
  assert.ok(less >= 6, `${less} left out`);
  // Ice over a lake is no place to dig, though there is a floor to stand on, and nor is a crate.
  const ice = withDress(world, named(['frozen']));
  const f = ice.floors![0];
  assert.ok(!diggable(ice, landOf(ice), (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2));
});
test('over many matches there are two to four clues, well apart, of all sorts, each somewhere it would be', () => {
  const sorts = new Map<number, number>();
  const many = new Set<number>();
  const places = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const { part } = match({ seed, folk: local(2, 6, -20) });
    many.add(part.clues.length);
    assert.ok(part.clues.length >= 1 && part.clues.length <= 4);
    for (const c of part.clues) {
      sorts.set(c.how, (sorts.get(c.how) ?? 0) + 1);
      places.add(`${Math.round(c.x)} ${Math.round(c.z)}`);
      const n = cellAt(land, c.x, c.z);
      if (c.how === BOTTLE) {
        const deep = waterAt(world, c.x, land.y[n] + 0.1, c.z)! - land.y[n];
        assert.ok(deep > 0.3 && deep < 1.2, 'in water to wade in');
      }
      if (c.how === PINNED)
        assert.ok(
          [0.8, 0.9, 1].some(d => {
            const x = c.x + Math.sin(c.yaw) * d;
            const z = c.z + Math.cos(c.yaw) * d;
            const foot = groundAt(world, x, z);
            return c.y - foot > 0.85 && c.y - foot < 2.1 && P.fits(world, x, foot + 0.02, z);
          }),
          'room to stand at it',
        );
      if (c.how === CRAB) assert.ok(P.fits(world, c.x, c.y + 0.02, c.z));
      if (c.how !== KEPT) {
        for (const o of part.clues) assert.ok(o === c || o.how === KEPT || Math.hypot(o.x - c.x, o.z - c.z) > APART);
      }
    }
  }
  assert.equal(many.size >= 3, true);
  for (const how of [BOTTLE, PINNED, CRAB, KEPT]) assert.ok((sorts.get(how) ?? 0) > 20, `${how}: ${sorts.get(how)}`);
  assert.ok(places.size > 90);
});
test('whoever walks into a clue has it, and it leads somewhere else that the ring leaves them time to get to and dig', () => {
  const to = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const m = match({ only: [BOTTLE], seed });
    const from = { ...m.part.clues[0] };
    assert.deepEqual(m.own(), {});
    m.take(m.me);
    const { sketch: l } = m.own();
    assert.ok(l && l.length === 10);
    assert.equal(m.part.clues.length, 0);
    assert.deepEqual(m.told().sketched, [1]);
    const c = crossOf(l);
    const d = Math.hypot(c.x - from.x, c.z - from.z);
    assert.ok(d > 30 && d < 420, `${d} m`);
    to.add(m.part.caches[0].view.of);
  }
  assert.ok(to.size > 15, `${to.size} different places`);
  // The ring leaves only the west of it.
  for (let seed = 1; seed <= 12; seed++) {
    const v = choose(
      views,
      { x: 0, z: 0 },
      x => x < -60,
      dice(seed),
      () => false,
    );
    assert.ok(v && v.cross.x < -60);
  }
  assert.equal(
    choose(
      views,
      { x: 0, z: 0 },
      () => false,
      dice(1),
      () => false,
    ),
    null,
  );
});
test('with nowhere left in the ring to send anybody the ink has run, and a while later they have nothing', () => {
  const m = match({ only: [BOTTLE], inside: () => false });
  m.take(m.me);
  assert.deepEqual(m.own().sketch, []);
  assert.deepEqual(m.told().sketched, []);
  m.wait(5);
  assert.equal(m.own().sketch, undefined);
  assert.equal(m.part.clues.length, 0);
});
test('one clue at a time: another is only had by asking, and the old one is left lying, still leading where it did', () => {
  const m = match({ only: [BOTTLE, PINNED] });
  m.take(m.me);
  const first = m.own().sketch!;
  m.take(m.me);
  assert.deepEqual(m.own().sketch, first, 'walking by it is not enough');
  assert.equal(m.part.clues.length, 1);
  assert.ok(m.part.reach!(m.me));
  assert.ok(m.part.press!(m.me));
  const second = m.own().sketch!;
  assert.notDeepEqual(second, first);
  assert.deepEqual(
    m.part.clues.map(c => c.how),
    [LOOSE],
  );
  m.part.out!(m.me);
  assert.equal(m.own().sketch, undefined);
  assert.equal(m.part.clues.length, 2, 'and what they hold is dropped if they are soaked through');
  m.me.alive = false;
  const o = someone(2);
  m.people.push(o);
  m.stand(o, m.part.clues[0]);
  m.wait(0.2);
  assert.deepEqual(m.own(2).sketch!.slice(0, 9), first.slice(0, 9), 'whoever comes along has the same one');
});
test('five spadefuls bring something up, with or without the sketch, and what is with it lies about for anybody', () => {
  const m = match({ only: [BOTTLE], people: [someone(1), someone(2)] });
  const [a, b] = m.people;
  m.take(a);
  const at = crossOf(m.own().sketch!);
  assert.equal(m.part.press!(b), false, 'nothing is under there');
  m.stand(b, at);
  m.wait(0.1);
  assert.deepEqual(m.own(2).patch, [at.x, at.y, at.z]);
  assert.equal(m.own(1).patch, undefined);
  m.dig(b);
  assert.deepEqual(m.told().sketched, [], 'the sketch is no use to anybody now');
  const h = m.told().holes;
  assert.equal(h.length, HOLE);
  assert.equal(h[4], DIGS);
  assert.ok(h[6] > 0);
  assert.deepEqual(m.deeds, [[2, 'dig', h[6] - 1]]);
  assert.equal(m.laid.length, 0);
  m.wait(EMPTIED + 0.1);
  assert.ok(m.laid.length >= 1);
  assert.deepEqual(m.told().heaved, []);
  for (const o of m.laid) assert.ok(Math.hypot(o.at[0] - at.x, o.at[2] - at.z) < 6);
  m.stand(b, at);
  assert.equal(m.part.press!(b), false, 'there is only one thing under there');
});
test('digging stops if they shoot or wander off, or take a step once it is all dug, and what is dug stays dug', () => {
  const m = match({ only: [BOTTLE] });
  m.take(m.me);
  const at = crossOf(m.own().sketch!);
  m.stand(m.me, at);
  m.part.press!(m.me);
  m.wait(0.4);
  assert.equal(m.told().spades[0], 1);
  assert.equal(m.told().holes[4], 1);
  m.part.moved!(m.me, { ...K.IDLE, b: K.FIRE });
  assert.deepEqual(m.told().spades, []);
  m.part.press!(m.me);
  m.stand(m.me, { ...at, x: at.x + 3 });
  m.wait(0.1);
  assert.deepEqual(m.told().spades, []);
  assert.equal(m.told().holes[4], 1);
  m.stand(m.me, at);
  m.part.press!(m.me);
  m.wait(0.4);
  m.part.moved!(m.me, { ...K.IDLE, fwd: 1 });
  assert.equal(m.told().spades[0], 1, 'a step does not put them off');
  m.wait(2);
  m.stand(m.me, at);
  m.me.body.mount = {} as never;
  assert.equal(m.part.press!(m.me), false, 'nobody digs from a horse');
  delete m.me.body.mount;
  for (let i = 2; i < DIGS; i++) {
    m.part.press!(m.me);
    m.wait((STROKE + 1) * TICK);
  }
  assert.equal(m.told().holes[4], DIGS);
  assert.equal(m.told().spades[0], 1, 'they look at what has come up');
  m.part.moved!(m.me, { ...K.IDLE, fwd: 1 });
  assert.deepEqual(m.told().spades, []);
});
test('some sketches lead to a second, and the second to the best there is', () => {
  let again = 0;
  const n = 60;
  const seen = new Set<number>();
  for (let seed = 1; seed <= n; seed++) {
    const m = match({ only: [BOTTLE], seed });
    m.take(m.me);
    m.stand(m.me, crossOf(m.own().sketch!));
    m.dig(m.me);
    const what = m.told().holes[6] - 1;
    seen.add(what);
    if (what !== numberOf('tube')) continue;
    again++;
    m.wait(EMPTIED);
    const l = m.own().sketch!;
    assert.ok(l, 'it is in their hands');
    m.stand(m.me, crossOf(l));
    m.laid.length = 0;
    m.dig(m.me);
    assert.equal(m.told().holes[HOLE + 6] - 1, numberOf('hoard'));
    m.wait(EMPTIED + 0.1);
    assert.ok(m.laid.filter(o => o.kind.startsWith('gold')).length >= 2);
  }
  assert.ok(again > n * 0.12 && again < n * 0.45, `${again} of ${n}`);
  assert.ok(seen.size > 12, `${seen.size} different things`);
});
test('there are a dozen things or more to find, all worth the walk, and none twice in a match', () => {
  assert.ok(FINDS.length >= 14);
  const l = dealFinds(dice(4));
  assert.equal(new Set(l).size, l.length);
  assert.equal(l.length, FINDS.filter(f => f.odds).length);
});
test('a mole shoves whoever woke him, and a burst main throws whoever steps in it, until it runs dry', () => {
  for (const id of ['mole', 'main'] as const) {
    for (let seed = 1, done = false; !done && seed < 300; seed++) {
      const m = match({ only: [BOTTLE], seed });
      m.take(m.me);
      const at = crossOf(m.own().sketch!);
      m.stand(m.me, at);
      m.dig(m.me);
      if (m.told().holes[6] - 1 !== numberOf(id)) continue;
      done = true;
      m.stand(m.me, { ...at, x: at.x + 0.3 });
      m.wait(0.9);
      assert.ok(m.me.body.vy > 3, id);
      m.stand(m.me, at);
      m.me.weapon.ammo = 1;
      m.wait(2);
      assert.equal(m.me.body.vy > 3, id === 'main');
      if (id === 'main')
        assert.equal(m.me.weapon.ammo, m.me.weapon.hopper, 'and there is water in it for whoever wants some');
      m.wait(30);
      m.stand(m.me, at);
      m.wait(2);
      assert.equal(m.me.body.vy, 0);
    }
  }
});
test('a crab keeps out of reach of a walk, gets tired, and lets go if it is hit', () => {
  const m = match({ only: [CRAB] });
  const c = m.part.clues[0];
  const from = { x: c.x, z: c.z };
  m.wait(3);
  assert.deepEqual({ x: c.x, z: c.z }, from, 'left alone it stays put');
  let ran = 0;
  for (let i = 0; i < 20; i++) {
    m.stand(m.me, { x: c.x + 3, y: c.y, z: c.z });
    const x = c.x;
    const z = c.z;
    m.wait(1);
    ran += Math.hypot(c.x - x, c.z - z);
    assert.ok(Math.hypot(c.x - from.x, c.z - from.z) < 14.5);
    const n = cellAt(land, c.x, c.z);
    assert.ok(land.wide[n] >= 1 && Math.abs(land.y[n] - c.y) < 0.01, 'on open ground');
  }
  assert.ok(ran > 12, `${ran} m`);
  assert.ok(m.part.blocks!(c.x - 5, c.y + 0.35, c.z, 10, 0, 0) !== null);
  m.part.hit!(m.me, [c.x, c.y, c.z]);
  assert.deepEqual(
    m.part.clues.map(q => q.how),
    [LOOSE],
  );
  // Somebody who runs at it catches it up.
  const n = match({ only: [CRAB], seed: 8 });
  const q = n.part.clues[0];
  n.stand(n.me, { x: q.x + 6, y: q.y, z: q.z });
  n.wait(12, () => {
    const b = n.me.body;
    const d = Math.hypot(q.x - b.x, q.z - b.z);
    if (d > 0.1) {
      b.x += ((q.x - b.x) / d) * 6 * TICK;
      b.z += ((q.z - b.z) / d) * 6 * TICK;
      b.y = q.y;
    }
  });
  assert.ok(n.own().sketch);
});
test('somebody who lives there gives theirs to whoever does them a favour or swaps with them, and it is anybody’s once they have gone', () => {
  const folk = local(5, 6, -20);
  const m = match({ only: [KEPT], folk });
  const c = m.part.clues[0];
  m.stand(m.me, c);
  m.wait(1);
  assert.equal(m.own().sketch, undefined, 'it is not for the taking');
  m.part.did!(m.me, 'favour', 4);
  m.wait(1);
  assert.equal(m.own().sketch, undefined, 'nor from anybody else');
  m.part.did!(m.me, 'favour', 5);
  m.wait(1);
  assert.ok(m.own().sketch);
  const gone = local(5, 6, -20);
  const n = match({ only: [KEPT], folk: gone });
  gone.f.acts = [[GIVE, 0]];
  n.wait(1.1);
  assert.equal(n.part.clues[0].how, KEPT);
  gone.f.acts = [[17, 0]];
  n.wait(1.1);
  assert.equal(n.part.clues[0].how, LOOSE);
  n.take(n.me);
  assert.ok(n.own().sketch);
});
test('the great wave leaves a bottle where it has been', () => {
  const m = match({ only: [] });
  for (let i = 0; i < 40; i++) {
    m.part.soaked!((_x, y) => y < 6);
    m.wait(0.5);
  }
  assert.equal(m.part.clues.length, 0);
  m.wait(16);
  const [c] = m.part.clues;
  assert.equal(c.how, BOTTLE);
  assert.equal(waterAt(world, c.x, c.y + 0.1, c.z), undefined);
  m.take(m.me);
  assert.ok(m.own().sketch);
});
test('a robot now and then goes for one nobody is by, digs where it says, and leaves the rest to people', () => {
  let went = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const bot = someone(robot);
    const m = match({ only: [PINNED, BOTTLE], seed, people: [bot, someone(robot - 1)] });
    const c = m.part.clues[0];
    m.stand(bot, { x: c.x + 20, y: groundAt(world, c.x + 20, c.z), z: c.z });
    let to = null;
    for (let i = 0; i < 12 && !to; i++) {
      m.wait(1);
      to = m.part.quest!(bot);
    }
    if (!to) continue;
    went++;
    assert.ok(Math.hypot(to.x - c.x, to.z - c.z) < 1.2);
    m.stand(bot, to);
    m.wait(0.3);
    assert.deepEqual(m.told().sketched, [robot]);
    const o = m.part.quest!(bot)!;
    m.stand(bot, o);
    m.wait(8, () => {
      m.part.steps!(bot);
    });
    assert.equal(m.told().holes[4], DIGS);
    assert.equal(m.part.clues.length >= 1, true);
    m.stand(m.people[1], m.part.clues[0]);
    for (let i = 0; i < 12; i++) {
      m.wait(1);
      assert.equal(m.part.quest!(m.people[1]), null, 'one is as many as they have');
    }
  }
  assert.ok(went > 6 && went < 22, `${went} of 24`);
  // Not with a person standing by.
  const bot = someone(robot);
  const me = someone(1);
  const m = match({ only: [PINNED], people: [bot, me] });
  const c = m.part.clues[0];
  m.stand(bot, { ...c, x: c.x + 20 });
  m.stand(me, { ...c, x: c.x + 10 });
  for (let i = 0; i < 12; i++) {
    m.wait(1);
    assert.equal(m.part.quest!(bot), null);
  }
});
test('in a real match, somebody who picks one up and goes where it is drawn digs up what is there', () => {
  const ctx = {
    settings: { ...R.defaults(), twist: NONE, fill: 0 },
    players: () => [{ id: 1, name: 'A', color: 0, connected: true }],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const easy = (m: Splashdown) => {
    const { clues: l } = m.view();
    return l.findIndex((how, j) => j % CLUE === 1 && [BOTTLE, PINNED].includes(how)) - 1;
  };
  // Some matches have only a crab's and somebody's own.
  let seed = 21;
  let m = new Splashdown(ctx, dice(seed));
  while (easy(m) < 0 && seed < 40) m = new Splashdown(ctx, dice(++seed));
  const p = m.find(1)!;
  const b = p.body as Jumper;
  let seq = 0;
  const go = (seconds: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] } as never);
      m.tick();
    }
  };
  go(G.COUNTDOWN + 1);
  delete b.aboard;
  const put = (x: number, y: number, z: number) => {
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
    go(0.4);
  };
  const v = m.view();
  const i = easy(m);
  assert.ok(i >= 0);
  const [, how, x, y, z, yaw] = v.clues.slice(i, i + CLUE);
  const a = how === PINNED ? yaw / 100 : 0;
  put(
    x + (how === PINNED ? Math.sin(a) * 0.7 : 0),
    how === PINNED ? y - 1.45 : y - 0.6,
    z + (how === PINNED ? Math.cos(a) * 0.7 : 0),
  );
  const { sketch: l } = m.viewFor(1);
  assert.ok(l?.length);
  const at = crossOf(l!);
  put(at.x, at.y + 0.02, at.z);
  assert.ok(m.viewFor(1).patch);
  for (let n = 0; n < DIGS; n++) {
    go(TICK, { b: K.DROP });
    go(STROKE * TICK);
  }
  assert.equal(m.view().holes[4], DIGS);
  const lay = m.finds.dropped.length;
  go(EMPTIED + 0.2);
  assert.ok(m.finds.dropped.length > lay || m.view().dropped.length > 0 || (p.weapon.bag?.length ?? 0) > 1);
});
test('everything there is to come by, dig with or dig up can be drawn at any moment, out of not too many boxes, and comes to rest', () => {
  let n = 0;
  let all = '';
  const r = new Rig((m, w, h, d, c) => {
    n++;
    assert.ok(
      m.every(Number.isFinite) && w >= 0 && h >= 0 && d >= 0 && /^#[0-9a-f]{3,6}$/.test(c),
      `${w} ${h} ${d} ${c}`,
    );
    all += `${m[9].toFixed(2)} ${m[10].toFixed(2)} ${m[11].toFixed(2)};`;
  });
  const count = (what: string, most: number, draw: () => void) => {
    n = 0;
    all = '';
    r.reset();
    draw();
    assert.ok(n > 0 && n <= most, `${what}: ${n} boxes`);
    return all;
  };
  FINDS.forEach((f, i) => {
    const at = (t: number, clock = t) =>
      count(f.id, 330, () => rising(r, i, { t, real: t, clock, n: 7, soil: M.EARTH, lit() {} }));
    for (let t = 0; t < 30; t += 0.17) at(t + 0.01);
    assert.equal(at(70, 1), at(90, 1), `${f.id} lies still in the end`);
  });
  for (let t = 0; t < 9; t += 0.37) {
    for (const far of [0, 1, 2]) {
      count('bottle', 80, () => M.bottle(r, t, far > 0, 3, far));
      count('pinned', 40, () => M.pinned(r, t, 3, far));
      count('loose', 40, () => M.loose(r, t, 4, false, far));
      count('crab', 90, () => M.thief(r, t, 2, t % 2 > 1 ? 1 : 0, t, far));
      count('hole', 90, () => M.hole(r, M.EARTH, 1 + (Math.floor(t) % DIGS), 5, far));
      count('hatchling', 50, () => M.hatchling(r, t, 1, t, 3));
    }
  }
  for (let u = 0; u <= 1; u += 0.05) {
    const w = M.swing(u, -1, { hold: [0, 0, 0], tip: [0, 0, 0], lean: 0, load: 0 });
    assert.ok(Math.abs(Math.hypot(...w.tip.map((v, i) => v - w.hold[i])) - 1.1) < 0.25, 'as long as a spade');
    count('spade', 40, () => M.swung(r, w, M.EARTH));
  }
});
