import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Data3DTexture, DataTexture, Vector4 } from 'three';
import { wgsl, type Veil } from './veil.ts';

test('what a veil looks like is turned into WGSL word by word, with its pictures handed on to every function', () => {
  const v: Veil = {
    on: true,
    numbers: { here: { value: new Vector4() } },
    pictures: { noise: { value: new Data3DTexture() }, flat: { value: new DataTexture() } },
    code: 'const float WIDE = 2.;\nfloat thick(vec3 p) {\n  float a = textureLod(noise, p / WIDE, 0.).x;\n  return a * here.x;\n}\nvec4 veil(vec3 eye, vec3 way, float far, float dither) {\n  vec3 p = eye + way * far; // There.\n  return vec4(p * thick(p), 1.);\n}',
  };
  const { all, rest } = wgsl(v, 30);
  assert.match(rest, /const WIDE: f32 = 2\./);
  assert.match(
    rest,
    /fn thick\(noise: texture_3d<f32>, noise_by: sampler, flat: texture_2d<f32>, flat_by: sampler, p_: vec3f\) -> f32 \{\n  var p = p_;/,
  );
  assert.match(rest, /var a: f32 = textureSampleLevel\(noise, noise_by, p \/ WIDE, 0\.\)\.x;/);
  assert.match(rest, /thick\(noise, noise_by, flat, flat_by, p\)/);
  assert.match(rest, /STEPS: i32 = 30/);
  assert.match(all, /^fn veiled\(/);
  assert.doesNotMatch(rest, /There/);
});
