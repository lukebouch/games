import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../kit/testing/match.ts';
import { Tracker, apply } from '../delta.ts';

/** Freezes it all, so that anything that writes to it later throws. */
function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]); }
  return v;
}
/** As a browser has it: the patch through JSON, applied to what it had. */
const wire = (base: unknown, patch: string) => freeze(apply(base, JSON.parse(patch)));
const put = (o: any, k: string, v: unknown) => Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });

/** Wherever a patch went member by member, what it left alone is the very same as before. */
function shared(was: any, now: any, patch: any, at = '') {
  if (patch === undefined) return assert.equal(now, was, `${at} unchanged but not shared`);
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return;
  for (const k of Object.keys(was)) if (!Object.hasOwn(patch, k) || (Array.isArray(was) && k === 'n')) {
    if (Array.isArray(was) && Object.hasOwn(patch, 'n') && Number(k) >= patch.n) continue;
    if (!Object.hasOwn(patch, k)) assert.equal(now[k], was[k], `${at}.${k} unchanged but not shared`);
  }
  for (const k of Object.keys(patch)) if (Object.hasOwn(was, k) && !(Array.isArray(was) && k === 'n')) shared(was[k], now[k], patch[k], `${at}.${k}`);
}

const NAMES = ['a', 'b', 'c', 'd', 'n', 'length', '0', '1', '10', '__proto__', 'constructor', 'toString', 'x y', 'é', ''];
function maker(random: () => number) {
  const int = (n: number) => Math.floor(random() * n), pick = <T>(l: T[]) => l[int(l.length)];
  const leaf = (): unknown => pick<() => unknown>([
    () => int(100), () => random() * 1000 - 500, () => (int(2e6) - 1e6) / 1000, () => (int(4e9) - 2e9) / 1000, () => -int(1000) / 1000, () => -0, () => NaN, () => Infinity, () => undefined, () => null, () => true, () => false,
    () => 'abcdefghijklmnopqrstuvwxyz'.slice(0, int(30)), () => '', () => () => 1, () => int(3),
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
    const all = places(root, x => { now = x; });
    if (!all.length || random() < 0.05) return tree(3);
    const [o, swap] = pick(all), keys = Object.keys(o), k = keys.length ? pick(keys) : '';
    const r = random();
    if (Array.isArray(o)) {
      if (r < 0.25 && o.length) o[int(o.length)] = random() < 0.5 ? leaf() : tree(2);
      else if (r < 0.4) o.push(tree(2));
      else if (r < 0.5) o.pop();
      else if (r < 0.6) o.splice(int(o.length + 1), int(3), ...Array.from({ length: int(3) }, () => tree(1)));
      else if (r < 0.7) o.length = int(o.length + 1);
      else if (r < 0.8) o.reverse();
      else if (r < 0.9) for (let i = 0; i < o.length; i++) if (typeof o[i] === 'number') o[i] += 1; // most of it changes
      else swap(random() < 0.5 ? {} : leaf());
    } else {
      if (r < 0.3 && k) put(o, k, random() < 0.6 ? leaf() : tree(2));
      else if (r < 0.45 && k) delete o[k];
      else if (r < 0.65) put(o, pick(NAMES), tree(2));
      else if (r < 0.75) { const all = keys.map(k => [k, o[k]] as const).sort(() => random() - 0.5); for (const [k] of all) delete o[k]; for (const [k, v] of all) put(o, k, v); }
      else if (r < 0.85 && k) { const v = o[k]; delete o[k]; put(o, k, v); } // the same keys, one moved to the end
      else if (r < 0.92) swap(random() < 0.5 ? [] : leaf());
      else if (r < 0.96 && k) put(o, k, { [pick(NAMES)]: [] });
      else for (const k of keys) if (typeof o[k] === 'number') o[k] = -o[k];
    }
    return now;
  };
  return { tree, edit };
}

test('chained over many changes, the browser has what JSON would have given it, and nothing it was given changes', () => {
  let patches = 0, whole = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const random = dice(seed), { tree, edit } = maker(random), t = new Tracker();
    let live = tree(4), first = t.update(live);
    let had = freeze(apply(undefined, JSON.parse(first!)));
    assert.equal(JSON.stringify(had), JSON.stringify(live) ?? 'null');
    for (let step = 0; step < 80; step++) {
      for (let i = random() < 0.15 ? 0 : 1 + Math.floor(random() * 3); i > 0; i--) live = edit(live);
      const want = JSON.stringify(live) ?? 'null', p = t.update(live);
      assert.equal(JSON.stringify(t.value), want, `seed ${seed} step ${step}: the tracker`);
      // It holds nothing of the live value: changing that leaves it as it was.
      const kept = JSON.stringify(t.value);
      const now = p === undefined ? had : wire(had, p);
      assert.equal(JSON.stringify(now), want, `seed ${seed} step ${step}: ${JSON.stringify(p)}`);
      shared(had, now, p === undefined ? undefined : JSON.parse(p));
      if (p !== undefined) { patches++; if (p.startsWith('[')) whole++; }
      live = edit(live);
      assert.equal(JSON.stringify(t.value), kept, `seed ${seed} step ${step}: the tracker changed with the live value`);
      had = now;
      const again = t.update(live), after = again === undefined ? had : wire(had, again);
      assert.equal(JSON.stringify(after), JSON.stringify(live) ?? 'null');
      had = after;
    }
  }
  assert.ok(patches > 10_000 && whole < patches / 2, `${whole} of ${patches} sent whole`);
});

test('a small change is a small patch, and the rest is shared', () => {
  const live = { tick: 1, players: Array.from({ length: 20 }, (_, i) => ({ id: i, x: i, name: 'p' + i })), map: { cells: [1, 2, 3] } }, t = new Tracker();
  const had = freeze(apply(null, JSON.parse(t.update(live)!)) as any);
  live.tick = 2; live.players[3].x = 9.5;
  const p = t.update(live)!;
  assert.deepEqual(JSON.parse(p), { tick: 2, players: { 3: { x: 9.5 } } });
  const now = wire(had, p) as any;
  assert.equal(now.map, had.map); assert.equal(now.players[2], had.players[2]); assert.notEqual(now.players, had.players);
  assert.equal(t.update(live), undefined);
  // A list of things that are nearly all new goes whole, as do the things in it that are.
  (live.map.cells as unknown[]) = [4, 5, 3, 'x'];
  for (const p of live.players) Object.assign(p, { id: -p.id, name: 'q' });
  const q = JSON.parse(t.update(live)!);
  assert.deepEqual([q.map, q.players[0], q.players[5]], [[{ cells: [4, 5, 3, 'x'] }], { name: 'q' }, { id: -5, name: 'q' }]);
});

test('removals, lengths, order and what JSON leaves out', () => {
  const t = new Tracker(), go = (v: unknown) => { const p = t.update(v); return p === undefined ? p : JSON.parse(p); };
  go({ a: 1, b: 2, c: [1, 2, 3, 4, 5, 6] });
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4, 5, 6] }), { b: [] });
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4, 5, 6], b: undefined, f() {} }), undefined);
  assert.deepEqual(go({ a: 1, c: [1, 2, 3, 4], d: [] }), { c: { n: 4 }, d: [[]] });
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, 4] }), [{ d: [], a: 1, c: [1, 2, 3, 4] }]); // a patch can't move keys
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, NaN, -0, undefined] }), { c: [[1, 2, 3, null, 0, null]] }); // shorter whole
  assert.deepEqual(go({ d: [], a: 1, c: [1, 2, 3, NaN, -0, undefined, 'a much longer string than the rest'] }), { c: { 6: 'a much longer string than the rest' } });
  assert.deepEqual(go(new Date(0)), '1970-01-01T00:00:00.000Z');
  assert.deepEqual(go(undefined), null);
});

test('a number is written as JSON writes it', () => {
  const t = new Tracker(), random = dice(7), o = { x: 0, y: 'y' };
  t.update(o);
  const some = [-0, 0.001, -0.001, 0.5, -0.5, 1e-7, 123, 999999.999, 1e6 + 0.001, -1e6, 1e21, 0.1 + 0.2, 2 ** 53, -1.0000001];
  for (let i = 0; i < 20_000; i++) some.push(Math.round((random() - 0.5) * 2e9 * random() ** 4) / 1000, (random() - 0.5) * 1e4);
  for (const v of some) {
    o.x = v; const p = t.update(o);
    if (p !== undefined) assert.equal(p, `{"x":${JSON.stringify(v)}}`);
  }
});

test('a key named __proto__ is the value\'s own, and no prototype is touched', () => {
  const t = new Tracker(), a = {}, b = {};
  put(a, '__proto__', { x: 1 }); put(b, '__proto__', { x: 2 }); put(b, 'constructor', 3);
  const first = wire(undefined, t.update(a)!) as any, p = t.update(b)!, second = wire(first, p) as any;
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
  for (const [base, p] of [[1, { a: 1 }], [null, { a: 1 }], [[1], { 3: 1 }], [[1], { n: 5 }], [[1], { x: 1 }], [{}, []], [{}, [1, 2]], [{}, { a: { b: 1 } }],
    [[1, 2], [0, 1]], [[1, 2], [0, 1, 2, 3]], [[1, 'a'], [0, 1, 1]], [[1, 0.0001], [0, 1, 1]], [[1, 2], [0, 1, 0.5]], [[1, 2], [0, 1, '1']], [{ 0: 1, 1: 2 }, [0, 1, 1]], [5, [0, 1]], [[1e9 - 0.001], [0, 1]], [{}, { a: [0, 1] }], [[], { 0: [0, 1] }]] as const)
    assert.throws(() => apply(base, p), JSON.stringify([base, p]));
});

test('a list of numbers of at most 3 decimals can go as how many thousandths each moved, and comes out exact', () => {
  let stepped = 0, patches = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const random = dice(seed), int = (n: number) => Math.floor(random() * n), t = new Tracker();
    const num = (): unknown => {
      const r = random();
      if (r < 0.05) return -0;
      if (r < 0.1) return 0;
      if (r < 0.15) return (random() < 0.5 ? -1 : 1) * (1e12 - 1 - int(3)) / 1000; // just inside the bound
      if (r < 0.18) return (random() < 0.5 ? -1 : 1) * (1e12 + int(3)) / 1000; // just outside
      return (int(200_001) - 100_000) / 1000;
    };
    const list = (): unknown[] => Array.from({ length: 1 + int(7) }, num);
    let live: any = { a: list(), b: [list(), list()], c: [list(), 'x'] }, had = freeze(apply(null, JSON.parse(t.update(live)!)));
    const lists = () => [live.a, live.b[0], live.b[1], live.c[0]] as unknown[][];
    for (let step = 0; step < 100; step++) {
      for (const l of lists()) {
        if (random() < 0.3) continue;
        const r = random();
        for (let i = 0; i < l.length; i++) if (random() < 0.7) {
          // A few thousandths, often across a whole number or 0, now and then far.
          const d = r < 0.9 ? int(41) - 20 : int(2e6) - 1e6;
          l[i] = Math.round((l[i] as number) * 1000 + d) / 1000;
          if (Object.is(l[i], 0) && random() < 0.3) l[i] = -0;
        }
        if (r < 0.03) l.push(num());
        else if (r < 0.06) l.pop();
        else if (r < 0.08 && l.length) l[int(l.length)] = random() < 0.5 ? 'x' : null;
        else if (r < 0.1 && l.length) l[int(l.length)] = int(1e6) / 1e4 + 0.0001; // 4 decimals
        else if (r < 0.12 && l.length) l[int(l.length)] = random() < 0.5 ? NaN : Infinity;
        else if (r < 0.13) l.splice(0, l.length, ...list());
      }
      if (random() < 0.02) live = { a: list(), b: [list(), list()], c: [list(), 'x'] };
      for (const l of lists()) for (let i = 0; i < l.length; i++) if (typeof l[i] !== 'number' && random() < 0.5) l[i] = num(); // back to numbers
      const want = JSON.stringify(live), p = t.update(live);
      assert.equal(JSON.stringify(t.value), want);
      const now = p === undefined ? had : wire(had, p);
      assert.equal(JSON.stringify(now), want, `seed ${seed} step ${step}: ${p}`);
      shared(had, now, p === undefined ? undefined : JSON.parse(p));
      if (p !== undefined) { patches++; if (p.includes('[0,')) stepped++; }
      had = now;
    }
  }
  assert.ok(stepped > patches / 2, `${stepped} of ${patches} moved`);
});

test('a position that moved a little goes as how far, and only when that is shorter', () => {
  const t = new Tracker(), live = { players: [{ id: 1, p: [-123.456, 0, 45.678, 1.234, -0.1] }] };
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
