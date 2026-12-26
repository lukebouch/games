// Ultra's outdoors by day: windblown grass and pollen in the sun (weather.ts `meadow` and `pollen`).
// Both are drawn only by Ultra, and neither writes depth, so they never move the contact shading.
import {
  AdditiveBlending,
  BufferAttribute,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  type DataTexture,
  type Node,
} from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  clamp,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cameraWorldMatrix,
  float,
  Fn,
  If,
  instanceIndex,
  int,
  ivec2,
  positionGeometry,
  positionLocal,
  positionWorld,
  screenSize,
  smoothstep,
  textureLoad,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { weatherGround } from '../weather.ts';
import { cloudLight, gustAt } from './common.ts';
import { kept, type Ctx, type Maker, type Place } from './context.ts';
import { u } from './uniforms.ts';

type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

export const makers: Record<string, Maker> = {};

/** The map a metre a texel (weather.ts `weatherGround`): height, mist, and the colour of grass growing there. */
export function groundOf(place: Place): DataTexture {
  return kept(place, 'outdoors.ground', () => {
    const tex = weatherGround(place.w);
    place.dispose.push(() => tex.dispose());
    return tex;
  });
}

/** Works the ground out afresh for what stands on the map now, for all that already reads it. */
export function regrow(place: Place) {
  const tex = place.keep.get('outdoors.ground') as DataTexture | undefined;
  if (!tex) return;
  const next = weatherGround(place.w);
  (tex.image.data as Float32Array).set(next.image.data as Float32Array);
  tex.needsUpdate = true;
  next.dispose();
}

/** The ground under `xz` (weather.ts `terrainAt`), or nothing off the map. */
function terrainAt(ground: DataTexture, xz: V2) {
  const size = vec2(ground.image.width, ground.image.height);
  const cell = xz.floor().add(size.div(2));
  const off = cell.x
    .lessThan(0)
    .or(cell.y.lessThan(0))
    .or(cell.x.greaterThanEqual(size.x))
    .or(cell.y.greaterThanEqual(size.y));
  return off.select(vec3(0), textureLoad(ground, ivec2(clamp(cell, vec2(0), size.sub(1)))).rgb);
}

/** Sunlight reaching `p`, through cloud: the sun's shadow map and its moving shadows. Fragment stage. */
function sunshine(ctx: Ctx, place: Place, p: V3) {
  const lit = ctx.lights.sunShadow.mul(cloudLight(p, vec3(...place.w.sun)));
  return place.movingShade ? lit.mul(place.movingShade(p)) : lit;
}

const hash3 = (p: V2) =>
  Fn(() => {
    const s = vec3(p.x, p.y, p.x)
      .mul(vec3(0.1031, 0.103, 0.0973))
      .fract()
      .toVar();
    s.addAssign(s.dot(s.yzx.add(33.33)));
    return s.xxy.add(s.yzz).mul(s.zyx).fract();
  })() as V3;

/** A 72 m square of blades recycled as the eye moves, each seeded by its world cell (weather.ts `meadow`). */
function meadow(place: Place, ctx: Ctx) {
  const ground = groundOf(place);
  const g = new InstancedBufferGeometry();
  g.instanceCount = 144 * 144;
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.35, 0.6, 0, 0.35, 0.6, 0, 0, 1, 0]), 3),
  );
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const m = new MeshBasicNodeMaterial({ fog: false, side: DoubleSide, transparent: true, depthWrite: false });
  m.forceSinglePass = true;
  const id = int(instanceIndex);
  const grid = cameraPosition.xz
    .mul(2)
    .floor()
    .add(vec2(float(id.mod(144)), float(id.div(144))))
    .sub(72);
  const seed = hash3(grid);
  const root = grid.add(seed.xy).mul(0.5);
  const land = terrainAt(ground, root);
  const dist = root.distance(cameraPosition.xz);
  const h = positionGeometry.y;
  const scale = seed.z.mul(0.65).add(0.55);
  const at = vec3(root.x, land.x, root.y);
  const gust = gustAt(at, u.drift);
  const side = vec2(seed.y.mul(6.28).cos(), seed.y.mul(6.28).sin());
  const xz = at.xz.add(
    side
      .mul(positionGeometry.x.mul(0.062))
      .add(side.mul(0.055).add(vec2(0.105, 0.038).mul(gust)).mul(h.mul(h)))
      .mul(scale),
  );
  const y = at.y.add(scale.mul(h).mul(gust.mul(-0.038).add(0.19))).sub(0.012);
  // Blades with no grass under them, or too far to see, collapse to a point and draw nothing.
  m.positionNode = Fn(() => {
    const pos = vec3(0, -1e4, 0).toVar();
    If(land.z.notEqual(0).and(dist.lessThan(35)), () => {
      pos.assign(vec3(xz.x, y, xz.y));
    });
    return pos;
  })();
  m.receivedShadowPositionNode = positionLocal.add(vec3(0, 0.06, 0));
  const grass = varying(
    vec3(
      int(land.z).shiftRight(int(16)).bitAnd(int(255)),
      int(land.z).shiftRight(int(8)).bitAnd(int(255)),
      int(land.z).bitAnd(int(255)),
    ).div(255),
  );
  const tall = varying(h);
  const glint = varying(seed.x);
  const fade = varying(smoothstep(8, 35, dist).oneMinus());
  m.outputNode = Fn(() => {
    const p = positionWorld;
    const col = grass
      .mul(grass)
      .mul(sunshine(ctx, place, p).mul(0.94).add(0.32))
      .mul(tall.mul(0.55).add(0.65))
      .add(vec3(0.09, 0.075, 0.006).mul(tall.mul(tall).mul(glint)));
    // Fade into the turf instead of shrinking into subpixel specks.
    return vec4(col, fade);
  })();
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

function randomSequence(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

/**
 * Motes drifting through the sunlight around the eye (weather.ts `pollen`). WebGPU has no wide points, so each is a
 * small quad.
 */
function pollen(place: Place, ctx: Ctx) {
  const ground = groundOf(place);
  const g = new InstancedBufferGeometry();
  g.instanceCount = 900;
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: 900 * 3 }, randomSequence(791)), 3));
  const m = new MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false, blending: AdditiveBlending });
  const seed = attribute('seed', 'vec3');
  const span = vec3(22, 9, 22);
  const drift = u.drift;
  const p = seed
    .mul(span)
    .add(vec3(0.38, -0.07, 0.136).mul(drift))
    .add(
      seed.yzx
        .mul(48)
        .add(drift.mul(vec3(0.61, 0.9, 0.72)))
        .sin()
        .mul(0.34),
    );
  const offset = p.sub(cameraPosition).add(span.mul(0.5)).mod(span).sub(span.mul(0.5));
  const centre = cameraPosition.add(offset);
  const land = terrainAt(ground, centre.xz);
  const d = offset.length();
  const near = smoothstep(0.65, 2, d)
    .mul(smoothstep(6, 11, d).oneMinus())
    .mul(smoothstep(3, 4.5, offset.y.abs()).oneMinus());
  const shown = land.y.greaterThan(0).and(centre.y.greaterThan(land.x));
  // Points as WebGL drew them: 2 to 6 pixels across.
  const pixels = float(13).div(d.max(1)).clamp(2, 6);
  const view = cameraViewMatrix.mul(vec4(centre, 1)).xyz;
  const metres = pixels
    .mul(view.z.negate().max(0.01))
    .mul(2)
    .div(
      (cameraProjectionMatrix as unknown as { element(i: Node<'int'>): Node<'vec4'> })
        .element(int(1))
        .y.mul(screenSize.y),
    );
  m.positionNode = cameraWorldMatrix.mul(vec4(view.add(vec3(positionGeometry.xy.mul(metres), 0)), 1)).xyz;
  const strength = varying(shown.select(near.mul(seed.z.mul(0.7).add(0.23)), 0));
  const corner = varying(positionGeometry.xy);
  m.outputNode = Fn(() => {
    const glow = smoothstep(0.04, 0.5, corner.length()).oneMinus();
    return vec4(
      1.5,
      1.18,
      0.64,
      strength
        .mul(sunshine(ctx, place, positionWorld))
        .mul(glow)
        .mul(glow),
    );
  })();
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

export function prepare(place: Place, ctx: Ctx) {
  if (place.night) return;
  const plants = meadow(place, ctx);
  const motes = pollen(place, ctx);
  place.objects.push(plants, motes);
  place.frame.push(f => {
    motes.visible = !f.calm;
  });
  place.dispose.push(() => {
    for (const mesh of [plants, motes]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  });
}
