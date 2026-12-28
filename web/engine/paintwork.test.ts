import assert from 'node:assert/strict';
import test from 'node:test';
import type { BufferAttribute } from 'three';
import { decoNear } from './bake/trim.ts';
import { Kit } from './kit.ts';
import { Paintwork } from './paintwork.ts';
import { splash } from './splat.ts';

test('a field full of paint only ever sends the graphics card ranges it has', () => {
  const k = new Kit({ name: 'Paintwork', w: 160, d: 20 });
  k.zone(6, 0, 6, 2, 2);
  k.box(150, 12, 1, '#aaa', 0, 0, 0);
  const w = k.done();
  const deco = decoNear(w);
  const paint = new Paintwork();
  const n = [0, 0, 1];
  // The same every time, spread wide enough to fill it and close enough to keep cutting older paint down.
  let r = 1;
  const random = () => (r = (r * 48271) % 2147483647) / 2147483647;
  let most = 0;
  for (let i = 1; i <= 12000; i++) {
    paint.elapsed.value = i / 40;
    const at = [(random() - 0.5) * 146, 1 + random() * 10, 0.5];
    const { tiles, drips } = splash(w, deco, i, at, n);
    if (tiles.length) paint.add(tiles, at, n, i, drips, 0, [1, 0, 0], [1, 1, 1, 1], paint.elapsed.value);
    paint.tidy();
    paint.flush();
    most = Math.max(most, paint.mesh.geometry.drawRange.count);
    for (const a of Object.values(paint.mesh.geometry.attributes) as BufferAttribute[]) {
      for (const { start, count } of a.updateRanges) {
        const ok = Number.isInteger(start) && start >= 0 && count > 0 && start + count <= a.array.length;
        assert.ok(ok, `splash ${i} sends ${count} from ${start}`);
      }
    }
    paint.sent();
  }
  assert.equal(most, paint.mesh.geometry.index!.count, 'never filled up');
  paint.dispose();
});
