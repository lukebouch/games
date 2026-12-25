// Ultra's night: lamplight on the finish, lamp halos, the lighthouse beam, rain on Lantern Express and the northern
// lights over Alpine Pass. Each matches what WebGL draws, or drew before Ultra moved here: lamplight.ts, shading/sky.ts
// `halos`, lighthouse.ts, rain.ts and aurora.ts.
import {
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cameraWorldMatrix,
  cos,
  Fn,
  instancedBufferAttribute,
  modelWorldMatrix,
  positionGeometry,
  sin,
  smoothstep,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  MeshBasicNodeMaterial,
  PointsNodeMaterial,
  Sprite,
  type Node,
} from 'three/webgpu';
import { lamplight } from '../lamplight.ts';
import { northernLights } from './aurora.ts';
import type { Ctx, Maker, Place } from './context.ts';
import { keepMotion } from './glow.ts';
import { rain } from './rain.ts';
import { u } from './uniforms.ts';

type V3 = Node<'vec3'>;

export const makers: Record<string, Maker> = {
  // Three draws a WebGPU point a pixel wide, so `prepare` draws the halos as sprites and the field's points draw
  // nothing.
  halos: () => {
    const m = new PointsNodeMaterial({ fog: false });
    m.vertexNode = vec4(2, 2, 2, 1);
    return m;
  },
  lighthouse: (_, r) => lighthouse(!!r.night),
};

export function prepare(place: Place, ctx: Ctx) {
  const w = place.w;
  if (w.lamps.length) place.objects.push(halos(place));
  if (!place.night) return;
  if (w.lamps.length) {
    const l = lamplight(w);
    const o = l.lampOrigin.value;
    const s = l.lampScale.value;
    place.lamps = { grid: l.lampGrid.value, origin: vec3(o.x, o.y, o.z), scale: vec3(s.x, s.y, s.z) };
    place.dispose.push(() => l.lampGrid.value.dispose());
  }
  if (w.decor?.rain) rain(place, ctx, place.objects.slice());
  if (w.decor?.aurora) place.aurora = northernLights;
}

/** Has the glow by day go round the lamps there are now. */
export function relight(place: Place) {
  const was = place.objects.findIndex(o => o.name === 'halos');
  if (was >= 0) {
    const [old] = place.objects.splice(was, 1);
    old.removeFromParent();
  }
  if (!place.w.lamps.length) return;
  const next = halos(place);
  const beside = place.objects[0]?.parent;
  place.objects.push(next);
  beside?.add(next);
}

/** One soft spot per lamp, tested against the scene's depth so walls hide the glow too (shading/sky.ts `halos`). */
function halos(place: Place) {
  const pos: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const l of place.w.lamps) pos.push(l.x, l.y + (l.night ? 0 : 0.4), l.z);
  const m = new PointsNodeMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const centre = instancedBufferAttribute(new InstancedBufferAttribute(new Float32Array(pos), 3)) as unknown as V3;
  m.positionNode = centre;
  m.sizeNode = u.glow.mul(0.8).add(1).mul(1.55);
  const depth = cameraViewMatrix.mul(vec4(centre, 1)).z.negate();
  const strength = varying(smoothstep(0.3, 1, depth).mul(smoothstep(18, 55, depth).oneMinus()));
  const c = varying(
    instancedBufferAttribute(
      new InstancedBufferAttribute(
        new Float32Array(place.w.lamps.flatMap(l => new Color(l.halo ?? '#ffb04e').toArray())),
        3,
      ),
    ) as unknown as V3,
  );
  const opacity = place.night ? 0.62 : 0.32;
  m.outputNode = Fn(() => {
    const falloff = uv().sub(0.5).length().mul(2).oneMinus().max(0);
    const core = falloff.oneMinus().mul(u.glow.mul(0.8).add(1)).oneMinus().max(0);
    const a = strength.mul(core.mul(core).add(u.glow.mul(0.45).mul(falloff).mul(falloff)));
    return vec4(c, a.mul(opacity));
  })();
  m.mrtNode = keepMotion();
  const sprite = new Sprite(m);
  sprite.name = 'halos';
  sprite.count = pos.length / 3;
  sprite.frustumCulled = false;
  place.dispose.push(() => m.dispose());
  return sprite;
}

/** Air lit by the revolving optic (lighthouse.ts): a beam turning around the mast, and a flare on the lens. */
function lighthouse(night: boolean) {
  const m = new MeshBasicNodeMaterial({ fog: false });
  const lamp = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const eye = cameraPosition.sub(lamp);
  const distanceToLamp = eye.length();
  const angle = u.drift.mul(0.54);
  const axis = vec3(cos(angle), 0.03, sin(angle));
  const look = eye.div(distanceToLamp.max(0.01));
  const toward = smoothstep(0.8, 0.997, look.dot(axis));
  const fade = smoothstep(3, 12, distanceToLamp).mul(smoothstep(65, 140, distanceToLamp).oneMinus());
  const at = positionGeometry;
  const beam = at.z.lessThan(0.5);
  const t = at.x;
  const side = axis.cross(look);
  const swept = lamp
    .add(axis.mul(t.mul(55)))
    .add(side.div(side.length().max(0.001)).mul(at.y.mul(t.mul(3.7).add(0.7))));
  const offset = cameraWorldMatrix.mul(vec4(at.x, at.y, 0, 0)).xyz;
  const flare = lamp.add(look.mul(1.55)).add(offset.mul(toward.mul(1.45).add(2.3)));
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(beam.select(swept, flare), 1));
  const strength = varying(
    beam
      .select(
        toward
          .mul(0.45)
          .add(1)
          .mul(night ? 0.24 : 0.115),
        toward.mul(0.49).add(night ? 0.38 : 0.18),
      )
      .mul(fade),
  );
  const vAt = varying(at);
  m.outputNode = Fn(() => {
    const across = smoothstep(0, 1, vAt.y.abs()).oneMinus();
    const along = smoothstep(0, 1, vAt.x).oneMinus();
    const halo = vAt.xy.length().oneMinus().max(0);
    const a = vAt.z.lessThan(0.5).select(across.mul(along).mul(along), halo.mul(halo));
    return vec4(1, 0.74, 0.35, a.mul(strength));
  })();
  m.mrtNode = keepMotion();
  return m;
}
