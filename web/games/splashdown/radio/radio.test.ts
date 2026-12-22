import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACES } from '../places.ts';
import { DAYS as SKIES } from '../skies/days.ts';
import { DAYS } from '../twists/days.ts';
import { pick } from '../../../kit/math.ts';
import { Air, lasts } from './air.ts';
import { CHAT, HINTS, LEFT, chatter, firstOut, hello, moving, nearest, rampage, rolls } from './lines.ts';

test('every line is short enough to read as you run, and names only places there are', () => {
  const all = [...CHAT, ...HINTS, ...Object.values(LEFT).flat()];
  for (let s = 0; s < 60; s++) { const r = rolls(s * 991); for (const p of PLACES) all.push(moving(p.x, p.z, s % 2 === 0, r)); all.push(firstOut('Marmalade', r), rampage('Marmalade', 7, r)); for (const d of DAYS) { const y = pick(SKIES, r); all.push(`${hello(r, y.hour)} ${y.says}`, `${hello(r, y.hour)} Today: ${d.name}. ${d.about}.`); } }
  const names = PLACES.map(p => p.name.replace(/^The /, ''));
  for (const l of all) {
    assert.ok(l.length < 240 && !/undefined|NaN|—| {2}|\.\.|\?\./.test(l) && /[.?]$/.test(l), l);
    for (const [, two] of l.matchAll(/(?:near|round|at|by|Lost|Red|Fern|Maple|Mirror) ((?:[A-Z][a-z]+ ){1,2}[A-Z][a-z]+)/g)) assert.ok(names.some(n => two.includes(n) || n.includes(two)) || /Marmalade/.test(two), two);
  }
  for (const l of [...CHAT, ...HINTS]) assert.ok(l.length < 100, l);
});

test('the place a ring closes round is the one it is nearest to', () => { for (const p of PLACES) assert.equal(nearest(p.x, p.z), p.name.replace(/^The /, 'the ')); });

test('everyone hears the same chatter, all of it once, with hints among the jokes', () => {
  const a = chatter(rolls(77)); assert.deepEqual(a, chatter(rolls(77))); assert.notDeepEqual(a, chatter(rolls(78)));
  assert.equal(new Set(a).size, a.length); for (const l of CHAT) assert.ok(a.includes(l)); assert.ok(a.slice(0, 5).some(l => HINTS.includes(l)));
});

test('news is told one at a time and in order, with anything urgent first', () => {
  const air = new Air(), said: string[] = [], go = (s: number) => { for (let i = 0; i < s * 20; i++) if (air.tick(0.05)) said.push(air.on!); };
  go(1); air.news('One.'); air.news('Two.'); air.news('Two.'); go(1); assert.deepEqual(said, ['One.']); assert.equal(air.on, 'One.');
  air.news('Now!', true); go(1); assert.deepEqual(said, ['One.', 'Now!']);
  assert.ok(!air.chat('By the way.')); go(12); assert.deepEqual(said, ['One.', 'Now!', 'Two.']); assert.equal(air.on, null);
  assert.ok(air.chat('By the way.')); go(0.1); assert.equal(air.on, 'By the way.'); go(lasts('By the way.') + 0.2); assert.equal(air.on, null);
});

test('old news is not told at all, unless it was urgent', () => {
  const air = new Air(); let n = 0;
  for (let i = 0; i < 9; i++) air.news(`${i}`.padEnd(120, '.'));
  air.news('Mind out!', true); for (let i = 0; i < 1200; i++) if (air.tick(0.05)) n++;
  assert.ok(n >= 2 && n < 6, `${n}`);
});
