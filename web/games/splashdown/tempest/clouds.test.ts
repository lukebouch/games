import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Data3DTexture } from 'three';
import { wgsl, type Veil } from '../../../engine/veil.ts';
import { Funnel } from './funnel.ts';
import { Powder } from './powder.ts';

test('both of the clouds there are keep to the words that both languages have', () => {
  const noise = new Data3DTexture();
  for (const v of [new Funnel(noise), new Powder(noise)] as Veil[]) {
    const code = v.code.replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /\?|\binout\b|\bout\b|\bfrom\b|\btexture\(/);
    // A whole number where one with a point belongs is a mistake in one of them only.
    for (const [line] of code.matchAll(/^.*$/gm)) {
      if (!/\bint\b/.test(line))
        assert.doesNotMatch(line.replace(/\w*[a-zA-Z_]\w*/g, 'n'), /(?<![\w.])\d+(?![\d.])/, line);
    }
    assert.doesNotMatch(wgsl(v, 52).rest, /\b(vec[234]|float) \w+|\bvec[234]\(/);
  }
});
