import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../engine/kit.ts';
import type { Field } from '../../engine/pieces/piece.ts';
import { PIECES, pieceOf } from './pieces/index.ts';
import { MAPS } from './maps/index.ts';

/** A small field with one piece at its middle. */
function fieldWith(id: string, set?: Record<string, unknown>) {
  const k = new Kit({ name: id, w: 100, d: 100 });
  pieceOf(id).build(k, set);
  if (id !== 'hill-zone') k.zone(40, 0, 40, 3, 3);
  return k.done();
}

/** Both ends of a number, and every choice. */
function extremes(f: Field): unknown[] {
  if (f.kind === 'number') return [f.min, f.max];
  if (f.kind === 'choice') return [...f.of];
  return f.kind === 'yes' ? [true, false] : [];
}

for (const p of PIECES)
  test(`${p.name} builds, at every end of every number and with every choice`, () => {
    fieldWith(p.id);
    for (const [key, f] of Object.entries(p.fields)) {
      for (const v of extremes(f)) {
        let w;
        // A house may have no wall free for stairs, and says so.
        try {
          w = fieldWith(p.id, { [key]: v });
        } catch (e) {
          assert.match(String(e), /No wall for stairs/);
          continue;
        }
        for (const b of w.boxes)
          assert.ok(b.x1 > b.x0 && b.y1 > b.y0 && b.z1 > b.z0, `${key} ${v} turns a box inside out`);
      }
    }
  });

// Where a map stands a piece opposite itself, turned half round about the middle, and only its looks or colours differ,
// each team meets the same cover and the same lamplight: what a lamp lights, robots and players see at night. Found from
// the maps, so a new pair is held to it too.
const shape = (id: string, set: Record<string, unknown> = {}) => {
  const w = fieldWith(id, set);
  return {
    solids: w.boxes
      .filter(b => !b.deco)
      .map(b => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, !!b.off, !!b.see].join())
      .sort(),
    lamps: w.lamps.map(l => [l.x, l.y, l.z, l.i, !!l.night].join()).sort(),
  };
};
const twins = MAPS.flatMap(({ name, level }) =>
  level.pieces.flatMap((p, i) =>
    level.pieces.slice(i + 1).flatMap(q => {
      if (p.piece !== q.piece || p.x !== -q.x || p.z !== -q.z || ((q.turn ?? 0) - (p.turn ?? 0) + 4) % 4 !== 2)
        return [];
      const fields = pieceOf(p.piece).fields;
      const a = p.set ?? {};
      const b = q.set ?? {};
      const differ = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
        f => JSON.stringify(a[f]) !== JSON.stringify(b[f]),
      );
      return differ.some(f => fields[f]?.kind === 'choice') &&
        differ.every(f => fields[f]?.kind === 'choice' || fields[f]?.kind === 'colour')
        ? [{ name, p, q, differ }]
        : [];
    }),
  ),
);
test('twinned looks are as solid and as lit as each other', () => {
  assert.ok(
    twins.some(t => t.p.piece === 'falls-head'),
    'no twins found',
  );
  for (const { name, p, q, differ } of twins) {
    const a = shape(p.piece, p.set);
    const b = shape(q.piece, q.set);
    const what = `${name}: ${p.piece} ${differ.map(f => `${p.set?.[f]} and ${q.set?.[f]}`).join(', ')}`;
    assert.deepEqual(b.solids, a.solids, `${what} are not solid alike`);
    assert.deepEqual(b.lamps, a.lamps, `${what} are not lit alike`);
  }
});
