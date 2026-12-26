// Ultra's gun in your hands, with the sleeves and hands of the same rig: worn edges, wood grain and polish
// (hand-finish.ts).
import {
  attribute,
  cameraPosition,
  cross,
  diffuseColor,
  exp,
  float,
  Fn,
  fwidth,
  mix,
  modelWorldMatrix,
  normalGeometry,
  normalWorld,
  PI,
  positionGeometry,
  positionWorld,
  reflect,
  select,
  smoothstep,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { rgb } from '../../kit/three/color.ts';
import { C, IRON, STEEL, WOODS } from '../look.ts';
import { instanceColour, instanceMatrix } from './common.ts';
import { shadeLit } from './field.ts';
import { lit, skyLight, type Lights } from './light.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Whether a piece is painted `hex`, which is how the rig says what it is made of. */
const near = (c: V3, hex: string) => c.distance(vec3(...rgb(hex))).lessThan(0.001);

/** The grain of the wood (hand-finish.ts woodGrain). `kind` is 1 along a piece or 2 across its end. */
const woodGrain = (p: V2, seed: F, kind: F): F => {
  const q = p.sub(vec2(seed.mul(3.1).sin().mul(0.07), seed.mul(5.3).sin().mul(0.015)));
  const knot = exp(q.x.mul(q.x).mul(-900).sub(q.y.mul(q.y).mul(5000)))
    .mul(0.85)
    .oneMinus();
  const along = q.y
    .mul(knot)
    .add(p.x.mul(24).add(seed).sin().mul(0.0022))
    .add(p.x.mul(61).add(seed.mul(2)).sin().mul(0.0009))
    .mul(85);
  const rings = p
    .add(vec2(seed.sin().mul(0.011), seed.mul(1.7).sin().mul(0.007)))
    .length()
    .mul(115);
  const f = select(kind.greaterThan(1.5), rings, along).toVar();
  const t = f.fract();
  const line = smoothstep(0.45, 0.85, t)
    .mul(smoothstep(0.88, 1, t).oneMinus())
    .mul(smoothstep(0.3, 0.8, fwidth(f)).oneMinus());
  return float(1.05).sub(line.mul(0.36)).sub(f.mul(1.9).add(seed).sin().mul(0.07));
};

export function gunMaterial(l: Lights) {
  const t = new MeshBasicNodeMaterial({ fog: false });
  // Work on the two axes of each face, in metres after the rig scales the unit cube.
  const box = instanceMatrix();
  const ic = instanceColour();
  const uAxis = select(normalGeometry.x.abs().greaterThan(0.5), vec3(0, 0, 1), vec3(1, 0, 0));
  const vAxis = cross(normalGeometry, uAxis);
  const toWorld = (d: V3) => modelWorldMatrix.mul(box.mul(vec4(d, 0))).xyz;
  const mu = toWorld(uAxis);
  const size = vec2(mu.length(), toWorld(vAxis).length());
  const faceSize = varying(size).setInterpolation('flat');
  const faceAt = varying(vec2(positionGeometry.dot(uAxis), positionGeometry.dot(vAxis)).mul(size));
  const along = varying(mu.normalize()).setInterpolation('flat');
  // The same rig draws the sleeves and hands. Keep fabric matte, polish the metal and lens, and pick out the tiny
  // blocks of paint poured in a reload.
  const metal = near(ic, STEEL).or(near(ic, IRON));
  const polish = varying(
    select(
      metal,
      float(0.78),
      select(
        near(ic, C.lens),
        float(1),
        select(near(ic, C.ink), float(0.36), select(size.x.max(size.y).lessThan(0.05), float(0.64), float(0.08))),
      ),
    ),
  ).setInterpolation('flat');
  // Grain runs along the longest side of each piece of wood.
  const whole = vec3(
    box.mul(vec4(1, 0, 0, 0)).xyz.length(),
    box.mul(vec4(0, 1, 0, 0)).xyz.length(),
    box.mul(vec4(0, 0, 1, 0)).xyz.length(),
  );
  const way = select(
    whole.x.greaterThan(whole.y.max(whole.z)),
    vec3(1, 0, 0),
    select(whole.y.greaterThan(whole.z), vec3(0, 1, 0), vec3(0, 0, 1)),
  );
  const end = normalGeometry.dot(way).abs().greaterThan(0.5);
  const at = positionGeometry.mul(whole);
  const grainAt = varying(
    vec2(at.dot(select(end, way.yzx, way)), at.dot(select(end, way.zxy, cross(normalGeometry, way)))),
  );
  const seed = varying(whole.dot(vec3(91, 57, 23)).add(normalGeometry.dot(vec3(1, 2, 4)))).setInterpolation('flat');
  const timber = near(ic, WOODS[0]).or(near(ic, WOODS[1]));
  const kind = varying(select(timber, select(end, float(2), float(1)), float(0))).setInterpolation('flat');
  const light = varying(attribute('light', 'vec4'));
  t.outputNode = Fn(() => {
    const colour = diffuseColor.rgb
      .mul(select(kind.greaterThan(0.5), woodGrain(grainAt, seed, kind), float(1)))
      .toVar();
    const margin = faceSize.mul(0.5).sub(faceAt.abs());
    const slope = faceAt.sign().mul(smoothstep(vec2(0), faceSize.mul(0.3).min(vec2(0.0038)), margin).oneMinus());
    const n0 = normalWorld;
    const n = n0
      .add(along.mul(slope.x).add(cross(n0, along).mul(slope.y)).mul(0.82))
      .normalize()
      .toVar();
    const s = shadeLit(l, colour, n, light, null);
    const col = s.diffuse.mul(s.indirect.add(s.direct)).toVar();
    // The near camera stays at the origin: the eye is where the camera is.
    const eye = cameraPosition.sub(positionWorld).normalize();
    const ray = reflect(eye.negate(), n);
    const rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
    const glint = ray
      .dot(u.sun.normalize())
      .max(0)
      .pow(mix(float(14), float(110), polish));
    const sky = skyLight(ray).mul(light.a.div(PI));
    const lampsHere = light.rgb.mul(u.lamps).mul(2);
    col.addAssign(
      sky
        .add(lampsHere)
        .mul(rim.mul(0.37).add(0.045))
        .add(lit.sun.mul(glint.mul(0.24)))
        .mul(polish),
    );
    // The hands' scene has no fog.
    return vec4(col, diffuseColor.a);
  })();
  return t;
}
