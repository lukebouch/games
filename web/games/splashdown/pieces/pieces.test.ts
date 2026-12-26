import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../../engine/kit.ts';
import { COMMON } from '../../../engine/pieces/piece.ts';
import { PIECES } from './index.ts';

/** What to try a field at: both ends of a number, and everything there is to choose from. */
function extremes(f: (typeof PIECES)[number]['fields'][string]): readonly unknown[] {
  if (f.kind === 'number') return [f.min, f.max];
  if (f.kind === 'choice') return f.of;
  return f.kind === 'yes' ? [true, false] : [];
}

for (const p of PIECES.filter(p => !COMMON.all.includes(p)))
  test(`${p.name} builds, at every end of every number and with every choice`, () => {
    const build = (v?: Record<string, unknown>) => {
      const k = new Kit({ name: p.name, w: 100, d: 100 });
      p.build(k, v);
      k.zone(40, 0, 40, 3, 3);
      return k.done();
    };
    build();
    for (const [key, f] of Object.entries(p.fields)) {
      for (const v of extremes(f)) {
        let w;
        // A house may have no wall free for stairs, and says so.
        try {
          w = build({ [key]: v });
        } catch (e) {
          assert.match(String(e), /No wall for stairs/);
          continue;
        }
        for (const b of w.boxes)
          assert.ok(b.x1 > b.x0 && b.y1 > b.y0 && b.z1 > b.z0, `${key} ${v} turns a box inside out`);
      }
    }
  });
