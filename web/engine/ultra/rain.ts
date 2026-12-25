// Ultra's rain over Lantern Express (engine/rain.ts), and its wet streets for the field's finish.
import {
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp,
  depth,
  Discard,
  float,
  Fn,
  fwidth,
  If,
  ivec2,
  mix,
  positionGeometry,
  screenUV,
  smoothstep,
  texture,
  textureLoad,
  varying,
  vec2,
  vec3,
  vec4,
  vertexIndex,
} from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  LineBasicNodeMaterial,
  LineSegments,
  type DataTexture,
  type Node,
  type Object3D,
} from 'three/webgpu';
import { canopy } from '../rain.ts';
import { hashCell } from './common.ts';
import type { Ctx, Place } from './context.ts';
import { grainTexture, NOISE } from './grain.ts';
import { Puddles } from './puddles.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

let noise: DataTexture | undefined;
const grainAt = (p: V2) => texture((noise ??= grainTexture())).sample(p.add(0.5).mul(1 / NOISE)).r;

/** How many streaks fall about the eye, in a box of this many metres, and how long each is. */
const STREAKS = 2800;
const AROUND = { x: 36, y: 18, z: 36 };
const LONG = 0.19;

/** The height of whatever is over a spot, which shields everything below it. Nearest texel, as WebGL reads it. */
function overhead(roof: DataTexture, w: Place['w']) {
  const cells = vec2(w.w * 2, w.d * 2);
  const fieldSize = vec2(w.w, w.d);
  return (xz: V2) =>
    textureLoad(roof, ivec2(clamp(xz.div(fieldSize).add(0.5).mul(cells).floor(), vec2(0), cells.sub(1)))).r;
}
type RoofAt = ReturnType<typeof overhead>;

/** The falling streaks. They wrap around the eye in world space, so strafing doesn't drag rain along. */
function streaksUnder(roofAt: RoofAt, ctx: Ctx) {
  const g = new BufferGeometry();
  const points = new Float32Array(STREAKS * 6);
  for (let i = 0; i < points.length; i += 6) {
    const x = Math.random() * AROUND.x;
    const y = Math.random() * AROUND.y;
    const z = Math.random() * AROUND.z;
    points.set([x, y, z, x, y + LONG, z], i);
  }
  g.setAttribute('position', new BufferAttribute(points, 3));
  const m = new LineBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false });
  const tip = float(vertexIndex).mod(2);
  const size = vec3(AROUND.x, AROUND.y, AROUND.z);
  const fall = positionGeometry.sub(vec3(0, tip.mul(LONG), 0)).add(vec3(1.2, -12, 0.3).mul(u.drift));
  const around = fall.sub(cameraPosition).add(size.mul(0.5));
  const d = around.sub(size.mul(around.div(size).floor())).sub(size.mul(0.5));
  const drop = cameraPosition.add(d);
  const reach = d.length();
  m.vertexNode = cameraProjectionMatrix
    .mul(cameraViewMatrix)
    .mul(vec4(drop.add(vec3(-0.019, LONG, -0.005).mul(tip)), 1));
  const strength = varying(
    smoothstep(0, 0.15, drop.y.sub(roofAt(drop.xz)))
      .mul(smoothstep(8, 17, reach).oneMinus())
      .mul(smoothstep(0.5, 2, reach)),
  );
  // An overlay, drawn after anti-aliasing (view.ts), so it hides behind the field by hand.
  m.outputNode = Fn(() => {
    Discard(depth.greaterThan(ctx.depth.sample(screenUV).r));
    return vec4(0.49, 0.66, 0.94, strength.mul(0.095));
  })();
  const streaks = new LineSegments(g, m);
  streaks.frustumCulled = false;
  streaks.renderOrder = 2;
  return streaks;
}

/** The finish of whatever lies open to the rain: darker, pooled, and mirroring the lanterns at street level. */
function wetStreets(roofAt: RoofAt, puddles: Puddles): NonNullable<Place['rain']> {
  const on = puddles as unknown as F;
  return ({ col, at, uv, n, rim, nearField }) => {
    const out = vec3(col).toVar();
    If(n.y.greaterThan(0.95).and(at.y.add(0.08).greaterThanEqual(roofAt(at.xz))), () => {
      const footprint = fwidth(uv).max(vec2(0.0001));
      const fine = smoothstep(0.009, 0.065, footprint.x.max(footprint.y)).oneMinus();
      const grit = grainAt(uv.mul(38)).sub(0.5);
      const pool = smoothstep(0.28, 0.73, grainAt(uv.mul(0.81)).add(grit.mul(0.15).mul(fine)));
      out.mulAssign(pool.mul(0.06).add(0.81));
      If(on.greaterThan(0.5).and(at.y.abs().lessThan(0.06)), () => {
        const projected = puddles.projection.mul(vec4(at, 1));
        // Small expanding rings disturb the image of the lanterns.
        const cell = uv.mul(2.4);
        const t = u.drift.mul(1.25).add(hashCell(cell.floor())).fract();
        const delta = cell.fract().sub(0.5);
        const ring = smoothstep(0, 0.06, delta.length().sub(t.mul(0.46)).abs())
          .oneMinus()
          .mul(t.oneMinus());
        const st = projected.xy
          .div(projected.w)
          .mul(0.5)
          .add(0.5)
          .add(delta.mul(ring).mul(0.018))
          .add(vec2(0.001, 0.008).mul(grit));
        // The mirror's texture runs top down.
        const image = puddles.image.sample(vec2(st.x, st.y.oneMinus()).clamp(0.001, 0.999)).rgb;
        const border = st.x.min(st.y).min(st.x.oneMinus().min(st.y.oneMinus()));
        const coat = pool
          .mul(0.34)
          .add(0.07)
          .add(rim.mul(0.35))
          .mul(smoothstep(0, 0.07, border));
        out.assign(mix(out, image, coat.mul(nearField)));
      });
    });
    return out;
  };
}

/** `glows` are kept out of the puddles: a halo's size is in screen pixels, and the mirror's are fewer. */
export function rain(place: Place, ctx: Ctx, glows: Object3D[]) {
  const roof = canopy(place.w);
  const roofAt = overhead(roof, place.w);
  const streaks = streaksUnder(roofAt, ctx);
  place.overlays.push(streaks);
  const puddles = new Puddles(ctx.lights, glows);
  place.frame.push(f => {
    streaks.visible = !f.calm;
    puddles.next(f.cam.position);
  });
  place.dispose.push(() => {
    streaks.geometry.dispose();
    streaks.material.dispose();
    roof.dispose();
    puddles.dispose();
  });
  place.rain = wetStreets(roofAt, puddles);
}
