// What every game must get right, whatever it is about. Each function plays matches and throws if something is wrong.
import assert from 'node:assert/strict';
import { SEATS, SPECTATOR, type Setting } from '../../shared/protocol.ts';
import { lagged } from './lag.ts';
import {
  everyoneSees,
  fewest,
  isListed,
  kindOf,
  mostPlayers,
  nameOf,
  phaseOf,
  plays,
  sound,
  start,
  toPlay,
  type Profile,
} from './profile.ts';

export { survivesGarbage } from './garbage.ts';
export { sound, type Profile } from './profile.ts';

/** Someone turns up at any point, plays, and is sent everything. */
export function joinsMidMatch(p: Profile) {
  for (const when of ['start', 'play', 'late']) {
    const t = start(p, 2);
    const first = Object.keys(t.view());
    if (when !== 'start') toPlay(p, t);
    if (when === 'late') plays(p, t, 3);
    const q = t.join();
    const next = t.view();
    for (const k of first) assert.ok(k in next, `${nameOf(p)}: after a join at ${when} the view has no ${k}`);
    everyoneSees(t);
    plays(p, t, 2);
    everyoneSees(t);
    // Until the room is full, as many as fit.
    while (t.people.length < SEATS) t.join();
    plays(p, t, 2);
    everyoneSees(t);
    t.remove(q.id);
    plays(p, t, 1);
  }
}
/** A dropped connection, a reload, and a second tab. */
export function leavesAndRejoins(p: Profile) {
  const t = start(p, 3);
  toPlay(p, t);
  const id = t.people[0].id;
  const others = t.people.slice(1).map(q => q.id);
  const seq = { n: 0 };
  plays(p, t, 2, undefined, seq);
  const was = p.ack?.(t.own(id));
  const was0 = p.ack && p.ack(t.own(others[0]));
  t.leave(id);
  everyoneSees(t);
  plays(p, t, 1, others, seq);
  t.join(id);
  everyoneSees(t);
  assert.equal(t.people.length, others.length + 1);
  // A reloaded page counts its inputs from the start again.
  if (p.ack && !t.over && phaseOf(t) === p.play) {
    assert.ok(was! > 20, `${nameOf(p)} heard nothing before: ${was}`);
    assert.ok(p.ack(t.own(others[0])) >= was0!, 'the others are still heard');
    plays(p, t, 1, [id]);
    const now = p.ack(t.own(id));
    assert.ok(now > 5 && now <= 62, `${nameOf(p)} heard ${now} after a reload, ${was} before`);
    t.join(id); // the same person opens another tab
    plays(p, t, 1, [id]);
    assert.ok(p.ack(t.own(id)) > 5, `${nameOf(p)} is deaf to a second tab`);
  }
  for (let i = 0; i < 5; i++) {
    t.leave(id);
    t.tick(2);
    t.join(id);
    t.tick();
  }
  t.leave(id);
  t.leave(id);
  t.tick(); // twice is once
  everyoneSees(t);
}
/** Someone goes for good. They are no longer listed, and what they left behind holds up. */
export function removes(p: Profile) {
  for (const who of [0, 1, 2]) {
    const t = start(p, fewest(p) + 2);
    const id = t.people[Math.min(who, t.people.length - 1)].id;
    toPlay(p, t);
    plays(p, t, 2);
    t.remove(id);
    everyoneSees(t);
    assert.ok(
      !isListed(p, t, id) || phaseOf(t) === 'over' || t.people.length === 0,
      `${nameOf(p)} still lists someone who left`,
    );
    plays(p, t, 2);
    t.input(id, p.inputs(t.view(), t.own(id), id, 1)[0]);
    t.lucky(() => t.m.leave(id));
    t.lucky(() => t.m.remove(id));
    t.lucky(() => t.m.remove(424242));
    t.tick(2);
    everyoneSees(t);
    // Someone else has their color now.
    if (t.people.length < SEATS) {
      t.join();
      plays(p, t, 1);
      everyoneSees(t);
    }
  }
}
/** The room empties, one at a time or all at once, for good or not. */
export function allLeave(p: Profile) {
  for (const back of [true, false]) {
    const t = start(p, 2);
    toPlay(p, t);
    plays(p, t, 1);
    const ids = t.people.map(q => q.id);
    for (const id of ids) {
      t.leave(id);
      t.tick(3);
    }
    t.run(5);
    everyoneSees(t);
    for (const id of ids) {
      if (back) t.join(id);
      else t.remove(id);
    }
    everyoneSees(t);
    t.run(5);
    everyoneSees(t);
  }
}
/** Everyone who started is gone and everyone there came later. */
export function everyoneReplaced(p: Profile) {
  const t = start(p, 2);
  const old = t.people.map(q => q.id);
  toPlay(p, t);
  plays(p, t, 1);
  for (const id of old) {
    t.join();
    t.remove(id);
    plays(p, t, 0.5);
    everyoneSees(t);
  }
  plays(p, t, 2);
  for (const id of old) assert.ok(!isListed(p, t, id) || phaseOf(t) === 'over');
  t.run(5);
  everyoneSees(t);
}

/** Every setting at its first and last choice, on its own and all together, with robots and without. */
export function viewsAreSound(p: Profile) {
  const each = Object.entries(p.game.info.settings);
  const allAt = (choice: (o: Setting['options']) => Setting['options'][number]) =>
    Object.fromEntries(each.map(([key, setting]) => [key, choice(setting.options)[0]]));
  const oneByOne = each.flatMap(([key, setting]) => setting.options.map(([value]) => ({ [key]: value })));
  for (const settings of [
    {},
    allAt(options => options[0]),
    allAt(options => options.at(-1)!),
    // Every one would take too long.
    ...oneByOne.filter((_, i) => i % 3 === 0),
  ]) {
    const t = start(p, 2, settings);
    everyoneSees(t);
    t.tick(30);
    everyoneSees(t);
  }
  for (const n of [fewest(p), mostPlayers(p)]) {
    const t = start(p, n, p.robots);
    toPlay(p, t);
    plays(p, t, 4);
    everyoneSees(t);
  }
}
/**
 * A game whose views travel in another shape can unpack what it packs, and each view comes back as JSON has it, key
 * order included, with nothing either was given changed. Nothing to keep for any other game.
 */
export function unpacks(p: Profile) {
  const w = p.game.wire;
  if (!w) return;
  assert.equal(typeof w.pack, 'function', `${nameOf(p)} has no pack`);
  assert.equal(typeof w.unpack, 'function', `${nameOf(p)} packs its views but can't unpack them`);
  const t = start(p, mostPlayers(p), p.robots);
  const check = (v: unknown) => {
    const was = JSON.stringify(v);
    const sent = JSON.stringify(w.pack(v));
    const got = JSON.parse(sent);
    assert.equal(JSON.stringify(v), was, `${nameOf(p)}: pack changed the view`);
    assert.equal(JSON.stringify(w.unpack(got)), was, `${nameOf(p)}: unpacked`);
    assert.equal(JSON.stringify(got), sent, `${nameOf(p)}: unpack changed what it was sent`);
  };
  check(t.view());
  toPlay(p, t);
  for (let i = 0; i < 8; i++) {
    plays(p, t, 2);
    check(t.view());
  }
  t.join();
  check(t.view());
  check(t.watch().view);
}
/** A spectator is sent the same things as everyone else, and nothing only one player knows. */
export function spectatorsSee(p: Profile) {
  const t = start(p, 3);
  const first = Object.keys(t.view());
  const check = () => {
    const before = t.view();
    const { view, own } = t.watch();
    sound({ view, own });
    for (const k of first) assert.ok(k in view, `${nameOf(p)}: a spectator's first view has no ${k}`);
    for (const k of Object.keys(before)) {
      if (k in view && before[k] !== null && view[k] !== null)
        assert.equal(kindOf(view[k]), kindOf(before[k]), `${nameOf(p)}: view.${k}`);
    }
    p.watching?.(own);
    if (own === null) return;
    // Screens read both the same way, so anything in both is the same kind of thing.
    const mine = t.own(t.people[0].id);
    if (mine) {
      for (const k of Object.keys(own)) {
        if (k in mine && own[k] !== null && mine[k] !== null)
          assert.equal(kindOf(own[k]), kindOf(mine[k]), `${nameOf(p)}: own.${k}`);
      }
    }
  };
  check();
  toPlay(p, t);
  check();
  plays(p, t, 3);
  check();
  // Nothing a spectator's browser might send gets anywhere. The room stops it, and so does the game.
  const ack = p.ack?.(t.own(SPECTATOR)) ?? 0;
  for (const x of p.inputs(t.view(), t.own(SPECTATOR), SPECTATOR, 1)) t.input(SPECTATOR, x);
  t.tick(2);
  assert.equal(p.ack?.(t.own(SPECTATOR)) ?? 0, ack);
  check();
}
/** Nobody's robot is ever taken for a person, or a spectator. */
export function robotIds(p: Profile) {
  const seen = new Set<number>();
  let robots = 0;
  for (const n of new Set([fewest(p), Math.min(mostPlayers(p), fewest(p) + 2)])) {
    const t = start(p, n, p.robots);
    const look = () => {
      for (const r of p.roster(t.view())) {
        if (!t.people.some(q => q.id === r.id)) {
          robots++;
          if (r.id) seen.add(r.id);
        }
      }
    };
    look();
    toPlay(p, t);
    look();
    // Robots come and go as people do.
    t.remove(t.people[0].id);
    t.run(2);
    look();
    t.join();
    t.run(2);
    look();
  }
  for (const id of seen)
    assert.ok(
      id !== SPECTATOR && !(Number.isInteger(id) && id > 0 && id <= 1e5),
      `${nameOf(p)} has a robot numbered ${id}, which is or will be someone's id`,
    );
  if (p.robots) assert.ok(robots, `${nameOf(p)} had no robots to check`);
}
/** No two people or robots in the same color, as people come and go. */
export function colorsDiffer(p: Profile) {
  for (const n of [fewest(p), Math.min(mostPlayers(p), fewest(p) + 3)]) {
    const t = start(p, n, p.robots);
    const look = (why: string) => {
      const on = p.roster(t.view()).filter(r => r.color !== undefined);
      const human = on.filter(r => t.people.some(q => q.id === r.id));
      // With more people and robots than there are colors, robots have to wear what's left.
      const worn = (on.length > SEATS ? human : on).map(r => r.color!);
      assert.equal(new Set(worn).size, worn.length, `${nameOf(p)} colors ${why}: ${worn}`);
      assert.ok(
        worn.every(c => Number.isInteger(c) && c >= 0 && c < SEATS),
        `${nameOf(p)} colors ${why}: ${worn}`,
      );
    };
    look('at the start');
    toPlay(p, t);
    look('in play');
    while (t.people.length < SEATS) {
      t.join();
      look('as someone joins');
      t.run(0.5);
      look('once they have');
    }
    for (const q of t.people.slice(0, 3)) {
      t.remove(q.id);
      look('as someone goes');
      t.run(0.5);
      look('once they have');
      t.join();
      t.run(0.5);
      look('once another has come');
    }
  }
}
/** Behind a slow, uneven connection, numbered inputs are all heard, in order, and never before they were sent. */
export function hearsThroughLag(p: Profile) {
  if (!p.ack) return;
  const t = start(p, 1);
  const id = t.people[0].id;
  toPlay(p, t);
  let seq = 0;
  let ack = 0;
  let worst = 0;
  let last: unknown = null;
  const l = lagged(
    t,
    {
      [id]: {
        view: (_, own) => {
          last = own;
          const a = p.ack!(own);
          assert.ok(a >= ack && a <= seq, `${nameOf(p)} acknowledged ${a} after ${ack} of ${seq}`);
          ack = a;
          worst = Math.max(worst, seq - a);
        },
        tick: () => p.inputs(null, last, id, ++seq)[0],
      },
    },
    { delay: 0.08, jitter: 0.05, stall: { every: 1.5, seconds: 0.25 } },
  );
  l.run(5);
  if (t.over || phaseOf(t) !== p.play) return;
  assert.ok(ack > 220, `${nameOf(p)} heard ${ack} of 300`);
  assert.ok(worst < 90, `${nameOf(p)} fell ${worst} behind`);
}
