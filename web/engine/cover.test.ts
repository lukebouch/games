import assert from 'node:assert/strict';
import test from 'node:test';
import { decoNear } from './bake/trim.ts';
import { Cover, LAYERS, type Entry, type Part } from './cover.ts';
import { Kit } from './kit.ts';
import { CELL, PX, splash, type Tile } from './splat.ts';

function wall() {
  const k = new Kit({ name: 'Cover', w: 20, d: 20 });
  k.zone(6, 0, 6, 2, 2);
  k.box(8, 4, 1, '#aaa', 0, 0, 0);
  const w = k.done();
  const deco = decoNear(w);
  return (seed: number, x: number, y: number) => {
    const at = [x, y, 0.5];
    const n = [0, 0, 1];
    const m = splash(w, deco, seed, at, n);
    return { ...m, at, n, seed };
  };
}
/** Squares a part's rectangles cover, by the pixel at their lower corner. */
const area = (tiles: readonly Tile[]) => tiles.reduce((a, t) => a + Math.round(t.w / CELL) * Math.round(t.h / CELL), 0);
const inside = (tiles: readonly Tile[], p: number) => {
  const i = Math.floor(p / 65536) - 32768;
  const j = (p % 65536) - 32768;
  const x = (i + 0.5) * PX;
  const y = (j + 0.5) * PX;
  return tiles.some(t => Math.abs(x - t.p[0]) < t.w / 2 && Math.abs(y - t.p[1]) < t.h / 2);
};

test('a splash wholly hidden under later ones goes, one only partly hidden stays', () => {
  const hit = wall();
  const c = new Cover<number>();
  assert.deepEqual(c.add(1, hit(1, 0, 2)).buried, []);
  assert.deepEqual(c.add(2, hit(2, 0.6, 2)).buried, []);
  const gone: number[] = [];
  for (let s = 3; s < 60 && !gone.includes(1); s++) gone.push(...c.add(s, hit(s, 0, 2)).buried);
  assert.ok(gone.includes(1));
  // The one off to the side still shows where nothing landed.
  assert.ok(!gone.includes(2));
});

test('a splash is only hidden where every pixel of it is under newer paint', () => {
  const hit = wall();
  for (let trial = 0; trial < 20; trial++) {
    const c = new Cover<number>();
    const newest = new Map<number, number>();
    const entries = new Map<number, Entry<number>>();
    let gone = 0;
    for (let s = trial * 100 + 1; s <= trial * 100 + 40; s++) {
      const r = c.add(s, hit(s, Math.sin(s) * 0.3, 2 + Math.cos(s * 3) * 0.3));
      for (const part of r.entry.parts) {
        for (const p of part.sure) newest.set(p, s);
      }
      for (const b of r.buried) {
        for (const part of entries.get(b)!.parts) {
          for (const p of [...part.sure, ...part.edge])
            assert.ok((newest.get(p) ?? 0) > b, `a pixel of ${b} still shows`);
        }
      }
      gone += r.buried.length;
      entries.set(s, r.entry);
    }
    assert.ok(gone > 0);
  }
});

test('a partly hidden splash is cut down to the squares that still show, but not under paint still landing', () => {
  const hit = wall();
  const c = new Cover<number>();
  const a = c.add(1, hit(1, 0, 2)).entry;
  const part = a.parts[0];
  const before = area(part.tiles);
  const b = c.add(2, hit(2, 0.15, 2));
  assert.deepEqual(b.shrunk, [part]);
  // Squares the settled shape misses can go at once.
  const loose = area(c.trim(part, over => over === b.entry) ?? part.tiles);
  const cut = c.trim(part)!;
  assert.ok(loose <= before && area(cut) < loose && area(cut) > 0);
  for (const p of part.sure) assert.ok(inside(cut, p));
});

test('newer paint stays above everything that shows under it, however much lands in one spot', () => {
  const hit = wall();
  const c = new Cover<number>();
  const all: Entry<number>[] = [];
  for (let s = 1; s <= 400; s++) {
    const r = c.add(s, hit(s, Math.sin(s * 7) * 0.25, 2 + Math.cos(s * 5) * 0.25));
    all.push(r.entry);
    for (const b of r.buried) c.drop(all[b - 1]);
    for (const part of r.shrunk) c.trim(part);
  }
  const live = all.filter(e => !e.dropped);
  const at = new Map<number, Part[]>();
  assert.ok(live.length < 150, `${live.length} left`);
  for (const e of live) {
    for (const part of e.parts) {
      assert.ok(part.layer < LAYERS);
      for (const p of [...part.sure, ...part.edge]) {
        assert.ok(inside(part.tiles, p));
        at.set(p, [...(at.get(p) ?? []), part]);
      }
    }
  }
  for (const l of at.values()) {
    const top = l.at(-1)!;
    for (const o of l.slice(0, -1)) assert.ok(top.layer > o.layer, `layer ${top.layer} over ${o.layer}`);
  }
});

test('dropping and clearing forget paint', () => {
  const hit = wall();
  const c = new Cover<number>();
  c.drop(c.add(1, hit(1, 0, 2)).entry);
  assert.deepEqual(
    c.add(2, hit(2, 0, 2)).entry.parts.map(p => p.layer),
    [0],
  );
  c.clear();
  assert.deepEqual(
    c.add(3, hit(3, 0, 2)).entry.parts.map(p => p.layer),
    [0],
  );
});
