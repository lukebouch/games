import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../kit/testing/match.ts';
import { Tracker, apply } from '../delta.ts';

/** Freezes it all, so that anything that writes to it later throws. */
function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]);
  }
  return v;
}
/** As a browser has it: the patch through JSON, applied to what it had. */
const wire = (base: unknown, patch: string) => freeze(apply(base, JSON.parse(patch)));
const put = (o: any, k: string, v: unknown) =>
  Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });

/** Whether a patch moves an object's numbers by steps, given what it patches. */
const bodily = (was: unknown, p: unknown): p is unknown[] =>
  Array.isArray(p) && p.length > 1 && p[0] === 0 && !!was && typeof was === 'object' && !Array.isArray(was);

/** Wherever a patch went member by member, or by steps, what it left alone is the very same as before. */
function shared(was: any, now: any, patch: any, at = ''): void {
  if (patch === undefined) return assert.equal(now, was, `${at} unchanged but not shared`);
  if (bodily(was, patch)) {
    // The steps change only numbers, and the patch at the end, if any, the rest.
    const last: any = patch[patch.length - 1];
    const rest = last && typeof last === 'object' ? last : {};
    for (const k of Object.keys(was)) {
      if (Object.hasOwn(rest, k)) shared(was[k], now[k], rest[k], `${at}.${k}`);
      else if (typeof was[k] !== 'number') assert.equal(now[k], was[k], `${at}.${k} unchanged but not shared`);
    }
    return;
  }
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
  for (const k of Object.keys(was)) {
    if (!Object.hasOwn(patch, k) || (Array.isArray(was) && k === 'n')) {
      if (Array.isArray(was) && Object.hasOwn(patch, 'n') && Number(k) >= patch.n) continue;
      if (!Object.hasOwn(patch, k)) assert.equal(now[k], was[k], `${at}.${k} unchanged but not shared`);
    }
  }
  for (const k of Object.keys(patch)) {
    if (Object.hasOwn(was, k) && !(Array.isArray(was) && k === 'n')) shared(was[k], now[k], patch[k], `${at}.${k}`);
  }
}

const NAMES = [
  'a',
  'b',
  'c',
  'd',
  'n',
  'length',
  '0',
  '1',
  '10',
  '__proto__',
  'constructor',
  'toString',
  'x y',
  'é',
  '',
];
function maker(random: () => number) {
  const int = (n: number) => Math.floor(random() * n);
  const pick = <T>(l: T[]) => l[int(l.length)];
  const leaf = (): unknown =>
    pick<() => unknown>([
      () => int(100),
      () => random() * 1000 - 500,
      () => (int(2e6) - 1e6) / 1000,
      () => (int(4e9) - 2e9) / 1000,
      () => -int(1000) / 1000,
      () => -0,
      () => NaN,
      () => Infinity,
      () => undefined,
      () => null,
      () => true,
      () => false,
      () => 'abcdefghijklmnopqrstuvwxyz'.slice(0, int(30)),
      () => '',
      () => () => 1,
      () => int(3),
    ])();
  const tree = (depth: number): unknown => {
    const r = random();
    if (depth <= 0 || r < 0.3) return leaf();
    if (r < 0.55) return Array.from({ length: int(7) }, () => tree(depth - 1));
    const o = {};
    for (let i = int(7); i > 0; i--) put(o, pick(NAMES), tree(depth - 1));
    return o;
  };
  /** Every container in it, with how to swap it for another. */
  const places = (v: unknown, swap: (x: unknown) => void, into: [any, (x: unknown) => void][] = []) => {
    if (v && typeof v === 'object') {
      into.push([v, swap]);
      for (const k of Object.keys(v)) places((v as any)[k], x => put(v, k, x), into);
    }
    return into;
  };
  /** Changes something in place, as a match changes its own objects between views. Says what the root is now. */
  const edit = (root: unknown): unknown => {
    let now = root;
    const all = places(root, x => {
      now = x;
    });
    if (!all.length || random() < 0.05) return tree(3);
    const [o, swap] = pick(all);
    const keys = Object.keys(o);
    const k = keys.length ? pick(keys) : '';
    const r = random();
    if (Array.isArray(o)) {
      if (r < 0.25 && o.length) o[int(o.length)] = random() < 0.5 ? leaf() : tree(2);
      else if (r < 0.4) o.push(tree(2));
      else if (r < 0.5) o.pop();
      else if (r < 0.6) o.splice(int(o.length + 1), int(3), ...Array.from({ length: int(3) }, () => tree(1)));
      else if (r < 0.7) o.length = int(o.length + 1);
      else if (r < 0.8) o.reverse();
      else if (r < 0.9) {
        for (let i = 0; i < o.length; i++) {
          if (typeof o[i] === 'number') o[i] += 1; // most of it changes
          else swap(random() < 0.5 ? {} : leaf());
        }
      }
    } else {
      if (r < 0.3 && k) put(o, k, random() < 0.6 ? leaf() : tree(2));
      else if (r < 0.45 && k) delete o[k];
      else if (r < 0.65) put(o, pick(NAMES), tree(2));
      else if (r < 0.75) {
        const all = keys.map(k => [k, o[k]] as const).sort(() => random() - 0.5);
        for (const [k] of all) delete o[k];
        for (const [k, v] of all) put(o, k, v);
      } else if (r < 0.85 && k) {
        const v = o[k];
        delete o[k];
        put(o, k, v);
      } // the same keys, one moved to the end
      else if (r < 0.92) swap(random() < 0.5 ? [] : leaf());
      else if (r < 0.96 && k) {
        put(o, k, { [pick(NAMES)]: [] });
      } else {
        for (const k of keys) {
          if (typeof o[k] === 'number') o[k] = -o[k];
        }
      }
    }
    return now;
  };
  return { tree, edit };
}

test('chained over many changes, the browser has what JSON would have given it, and nothing it was given changes', () => {
  let patches = 0;
  let whole = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const random = dice(seed);
    const { tree, edit } = maker(random);
    const t = new Tracker();
    let live = tree(4);
    let first = t.update(live);
    let had = freeze(apply(undefined, JSON.parse(first!)));
    assert.equal(JSON.stringify(had), JSON.stringify(live) ?? 'null');
    for (let step = 0; step < 80; step++) {
      for (let i = random() < 0.15 ? 0 : 1 + Math.floor(random() * 3); i > 0; i--) live = edit(live);
      const want = JSON.stringify(live) ?? 'null';
      const p = t.update(live);
      assert.equal(JSON.stringify(t.value), want, `seed ${seed} step ${step}: the tracker`);
      // It holds nothing of the live value: changing that leaves it as it was.
      const kept = JSON.stringify(t.value);
      const now = p === undefined ? had : wire(had, p);
      assert.equal(JSON.stringify(now), want, `seed ${seed} step ${step}: ${JSON.stringify(p)}`);
      shared(had, now, p === undefined ? undefined : JSON.parse(p));
      if (p !== undefined) {
        patches++;
        if (p.startsWith('[')) whole++;
      }
      live = edit(live);
      assert.equal(JSON.stringify(t.value), kept, `seed ${seed} step ${step}: the tracker changed with the live value`);
      had = now;
      const again = t.update(live);
      const after = again === undefined ? had : wire(had, again);
      assert.equal(JSON.stringify(after), JSON.stringify(live) ?? 'null');
      had = after;
    }
  }
  assert.ok(patches > 10_000 && whole < patches / 2, `${whole} of ${patches} sent whole`);
});

test('a small change is a small patch, and the rest is shared', () => {
  const live = {
    tick: 1,
    players: Array.from({ length: 20 }, (_, i) => ({ id: i, x: i, name: 'p' + i })),
    map: { cells: [1, 2, 3] },
  };
  const t = new Tracker();
  const had = freeze(apply(null, JSON.parse(t.update(live)!)) as any);
  live.tick = 2;
  live.players[3].x = 9.5;
  const p = t.update(live)!;
  // As steps, [0,1000,{"players":{"3":{"x":9.5}}}], is as long: member by member, as before.
  assert.deepEqual(JSON.parse(p), { tick: 2, players: { 3: { x: 9.5 } } });
  const now = wire(had, p) as any;
  assert.equal(now.map, had.map);
  assert.equal(now.players[2], had.players[2]);
  assert.notEqual(now.players, had.players);
  assert.equal(t.update(live), undefined);
  // A list of things that are nearly all new goes whole, as do the things in it that are.
  (live.map.cells as unknown[]) = [4, 5, 3, 'x'];
  for (const p of live.players) Object.assign(p, { id: -p.id, name: 'q' });
  const q = JSON.parse(t.update(live)!);
  assert.deepEqual(
    [q.map, q.players[0], q.players[5]],
    [[{ cells: [4, 5, 3, 'x'] }], { name: 'q' }, { id: -5, name: 'q' }],
  );
});

test('removals, lengths, order and what JSON leaves out', () => {
  const t = new Tracker();
  const go = (v: unknown) => {
    const p = t.update(v);
    return p === undefined ? p : JSON.parse(p);
  };
  go({ a: 1, b: 2, c: [1, 2, 3, 4, 5, 6] });
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4, 5, 6] }), { b: [] });
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4, 5, 6], b: undefined, f() {} }), undefined);
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4], d: [] }), { c: { n: 4 }, d: [[]] });
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, 4] }), [{ d: [], a: 1, c: [1, 2, 3, 4] }]); // a patch can't move keys
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, NaN, -0, undefined] }), { c: [[1, 2, 3, null, 0, null]] }); // shorter whole
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, NaN, -0, undefined, 'a much longer string than the rest'] }), {
    c: { 6: 'a much longer string than the rest' },
  });
  assert.deepEqual(go(new Date(0)), '1970-01-01T00:00:00.000Z');
  assert.deepEqual(go(undefined), null);
});

test('a number is written as JSON writes it', () => {
  const t = new Tracker();
  const random = dice(7);
  const o = { x: 0, y: 'y' };
  t.update(o);
  const some = [
    -0,
    0.001,
    -0.001,
    0.5,
    -0.5,
    1e-7,
    123,
    999999.999,
    1e6 + 0.001,
    -1e6,
    1e21,
    0.1 + 0.2,
    2 ** 53,
    -1.0000001,
  ];
  for (let i = 0; i < 20_000; i++)
    some.push(Math.round((random() - 0.5) * 2e9 * random() ** 4) / 1000, (random() - 0.5) * 1e4);
  let had: unknown = { x: 0, y: 'y' };
  for (const v of some) {
    o.x = v;
    const p = t.update(o);
    if (p === undefined) continue;
    // Or as how many thousandths it moved, when that is shorter.
    if (!p.startsWith('[0,')) assert.equal(p, `{"x":${JSON.stringify(v)}}`);
    else assert.ok(p.length < `{"x":${JSON.stringify(v)}}`.length, p);
    had = wire(had, p);
    assert.equal(JSON.stringify(had), JSON.stringify(o));
  }
});

test("a key named __proto__ is the value's own, and no prototype is touched", () => {
  const t = new Tracker();
  const a = {};
  const b = {};
  put(a, '__proto__', { x: 1 });
  put(b, '__proto__', { x: 2 });
  put(b, 'constructor', 3);
  const first = wire(undefined, t.update(a)!) as any;
  const p = t.update(b)!;
  const second = wire(first, p) as any;
  assert.equal(JSON.stringify(second), JSON.stringify(b));
  assert.equal(Object.getPrototypeOf(second), Object.prototype);
  assert.ok(Object.hasOwn(second, '__proto__') && second.__proto__.x === 2);
  assert.equal(({} as any).x, undefined);
  const removed = wire(second, '{"__proto__":[]}');
  assert.equal(JSON.stringify(removed), '{"constructor":3}');
  assert.throws(() => apply({}, JSON.parse('{"__proto__":{"x":1}}')));
  assert.equal(({} as any).x, undefined);
});

test('patches that do not fit are refused', () => {
  for (const [base, p] of [
    [1, { a: 1 }],
    [null, { a: 1 }],
    [[1], { 3: 1 }],
    [[1], { n: 5 }],
    [[1], { x: 1 }],
    [{}, []],
    [{}, [1, 2]],
    [{}, { a: { b: 1 } }],
    [
      [1, 2],
      [0, 1],
    ],
    [
      [1, 2],
      [0, 1, 2, 3],
    ],
    [
      [1, 'a'],
      [0, 1, 1],
    ],
    [
      [1, 0.0001],
      [0, 1, 1],
    ],
    [
      [1, 2],
      [0, 1, 0.5],
    ],
    [
      [1, 2],
      [0, 1, '1'],
    ],
    [5, [0, 1]],
    [[1e9 - 0.001], [0, 1]],
    [{}, { a: [0, 1] }],
    [[], { 0: [0, 1] }],
    // An object's numbers by steps: as many as it has, whole numbers, inside the bound, and a patch at the end that
    // fits.
    [{ a: 1, b: 'x' }, [0, 1, 2]],
    [{ a: 1, b: 2 }, [0, 1]],
    [{ a: 'x' }, [0, 1]],
    [{ a: 0.0001 }, [0, 1]],
    [{ a: 1 }, [0, 0.5]],
    [{ a: 1 }, [0, '1']],
    [{ a: 1 }, [0, null]],
    [{ a: 1 }, [0, [1]]],
    [{ a: 1 }, [0, { a: 2 }, 1]],
    [{ a: 1e9 - 0.001 }, [0, 1]],
    [{ a: -1e9 + 0.001 }, [0, -1]],
    [{ a: 1 }, [0, 1, { a: { b: 1 } }]],
    [{ a: 1 }, [0, 1, { c: [1, 2] }]],
    [{ a: 1 }, [0, 1, [1]]],
    [null, [0, 1]],
    ['ab', [0, 1]],
    [{ a: { b: 'x' } }, { a: [0, 1] }],
    [{}, [0, 1]],
  ] as const)
    assert.throws(() => apply(base, p), JSON.stringify([base, p]));
});

test('a list of numbers of at most 3 decimals can go as how many thousandths each moved, and comes out exact', () => {
  let stepped = 0;
  let patches = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const random = dice(seed);
    const int = (n: number) => Math.floor(random() * n);
    const t = new Tracker();
    const num = (): unknown => {
      const r = random();
      if (r < 0.05) return -0;
      if (r < 0.1) return 0;
      if (r < 0.15) return ((random() < 0.5 ? -1 : 1) * (1e12 - 1 - int(3))) / 1000; // just inside the bound
      if (r < 0.18) return ((random() < 0.5 ? -1 : 1) * (1e12 + int(3))) / 1000; // just outside
      return (int(200_001) - 100_000) / 1000;
    };
    const list = (): unknown[] => Array.from({ length: 1 + int(7) }, num);
    let live: any = { a: list(), b: [list(), list()], c: [list(), 'x'] };
    let had = freeze(apply(null, JSON.parse(t.update(live)!)));
    const lists = () => [live.a, live.b[0], live.b[1], live.c[0]] as unknown[][];
    for (let step = 0; step < 100; step++) {
      for (const l of lists()) {
        if (random() < 0.3) continue;
        const r = random();
        for (let i = 0; i < l.length; i++) {
          if (random() < 0.7) {
            // A few thousandths, often across a whole number or 0, now and then far.
            const d = r < 0.9 ? int(41) - 20 : int(2e6) - 1e6;
            l[i] = Math.round((l[i] as number) * 1000 + d) / 1000;
            if (Object.is(l[i], 0) && random() < 0.3) l[i] = -0;
          }
        }
        if (r < 0.03) l.push(num());
        else if (r < 0.06) l.pop();
        else if (r < 0.08 && l.length) l[int(l.length)] = random() < 0.5 ? 'x' : null;
        else if (r < 0.1 && l.length) l[int(l.length)] = int(1e6) / 1e4 + 0.0001; // 4 decimals
        else if (r < 0.12 && l.length) l[int(l.length)] = random() < 0.5 ? NaN : Infinity;
        else if (r < 0.13) l.splice(0, l.length, ...list());
      }
      if (random() < 0.02) live = { a: list(), b: [list(), list()], c: [list(), 'x'] };
      for (const l of lists()) {
        for (let i = 0; i < l.length; i++) {
          if (typeof l[i] !== 'number' && random() < 0.5) l[i] = num(); // back to numbers
        }
      }
      const want = JSON.stringify(live);
      const p = t.update(live);
      assert.equal(JSON.stringify(t.value), want);
      const now = p === undefined ? had : wire(had, p);
      assert.equal(JSON.stringify(now), want, `seed ${seed} step ${step}: ${p}`);
      shared(had, now, p === undefined ? undefined : JSON.parse(p));
      if (p !== undefined) {
        patches++;
        if (p.includes('[0,')) stepped++;
      }
      had = now;
    }
  }
  assert.ok(stepped > patches / 2, `${stepped} of ${patches} moved`);
});

test('a position that moved a little goes as how far, and only when that is shorter', () => {
  const t = new Tracker();
  const live = { players: [{ id: 1, p: [-123.456, 0, 45.678, 1.234, -0.1] }] };
  const had = freeze(apply(null, JSON.parse(t.update(live)!)) as any);
  live.players[0].p = [-123.451, 0, 45.67, 1.236, -0.1];
  const p = t.update(live)!;
  assert.equal(p, '{"players":{"0":{"p":[0,5,0,-8,2,0]}}}');
  assert.ok('[0,5,0,-8,2,0]'.length < '[[-123.451,0,45.67,1.236,-0.1]]'.length);
  const now = wire(had, p) as any;
  assert.equal(JSON.stringify(now), JSON.stringify(live));
  assert.deepEqual(had.players[0].p, [-123.456, 0, 45.678, 1.234, -0.1]); // the old view is as it was
  // One that moved far, or one member of a long list, goes as before.
  live.players[0].p = [5, 0, 45.67, 1.236, -0.1];
  assert.equal(t.update(live), '{"players":{"0":{"p":{"0":5}}}}');
  live.players[0].p = [1000.5, 2000.5, 3000.5, 4000.5, 5000.5];
  assert.ok(!t.update(live)!.includes('[0,'));
  // A whole list that moved.
  const u = new Tracker();
  u.update([1.5, 2.5]);
  assert.equal(u.update([1.499, 2.501]), '[0,-1,1]');
  assert.equal(u.update([1.499, 2.5011]), '[[1.499,2.5011]]'); // 4 decimals
});

/** The same, with every number the very same double, -0 apart from 0 where JSON keeps it. */
function same(a: unknown, b: unknown, at = ''): void {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Object.is(a, b), `${at}: ${a} is not ${b}`);
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return assert.equal(a, b, at);
  assert.deepEqual(Object.keys(a), Object.keys(b), at);
  for (const k of Object.keys(a)) same((a as any)[k], (b as any)[k], `${at}.${k}`);
}
/** How many places in a patch move an object's numbers by steps, given what it patches. */
function bodies(was: any, p: any): number {
  if (!p || typeof p !== 'object' || !was || typeof was !== 'object') return 0;
  if (bodily(was, p)) {
    const rest = p[p.length - 1];
    return 1 + (rest && typeof rest === 'object' ? bodies(was, rest) : 0);
  }
  if (Array.isArray(p)) return 0;
  return Object.keys(p).reduce((n, k) => n + bodies(was[k], p[k]), 0);
}

test("an object's numbers of at most 3 decimals can go as how many thousandths each moved, and it comes out exact", () => {
  let stepped = 0;
  let patches = 0;
  let rests = 0;
  const KEYS = ['x', 'y', 'vx', 'a', '0', 'n', '__proto__', 'name', 'hp', 'q'];
  for (let seed = 1; seed <= 300; seed++) {
    const random = dice(seed);
    const int = (n: number) => Math.floor(random() * n);
    const pick = <T>(l: T[]) => l[int(l.length)];
    const t = new Tracker();
    const num = (): number => {
      const r = random();
      if (r < 0.05) return -0;
      if (r < 0.1) return ((random() < 0.5 ? -1 : 1) * (1e12 - 1 - int(3))) / 1000; // just inside the bound
      if (r < 0.13) return ((random() < 0.5 ? -1 : 1) * (1e12 + int(3))) / 1000; // just outside
      if (r < 0.2) return random() * 200 - 100; // unrounded
      return (int(400_001) - 200_000) / 1000;
    };
    /** Anything a member can be. */
    const member = (depth: number): unknown => {
      const r = random();
      if (r < 0.6) return num();
      if (r < 0.66) return 'abcdefghijk'.slice(0, int(12));
      if (r < 0.72) return random() < 0.5;
      if (r < 0.78) return null;
      if (r < 0.8) {
        const n = num();
        return random() < 0.5 ? undefined : { toJSON: () => n };
      } // as a number only once written
      if (depth > 0 && r < 0.9) return body(depth - 1);
      if (r < 0.95)
        return Array.from({ length: int(4) }, () => (depth > 0 && random() < 0.3 ? body(depth - 1) : num()));
      return int(10);
    };
    const body = (depth: number): Record<string, unknown> => {
      const o = {};
      for (let i = 3 + int(12); i > 0; i--) put(o, random() < 0.7 ? pick(KEYS) : `k${int(30)}`, member(depth));
      return o;
    };
    /** Moves it as a body moves between views, now and then changing what it holds or how. */
    const move = (o: any, depth: number) => {
      for (const k of Object.keys(o)) {
        const v = o[k];
        const r = random();
        if (typeof v === 'number') {
          if (r < 0.55) {
            o[k] = Math.round(v * 1000 + int(41) - 20) / 1000;
            if (Object.is(o[k], 0) && random() < 0.3) o[k] = -0;
          } else if (r < 0.58) o[k] = null; // no longer a number
          else if (r < 0.61) o[k] = v + 0.0001; // no longer 3 decimals
          else if (r < 0.63) o[k] = v < 0 ? -1e9 - 0.5 : 1e9 + 0.5; // past the bound
          else if (r < 0.64) o[k] = ((random() < 0.5 ? -1 : 1) * (1e12 - 1)) / 1000; // to the bound
          else if (r < 0.66) o[k] = Math.round(v * 1000 + int(2e7) - 1e7) / 1000; // far
        } else if (v === null || typeof v !== 'object') {
          if (r < 0.3) o[k] = num();
          else if (r < 0.35) o[k] = member(depth);
        } // back to a number, or not
        else if (Array.isArray(v)) {
          for (const [i, x] of v.entries()) {
            if (typeof x === 'number' && random() < 0.5) v[i] = Math.round(x * 1000 + int(9) - 4) / 1000;
            else if (x && typeof x === 'object' && random() < 0.5) move(x, depth - 1);
          }
        } else if (r < 0.7) move(v, depth - 1);
        else if (r < 0.75) o[k] = member(depth);
      }
      const r = random();
      if (r < 0.05) put(o, `k${int(30)}`, member(depth)); // added at the end, or there already
      else if (r < 0.08) {
        const keys = Object.keys(o);
        if (keys.length) delete o[pick(keys)];
      } // gone
      else if (r < 0.1) {
        const all = Object.entries(o);
        const at = int(all.length + 1);
        for (const [k] of all) delete o[k];
        all.splice(at, 0, [`m${int(30)}`, num()]);
        for (const [k, v] of all) put(o, k, v);
      } // added in the middle
    };
    const make = () => ({
      bodies: Array.from({ length: 1 + int(5) }, () => body(1)),
      one: body(1),
      deep: { list: [{ body: body(2) }] },
    });
    let live: any = make();
    let had = freeze(apply(null, JSON.parse(t.update(live)!)));
    // A twin, now and then led away and back, which leaves it knowing other things of the same value.
    const twin = new Tracker();
    let was = JSON.stringify(twin.update(live) && live);
    for (let step = 0; step < 80; step++) {
      for (const b of live.bodies) {
        if (random() < 0.9) move(b, 1);
      }
      if (random() < 0.9) move(live.one, 1);
      if (random() < 0.5) move(live.deep.list[0].body, 2);
      if (random() < 0.03) live.bodies.push(body(1));
      if (random() < 0.01) live = make();
      if (random() < 0.3) {
        twin.update(JSON.parse(was, (_, v) => (typeof v === 'number' && random() < 0.5 ? v + 1 : v)));
        twin.update(JSON.parse(was));
      }
      const want = JSON.stringify(live);
      const p = t.update(live);
      // What goes depends on the last value and this one alone, not on what came before.
      const fresh = new Tracker();
      fresh.update(JSON.parse(was));
      assert.equal(fresh.update(live), p, `seed ${seed} step ${step}: as from a fresh tracker`);
      assert.equal(twin.update(live), p, `seed ${seed} step ${step}: as from the twin`);
      was = want;
      assert.equal(JSON.stringify(t.value), want);
      const now = p === undefined ? had : wire(had, p);
      assert.equal(JSON.stringify(now), want, `seed ${seed} step ${step}: ${p}`);
      same(now, JSON.parse(want), `seed ${seed} step ${step}`);
      shared(had, now, p === undefined ? undefined : JSON.parse(p));
      if (p !== undefined) {
        patches++;
        const n = bodies(had, JSON.parse(p));
        stepped += n;
        if (n && /\[0,[^[\]]*\{/.test(p)) rests++;
      }
      had = now;
    }
  }
  assert.ok(
    stepped > patches && rests > patches / 4,
    `${stepped} objects moved by steps, ${rests} with a rest, in ${patches} patches`,
  );
});

test('an object goes as steps exactly when that is shorter: rounding, ties and the rest', () => {
  const go = (a: unknown, b: unknown) => {
    const t = new Tracker();
    t.update(a);
    const p = t.update(b)!;
    assert.equal(JSON.stringify(apply(a, JSON.parse(p))), JSON.stringify(b));
    return p;
  };
  // 1.005 is 1004.9999999999999 thousandths as a double: rounded, not floored, it moves by steps.
  assert.equal(go([1.005, 4.35], [1.006, 4.351]), '[0,1,1]');
  assert.equal(go({ a: 1.005, b: 4.35, s: 'x' }, { a: 1.006, b: 4.351, s: 'x' }), '[0,1,1]');
  // As long either way: as before.
  assert.equal(go([1000.5], [1000]), '[[1000]]'); // [0,-500]
  assert.equal(go([5.5, 123.75], [5.5, 124]), '[[5.5,124]]'); // [0,0,250] is as long as {"1":124}
  assert.equal(go({ a: 0.5 }, { a: 1 }), '{"a":1}'); // [0,500]
  assert.equal(go({ a: 0.5 }, { a: 0.6 }), '[0,100]');
  assert.equal(go({ a: 0.5 }, { a: 2 }), '{"a":2}');
  // The same after going as steps, which the tracker writes another way.
  const t = new Tracker();
  t.update({ a: 0.5, b: 1.5 });
  assert.equal(t.update({ a: 0.6, b: 1.6 }), '[0,100,100]');
  assert.equal(t.update({ a: 1.1, b: 1.6 }), '{"a":1.1}'); // [0,500,0]
  assert.equal(t.update({ a: 1.2, b: 1.7, c: 'x' }), '[0,100,100,{"c":"x"}]');
  assert.equal(t.update({ a: 1.21, b: 1.7, c: 'z' }), '{"a":1.21,"c":"z"}'); // [0,10,0,{"c":"z"}]
  // A typical body: every number that could have moved has a step, and names only for the rest.
  const body = {
    id: 3,
    x: 123.456,
    y: -78.9,
    z: 0,
    vx: 1.234,
    vy: -0.5,
    a: 1.571,
    name: 'Rusty',
    hp: 100,
    hit: false,
    t: 0.1234567,
  };
  assert.equal(go(body, { ...body, x: 123.789, y: -78.512, vx: 1.2, a: 1.6 }), '[0,0,333,388,0,-34,0,29,0]');
  const moved = { ...body, x: 123.789, y: -78.512, vx: 1.2, a: 1.6 };
  assert.equal(
    go(body, { ...moved, hit: true, t: 0.7654321 }),
    '[0,0,333,388,0,-34,0,29,0,{"hit":true,"t":0.7654321}]',
  );
  assert.equal(go(body, { ...body, x: 123.457, hit: true }), '{"x":123.457,"hit":true}'); // few members: shorter by name
  assert.equal(
    go(body, { ...moved, x: null, vx: 1.2341, z: 0.25, vy: -0.75, hp: 99 }),
    '[0,0,0,388,250,0,-250,29,-1000,{"x":null,"vx":1.2341}]',
  ); // no longer such numbers
  assert.equal(go({ ...body, x: 1e9 - 0.001 }, { ...moved, x: 1e9 }), '[0,0,0,388,0,-34,0,29,0,{"x":1000000000}]'); // past the bound
  assert.equal(go({ ...body, x: 1e9 - 0.002 }, { ...moved, x: 1e9 - 0.001 }), '[0,0,1,388,0,-34,0,29,0]'); // to it
  // Members that come or go: at the end, as the rest; in the middle, the whole of it.
  assert.equal(go({ x: 10.25, y: 2, z: 3 }, { x: 10.251, z: 3 }), '[0,1,0,0,{"y":[]}]');
  assert.equal(go({ x: 10.25, y: 2.5 }, { x: 10.251, y: 2.501, s: 'new' }), '[0,1,1,{"s":"new"}]');
  assert.equal(go({ x: 10.25, y: 2.5 }, { x: 10.251, s: 'new', y: 2.501 }), '[{"x":10.251,"s":"new","y":2.501}]');
  // Keys JSON keeps as its own, and -0, which JSON writes as 0.
  const odd = JSON.parse('{"0":1.5,"n":2.5,"__proto__":3.5,"s":"x"}');
  assert.equal(go(odd, JSON.parse('{"0":1.501,"n":2.499,"__proto__":3.501,"s":"y"}')), '[0,1,-1,1,{"s":"y"}]');
  assert.equal(go({ a: -0, b: 5.5 }, { a: 0.001, b: -0 }), '[0,1,-5500]');
  // A member that becomes a number only once written, by toJSON, and goes on from there.
  const later = new Tracker();
  const sees = (v: unknown, had: unknown) => {
    const p = later.update(v)!;
    const now = apply(had, JSON.parse(p));
    assert.equal(JSON.stringify(now), JSON.stringify(v));
    return now;
  };
  sees({ a: 1.6, b: 2.6 }, sees({ a: { toJSON: () => 1.6 }, b: 2.5 }, sees({ a: 1.5, b: 2.5 }, null)));
  // A number that becomes an object after a key is gone: its step is a zero.
  assert.equal(
    go(
      { c: 'x', a: 1.5, b: 2.5, d: 3.5, e: 4.5, f: 'long long long string' },
      { a: { q: 1 }, b: 2.6, d: 3.6, e: 4.6, f: 'long long long string' },
    ),
    '[0,0,100,100,100,{"a":[{"q":1}],"c":[]}]',
  );
  // Inside lists inside objects.
  assert.equal(go({ l: [{ x: 1.5, y: 2.5, id: 7 }] }, { l: [{ x: 1.502, y: 2.5, id: 7 }] }), '{"l":{"0":[0,2,0,0]}}');
});

test('a list of numbers goes as steps, member by member or whole, as it always has: pinned', () => {
  const go = (a: unknown, b: unknown) => {
    const t = new Tracker();
    t.update(a);
    const p = t.update(b)!;
    assert.equal(JSON.stringify(apply(a, JSON.parse(p))), JSON.stringify(b));
    return p;
  };
  const top = (1e12 - 1) / 1000;
  const below = (1e12 - 2) / 1000;
  const zeros = (n: number) => Array.from({ length: n }, () => 0);
  const cases: [unknown, unknown, string][] = [
    [[1.005, 2.5, -3.25], [1.006, 2.5, -3.249], '[0,1,0,1]'], // a tie that rounds, one that stays, a negative
    [[0, -0, 5], [-0, 0.001, 5], '[0,0,1,0]'],
    [[-1.5, -2.5, 0.5, 4], [-1.499, -2.501, -0.5, 4], '[0,1,-1,-1000,0]'],
    [[top, -top, 1], [below, -below, 1.001], '[0,-1,1,1]'], // at the bound
    [[top, 1, 2], [1e9, 1.001, 2.001], '[[1000000000,1.001,2.001]]'], // past it
    [[1, 2, 3], [1, 2, 3.0001], '{"2":3.0001}'], // 4 decimals
    [[1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 9], '{"7":9}'],
    [
      Array.from({ length: 40 }, (_, i) => i),
      Array.from({ length: 40 }, (_, i) => (i === 37 ? 1000 : i)),
      '{"37":1000}',
    ],
    [[123.456, ...zeros(35), 7.5], [123.457, ...zeros(35), 7.501], '{"0":123.457,"36":7.501}'], // steps no shorter than by name
    [[0.001, 0.002], [-0.001, -0.002], '[0,-2,-4]'],
    [[5000.5, 6000.5], [5000, 6000], '[[5000,6000]]'], // as long either way
    // Longer, shorter, and what isn't a number of at most 3 decimals, coming or staying.
    [[1.5, 2.5, 3.5], [1.501, 2.501, 3.501, 4], '[[1.501,2.501,3.501,4]]'],
    [[1.5, 2.5, 3.5, 4.5], [1.501, 2.501], '[[1.501,2.501]]'],
    [
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10.5, true, false],
      '{"9":10.5,"10":true,"11":false}',
    ],
    [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 'a string long enough to count'], '{"6":"a string long enough to count"}'],
    [[1.5, 2.5, 3.5], [1.501, 'x', 3.501], '[[1.501,"x",3.501]]'],
    [[1.5, 2.5, 3.5, 4.5, 5.5, 6.5], [1.5, 2.5, null, 4.5, 5.5, 6.5], '{"2":null}'],
    [[1.5, 2.5, 3.5, 4.5, 5.5], [1.5, 2.5, NaN, 4.5, 5.5], '{"2":null}'],
    [[1.5, 2.5, 'x', 4.5], [1.501, 2.501, 'x', 4.501], '[[1.501,2.501,"x",4.501]]'],
    [[5, 6, 7], [5, 6, 7, { a: 1 }], '{"3":[{"a":1}]}'],
    // In an object whose numbers move by steps too, which weighs what the list costs.
    [
      { x: 1.5, y: 2.5, l: [1, 2, 3] },
      { x: 1.501, y: 2.501, l: [1, 2, 3, 'a long string that is added to it'] },
      '[0,1,1,{"l":{"3":"a long string that is added to it"}}]',
    ],
    [
      { x: 1.5, y: 2.5, l: [1.5, 2.5, 3.5, 4.5] },
      { x: 1.501, y: 2.5, l: [1.502, 2.502, 3.5, 4.502] },
      '[0,1,0,{"l":[0,2,2,0,2]}]',
    ],
  ];
  for (const [a, b, p] of cases) assert.equal(go(a, b), p, JSON.stringify([a, b]));
});
