import assert from 'node:assert/strict';
import test from 'node:test';
import { DirectionalLight, Frustum, Mesh, PerspectiveCamera, Scene, SpotLight, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { Beams } from './beams.ts';
import { lampOf } from './night.ts';
import { EYES } from './shading.ts';
import { ContactShading } from './contact-shading.ts';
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

test('facing your own flashlight hides its glare and keeps the same light on the field', () => {
  const scene = new Scene(), beams = new Beams({ shadowMap: {} } as WebGLRenderer, scene);
  const w = yard().done(), lamp = { x: 0, y: 1.5, z: 0, yaw: 0, pitch: 0, mine: false, ...lampOf(1, null) };
  const eye = { x: 0, y: 1.8, z: -2.7 };
  for (const hideGlare of [false, true, false]) {
    beams.show(w, [{ ...lamp, hideGlare }], eye, EYES, new Frustum(), 65);
    const spots = scene.children.filter(o => o instanceof SpotLight);
    assert.deepEqual(spots.map(s => s.intensity).filter(Boolean), [lamp.power]);
    assert.equal(beams.reflectionSkip.filter(o => o.visible).length, hideGlare ? 0 : 2);
  }
  beams.dispose(scene);
});

test('shader warmup uses the draw destination and restores it before compilation finishes', async () => {
  const sun = new DirectionalLight(), weather = new Weather(yard().done(), new Scene(), false, { value: 0 }, sun);
  const shading = new ContactShading(false, weather);
  let target: WebGLRenderTarget | null = null;
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const outputs: boolean[] = [];
  const gl = {
    getRenderTarget: () => target,
    setRenderTarget(t: WebGLRenderTarget | null) { target = t; },
    compileAsync({ material }: { material: { uniforms: Record<string, unknown> } }) {
      const screen = 'focus' in material.uniforms;
      assert.equal(target === null, screen);
      outputs.push(screen);
      return pending;
    },
  } as unknown as WebGLRenderer;
  const warm = shading.compileAsync(gl);
  assert.deepEqual(outputs.sort(), [false, false, true]);
  assert.equal(gl.getRenderTarget(), null);
  const previous = new WebGLRenderTarget();
  gl.setRenderTarget(previous);
  assert.throws(() => shading.compileOffscreen(gl, () => {
    assert.notEqual(gl.getRenderTarget(), previous);
    throw new Error('probe failed');
  }), /probe failed/);
  assert.equal(gl.getRenderTarget(), previous);
  finish();
  await warm;
  previous.dispose(); shading.dispose(); weather.dispose(); sun.dispose();
});

test('Ultra multisamples only the field, at a count supported by both its colour and depth buffers', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(), sun = new DirectionalLight();
  sun.shadow.map = new WebGLRenderTarget();
  const weather = new Weather(yard().done(), scene, false, { value: 0 }, sun);
  function draw(tier: 'High' | 'Ultra', extension: string, colour: number[] | null, depth: number[], night = false) {
    const shading = new ContactShading(night, tier === 'Ultra' ? weather : undefined);
    const samples: number[] = [];
    const context = {
      R11F_G11F_B10F: 1, RGBA16F: 2, SRGB8_ALPHA8: 3, DEPTH_COMPONENT24: 4,
      getInternalformatParameter(_: number, format: number) {
        if (format === this.DEPTH_COMPONENT24) return new Int32Array(depth);
        assert.equal(format, extension === 'EXT_color_buffer_float' ? this.R11F_G11F_B10F : extension ? this.RGBA16F : this.SRGB8_ALPHA8);
        return colour && new Int32Array(colour);
      },
    };
    const gl = {
      domElement: { width: 1280, height: 720 },
      extensions: { has: (name: string) => name === extension },
      getContext: () => context,
      setRenderTarget(target: WebGLRenderTarget | null) { if (target) samples.push(target.samples); },
      clear() {}, render() {},
    } as unknown as WebGLRenderer;
    shading.draw(gl, scene, camera, sun);
    shading.dispose();
    return samples;
  }
  assert.deepEqual(draw('Ultra', 'EXT_color_buffer_float', [8, 4, 2], [8, 4, 2]), [4, 0, 0]);
  assert.deepEqual(draw('Ultra', 'EXT_color_buffer_half_float', [4, 2], [2]), [2, 0, 0]);
  assert.deepEqual(draw('Ultra', '', [4], [4]), [4, 0, 0]);
  assert.deepEqual(draw('Ultra', '', [2], [4]), [0, 0, 0]);
  assert.deepEqual(draw('Ultra', 'EXT_color_buffer_float', null, [4]), [0, 0, 0]);
  assert.deepEqual(draw('High', 'EXT_color_buffer_float', [4], [4]), [0, 0]);
  assert.deepEqual(draw('High', '', [4], [4], true), [0, 0]);
  weather.dispose();
  sun.dispose();
});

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

test('cutting windows and stairwells does not draw seams across plaster and floorboards', () => {
  const k = yard();
  k.placed(1, 1, 2, 1, () => {
    k.wall('x', 0, 3, 8, 3, [[0, 2, 1, 2]]);
    k.slab([-4, -4, 4, 4], 4, '#7a5232', [[-2, -2, 0, 1]]);
  });
  const w = k.done(), it = bake(w, true);
  let result = it.next();
  while (!result.done) result = it.next();
  let wall = 0, floor = 0;
  for (const g of fieldParts(w, result.value).solid) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      const bits = n.array[4 * i + 3] & 15;
      const x = p.getX(i), z = p.getZ(i);
      if (n.getX(i) === -1 && Math.abs(x + 2.2) < .001 && p.getY(i) >= 3.5 && Math.abs(z - 2) < 2) {
        assert.equal(bits & 3, 0, 'window cuts above the lintel');
        wall++;
      }
      if (n.getY(i) === 1 && p.getY(i) === 5 && z > 3) {
        assert.equal(bits & 3, x < -2.99 ? 1 : x > 4.99 ? 2 : 0, 'the deck beyond the stairwell');
        floor++;
      }
    }
  }
  assert.ok(wall && floor);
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

test('grass stays out of wooden floors, including the edges of a turned house', () => {
  const k = yard();
  k.placed(.5, 0, .5, 1, () => k.house(0, 0, 8, 6));
  k.deco(2, .08, 2, '#7a5232', 6, 2, 0);
  k.deco(.1, .04, .1, '#ffe08a', 6.5, 0, .5);
  const tex = weatherGround(k.done()), { data, width, height } = tex.image;
  assert.ok(data);
  const grass = (x: number, z: number) => data[4 * ((height / 2 + z) * width + width / 2 + x) + 2];
  for (let z = -4; z <= 4; z++) for (let x = -3; x <= 3; x++) {
    assert.equal(grass(x, z), 0, `grass through the floor at ${x}, ${z}`);
  }
  assert.ok(grass(6, 0), 'a raised awning and fallen petal leave the lawn intact');
  tex.dispose();
});

test('grass sits behind solid objects without casting contact shadows across the ground', () => {
  const scene = new Scene(), sun = new DirectionalLight();
  const weather = new Weather(yard().done(), scene, false, { value: 0 }, sun);
  const grass = scene.children.find(m => m instanceof Mesh);
  assert.ok(grass);
  assert.equal(grass.material.depthTest, true);
  assert.equal(grass.material.depthWrite, false);
  assert.equal(grass.material.transparent, true, 'draw after the opaque field');
  weather.dispose();
  sun.dispose();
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
