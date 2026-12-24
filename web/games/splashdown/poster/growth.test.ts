import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildLevel } from '../../paintball/level.ts';
import { DAYS } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { cleared } from '../visitors/grounds.ts';
import { isGrowth, plantsOf } from './growth-parts.ts';
import { cutOut } from './growth-shapes.ts';

const plain = buildLevel(cleared(JSON.parse(readFileSync(new URL('../levels/island.json', import.meta.url), 'utf8'))));
const boxOf = new Map<string, NonNullable<ReturnType<typeof cutOut>['boundingBox']>>();
const bounds = (kind: string, way: number) => { const k = `${kind}/${way}`; let b = boxOf.get(k); if (!b) boxOf.set(k, b = cutOut(kind, way, 0).boundingBox!); return b; };

test('trees are drawn as large as the boxes that stop people and water, and where they are', () => {
  const plants = plantsOf(plain), off: string[] = [];
  assert.ok(plants.length > 1200, `${plants.length} plants`);
  for (const p of new Set(plain.boxes.flatMap(b => b.part && isGrowth(b) ? [b.part] : []))) {
    const mine = plants.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 1.1 && q.y === p.y); if (!mine.length) continue;
    const q = mine[0], b = bounds(q.kind, q.way), leaves = plain.boxes.filter(o => o.part === p && isGrowth(o) && (o.breeze || o.veil) && o.y1 - p.y > 0.3 && o.x1 - o.x0 > 0.3);
    // Fronds lie aslant, and their boxes are measured before they are turned.
    if (!leaves.length || p.piece === 'bracken') continue;
    const top = Math.max(...leaves.map(o => o.y1)) - p.y, wide = Math.max(...leaves.map(o => Math.max(o.x1 - p.x, p.x - o.x0, o.z1 - p.z, p.z - o.z0))), drawn = b.max.y * q.tall, out = Math.max(...mine.map(o => Math.max(Math.abs(o.x - p.x), Math.abs(o.z - p.z)) + (o === q ? Math.max(b.max.x, b.max.z, -b.min.x, -b.min.z) : 1.3) * o.wide));
    if (drawn < top * 0.86 || drawn > top * 1.14 + 0.2 || out < wide * 0.76 || out > wide * 1.35 + 0.15) off.push(`${p.piece} ${JSON.stringify(p.set)}: ${drawn.toFixed(1)} high for ${top.toFixed(1)}, ${out.toFixed(1)} wide for ${wide.toFixed(1)}`);
  }
  assert.deepEqual([...new Set(off)].slice(0, 12), []);
});
test('plants have a day\'s colours and stay where they are', () => {
  const summer = plantsOf(plain);
  for (const day of [0, 9, 14]) {
    const w = dress(plain, DAYS[day]), p = plantsOf(w);
    assert.equal(p.length, summer.length);
    p.forEach((q, i) => assert.deepEqual([q.kind, q.x, q.y, q.z, q.tall, q.wide], [summer[i].kind, summer[i].x, summer[i].y, summer[i].z, summer[i].tall, summer[i].wide]));
    assert.ok(p.filter((q, i) => q.leaf !== summer[i].leaf).length > 100);
  }
});
test('decks and ladders in trees are not plants', () => {
  const deck = plain.boxes.filter(b => b.part && ['sequoia', 'swing-tree', 'treehouse'].includes(b.part.piece) && !b.deco && !b.off);
  assert.ok(deck.length >= 6);
  for (const b of deck) assert.ok(!isGrowth(b), JSON.stringify(b));
});
