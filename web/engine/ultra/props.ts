// Ultra's props: the neighbours' varnished vehicles, ball streaks, undergrowth, the soft footprint under players and
// the night's stars. Each follows the GLSL of the WebGL material it stands in for.
import {
  attribute,
  cameraPosition,
  diffuseColor,
  float,
  Fn,
  materialOpacity,
  mix,
  positionGeometry,
  positionLocal,
  positionView,
  positionWorld,
  reference,
  reflect,
  select,
  smoothstep,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, PointsNodeMaterial, type MeshLambertMaterial } from 'three/webgpu';
import type { Paintwork } from '../paintwork.ts';
import { instanceMatrix, inWind } from './common.ts';
import type { Maker } from './context.ts';
import { litMaterial } from './field.ts';
import { gunMaterial } from './gun.ts';
import { skyLight } from './light.ts';
import { paintMaterial } from './paint.ts';
import { litOptions } from './twins.ts';
import { u } from './uniforms.ts';

/**
 * The night's stars. WebGPU draws points a pixel across. The bigger stars keep the light their 2 and 3 pixel sprites
 * gave.
 */
function starsMaterial() {
  const t = new PointsNodeMaterial({ fog: false });
  const p = positionGeometry;
  const key = p.dot(vec3(0.00251, 0.00473, 0.00811)).fract();
  const sparkle = u.drift.mul(key.add(1)).add(p.x).sin().mul(0.14).add(0.86);
  const warmth = key.mul(123.7).fract();
  const size = select(
    key.greaterThanEqual(0.981),
    float(3.32),
    select(key.greaterThanEqual(0.82), float(1.47), float(1)),
  );
  const tint = varying(
    mix(vec3(0.53, 0.66, 1), vec3(1, 0.86, 0.64), warmth)
      .mul(key.pow(5).mul(0.73).add(0.047))
      .mul(sparkle)
      .mul(size),
  );
  t.outputNode = vec4(tint, 0.86);
  return t;
}

export const makers: Record<string, Maker> = {
  paint: (m, r, c) => paintMaterial(m as MeshLambertMaterial, r.paint as Paintwork, c, !!r.under),
  gun: (_, _r, c) => gunMaterial(c.lights),
  // Broad sky reflection on painted wood, and a soft glint when it turns through sunlight.
  varnish: (m, r, c) =>
    litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r), s => {
      const eye = cameraPosition.sub(positionWorld).normalize();
      const ray = reflect(eye.negate(), s.n);
      const edge = s.n.dot(eye).max(0).oneMinus();
      const gleam = ray.dot(u.sun.normalize()).max(0).pow(26);
      return s.diffuse
        .mul(s.indirect.add(s.direct))
        .add(skyLight(ray).mul(edge.mul(edge).mul(0.053).add(0.012)))
        .add(s.diffuse.mul(s.direct).mul(gleam.mul(0.18)));
    }),
  // The ball flies along local -Z. Fade and taper a translucent box behind it.
  streak: (m, r, c) => {
    const t = litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r));
    const fade = float(0.5).sub(positionGeometry.z);
    const tapered = vec3(positionGeometry.xy.mul(fade.mul(0.65).add(0.35)), positionGeometry.z);
    // Instancing has already moved positionLocal: taper the box itself and place it again.
    t.positionNode = instanceMatrix().mul(vec4(tapered, 1)).xyz;
    t.opacityNode = materialOpacity.mul(varying(fade));
    return t;
  },
  // Grass and flowers bend with the breeze and come up out of the ground as you come near (undergrowth.ts).
  undergrowth: (m, r, c) => {
    // Instancing has already put positionLocal in its place. Reading the matrix again would ask for more inputs than a
    // graphics card takes.
    const t = litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r));
    const at = positionLocal.toVar();
    const foot = attribute('foot', 'float');
    const reach = reference('value', 'float', r.far as object);
    const up = at.y.sub(foot).max(0);
    const fade = smoothstep(reach.mul(0.72), reach, at.xz.sub(cameraPosition.xz).length());
    const y = mix(at.y, foot.sub(0.04), fade);
    t.positionNode = inWind(vec3(at.x, y, at.z), up.mul(1.6).min(1).oneMinus());
    t.maskNode = positionWorld.xz.sub(cameraPosition.xz).length().lessThan(reach);
    return t;
  },
  // Feather a single instanced footprint, strongest just under the feet.
  contact: () => {
    const t = new MeshBasicNodeMaterial({ fog: false });
    const footprint = varying(positionGeometry.xz.mul(2));
    t.outputNode = Fn(() => {
      const a = diffuseColor.a.mul(smoothstep(0.03, 1, footprint.dot(footprint)).oneMinus());
      return vec4(mix(diffuseColor.rgb, u.air, smoothstep(u.fogNear, u.fogFar, positionView.z.negate())), a);
    })();
    return t;
  },
  stars: () => starsMaterial(),
};
