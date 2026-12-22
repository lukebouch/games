import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../../kit/three/rig.ts';
import { CATCHES } from '../parklife/fish.ts';
import { pose } from '../wildlife/drawn.ts';
import { KINDS, YOUNG, kindOf, type Name } from '../wildlife/kinds.ts';
import { animal } from '../wildlife/models.ts';
import { DARK, EMPTY, IDS, about, count, full, marksOf, note, pageOf, tidy } from './book.ts';
import { ALL, CHAPTERS } from './chapters.ts';
import { DEALT, DYES, deal } from './coats.ts';
import { forget, glimpse, look, settled, shut, sights } from './glimpse.ts';
import { sceneOf } from './look.ts';
import { painted } from './painter.ts';
import { beast } from './poses.ts';
import { EYES, SHOWS, landed, legendary } from './wild.ts';

const marks = marksOf({ season: 'autumn', hour: 'night' }), things = ALL.flatMap(p => (p.more ?? []).map(m => `${p.id}/${m.id}`));
/** Looks north from the middle, at `zoom`, with nothing seen before. */
const ahead = (zoom = 1) => { forget(); settled(new Set()); look(0, 0, 0, 0, 0, -1, zoom); };
const seen = () => { const out: string[] = []; sights(s => out.push(s.id)); return out; };

test('a page is filled in once, and adds the seasons it is seen in after that', () => {
  const one = note(EMPTY, 'bison', 100, 'Fern Gorge', 1); assert.ok(one.first); assert.deepEqual(one.book, { bison: { day: 100, at: 'Fern Gorge', in: 1 } }); assert.deepEqual(EMPTY, {});
  const same = note(one.book, 'bison', 200, 'Elsewhere', 1); assert.equal(same.book, one.book, 'nothing is written again'); assert.equal(same.first, false);
  const later = note(one.book, 'bison', 200, 'Elsewhere', marks); assert.equal(later.first, false); assert.deepEqual(later.book.bison, { day: 100, at: 'Fern Gorge', in: 1 | 4 | 1 << DARK });
  assert.equal(note(EMPTY, 'dodo', 1, '', 1).book, EMPTY, 'nor is anything there is no page for');
});
test('a page taken out of the guide later is kept but not counted', () => {
  const b = tidy({ dodo: { day: 3, at: 'Mauritius', in: 1 }, bison: { day: 3, at: 'x', in: 1 } })!;
  assert.ok(b.dodo); assert.equal(count(b), 1); assert.equal(pageOf('dodo'), undefined);
});
test('a chapter is full when there is nothing more to find in it', () => {
  const pages = ALL.filter(p => p.id === 'bison'), some = { bison: { day: 1, at: '', in: 1 } }; assert.equal(count(some, pages), 1); assert.equal(full(some, pages), false);
  assert.ok(full(Object.fromEntries([...IDS].map(id => [id, some.bison])), ALL));
});
test('whatever is stored on the device can be anything', () => {
  for (const v of [null, 3, 'x', [], undefined]) assert.equal(tidy(v), undefined);
  assert.deepEqual(tidy({ bison: 3, moose: null, '9': {}, elk: { day: -4, at: 7, in: 1e9 }, deer: { day: 5, at: 'y'.repeat(99), in: 3 } }), { elk: { day: 0, at: '', in: 0 }, deer: { day: 5, at: 'y'.repeat(40), in: 3 } });
  assert.ok(Object.keys(tidy(Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`a${i}`, {}])))!).length <= 600);
});
test('what lives about here comes with whoever has not been seen first', () => {
  const p = ALL.find(q => q.homes?.length)!, [x, z] = p.homes![0], here = about(EMPTY, x, z, false, 99); assert.ok(here.includes(p));
  const after = about({ [p.id]: { day: 1, at: '', in: 1 } }, x, z, false, 99); assert.equal(after.at(-1), p); assert.equal(after.length, here.length);
  assert.ok(about(EMPTY, x, z, true, 5).every(q => CHAPTERS.find(c => c.id === 'sea')!.pages.includes(q)));
});

test('something has to be near, and in the middle of the view', () => {
  ahead(); assert.ok(glimpse('bison', 0, 0, -20, 2)); assert.equal(glimpse('elk', 0, 0, 20, 2), false, 'not behind'); assert.equal(glimpse('elk', 15, 0, -20, 2), false, 'nor off to one side'); assert.equal(glimpse('elk', 0, 0, -40, 2), false, 'nor far off');
  assert.deepEqual(seen(), ['bison']);
  ahead(3); assert.ok(glimpse('elk', 0, 0, -80, 2), 'a scope brings it nearer'); assert.equal(glimpse('elk', 12, 0, -80, 2), false, 'and there is less to be seen in one');
  ahead(); assert.ok(glimpse('elk', 9, 0, 0, 2, true), 'but nobody misses what is on their own line');
  shut(); assert.equal(glimpse('elk', 0, 0, -5, 2), false, 'nobody is looking');
});
test('of several the nearest is looked at, and nothing that needs no looking at', () => {
  ahead(); for (const z of [-20, -8, -14]) glimpse('hen', 0, 0, z, 1); const at: number[] = []; sights(s => at.push(s.z)); assert.deepEqual(at, [-8]);
  ahead(); settled(new Set(['hen'])); assert.ok(glimpse('hen', 0, 0, -5, 1)); assert.deepEqual(seen(), []);
});
test('looking away for a moment starts it again', () => {
  ahead(); glimpse('hen', 0, 0, -5, 1); sights(s => { s.looked = 0.5; }); for (let i = 0; i < 3; i++) look(0, 0, 0, 0, 0, 1, 1); assert.deepEqual(seen(), []);
  look(0, 0, 0, 0, 0, -1, 1); glimpse('hen', 0, 0, -5, 1); sights(s => assert.equal(s.looked, 0));
});

test('no two pages, or things on one, go by the same id, and there is something to say on each', () => {
  assert.equal(IDS.size, ALL.length + things.length); assert.equal(new Set(CHAPTERS.map(c => c.id)).size, CHAPTERS.length);
  for (const p of ALL) { assert.match(p.id, /^[a-z][a-z:-]*$/); for (const s of [p.name, p.latin, p.where, p.when, p.line, p.hint, ...(p.more ?? []).flatMap(m => [m.name, m.hint])]) assert.ok(s.trim(), p.id); }
});
test('every page can be painted, seen or not, and each thing on it looks like something else', () => {
  const of = (id: string, was: boolean, more?: string) => painted(sceneOf(pageOf(id)!, was, more), 64, 50).data, ink = (d: Uint8ClampedArray) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n / (64 * 50); };
  for (const p of ALL) {
    const own = Buffer.from(of(p.id, true)); assert.ok(ink(of(p.id, false)) > 0.03, `${p.id}, not seen`); assert.ok(ink(own as never) > 0.03, p.id);
    for (const m of p.more ?? []) { const d = of(p.id, true, m.id); assert.ok(ink(d) > 0.03, `${p.id}/${m.id}`); assert.ok(!own.equals(Buffer.from(d)), `${p.id}/${m.id} is as the page is`); }
  }
});

test('all there is to find of an animal is something one does, or a coat one may have', () => {
  const told = new Set([...Object.values(SHOWS).flatMap(all => all.map(t => t[0])), ...Object.values(EYES), ...Object.keys(DYES), 'eagle/fish']);
  for (const id of told) assert.ok(IDS.has(id), `${id} has no page`);
  for (const id of things) if (KINDS.some(k => k.name === id.split('/')[0])) assert.ok(told.has(id), `${id} is never seen`);
  for (const k of KINDS) assert.ok(IDS.has(k.name), k.name);
});
test('a coat of their own is told by the colours they are drawn in', () => {
  const colours = (name: Name, n: number) => { beast(name, { n })(new Rig(() => {})); const all = new Set<string>(); animal(new Rig((_m, _w, _h, _d, c) => { all.add(c); }), name, pose); return all; };
  for (const id of ['bear/black', 'fox/silver', 'rabbit/white', 'crab/blue', 'macaw/blue', 'macaw/green', 'duck/drake']) {
    const name = id.split('/')[0] as Name, is = SHOWS[name]!.find(t => t[0] === id)![1], had: Set<string>[] = [], not: Set<string>[] = [];
    for (let n = 0; n < 24; n++) { const c = colours(name, n); (is(pose) ? had : not).push(c); }
    // Something is in every one said to have it that is not in any of the others.
    const own = [...had[0]].filter(c => had.every(q => q.has(c)) && !not.some(q => q.has(c))); assert.ok(not.length && own.length, id);
  }
});
test('whatever is caught, and every legend, has a page', () => {
  const r = new Rig(() => {}); let n = 0;
  CATCHES.forEach((c, i) => { ahead(); landed(r, i, 1, true); const ids = seen(); if (ids.length) n++; for (const id of ids) assert.ok(IDS.has(id), `${c.id}: ${id}`); }); assert.ok(n > CATCHES.length / 2);
  for (let k = 0; k < 6; k++) for (const [cross, over] of [[false, false], [true, false], [true, true]]) { ahead(); legendary(k, 0, 0, -3, 5, cross, over); const ids = seen(); assert.ok(ids.length); for (const id of ids) assert.ok(IDS.has(id), id); }
});
test('a few rare coats are dealt a match, the same for everyone, to grown animals that are about', () => {
  const kinds = [0, 0, 1, 2, 5, 5, 7, 9, 12, 14].flatMap(k => [k << 2, k << 2 | YOUNG]), names = kinds.map(n => kindOf(n >> 2)!.name), all = new Set<string>();
  for (let s = 0; s < 60; s++) {
    const got = deal(kinds, s * 3.7, false); assert.deepEqual([...got], [...deal(kinds, s * 3.7, false)]); assert.ok(got.size > 0 && got.size <= DEALT);
    for (const [i, c] of got) { assert.equal(c.split('/')[0], names[i]); assert.notEqual(kinds[i] & 3, YOUNG); assert.notEqual(c, 'fox/winter'); all.add(c); }
  }
  assert.ok(all.size > 3, 'and others another time'); assert.equal(deal([], 5, true).size, 0);
  const fox = KINDS.findIndex(k => k.name === 'fox') << 2; assert.ok([...deal([fox, fox, fox], 8, true).values()].includes('fox/winter'), 'one fox is white every winter');
});
