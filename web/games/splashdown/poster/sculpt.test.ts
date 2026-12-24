import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../../paintball/kit.ts';
import type { Box } from '../../paintball/world.ts';
import { PLACES } from '../dress/places.ts';
import { partsOf } from '../dress/world.ts';
import { island } from '../island.ts';
import { standing } from '../visitors/town.ts';
import { sculpt } from '../visitors/models/parts.ts';
import { VISITORS } from '../visitors/visitors.ts';
import { sculpted } from './sculpt.ts';
import { SCULPTS } from './sculpts/index.ts';

const w = island(), all: [string, Box[]][] = [...VISITORS.map((v): [string, Box[]] => [v.id, standing(v, 0, 0, 0, 0).boxes]), ...PLACES.flatMap(p => p.states.map((s): [string, Box[]] => [s.id, partsOf(s, w).boxes]))];

test('every shape asked for is there, fits in the room it was given, and none is left over', () => {
  const asked = new Set<string>(), bad: string[] = [];
  for (const [id, boxes] of all) for (const b of boxes) if (b.form) {
    asked.add(b.form.name);
    const { min, max } = sculpted(b.form.name).boundingBox!, x = (b.x1 - b.x0) / 2, z = (b.z1 - b.z0) / 2, over = Math.max(-min.x - x, max.x - x, -min.z - z, max.z - z, -min.y, max.y - (b.y1 - b.y0));
    if (over > 0.05) bad.push(`${b.form.name} of ${id} reaches ${over.toFixed(2)} m out of its room`);
  }
  assert.deepEqual(bad, []); assert.deepEqual([...asked].sort(), Object.keys(SCULPTS).sort());
});

test('one is turned with whatever it is part of', () => {
  const k = new Kit({ name: '', w: 40, d: 40 });
  k.placed(3, 0, 4, 1, () => sculpt(k, 'pumpkin', 2, 1, 6, 1, 0, 0, () => k.off(1, 1, 1, '#fff', 0, 0, 0)));
  const [rough, b] = k.boxes;
  assert.ok(rough.rough && !rough.hide); assert.equal(b.form!.turn, 1); assert.deepEqual([b.x1 - b.x0, b.z1 - b.z0], [6, 2]); assert.deepEqual([(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], [3, 5]);
});
