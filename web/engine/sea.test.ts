import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, DataTexture, Mesh, MeshLambertMaterial, PerspectiveCamera, ShaderLib } from 'three';
import { lit } from './shading/lit.ts';
import { Parts } from './field/parts.ts';
import { Waters } from './field/waters.ts';
import { bake, isSea, seaLevel, type Baked } from './bake.ts';
import { Kit } from './kit.ts';
import { ABOVE, apart, BELOW, CEILING, CROSSING, curtain, FOOT, SEA, SEA_WHERE, Sea, sea, surfaceAt } from './sea.ts';
import { seabed } from './seabed.ts';
import { pools } from './underwater.ts';
import { waterPatches } from './water.ts';
import { patches } from './patches.ts';
import { Spray } from './spray.ts';
import type { Field } from './scene.ts';
import type { Bounds, World } from './world.ts';

const run = <T>(g: Generator<number, T>): T => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
/** A pit of water 16 m across and `down` m deep, with a room of air at its bottom. */
function pit(deep: boolean, down = 14): World {
  const k = new Kit({ name: 'Pit', w: 32, d: 32 });
  k.zone(12, 0, 12, 2, 2);
  k.dig(-8, -8, 8, 8, -down);
  k.water(-8, -8, 8, 8, -0.6);
  const w = k.done();
  if (deep) {
    for (const q of w.water) q.deep = true;
    w.airs = [{ x0: -3, y0: -down, z0: -3, x1: 3, y1: -down + 3, z1: 3 }];
  }
  return w;
}
const lowest = (b: Baked) => {
  let y = Infinity;
  for (let i = 1; i < b.pos.length; i += 3) y = Math.min(y, b.pos[i]);
  return y;
};

test('the bed and the whole of the sides are drawn under deep water, and neither under water nobody can dive in', () => {
  const bed = (deep: boolean) => {
    const w = pit(deep);
    const b = run(bake(w, true));
    return { sides: lowest(b), ground: lowest(b.ground!.mesh), plain: lowest(run(bake(w))) };
  };
  // A side is lapped a little past its corner, so that no light shows through.
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} is not ${b}`);
  const deep = bed(true);
  const pond = bed(false);
  near(deep.sides, -14);
  near(deep.ground, -14);
  near(deep.plain, -14);
  assert.ok(pond.sides > -1);
  assert.ok(pond.ground > -0.05);
  assert.ok(pond.plain > -1);
});

test('streams that come down to the sea are part of it, and higher ones are not', () => {
  const level = seaLevel(pit(true));
  assert.equal(level, -0.6);
  assert.ok(isSea(level, { y: Math.fround(-0.6) }));
  assert.ok(!isSea(level, { y: 2 }));
  assert.ok(!isSea(seaLevel(pit(false)), { y: -0.6 }));
});

test('the surface knows how deep the sea under it is, and only whether other water is shallow', () => {
  const deepest = (w: World) =>
    Math.min(...waterPatches(w)[0].patches.flatMap(g => [...g.getAttribute('shallows').array]));
  assert.ok(Math.abs((1 - deepest(pit(true))) * 0.7 - 13.4) < 1e-3);
  assert.equal(deepest(pit(false)), 0);
});

test('the camera is under water below the swell, and not in a dry room down there or in a hole beside it', () => {
  const s = new Sea(pit(true), -0.6);
  const cam = new PerspectiveCamera();
  const at = (x: number, y: number, z: number, t = 0) => {
    cam.position.set(x, y, z);
    s.look(cam, t);
    return [s.under, sea.mode.value];
  };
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
  } finally {
    s.dispose();
  }
  assert.equal(sea.mode.value, ABOVE);
  assert.ok(sea.level.value < -1e6);
});

test('the falling tide moves the near and far sea together, leaves ponds and hands off to a wave', () => {
  const w = pit(true);
  w.water.push({ x0: 10, x1: 14, z0: 10, z1: 14, y: 2 });
  const parts = new Parts();
  const waters = new Waters(new Color());
  const far = new Mesh();
  const cam = new PerspectiveCamera();
  const map = new DataTexture(new Uint8Array(4), 1, 1);
  const was = sea.on;
  try {
    waters.flood(w);
    waters.fill(w, parts);
    waters.beyond(far, false);
    const pond = waters.at(2)!;
    const ocean = waters.at(-0.6)!;
    const near = ocean.meshes[0];
    const geometry = near.geometry;
    const s = waters.sea!;
    cam.position.set(5, -2, 5);
    s.look(cam, 0);
    assert.ok(s.under);
    for (const offset of [-1, -2.75, -1.5, -2.75]) {
      waters.tide(offset);
      assert.equal(ocean.y, s.level + offset);
      assert.equal(near.geometry, geometry);
      assert.equal(near.position.y, offset);
      assert.equal(far.position.y, offset);
      assert.equal(waters.moving!.rise(5, 5), offset);
      assert.equal(pond.y, 2);
      assert.equal(pond.meshes[0].position.y, 0);
    }
    s.look(cam, 0);
    assert.ok(!s.under);
    assert.equal(sea.level.value, -3.35);
    const wave = { map, x: -16, z: -16, w: 32, d: 32, high: 5, top: () => 3, rise: () => 3.6 };
    waters.move(s.level, wave, parts);
    assert.equal(waters.moving, wave);
    assert.equal(near.position.y, 0);
    assert.equal(far.position.y, 0);
    assert.equal(sea.level.value, s.level);
    assert.equal(sea.uniforms.seaHigh.value, wave.high);
    waters.move(s.level, null, parts);
    assert.equal(waters.moving, null);
    s.look(cam, 0);
    assert.ok(s.under);
  } finally {
    waters.ebb();
    for (const m of waters.empty()) m.dispose();
    waters.plain.dispose();
    for (const m of [...parts.water, far]) m.geometry.dispose();
    map.dispose();
    sea.on = was;
  }
});

test('while a game moves the sea, the camera is under water by where that says it is, and afterwards by where it always lies', () => {
  const s = new Sea(pit(true), -0.6);
  const cam = new PerspectiveCamera();
  const map = new DataTexture(new Uint8Array(4), 1, 1);
  const at = (x: number, y: number, z: number) => {
    cam.position.set(x, y, z);
    s.look(cam, 0);
    return s.under;
  };
  try {
    s.flow({ map, x: -16, z: -16, w: 32, d: 32, high: 5, top: x => (x > 10 ? 5 : null), rise: () => 0 });
    assert.equal(sea.uniforms.seaWet.value, map);
    assert.equal(sea.uniforms.seaHigh.value, 5);
    // How deep it is at rest is still there for the sea past the fence to look like.
    assert.notEqual(sea.uniforms.seaBed.value, map);
    assert.deepEqual(sea.uniforms.seaFence.value.toArray(), [16, 16, 1 / 32, 1 / 32]);
    // Gone from where it was, and high over dry land.
    assert.equal(at(5, -4, 5), false);
    assert.equal(at(12, 3, 5), true);
    assert.equal(at(12, 8, 5), false);
    s.flow(null);
    assert.notEqual(sea.uniforms.seaWet.value, map);
    assert.equal(sea.uniforms.seaHigh.value, s.level);
    assert.equal(at(5, -4, 5), true);
    assert.equal(at(12, 3, 5), false);
  } finally {
    s.dispose();
  }
});

test('rooms of air that overlap are cut so that none of the air counts twice', () => {
  const volume = (q: Bounds) => (q.x1 - q.x0) * (q.y1 - q.y0) * (q.z1 - q.z0);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Bounds => ({
    x0,
    y0,
    z0,
    x1,
    y1,
    z1,
  });
  const cut = apart([box(0, 0, 0, 4, 4, 4), box(2, 1, 1, 6, 3, 3), box(20, 0, 0, 21, 1, 1)]);
  assert.equal(
    cut.reduce((n, q) => n + volume(q), 0),
    64 + 8 + 1,
  );
  for (const a of cut) {
    for (const b of cut) {
      if (a !== b)
        assert.ok(a.x0 >= b.x1 || a.x1 <= b.x0 || a.y0 >= b.y1 || a.y1 <= b.y0 || a.z0 >= b.z1 || a.z1 <= b.z0);
    }
  }
});

test('the bed goes on beyond the fence from where it is at it, under the water all the way', () => {
  const w = pit(true);
  w.terrain.h.fill(-9);
  const p = seabed(w, -0.6).getAttribute('position');
  let out = 0;
  for (let i = 0; i < p.count; i++) {
    const far = Math.max(Math.abs(p.getX(i)) - 16, Math.abs(p.getZ(i)) - 16);
    if (far < 0.01) assert.equal(p.getY(i), -9);
    else assert.ok(p.getY(i) < -2, String(p.getY(i)));
    out = Math.max(out, far);
  }
  assert.ok(out > 60);
});

test('the sea floor meets every metre of the terrain without diagonal cracks', () => {
  const w = pit(true);
  for (let i = 0; i < w.terrain.h.length; i++) w.terrain.h[i] = -6 - (i % 5);
  const floor = seabed(w, -0.6);
  const pos = floor.getAttribute('position');
  const ids = floor.index!;
  let length = 0;
  for (let i = 0; i < ids.count; i++) {
    const a = ids.getX(i);
    const b = ids.getX(i % 3 === 2 ? i - 2 : i + 1);
    const x = (pos.getX(a) + pos.getX(b)) / 2;
    const z = (pos.getZ(a) + pos.getZ(b)) / 2;
    if (Math.max(Math.abs(x), Math.abs(z)) !== 16 || pos.getY(a) !== pos.getY(b)) continue;
    const c = Math.min(31, Math.floor(z + 16)) * 32 + Math.min(31, Math.floor(x + 16));
    assert.equal(pos.getY(a), w.terrain.h[c]);
    length += Math.hypot(pos.getX(b) - pos.getX(a), pos.getZ(b) - pos.getZ(a));
  }
  assert.equal(length, 4 * 32);
});

test('land is parted at the surface of the sea, without losing any of it, and not at all without a sea', () => {
  const b = run(bake(pit(true), true));
  const quads = (l: { index: { count: number } | null }[]) => l.reduce((n, g) => n + g.index!.count, 0);
  const all = patches(b, 36);
  const parted = patches(b, 36, false, undefined, -0.6);
  assert.equal(quads(parted), quads(all));
  assert.equal(quads(all), b.idx.length);
  const low = (g: (typeof all)[number]) => {
    g.computeBoundingBox();
    return g.boundingBox!.min.y;
  };
  const dry = parted.filter(g => low(g) >= -0.62);
  const wet = parted.filter(g => low(g) < -0.62);
  assert.ok(dry.length && wet.length);
  assert.equal(parted.length, dry.length + wet.length);
  assert.ok(parted.length > all.length);
});

test('a dry room has a pool wherever only the sea is under it, and none over its floor', () => {
  const room = (floor: boolean) => {
    const k = new Kit({ name: 'Pit', w: 32, d: 32 });
    k.zone(12, 0, 12, 2, 2);
    k.dig(-8, -8, 8, 8, -14);
    k.water(-8, -8, 8, 8, -0.6);
    if (floor) {
      k.off(4, 0.4, 6, '#fff', -1, -9.4, 0);
      k.off(2, 0.4, 4, '#fff', 2, -9.4, -1);
    }
    const w = k.done();
    w.water[0].deep = true;
    w.airs = [{ x0: -3, y0: -9.1, z0: -3, x1: 3, y1: -6, z1: 3 }];
    const p = pools(w)!.getAttribute('position');
    const x = [];
    const z = [];
    for (let i = 0; i < p.count; i++) {
      assert.ok(Math.abs(p.getY(i) + 9.1) < 1e-4);
      x.push(p.getX(i));
      z.push(p.getZ(i));
    }
    return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
  };
  // With half a cell over the edge all round.
  assert.deepEqual(room(false), [-3.125, 3.125, -3.125, 3.125]);
  assert.deepEqual(room(true), [0.875, 3.125, 0.875, 3.125]);
  const { airs: _, ...dry } = pit(true);
  assert.equal(pools(dry), null);
});

/** A shot into the water at this height, and what comes of it. */
function shot(deep: boolean, y: number, frames = 20) {
  const w = pit(deep);
  const rings: number[][] = [];
  const sounds: number[] = [];
  const boxes: number[] = [];
  const rig = {
    reset: () => rig,
    move: () => rig,
    ry: () => rig,
    rx: () => rig,
    box: (s: number) => {
      boxes.push(s);
      return rig;
    },
  };
  const field = {
    ripples: { add: (...q: number[]) => rings.push(q) },
    inView: () => true,
    murk: {
      begin: () => {
        boxes.length = 0;
      },
      rig,
    },
    splat: () => undefined,
  } as unknown as Field;
  const s = new Spray(
    field,
    { x: 0, z: 0 },
    () => w,
    (_, _x, at) => sounds.push(at),
  );
  s.burst([6, y, 5], [0, 1, 0], '#ff0000', 14);
  const drawn: number[] = [];
  for (let i = 0; i < frames; i++) {
    s.draw(w, 1 / 30, rig as never);
    drawn.push(boxes.length);
  }
  return { s, rings, sounds, drawn };
}

test('paint that hits something deep in the sea hangs there as a cloud, and does nothing to the surface', () => {
  const { s, rings, sounds, drawn } = shot(true, -9);
  assert.equal(rings.length + sounds.length, 0);
  assert.ok(drawn.every(n => n > 5));
  for (const p of s.puffs) assert.ok(Math.hypot(p.x - 6, p.y + 9, p.z - 5) < 1.5);
  assert.equal(shot(true, -9, 120).s.puffs.length, 0);
});

test('paint that hits the water itself, or anything in a pond, still splashes', () => {
  for (const [deep, y] of [
    [true, -0.7],
    [false, -0.7],
    [false, -2],
  ] as const) {
    const { s, rings, sounds } = shot(deep, y);
    assert.equal(s.puffs.length, 0, `${deep} ${y}`);
    assert.equal(rings.length, 1);
    assert.deepEqual(sounds, [-0.6]);
  }
});

test('the ring over a sea is as solid as on any map wherever anyone stands, with a foot along the water that stands out, and leaves the sky its colour', () => {
  const g = curtain(-0.6, -40, 140);
  const pos = g.getAttribute('position');
  const tint = g.getAttribute('color');
  const rows = new Map<number, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const y = Math.round(pos.getY(i) * 10) / 10;
    if (!rows.has(y)) rows.set(y, []);
    if (i % 161 < 160) rows.get(y)!.push(tint.getW(i) * FOOT);
  }
  const mean = (y: number) => {
    const l = rows.get(y)!;
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  for (const y of [-40, 1.3, 33.4]) assert.ok(Math.abs(mean(y) - 1) < 0.02, `${y} ${mean(y)}`);
  assert.ok(mean(0.8) > 2);
  assert.ok(mean(140) === 0);
  // The scene is as solid as the material says times FOOT, so nothing here may be more than whole.
  for (let i = 0; i < tint.count; i++) assert.ok(tint.getW(i) <= 1);
});

test('the submerged seabed and props receive the same dappled light as terrain', () => {
  const was = sea.on;
  try {
    const material = lit(new MeshLambertMaterial());
    for (const on of [false, true]) {
      sea.on = on;
      const { vertexShader, fragmentShader } = ShaderLib.lambert;
      type Compile = Parameters<typeof material.onBeforeCompile>;
      const shader = { vertexShader, fragmentShader, uniforms: {} } as Compile[0];
      material.onBeforeCompile(shader, {} as Compile[1]);
      assert.equal(shader.fragmentShader.includes('seaLit(seaAt,'), on);
    }
    material.dispose();
  } finally {
    sea.on = was;
  }
});

test('the shaders declare each of the numbers they use of the sea, once', () => {
  for (const code of [SEA_WHERE, SEA, SEA + CEILING]) {
    for (const name of Object.keys(sea.uniforms)) {
      const declared = [...code.matchAll(/^uniform [^;]*;/gm)].filter(m =>
        new RegExp(`\\b${name}\\b`).test(m[0]),
      ).length;
      const used = new RegExp(`\\b${name}\\b`).test(code);
      assert.equal(declared, used ? 1 : 0, name);
    }
  }
});
