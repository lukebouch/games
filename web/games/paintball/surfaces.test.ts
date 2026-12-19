import assert from 'node:assert/strict';
import test from 'node:test';
import { DirectionalLight, Scene } from 'three';
import { Weather, weatherGround } from './weather.ts';
import { Kit } from './kit.ts';
import { bake } from './bake.ts';
import { fieldParts } from './daylight.ts';
import { lamplight } from './lamplight.ts';
import { canopy } from './rain.ts';

function yard() {
  const kit = new Kit({ name: 'yard', w: 20, d: 20 });
  kit.zone(0, 0, 0, 2, 2);
  return kit;
}

test('lighting subdivisions leave bevels only at the actual ends of a board, by day and night', () => {
  const k = yard();
  k.box(12, 3, 1, '#7a5232', 0, 0, 0);
  k.lamps.push({ x: 0, y: 2, z: 1, i: 5 });
  const w = k.done(), it = bake(w, true);
  let result = it.next();
  while (!result.done) result = it.next();
  const white = [1, 1, 1] as const;
  for (const day of [undefined, { sun: w.sun, sunCol: white, hemiSky: white, hemiGround: white, bounce: true, shadows: true }]) {
    let left = false, interior = false, right = false;
    for (const g of fieldParts(w, result.value, day).solid) {
      const p = g.getAttribute('position'), n = g.getAttribute('normal');
      for (let i = 0; i < p.count; i++) {
        if (n.getZ(i) !== 1 || p.getZ(i) !== .5) continue;
        const x = p.getX(i), bits: number = n.array[4 * i + 3];
        assert.equal(bits >> 4, 1);
        if (x <= -5.998) { assert.equal(bits & 3, 1); left = true; }
        else if (x >= 5.998) { assert.equal(bits & 3, 2); right = true; }
        else { assert.equal(bits & 3, 0); interior = true; }
      }
    }
    assert.ok(left && interior && right);
  }
});

test('a wall stops lantern light in the fog and the lit side points back to the lamp', () => {
  const k = yard();
  k.box(.5, 6, 10, '#777777', 0, 0, 0);
  k.lamps.push({ x: -2, y: 2, z: 0, i: 5 });
  const { lampGrid, lampOrigin, lampScale } = lamplight(k.done());
  const { data, width, height, depth } = lampGrid.value.image;
  assert.ok(data);
  const sample = (x: number) => {
    const o = lampOrigin.value, s = lampScale.value;
    const i = Math.floor((x - o.x) * s.x * width), j = Math.floor((2 - o.y) * s.y * height), z = Math.floor(-o.z * s.z * depth);
    return 4 * (i + width * (j + height * z));
  };
  assert.ok(data[sample(-.5) + 3] > 0);
  assert.ok(data[sample(-.5)] < 128);
  assert.equal(data[sample(.5) + 3], 0);
  lampGrid.value.dispose();
});

test('rain lands on the highest roof but passes through invisible barriers', () => {
  const k = yard();
  k.deco(4, .5, 4, '#777777', 0, 4, 0);
  k.box(4, 1, 4, '#777777', 0, 0, 0);
  k.barrier(6, 9, 6, 0, 0, 0);
  const tex = canopy(k.done());
  const { data, width, height } = tex.image;
  assert.ok(data);
  const centre = width * height / 2 + width / 2;
  assert.equal(data[centre], 4.5);
  assert.equal(data[centre + 4], 0);
  tex.dispose();
});

test('mist follows the highest water surface, skips rooms and leaves the grass on dry ground', () => {
  const k = yard();
  k.water(-6, 0, -3, 1, .5);
  k.water(-5, 0, -4, 1, .75);
  k.water(-4, 0, -3, 1, .25);
  k.box(2, .3, 2, '#7a5232', 2, 3, 0);
  k.box(2, .1, 2, '#7a5232', 5, 0, 0);
  k.barrier(2, 5, 2, 0, 0, 0);
  const w = k.done();
  w.terrain.cap[10 * w.w + 7] = '#777777';
  const tex = weatherGround(w);
  const { data, width, height } = tex.image;
  assert.ok(data);
  const at = (x: number) => {
    const i = 4 * (width * height / 2 + width / 2 + x);
    return { y: data[i], mist: data[i + 1], grass: data[i + 2] };
  };
  assert.deepEqual(at(-6), { y: .5, mist: 1, grass: 0 });
  assert.deepEqual(at(-5), { y: .75, mist: 1, grass: 0 });
  assert.deepEqual(at(-4), at(-6));
  assert.equal(at(-3).grass, 0);
  assert.equal(at(0).y, 0);
  assert.ok(at(0).mist > 0 && at(0).mist < 1 && at(0).grass > 0);
  assert.equal(at(2).mist, 0);
  assert.equal(at(5).grass, 0);
  tex.dispose();
});

test('Ultra weather respects reduced motion and releases its scene objects and textures', () => {
  const w = yard().done(), scene = new Scene(), sun = new DirectionalLight();
  for (const night of [false, true]) {
    const weather = new Weather(w, scene, night, { value: 0 }, sun);
    const visible = () => scene.children.filter(m => m.visible);
    weather.show(true, false);
    assert.equal(visible().length, night ? 0 : 2);
    weather.show(true, true);
    assert.equal(visible().length, night ? 0 : 1);
    weather.show(false, false);
    assert.equal(visible().length, 0);
    let disposed = 0;
    for (const u of [weather.uniforms.weatherMap, weather.uniforms.groundAir]) u.value.addEventListener('dispose', () => disposed++);
    weather.dispose();
    assert.equal(disposed, 2);
    assert.equal(scene.children.length, 0);
  }
  sun.dispose();
});
