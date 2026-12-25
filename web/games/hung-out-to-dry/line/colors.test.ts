import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Colors } from './colors.ts';
import { falling } from './line.ts';
import * as land from '../land.ts';
import type { Loose, Plane } from '../rules.ts';

const plane = (id: number, kinds: string): Plane => ({
  id,
  color: id,
  team: -1,
  score: 0,
  kinds,
  f: 0,
  life: 1,
  p: [0, 60, 0, 0, 0, 0, 0],
});
const drop = (id: number, kind: number, x: number): Loose => ({ id, kind, x, y: 60, z: 380, vx: 0, vz: 0, t: 0 });

test("a piece keeps its color from the washing line to yours, through the air, and on to someone else's", () => {
  const c = new Colors();
  const pegs = land.pegs();
  const [a, b] = [pegs[4], pegs[9]];
  c.took(1, [a.x, a.y, a.z], false, 0);
  c.took(1, [b.x, b.y, b.z], false, 0);
  c.settle([plane(1, `${a.kind}${b.kind}`), plane(2, '')], []);
  assert.deepEqual([c.worn(1, 0, a.kind), c.worn(1, 1, b.kind)], [4, 9]);
  const loose = [drop(70, a.kind, -20), drop(71, b.kind, 20)];
  c.lost(1, 2, loose);
  c.settle([plane(1, ''), plane(2, '')], loose);
  assert.deepEqual(
    loose.map(l => c.dropped(l)),
    [4, 9],
  );
  const at = falling(loose[1], 1);
  c.took(2, [at.x, at.y, at.z], true, 1);
  c.settle([plane(1, ''), plane(2, `${b.kind}`)], [loose[0]]);
  assert.equal(c.worn(2, 0, b.kind), 9);
});
test('what is cut off you keeps its color, and so does what is behind it that isn’t yours yet', () => {
  const c = new Colors();
  const pegs = land.pegs();
  const on = [4, 9, 12].map(i => pegs[i]);
  const loose = [drop(70, on[1].kind, 0)];
  for (const g of on) c.took(1, [g.x, g.y, g.z], false, 0);
  c.lost(1, 1, loose, 1);
  c.settle([plane(1, `${on[0].kind}${on[2].kind}`)], loose);
  assert.deepEqual([c.dropped(loose[0]), c.worn(1, 0, 0), c.worn(1, 1, 0)], [9, 4, 12]);
});
test('whoever only came to look later sees some color, and always the same', () => {
  const c = new Colors();
  c.settle([plane(3, '012')], []);
  const was = [0, 1, 2].map(i => c.worn(3, i, i));
  c.settle([plane(3, '01')], []);
  c.settle([plane(3, '012')], []);
  assert.deepEqual(
    [0, 1, 2].map(i => c.worn(3, i, i)),
    was,
  );
});
