import assert from 'node:assert/strict';
import test from 'node:test';
import { DataTexture, PerspectiveCamera } from 'three';
import { bake, isSea, seaLevel, type Baked } from './bake.ts';
import { Kit } from './kit.ts';
import { ABOVE, apart, BELOW, CROSSING, Sea, sea, surfaceAt } from './sea.ts';
import { seabed } from './seabed.ts';
import { waterPatches } from './water.ts';
import type { Bounds, World } from './world.ts';

const run = <T>(g: Generator<number, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
/** A pit of water 16 m across and `down` m deep, with a room of air at its bottom. */
function pit(deep: boolean, down = 14): World {
  const k = new Kit({ name: 'Pit', w: 32, d: 32 });
  k.zone(12, 0, 12, 2, 2);
  k.dig(-8, -8, 8, 8, -down);
  k.water(-8, -8, 8, 8, -0.6);
  const w = k.done();
  if (deep) { for (const q of w.water) q.deep = true; w.airs = [{ x0: -3, y0: -down, z0: -3, x1: 3, y1: -down + 3, z1: 3 }]; }
  return w;
}
const lowest = (b: Baked) => { let y = Infinity; for (let i = 1; i < b.pos.length; i += 3) y = Math.min(y, b.pos[i]); return y; };

test('the bed and the whole of the sides are drawn under deep water, and neither under water nobody can dive in', () => {
  const bed = (deep: boolean) => { const w = pit(deep), b = run(bake(w, true)); return { sides: lowest(b), ground: lowest(b.ground!.mesh), plain: lowest(run(bake(w))) }; };
  // A side is lapped a little past its corner, so that no light shows through.
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} is not ${b}`);
  const deep = bed(true), pond = bed(false);
  near(deep.sides, -14); near(deep.ground, -14); near(deep.plain, -14);
  assert.ok(pond.sides > -1); assert.ok(pond.ground > -0.05); assert.ok(pond.plain > -1);
});

test('streams that come down to the sea are part of it, and higher ones are not', () => {
  const level = seaLevel(pit(true));
  assert.equal(level, -0.6);
  assert.ok(isSea(level, { y: Math.fround(-0.6) })); assert.ok(!isSea(level, { y: 2 })); assert.ok(!isSea(seaLevel(pit(false)), { y: -0.6 }));
});

test('the surface knows how deep the sea under it is, and only whether other water is shallow', () => {
  const deepest = (w: World) => Math.min(...waterPatches(w)[0].patches.flatMap(g => [...g.getAttribute('shallows').array]));
  assert.ok(Math.abs((1 - deepest(pit(true))) * 0.7 - 13.4) < 1e-3);
  assert.equal(deepest(pit(false)), 0);
});

test('the camera is under water below the swell, and not in a dry room down there or in a hole beside it', () => {
  const s = new Sea(pit(true), -0.6), cam = new PerspectiveCamera();
  const at = (x: number, y: number, z: number, t = 0) => { cam.position.set(x, y, z); s.look(cam, t); return [s.under, sea.mode.value]; };
  try {
    assert.deepEqual(at(5, 2, 5), [false, ABOVE]);
    assert.deepEqual(at(5, -4, 5), [true, BELOW]);
    // In air, but with water all round the room.
    assert.deepEqual(at(0, -12, 0), [false, BELOW]);
    assert.equal(sea.uniforms.seaRooms.value, 1);
    assert.deepEqual(at(12, -4, 5), [false, ABOVE]);
    // It goes by where the surface is that moment, a wave being a hand or so high.
    for (let t = 0; t < 6; t += 0.37) {
      at(5, 0, 5, t);
      const now = surfaceAt(5, 5);
      assert.deepEqual(at(5, now + 0.01, 5, t), [false, CROSSING]);
      assert.deepEqual(at(5, now - 0.01, 5, t), [true, CROSSING]);
    }
  } finally { s.dispose(); }
  assert.equal(sea.mode.value, ABOVE); assert.ok(sea.level.value < -1e6);
});

test('while a game moves the sea, the camera is under water by where that says it is, and afterwards by where it always lies', () => {
  const s = new Sea(pit(true), -0.6), cam = new PerspectiveCamera(), map = new DataTexture(new Uint8Array(4), 1, 1);
  const at = (x: number, y: number, z: number) => { cam.position.set(x, y, z); s.look(cam, 0); return s.under; };
  try {
    s.flow({ map, x: -16, z: -16, w: 32, d: 32, high: 5, top: x => x > 10 ? 5 : null, rise: () => 0 });
    assert.equal(sea.uniforms.seaWet.value, map); assert.equal(sea.uniforms.seaHigh.value, 5);
    // Gone from where it was, and high over dry land.
    assert.equal(at(5, -4, 5), false); assert.equal(at(12, 3, 5), true); assert.equal(at(12, 8, 5), false);
    s.flow(null);
    assert.notEqual(sea.uniforms.seaWet.value, map); assert.equal(sea.uniforms.seaHigh.value, s.level);
    assert.equal(at(5, -4, 5), true); assert.equal(at(12, 3, 5), false);
  } finally { s.dispose(); }
});

test('rooms of air that overlap are cut so that none of the air counts twice', () => {
  const volume = (q: Bounds) => (q.x1 - q.x0) * (q.y1 - q.y0) * (q.z1 - q.z0), box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Bounds => ({ x0, y0, z0, x1, y1, z1 });
  const cut = apart([box(0, 0, 0, 4, 4, 4), box(2, 1, 1, 6, 3, 3), box(20, 0, 0, 21, 1, 1)]);
  assert.equal(cut.reduce((n, q) => n + volume(q), 0), 64 + 8 + 1);
  for (const a of cut) for (const b of cut) if (a !== b) assert.ok(a.x0 >= b.x1 || a.x1 <= b.x0 || a.y0 >= b.y1 || a.y1 <= b.y0 || a.z0 >= b.z1 || a.z1 <= b.z0);
});

test('the bed goes on beyond the fence from where it is at it, under the water all the way', () => {
  const w = pit(true); w.terrain.h.fill(-9);
  const p = seabed(w, -0.6).getAttribute('position');
  let out = 0;
  for (let i = 0; i < p.count; i++) {
    const far = Math.max(Math.abs(p.getX(i)) - 16, Math.abs(p.getZ(i)) - 16);
    if (far < 0.01) assert.equal(p.getY(i), -9); else assert.ok(p.getY(i) < -2, String(p.getY(i)));
    out = Math.max(out, far);
  }
  assert.ok(out > 60);
});
