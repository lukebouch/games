import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  BLINK,
  LOB_FUSE,
  SETTINGS,
  SHIELD,
  SHOT_RELOAD,
  SHOUT,
  fuseLook,
  wire,
  type Own,
  type PlayerView,
  type Settings,
} from './rules.ts';
import { boomParty, near } from './match.ts';
import { TICK } from '../../shared/protocol.ts';
import { Tracker, apply, steppy } from '../../shared/delta.ts';
import { mmss } from '../../kit/format.ts';
import { dice, testMatch } from '../../kit/testing/match.ts';

/**
 * Matches with people driving, firing and bombing at random, and robots, on until one ends. Views are taken as the room
 * does.
 */
function* matches() {
  const plans: [people: number, change: Partial<Settings>, seed: number][] = [
    [1, {}, 3],
    [2, { robots: 2, lives: 3, lobs: 3, time: 60, size: 1, friendly: 0 }, 7],
    [3, { robots: 1, fuse: 3.5, speed: 7.5, lives: 2, bombs: 0 }, 11],
  ];
  for (const [n, change, seed] of plans) {
    const t = testMatch(boomParty, n, change, { seed });
    const roll = dice(seed * 31);
    const seqs = new Map<number, number>();
    const pick = (k: number) => Math.floor(roll() * k);
    let held = new Map<number, { dx: number; dy: number; a: boolean; f: boolean; aim: number | null }>();
    yield {
      t,
      step() {
        for (const p of t.people) {
          // People hold a direction for a while, as hands do, and aim anywhere at all.
          if (!held.has(p.id) || pick(12) === 0)
            held.set(p.id, {
              dx: pick(3) - 1,
              dy: pick(3) - 1,
              a: pick(5) === 0,
              f: pick(4) === 0,
              aim: pick(3) ? roll() * 7 - 3.5 : null,
            });
          const k = held.get(p.id)!;
          const seq = (seqs.get(p.id) ?? 0) + 1;
          seqs.set(p.id, seq);
          t.input(p.id, { seq, ...k });
        }
        t.tick();
      },
    };
    held = new Map();
  }
}

/** Everything the match itself keeps, as exact numbers. */
function state(t: ReturnType<typeof testMatch<ReturnType<typeof boomParty.start>>>) {
  const m = t.m;
  return JSON.stringify(
    {
      players: m.players.list.map(({ inbox: _, ...p }) => p),
      bombs: m.bombs,
      lobs: m.lobs,
      shots: m.shots,
      flames: m.flames,
      map: m.map,
      phase: [m.phase.name, m.phase.left],
      time: m.time,
      settle: m.settle,
      winner: m.winner,
      result: m.result,
    },
    (_, v) => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : v) : v),
  );
}

// Recorded from the match before anything was rounded for the view: what is sent may change, how the match plays may
// not.
const PLAYED = ['1358 Sprocket wins!', '2830 Sprocket wins!', '1794 Sprocket wins!'];

/**
 * Plays every match through, taking views as the room does or not at all. The hash of every tick's state differs
 * between machines, so it is only compared within one run.
 */
function play(viewing: boolean) {
  const got: string[] = [];
  for (const { t, step } of matches()) {
    const h = createHash('sha256');
    for (let i = 0; !t.over && i < 60 * 400; i++) {
      step();
      // The room asks for a view every other tick, and each person's own part.
      if (viewing && i % 2) {
        t.view();
        for (const p of t.people) t.own(p.id);
      }
      h.update(state(t));
    }
    got.push(`${t.ticks} ${t.m.result} ${h.digest('hex')}`);
  }
  return got;
}

test('rounding what is sent leaves the match itself exactly as it was', () => {
  const viewed = play(true);
  assert.deepEqual(viewed, play(false));
  assert.deepEqual(
    viewed.map(s => s.slice(0, s.lastIndexOf(' '))),
    PLAYED,
  );
});

/**
 * Places in the view whose numbers go exact, and why. Every other number has at most 3 decimals, which the room sends
 * as small steps.
 */
const EXACT: Record<string, string> = {
  'shots.[].x': 'each screen flies shots on itself, bouncing off walls, from where the view says they are',
  'shots.[].y': 'the same',
  'shots.[].vx': 'the same',
  'shots.[].vy': 'the same',
  'lobs.[].left': 'a lob crosses the whole map in under a second, so a thousandth of its flight can be pixels',
  'players.[].charge': "a ghost's charge picks the square its lob is aimed at, which a thousandth can tip",
};
function numbers(v: unknown, path: string, out: [string, number][]) {
  if (typeof v === 'number') out.push([path, v]);
  else if (Array.isArray(v)) {
    for (const x of v) numbers(x, path + '.[]', out);
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) numbers(x, path ? `${path}.${k}` : k, out);
  }
  return out;
}

test('what is sent has numbers of at most 3 decimals, but for a few that have to be exact', () => {
  const seen = new Set<string>();
  const exact = new Set<string>();
  for (const { t, step } of matches()) {
    for (let i = 0; !t.over && i < 60 * 400; i++) {
      step();
      if (i % 2) continue;
      for (const [path, v] of numbers(wire.pack(t.view()), '', [])) {
        seen.add(path);
        if (steppy(v)) continue;
        assert.ok(path in EXACT, `${path} is ${v}`);
        exact.add(path);
      }
    }
  }
  // Everything that moves was in these matches, so the test saw what it is about.
  for (const path of [
    'tick',
    'clock',
    'left',
    'players.[].x',
    'players.[].aim',
    'players.[].reload',
    'players.[].shield',
    'players.[].cooldown',
    'bombs.[].fuse',
    'lobs.[].from.x',
  ])
    assert.ok(seen.has(path), path);
  assert.deepEqual([...exact].sort(), Object.keys(EXACT).sort());
});

test("each player's screen predicts their tank from exactly what the match has", () => {
  for (const { t, step } of matches()) {
    const sent = new Map<number, { tracker: Tracker; got: unknown }>();
    for (let i = 0; !t.over && i < 60 * 400; i++) {
      step();
      if (i % 2) continue;
      const view = t.view();
      for (const person of t.people) {
        // Through the room's own way of sending it.
        const s = sent.get(person.id) ?? { tracker: new Tracker(), got: null };
        const patch = s.tracker.update(t.own(person.id));
        if (patch !== undefined) s.got = apply(s.got, JSON.parse(patch));
        sent.set(person.id, s);
        const own = s.got as Own;
        const p = t.m.players.find(person.id)!;
        const shared = view.players.find((q: PlayerView) => q.id === person.id);
        assert.equal(own.me !== null, p.life === 'alive' || p.life === 'ghost');
        if (!own.me) continue;
        // What the screen reads its tank from: its entry in the view, with its own exact body over it.
        const read = { ...shared, ...own.me };
        for (const k of ['x', 'y', 'angle', 'go', 'reload'] as const)
          assert.ok(Object.is(read[k], p[k]), `${k}: ${read[k]} is not ${p[k]}`);
        assert.equal(read.life, p.life);
      }
    }
  }
  // Nobody without a tank of their own is sent one.
  const { t } = matches().next().value!;
  assert.equal(t.watch().own.me, null);
});

test('rounding never changes what a countdown shows or when a bomb flashes, on any tick', () => {
  const ticking = (from: number) => {
    const out = [from];
    while (out.at(-1)! > 0) out.push(Math.max(0, out.at(-1)! - TICK));
    return out;
  };
  const alike = (v: number, look: (x: number) => unknown, same?: (a: number, b: number) => boolean) => {
    const r = near(v, same);
    assert.ok(steppy(r) && Math.abs(r - v) <= 0.0015, `${v} went as ${r}`);
    assert.deepEqual(look(r), look(v), `${v} went as ${r}`);
  };
  for (const full of [...SETTINGS.fuse.options.map(([v]) => v), LOB_FUSE]) {
    const look = (x: number) => fuseLook(x, full);
    for (const v of ticking(full).filter(v => v > 0))
      alike(v, look, (a, b) => JSON.stringify(look(a)) === JSON.stringify(look(b)));
  }
  for (const v of ticking(SHIELD))
    alike(
      v,
      x => [x > 0, x < BLINK],
      (a, b) => a < BLINK === b < BLINK,
    );
  for (const v of ticking(SHOT_RELOAD)) alike(v, x => x > 0);
  for (const [lobs] of SETTINGS.lobs.options) {
    for (const c of [1, lobs, lobs * 2]) {
      for (const v of ticking(c)) alike(v, x => [x > 0, Math.ceil(x)]);
    }
  }
  for (const [time] of SETTINGS.time.options) {
    const shout = time - SHOUT;
    const lefts = ticking(time);
    for (const v of [...lefts, ...ticking(3), ...ticking(4)])
      alike(
        v,
        x => [Math.ceil(x), mmss(x), x > shout, x === 0],
        (a, b) => a > shout === b > shout,
      );
  }
});
