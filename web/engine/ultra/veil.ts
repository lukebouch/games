// The veil (../veil.ts) for Ultra: the same words, turned into WGSL.
import {
  float,
  Fn,
  getViewPosition,
  interleavedGradientNoise,
  sampler,
  screenCoordinate,
  screenUV,
  texture,
  texture3D,
  uniform,
  vec2,
  vec4,
  wgsl as code,
  wgslFn,
} from 'three/tsl';
import type { Node, PerspectiveCamera, TextureNode, UniformNode } from 'three/webgpu';
import { FINE, wgsl, type Veil } from '../veil.ts';

/** What of it is seen at a pixel. A new start for every frame, which the anti-aliasing evens out over time. */
export function veilFor(
  v: Veil,
  depth: TextureNode,
  eye: PerspectiveCamera,
  frame: UniformNode<'float', number>,
): Node<'vec4'> {
  const toView = uniform(eye.projectionMatrixInverse);
  const toWorld = uniform(eye.matrixWorld);
  const stands = uniform(eye.position);
  const { all, rest } = wgsl(v, FINE.Ultra.steps);
  const look = wgslFn(all, [code(rest)] as never) as unknown as (...given: unknown[]) => Node<'vec4'>;
  const pictures = Object.values(v.pictures).flatMap(({ value }) => {
    const t = (value as { isData3DTexture?: boolean }).isData3DTexture ? texture3D(value as never) : texture(value);
    return [t, sampler(t as never)];
  });
  return Fn(() => {
    const p = getViewPosition(screenUV, depth.sample(screenUV).r, toView) as Node<'vec3'>;
    const far = p.length().toVar();
    const way = toWorld
      .mul(vec4(p.div(far.max(0.0001)), 0))
      .xyz.normalize()
      .toVar();
    const dither = interleavedGradientNoise(screenCoordinate.add(vec2(frame.mul(5.588238), frame.mul(3.17)))).fract();
    return look(stands, way, far, float(dither), ...Object.values(v.numbers).map(n => uniform(n.value)), ...pictures);
  })() as Node<'vec4'>;
}
