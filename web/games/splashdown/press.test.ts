// What G is said to be for, against what a press of it does: a newcomer is put down beside things all over the island,
// in any mix of them, and must get what they were told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { dice } from '../../kit/testing/match.ts';
import * as P from './fight/guns.ts';
import type { Item } from './fight/numbers.ts';
import * as K from './fight/messages.ts';
import { groundAt, type World } from '../../engine/world.ts';
import { kindsOf, pocket } from './arms/pocket.ts';
import { GUN_OF, KINDS, NAMES, SLOTS, gunWith, isPocketed, type Kind, type Pocketed } from './gear.ts';
import type { Jumper } from './jumper.ts';
import { Splashdown } from './match.ts';
import { plainly, type Part, type Spot } from './parts.ts';
import { LOOT } from './places.ts';
import { USE_ELSE, USE_FIND, type Own, type View } from './protocol.ts';
import * as R from './rules.ts';
import { itemOf } from './slots.ts';
import { NONE } from './twists/days.ts';

// The browser's side, with a stand-in for the page that has everything and does nothing.
const any: any = new Proxy(function () {}, {
  get: (_, k) =>
    k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : any,
  apply: () => any,
  construct: () => any,
  set: () => true,
  has: () => true,
});
registerHooks({
  load(url, context, next) {
    if (/\.(css|svg|mp3)(\?.*)?$/.test(url))
      return { format: 'module', source: 'export default ""', shortCircuit: true };
    const got = next(url, context);
    return url.endsWith('splashdown/sound/player.ts')
      ? { ...got, source: String(got.source).replaceAll('import.meta.glob', '(() => ({}))') }
      : got;
  },
});
const page = {
  document: any,
  window: globalThis,
  innerWidth: 1280,
  innerHeight: 800,
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {},
  localStorage: { getItem: () => null, setItem() {} },
  requestAnimationFrame: () => 0,
  getComputedStyle: () => any,
  MutationObserver: class {
    observe() {}
    disconnect() {}
  },
  Worker: any,
  Image: any,
  OffscreenCanvas: any,
  ImageData: any,
  AudioNode: any,
};
for (const [k, value] of Object.entries(page))
  Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
const { ride } = await import('./ride.ts');

type Inside = {
  finds: {
    lay(kind: Kind, at: K.Vec): void;
    swaps(p: unknown): { kind: Kind; p: K.Vec }[];
    take(p: K.PlayerView, k?: K.Control): boolean;
    got: Map<number, NonNullable<Own['got']>>;
  };
  parts: Part[];
  world: World;
  take(p: K.PlayerView, k?: K.Control): boolean;
  got: Map<number, NonNullable<Own['got']>>;
};
/** Everywhere there is something to press G for: what is there now, and the spots where things lie. */
const placesIn = (m: Splashdown): (() => Spot[])[] => {
  const of = (is: string) => m.parts.find(q => q.is === is) as any;
  const craft = m.view().fleet;
  return [
    () => of('balloon').balloons.map((c: { at: Spot }) => c.at),
    () => of('folk').folk.map((f: { at: Spot }) => f.at),
    () => of('steed').all.map((s: { at: Spot }) => s.at),
    () => of('plant').plants.filter((g: { ripe: boolean }) => g.ripe),
    () => of('pal').all.map((o: { pal: Spot }) => o.pal),
    () =>
      ((m as unknown as Inside).world.marks ?? []).filter(
        q => (q.kind === 'craft' && craft.length) || q.kind === 'chest',
      ),
    () => LOOT.map(([x, y, z]) => ({ x, y, z })),
  ];
};

const CARRIED: readonly Pocketed[] = ['grenades', 'sentry', 'smoke', 'duck', 'pad'];

for (const seed of [2, 5, 8])
  test(`a press of G or Q does what it was said to, and for whatever is most plainly in front of them (${seed})`, () => {
    const rnd = dice(seed);
    const ctx = {
      settings: { ...R.defaults(), minutes: 8, twist: NONE, fill: 0 },
      players: () => [{ id: 1, name: 'Ada', color: 0, connected: true }],
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    };
    const m = new Splashdown(ctx as never, rnd);
    const in_ = m as unknown as Inside;
    const p = m.find(1)!;
    let n = 0;
    let hand: Item = 0;
    let did: string | null = null;
    let got: Kind = 'paint';
    let me: unknown = null;
    for (const q of m.parts) {
      const { press } = q;
      if (press)
        q.press = who => {
          const yes = press.call(q, who);
          if (yes) did = q.is ?? USE_ELSE;
          return yes;
        };
    }
    const { finds } = in_;
    const { take } = finds;
    finds.take = function (who, k) {
      const yes = take.call(this, who, k);
      if (yes && k) {
        did = USE_FIND;
        got = this.got.get(1)!.kind;
      }
      return yes;
    };
    const step = (b = 0) => {
      m.input(1, { a: 'run', k: [K.pack(++n, K.tidy({ ...K.IDLE, yaw: p.yaw, b: b | K.holding(hand) }))] } as never);
      m.tick();
    };
    const says = ride({
      field: any,
      signal: new AbortController().signal,
      myId: 1,
      hud: any,
      holding: () => hand,
      yaw: () => p.yaw,
      me: () => me,
      world: () => in_.world,
      left: () => 300,
      tell() {},
      say() {},
      name: () => 'Ada',
      sound() {},
      splash() {},
      burst() {},
    } as never);
    const told = () => {
      const v = JSON.parse(JSON.stringify(m.view())) as View;
      const o = JSON.parse(JSON.stringify(m.viewFor(1))) as Own;
      me = { ...structuredClone(p.body), ...structuredClone(p.weapon) };
      says.view(v, o);
      says.frame(1 / 30, v.tick, 0);
      return [says.ask(), o.use] as const;
    };
    while (!m.phase.is('play')) step();
    const all = placesIn(m);
    const guns = KINDS.filter(k => GUN_OF[k] !== undefined || isPocketed(k));
    const tried = new Map<string, number>();
    let mixed = 0;
    for (let i = 0; i < 260; i++) {
      const l = all[i % all.length]();
      const s = l[Math.floor(rnd() * l.length)];
      if (!s) continue;
      const a = rnd() * 7;
      const d = 0.4 + rnd() * 2.4;
      const x = s.x + Math.cos(a) * d;
      const z = s.z + Math.sin(a) * d;
      const b = p.body as Jumper;
      for (const k of [
        'aboard',
        'air',
        'laid',
        'ride',
        'rail',
        'drive',
        'seat',
        'swim',
        'line',
        'glide',
        'breath',
        'mount',
        'whirl',
        'snow',
        'tumble',
        'ate',
        'herd',
      ] as const)
        delete b[k];
      Object.assign(b, { x, y: groundAt(in_.world, x, z) + 0.02, z, vx: 0, vy: 0, vz: 0 });
      if (!P.fits(in_.world, x, b.y + 0.05, z) || Math.abs(b.y - s.y) > 3) continue;
      // Every slot of theirs is full, with a gun in hand, or something to throw, or the only gun they have. Now and
      // then there is something more lying about, or two or three.
      const bag = i % 3 === 2 ? ([2] as const) : ([2, 0, 1] as const);
      const things = CARRIED.slice(0, SLOTS - bag.length);
      m.phase.left = Math.max(m.phase.left, 20000);
      p.shield = 600;
      P.draw(
        p.weapon,
        bag.map(gun => gunWith(gun)),
        2,
      );
      for (const kind of kindsOf(p)) pocket(p, kind, 0);
      for (const kind of things) pocket(p, kind, 2);
      delete b.slots;
      hand = i % 3 === 1 ? itemOf(things[1]) : 2;
      for (let k = Math.floor(rnd() * 4) - 1; k > 0; k--)
        in_.finds.lay(guns[Math.floor(rnd() * guns.length)], [x + rnd() * 1.6 - 0.8, b.y, z + rnd() * 1.6 - 0.8]);
      p.yaw = rnd() * 6.283;
      for (let k = 0; k < 10 || (m.ticks + 1) % 3; k++) step();
      // A wave, a twister or an avalanche on its way is said first, and what is as plain as something else could go
      // either way by the time they press.
      if (b.tide || b.gale || b.slip) continue;
      const [line, use] = told();
      const there = [
        ...in_.parts.flatMap(q => {
          const at = q.reach?.(p);
          return at ? [{ is: q.is ?? USE_ELSE, d: plainly(p, at) }] : [];
        }),
        ...in_.finds
          .swaps(p)
          .slice(0, 1)
          .map(f => ({ is: USE_FIND, d: plainly(p, { x: f.p[0], z: f.p[2] }) })),
      ].sort((q, o) => q.d - o.d);
      if (there.length > 1 && there[1].d - there[0].d < 0.05) continue;
      const patted = ((m.viewFor(1) as Own).pal ?? 0) < 0;
      did = null;
      const at = `${line} at ${x.toFixed(1)}, ${z.toFixed(1)}, with ${there.map(q => `${q.is} ${q.d.toFixed(2)}`).join(', ')}`;
      step(use === USE_FIND ? K.TOSS : K.DROP);
      step();
      assert.equal(use, there[0]?.is, `the plainest is what they are told of: ${at}`);
      if (use) assert.equal(did, use, `and what they get: ${at}`);
      // A chest has nothing to say. It opens as they walk up to it. Nor is it said of their own animal, but once they
      // have looked at it for a moment.
      if (use && use !== 'chest' && !patted) assert.ok(line, `something is said: ${at}`);
      if (did === USE_FIND)
        assert.ok(line!.endsWith(NAMES[got]), `they get the one it named, and not the ${NAMES[got]}: ${at}`);
      else assert.ok(!line?.includes(' to swap your ') || use === 'folk', `nothing is said of swapping: ${at}`);
      if (use) tried.set(use, (tried.get(use) ?? 0) + 1);
      if (there.length > 1) mixed++;
      for (let k = 0; k < 3 && (b.drive || b.seat || b.mount || b.rail); k++) {
        step(K.DROP);
        step();
      }
      m.finds.dropped.length = 0;
    }
    assert.ok(tried.size >= 5 && mixed > 15, `${[...tried].join(' · ')} and ${mixed} with more than one thing there`);
  });
