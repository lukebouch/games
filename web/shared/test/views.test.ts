// Views sent as changes, through the real Room, for every game: whoever is sent them, and whatever happens to them on
// the
// way, the game in their browser is handed exactly what the match meant, or nothing. For a game whose views travel in
// another
// shape, that is what its unpack makes of what was rebuilt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../../games/server.ts';
import { dice } from '../../kit/testing/match.ts';
import { sound } from '../../kit/testing/contract.ts';
import type { Headless, Script } from '../../scripts/bytes/client.ts';
import { PLANS } from '../../scripts/bytes/plans.ts';
import { fixed } from '../../scripts/bytes/room.ts';
import { TICK, seatsFor, type ClientMsg, type ServerMsg, type Settings, type Wire } from '../protocol.ts';
import { Room, type Player, type Spectator } from '../server/room.ts';
import { Views } from '../client/views.ts';

/** Ticks of the first match, and of the rematch. */
const FIRST = 2000;
const SECOND = 600;

function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]);
  }
  return v;
}

/** Whether a patch somewhere says how many thousandths a list of numbers moved. */
const moves = (p: unknown): boolean =>
  Array.isArray(p) ? p.length > 1 && p[0] === 0 : !!p && typeof p === 'object' && Object.values(p).some(moves);

/**
 * For a game whose views travel in another shape: how often the match's view() and the game's pack() were called, and
 * the last view().
 */
const calls = { views: 0, packs: 0, last: null as unknown };

/** Whether a patch somewhere moves the numbers of an object, `base` being what it patches. */
const bodies = (p: unknown, base: unknown): boolean => {
  if (!p || typeof p !== 'object' || !base || typeof base !== 'object') return false;
  if (Array.isArray(p)) return p.length > 1 && p[0] === 0 && !Array.isArray(base);
  return Object.entries(p).some(([k, q]) => bodies(q, (base as Record<string, unknown>)[k]));
};

/** What the match meant at the last call of each: its view and the last own it gave, as JSON. */
type Meant = { view: string; own: string };

/** A browser: it makes views whole, as session.ts does, and checks each against what the match meant. */
class Browser {
  view: unknown = null;
  own: unknown = null;
  id = 0;
  ticks = 0;
  /** Views handed on, messages that handed nothing, resyncs sent, and full views and changes heard. */
  handed = 0;
  nothing = 0;
  resyncs = 0;
  full = 0;
  changes = 0;
  /** Views heard, and which of them were whole. */
  heard = 0;
  fulls: number[] = [];
  /**
   * Changes that moved a list of numbers by thousandths, and of those the list of everyone's places at the top of a
   * packed view.
   */
  moved = 0;
  stepped = 0;
  /** Changes that moved the numbers of an object by thousandths. */
  bodies = 0;
  /** The last view and own as sent, before any unpack. */
  private sent: { view: unknown; own: unknown } | null = null;
  /** Whole views that came packed, with a list of places at the top. */
  packed = 0;
  /** Set by a test to lose the next message. */
  lose = false;
  readonly name: string;
  private views: Views;
  private script: Script;
  private wire: Wire | undefined;
  constructor(name: string, script: Script, resync: () => void, wire: Wire | undefined) {
    this.name = name;
    this.script = script;
    this.wire = wire;
    this.views = new Views(() => {
      this.resyncs++;
      resync();
    });
  }
  /** As main.ts says before anything else on a new socket. */
  enter(id = this.id) {
    this.id = id;
    this.views.forget();
    this.sent = null;
  }
  got(s: string, meant: Meant) {
    if (this.lose) {
      this.lose = false;
      return;
    }
    const m = JSON.parse(s) as ServerMsg;
    if (m.t !== 'view' && m.t !== 'v') return;
    if (m.t === 'view') this.full++;
    else this.changes++;
    if (m.t === 'v' && (moves(m.d) || moves(m.o))) this.moved++;
    // The top of the view, or what is left of it once its own numbers moved by steps.
    const d = m.t === 'v' ? m.d : null;
    const top = (Array.isArray(d) && d.length > 1 && d[0] === 0 ? d[d.length - 1] : d) as { p?: unknown } | null;
    if (this.wire && top && Array.isArray(top.p) && top.p.length > 1 && top.p[0] === 0) this.stepped++;
    if (this.wire && m.t === 'view' && Array.isArray((m.view as { p?: unknown }).p)) this.packed++;
    if (m.t === 'view') this.fulls.push(this.heard);
    this.heard++;
    if (
      m.t === 'v' &&
      this.sent &&
      (('d' in m && bodies(m.d, this.sent.view)) || ('o' in m && bodies(m.o, this.sent.own)))
    )
      this.bodies++;
    const seen = (this.sent = this.views.take(m));
    if (!seen) {
      this.nothing++;
      return;
    }
    freeze(seen);
    // Frozen, so an unpack that changed what it was given, the base of the next change, would throw.
    const view = this.wire ? this.wire.unpack(seen.view) : seen.view;
    assert.equal(JSON.stringify(view), meant.view, `${this.name}: the view`);
    assert.equal(JSON.stringify(seen.own), meant.own, `${this.name}: their own`);
    this.view = view;
    this.own = seen.own;
    this.handed++;
    this.script.view?.(this as unknown as Headless, view, seen.own);
  }
  tick(): ClientMsg | null {
    this.ticks++;
    return this.script.tick?.(this as unknown as Headless) ?? null;
  }
}

/**
 * A room playing one game for browsers made here, its clock and randomness fixed. Each browser checks every view it is
 * handed against what the match meant: what view() and viewFor() returned, at the call that made what it was sent.
 */
function rig(id: string, settings: Settings) {
  const clock = { time: 0 };
  const meant: Meant = { view: '', own: 'null' };
  const game = games.find(g => g.info.id === id)!;
  const room = new Room('TST', games, () => clock.time);
  Object.assign(calls, { views: 0, packs: 0, last: null });
  /**
   * Records what the match returns, when it returns it, without calling either any more often. Only plain data will do.
   */
  const wrap = () => {
    const m = room.match!;
    const view = m.view.bind(m);
    const viewFor = m.viewFor?.bind(m);
    m.view = () => {
      const v = view();
      sound(v);
      meant.view = JSON.stringify(v) ?? 'null';
      calls.views++;
      calls.last = v;
      return v;
    };
    if (viewFor)
      m.viewFor = id => {
        const o = viewFor(id);
        sound(o, 'own');
        meant.own = JSON.stringify(o ?? null);
        return o;
      };
    else meant.own = 'null';
  };
  const players = new Map<Browser, Player>();
  const all: Browser[] = [];
  /** `ask` is what becomes of a resync: by default the room has it at once. */
  const browser = (
    name: string,
    script: Script = {},
    who?: () => Spectator | undefined,
    ask?: (resync: () => void) => void,
  ) => {
    const resync = () => {
      const w = who ? who() : players.get(b);
      if (w) room.resync(w);
    };
    const b: Browser = new Browser(name, script, () => (ask ? ask(resync) : resync()), game.wire);
    all.push(b);
    return b;
  };
  const sender = (b: Browser) => (s: string) => b.got(s, meant);
  const join = (b: Browser, token: string) => {
    const p = room.join(b.name, token, sender(b));
    if (typeof p === 'string') throw new Error(p);
    players.set(b, p);
    b.enter(p.id);
    return p;
  };
  /** A spectator, and their browser. */
  const fan = (name: string, ask?: (resync: () => void) => void) => {
    let s: Spectator | undefined;
    const b = browser(name, {}, () => s, ask);
    s = { send: sender(b), close() {} };
    assert.equal(room.watch(s), null);
    b.enter(-1);
    return { b, s };
  };
  const host = () => players.values().next().value!;
  const begin = () => {
    room.pick(host(), id, settings);
    for (const [k, v] of Object.entries(settings)) room.configure(host(), k, v);
  };
  const start = () => {
    room.start(host());
    assert.equal(room.phase, 'match');
    wrap();
  };
  let away = false;
  const step = () => {
    clock.time += TICK;
    for (const b of all) {
      const m = b.tick();
      const p = players.get(b);
      if (m?.t === 'input' && p && (!away || p.connected)) room.input(p, room.matches, m.data);
    }
    if (away) {
      for (const p of players.values()) p.gone = 0;
    }
    room.tick();
  };
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) step();
  };
  return {
    game,
    room,
    players,
    all,
    browser,
    join,
    fan,
    begin,
    start,
    run,
    awayFor: () => {
      away = true;
      for (const [b, p] of players) {
        room.leave(p);
        p.send = sender(b);
      }
    },
  };
}

/**
 * Counts each pack of a game whose views travel in another shape, and checks it is of what view() just returned, while
 * `f` runs.
 */
function spied<T>(id: string, f: () => T): T {
  const game = games.find(g => g.info.id === id)!;
  const wire = game.wire;
  if (!wire) return f();
  game.wire = {
    pack: v => {
      assert.equal(v, calls.last, 'packs what view() returned');
      calls.packs++;
      return wire.pack(v);
    },
    unpack: w => wire.unpack(w),
  };
  try {
    return f();
  } finally {
    game.wire = wire;
  }
}

/** The whole views a browser heard, by how many views it had heard before each: never two less than a second apart. */
function spaced(b: Browser) {
  for (let i = 2; i < b.fulls.length; i++)
    assert.ok(b.fulls[i] - b.fulls[i - 1] >= 30, `${b.name}: whole views at ${b.fulls}`);
}

test('every game has a plan to play it by', () =>
  assert.deepEqual(PLANS.map(p => p.game).sort(), games.map(g => g.info.id).sort()));

for (const plan of PLANS)
  test(`${plan.game}: every browser is handed what the match meant, through joins, drops, losses and a rematch`, () => {
    spied(plan.game, () =>
      fixed(7, { time: 0 }, () => {
        const { game, room, players, all, browser, join, fan, begin, start, run, awayFor } = rig(
          plan.game,
          plan.settings,
        );
        const people = Array.from({ length: plan.people }, (_, i) =>
          browser(`p${i + 1}`, plan.script?.(dice(7000 + i))),
        );
        for (const [i, b] of people.entries()) join(b, `token-${i}`);
        const host = players.get(people[0])!;
        begin();
        start();
        if (plan.away) awayFor();

        // Someone who joins mid-match, with a seat if there is one free, and stays.
        run(100);
        const late = browser('late');
        join(late, 'token-late');
        // One who drops out, and comes back on another socket.
        run(100);
        const dropper = browser('dropper');
        const dp = join(dropper, 'token-dropper');
        run(200);
        room.leave(dp);
        run(100);
        join(dropper, 'token-dropper');
        // A spectator who arrives mid-match.
        const { b: watcher } = fan('fan');
        // One who loses a message on the way: they notice, ask once, are handed nothing meanwhile, and are right again
        // after.
        const lossy = browser('lossy');
        join(lossy, 'token-lossy');
        run(200);
        const before = lossy.handed;
        lossy.lose = true;
        run(2);
        assert.deepEqual([lossy.resyncs, lossy.handed, lossy.nothing], [0, before, 0]); // lost
        run(2);
        assert.deepEqual([lossy.resyncs, lossy.handed, lossy.nothing], [1, before, 1]); // the next doesn't follow, so they ask
        run(2);
        assert.deepEqual([lossy.resyncs, lossy.handed], [1, before + 1]); // and have it all again
        // One the room skips for a broadcast or two, whose next view must then be whole.
        const skipped = browser('skipped');
        const sp = join(skipped, 'token-skipped');
        run(100);
        const send = sp.send;
        const full = skipped.full;
        sp.send = null;
        run(4);
        sp.send = send;
        run(2);
        assert.equal(skipped.full, full + 1);
        run(FIRST - 812);

        // A rematch in the same room, with those who still fit.
        for (const b of [skipped, lossy, dropper, late]) {
          if (room.players.filter(p => p.connected).length <= seatsFor(game.info, room.settings)) break;
          room.leave(players.get(b)!, true);
          players.delete(b);
        }
        if (room.phase === 'match') room.toSetup(host);
        const fulls = all.map(b => b.full);
        start();
        run(SECOND);
        for (const [i, b] of all.entries()) {
          if (players.has(b) || b === watcher) assert.ok(b.full > fulls[i], `${b.name} had the rematch whole`);
        }

        for (const b of all) {
          assert.equal(b.resyncs, b === lossy ? 1 : 0, `${b.name} resyncs`);
          // Handed nothing: only the lossy one, between the message after the lost one and the full view that came of
          // it.
          assert.equal(b.nothing, b === lossy ? 1 : 0, `${b.name} was handed nothing`);
          assert.ok(b.handed > 200, `${b.name} handed ${b.handed}`);
          assert.ok(b === people[0] ? b.changes > FIRST / 2 : b.changes > 50, `${b.name}: ${b.changes} changes`);
        }
        // Where players move, their positions go as how far they moved.
        if (plan.game === 'paintball')
          assert.ok(people[0].moved > FIRST / 4, `${people[0].moved} changes moved a list`);
        // Where bodies move, their numbers go as how far they moved, with no names.
        if (plan.game === 'jailbreak')
          assert.ok(people[0].bodies > FIRST / 4, `${people[0].bodies} changes moved an object`);
        // A game whose views travel in another shape packs each view once, and paintball's go with everyone's places in
        // one list.
        if (game.wire) assert.equal(calls.packs, calls.views);
        if (plan.game === 'paintball') {
          assert.ok(
            all.every(b => b.packed === b.full),
            'every whole view came packed',
          );
          assert.ok(people[0].stepped > FIRST / 4, `${people[0].stepped} changes moved everyone's places at once`);
        }
      }),
    );
  });

test('asking again and again gets a player or spectator no more than one whole view a second', () => {
  fixed(7, { time: 0 }, () => {
    const { room, browser, join, fan, begin, start, run } = rig('jailbreak', { robots: 7 });
    const pest = browser('pest');
    const p = join(pest, 'token-pest');
    const { b: watcher, s } = fan('watcher');
    const calm = fan('calm').b;
    begin();
    start();
    run(60);
    assert.equal(pest.full, 1);
    for (let i = 0; i < 60 * 10; i++) {
      for (let k = 0; k < 5; k++) {
        room.resync(p);
        room.resync(s);
      }
      run(1);
    }
    for (const b of [pest, watcher]) {
      assert.ok(b.full >= 9 && b.full <= 11, `${b.name}: ${b.full} whole views in 10s`);
      spaced(b);
    }
    // The other spectator, sent the same changes, is not sent everything along with them.
    assert.equal(calm.full, 1);
    assert.ok(calm.handed > 300);
  });
});

test('asking right after a whole view does nothing, and a request that waited is honoured once', () => {
  fixed(7, { time: 0 }, () => {
    const { room, browser, join, begin, start, run } = rig('boom-party', {});
    const b = browser('b');
    const p = join(b, 'token-b');
    begin();
    start();
    run(2);
    assert.equal(b.full, 1);
    room.resync(p);
    run(2);
    assert.equal(b.full, 1); // sent nothing but the whole view: it can't be out of step
    run(2);
    room.resync(p);
    run(2);
    assert.equal(b.full, 2);
    run(2);
    room.resync(p);
    room.resync(p);
    run(2);
    assert.equal(b.full, 2); // too soon: it waits
    run(56);
    assert.equal(b.full, 3); // and comes, once
    run(120);
    assert.equal(b.full, 3);
  });
});

test('spectators share their changes, but are each made whole on their own', () => {
  fixed(7, { time: 0 }, () => {
    const { browser, join, fan, begin, start, run } = rig('jailbreak', { robots: 7 });
    join(browser('host'), 'token-host');
    const a = fan('a').b;
    begin();
    start();
    run(100);
    const b = fan('b').b; // arrives later: whole, while a goes on with changes
    run(4);
    assert.deepEqual([a.full, b.full], [1, 1]);
    // a loses one and asks; b, out of step with it, carries on.
    a.lose = true;
    run(6);
    assert.deepEqual([a.resyncs, a.full, b.resyncs, b.full], [1, 2, 0, 1]);
    // And the other way round.
    run(100);
    b.lose = true;
    run(6);
    assert.deepEqual([a.resyncs, a.full, b.resyncs, b.full], [1, 2, 1, 2]);
    run(100);
    assert.ok(a.handed > 140 && b.handed > 100, `${a.handed} ${b.handed}`);
  });
});

test('a resync that arrives a few views late, or twice at once, makes one whole view', () => {
  fixed(7, { time: 0 }, () => {
    const queue: (() => void)[] = [];
    const { browser, join, fan, begin, start, run } = rig('jailbreak', { robots: 7 });
    const slow = browser('slow', {}, undefined, r => queue.push(r, r)); // the same request heard twice
    join(slow, 'token-slow');
    const far = fan('far', r => queue.push(r));
    begin();
    start();
    run(100);
    slow.lose = far.b.lose = true;
    run(4);
    assert.deepEqual([slow.resyncs, far.b.resyncs, queue.length], [1, 1, 3]);
    // Out of step meanwhile: handed nothing, and not asking again.
    run(6);
    assert.deepEqual([slow.resyncs, far.b.resyncs, slow.full, far.b.full], [1, 1, 1, 1]);
    const out = [slow.nothing, far.b.nothing];
    assert.ok(
      out.every(n => n === 4),
      String(out),
    );
    for (const r of queue.splice(0)) r();
    run(2);
    assert.deepEqual([slow.full, far.b.full, slow.nothing, far.b.nothing], [2, 2, 4, 4]);
    run(200);
    assert.deepEqual([slow.full, far.b.full, slow.resyncs, far.b.resyncs], [2, 2, 1, 1]);
  });
});

test('the views a match sent are let go of with it', () => {
  fixed(7, { time: 0 }, () => {
    const { room, browser, join, begin, start, run } = rig('boom-party', {});
    const host = join(browser('host'), 'token-host');
    begin();
    start();
    run(10);
    assert.notEqual((room as any).sent, null);
    room.toSetup(host);
    assert.equal((room as any).sent, null);
    start();
    run(10);
    (room.match as { result: string | null }).result = 'over';
    run(2);
    assert.equal(room.phase, 'ended');
    room.pick(host, '');
    assert.equal((room as any).sent, null);
  });
});
