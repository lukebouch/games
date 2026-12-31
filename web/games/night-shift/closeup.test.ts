import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focusOn, MuseumCamera } from './closeup.ts';
import { maps } from './maps/index.ts';
import { setup } from './testing.ts';
import { RANGE } from './rules.ts';
import { fitWorld } from '../../kit/canvas/view.ts';

test('zoom follows the player, including a posed raccoon, and widens for CCTV or a trip to jail', () => {
  const {
    night,
    m,
    g,
    ts: [t, other],
    pose,
    catchUp,
    tap,
  } = setup(3);
  const aim = (id: number, at: { x: number; y: number } | null = null) =>
    focusOn({ time: 0, v: night.view(), own: night.viewFor(id) }, id, at);
  assert.equal(aim(g.id, g), g);
  assert.equal(aim(t.id, t), t);
  assert.equal(aim(999, g), null);
  tap(g.id, { c: true });
  assert.ok(g.camera);
  assert.equal(aim(g.id, g), null);
  assert.equal(aim(t.id, t), t);
  const plinth = pose(t);
  assert.deepEqual(aim(t.id), m.plinths[plinth]);
  catchUp(other);
  assert.ok(other.jailed);
  assert.equal(aim(other.id, other), null);
});

test('follow keeps the beam and the player in reach on phones and desktops, then restores the whole plan', () => {
  const px = { top: 45, bottom: 22, left: 1, right: 7 };
  const camera = new MuseumCamera();
  for (const m of maps) {
    for (const size of [
      { w: 320, h: 480 },
      { w: 667, h: 312 },
      { w: 1400, h: 860 },
    ]) {
      const all = fitWorld(size, { x: 0, y: 0, w: m.W, h: m.H }, { room: 0.2, px });
      const frame = (p: { x: number; y: number } | null) => camera.frame(m, size, px, p, 1 / 60);
      for (const spot of [...m.exits, m.post, ...m.cases]) {
        const view = frame(spot);
        assert.ok(view.k > all.k);
        for (const [x, y] of [
          [0, 0],
          [RANGE, 0],
          [-RANGE, 0],
          [0, RANGE],
          [0, -RANGE],
        ]) {
          const here = { x: spot.x + x, y: spot.y + y };
          if (here.x < 0 || here.y < 0 || here.x > m.W || here.y > m.H) continue;
          const p = view.at(here.x, here.y);
          assert.ok(p.x >= px.left && p.x <= size.w - px.right);
          assert.ok(p.y >= px.top && p.y <= size.h - px.bottom);
          const back = view.world(p);
          assert.ok(Math.hypot(here.x - back.x, here.y - back.y) < 1e-8);
        }
        frame(null);
      }
      const restored = frame(null);
      assert.deepEqual([restored.k, restored.x, restored.y], [all.k, all.x, all.y]);
    }
  }
});
