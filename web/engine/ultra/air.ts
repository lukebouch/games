// The air in front of the first surface (ContactShading's Ultra branch): rolling valley mist, sun shafts through the
// sun's shadow map by day, warm lamp haze by night.
import {
  Fn,
  If,
  Loop,
  clamp,
  float,
  getViewPosition,
  interleavedGradientNoise,
  ivec2,
  lightShadowMatrix,
  screenCoordinate,
  screenUV,
  smoothstep,
  texture,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type {
  DataTexture,
  DepthTexture,
  DirectionalLight,
  Node,
  PerspectiveCamera,
  TextureNode,
  UniformNode,
} from 'three/webgpu';
import { cloudCover, lampsAt, type LampGrid } from './common.ts';
import type { Ctx, Place } from './context.ts';
import { groundOf } from './outdoors.ts';
import { reduced, Stage } from './stage.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** What the air is seen through and lit by. `frameNo` moves its dither along. */
type Seen = { depth: TextureNode; eye: PerspectiveCamera; ctx: Ctx; frameNo: UniformNode<'float', number> };

/** Points along each ray that the air is added up at. */
const STEPS = 10;
/** How far off the air is followed, in metres. */
const REACH = { day: 72, night: 36 };

/**
 * How thick the mist is at a point. The banks roll more slowly than the clouds, and their tops break up into wisps.
 * Measured from the local surface, so deep tunnels never fill with valley mist.
 */
function mistOver(ground: DataTexture) {
  const mapSize = vec2(ground.image.width, ground.image.height);
  return (p: V3) => {
    const cell = p.xz.add(mapSize.div(2)).floor();
    const inside = cell.x
      .greaterThanEqual(0)
      .and(cell.y.greaterThanEqual(0))
      .and(cell.x.lessThan(mapSize.x))
      .and(cell.y.lessThan(mapSize.y));
    const land = textureLoad(ground, ivec2(clamp(cell, vec2(0), mapSize.sub(1)))).rg;
    const h = p.y.sub(land.x);
    const density = float(0).toVar();
    If(inside.and(h.greaterThanEqual(0)).and(h.lessThanEqual(4)).and(land.y.greaterThan(0)), () => {
      const flow = p.xz.sub(u.drift.mul(vec2(0.84, 0.3))).div(155);
      const shape = u.weatherMap.sample(flow.add(vec2(0.02, -0.035).mul(h))).level(float(0)).rg;
      const bank = smoothstep(0.4, 0.7, shape.dot(vec2(0.72, 0.28)));
      const top = land.y.mul(1.45).add(0.5).add(bank.mul(1.95));
      density.assign(land.y.mul(bank).mul(smoothstep(top.mul(0.24), top, h).oneMinus()));
    });
    return density;
  };
}

/** Whether the sun reaches a point, by its shadow map. It does wherever the map doesn't cover. */
function sunThrough(shadowMap: TextureNode | null, sun: DirectionalLight) {
  return (p: V3): F => {
    if (!shadowMap) return float(1);
    const c = lightShadowMatrix(sun).mul(vec4(p, 1)).xyz;
    const sc = vec3(c.x, c.y.oneMinus(), c.z);
    const inside = sc.x
      .greaterThanEqual(0)
      .and(sc.x.lessThanEqual(1))
      .and(sc.y.greaterThanEqual(0))
      .and(sc.y.lessThanEqual(1))
      .and(sc.z.lessThanEqual(1));
    return inside.select(shadowMap.sample(sc.xy).compare(sc.z).r, float(1));
  };
}

/** What the lamps light of the air `t` metres off. */
const lampHaze = (lamps: LampGrid, at: V3, t: F, density: F) =>
  vec3(1, 0.75, 0.42).mul(
    lampsAt(lamps, at)
      .a.mul(t.mul(-0.65 / REACH.night).add(1))
      .mul(density.mul(0.012).add(0.00735)),
  );

/** Rgb is the light the air adds, alpha how much of the surface it hides. */
function airFor(place: Place, { depth: depths, eye, ctx, frameNo }: Seen, shadowMap: TextureNode | null) {
  const mistAt = mistOver(groundOf(place));
  const sunAt = sunThrough(shadowMap, ctx.lights.sun);
  const projectionInverse = uniform(eye.projectionMatrixInverse);
  const eyeToWorld = uniform(eye.matrixWorld);
  const origin = uniform(eye.position);
  const lightDir = vec3(...place.w.sun);
  const { lamps, night } = place;
  return Fn(() => {
    const depth = depths.sample(screenUV).r;
    const p = getViewPosition(screenUV, depth, projectionInverse) as V3;
    const lenP = p.length();
    const reach = lenP.min(night ? REACH.night : REACH.day);
    const direction = p.div(lenP.max(0.0001));
    const ray = eyeToWorld.mul(vec4(direction, 0)).xyz.normalize();
    // A new phase each frame: the temporal anti-aliasing averages the steps into a smooth integral.
    const phase = interleavedGradientNoise(
      screenCoordinate.add(vec2(frameNo.mul(5.588238), frameNo.mul(3.17))),
    ).fract();
    const illumination = vec3(0).toVar();
    const fog = float(0).toVar();
    const forward = ray.dot(u.sun).max(0);
    const f2 = forward.mul(forward);
    const scatter = f2.mul(f2).mul(forward).mul(0.006).add(0.00055);
    Loop(STEPS, ({ i }) => {
      const t = reach.mul(float(i).add(phase).div(STEPS));
      const at = origin.add(ray.mul(t));
      const density = mistAt(at).mul(smoothstep(3, 10, t));
      fog.addAssign(density);
      if (night) {
        if (lamps) illumination.addAssign(lampHaze(lamps, at, t, density));
        return;
      }
      const lit = sunAt(at).mul(cloudCover(at, lightDir).mul(-0.88).add(1));
      const shaft = place.w.heavens ? u.shaft : vec3(1, 0.81, 0.51);
      illumination.addAssign(shaft.mul(lit.mul(scatter.add(density.mul(0.009)))));
    });
    const stride = reach.div(STEPS);
    const opacity = fog.mul(stride).mul(-0.105).exp().oneMinus().mul(0.24);
    const haze = night ? vec3(0.045, 0.072, 0.135) : vec3(0.64, 0.78, 0.9);
    const air = haze.mul(opacity).add(illumination.mul(stride).min(vec3(0.18)));
    // By night the old composite added only .21/.23 of the air.
    return vec4(air.mul(night ? 0.21 / 0.23 : 1), opacity);
  })() as V4;
}

/** The sun's shadow map as last drawn, if it has been. */
const sunMap = (ctx: Ctx) => ctx.lights.sun.shadow.map?.depthTexture as DepthTexture | undefined;

/** The air, small. Made again for each map, and given each new shadow map of the sun's. */
export function airStage(seen: Seen) {
  const { ctx } = seen;
  let place: Place | undefined;
  let depthMap: DepthTexture | null = null;
  let shadowMap: TextureNode | null = null;
  return new Stage(
    () => {
      const p = ctx.place;
      if (!p) return null;
      const map = p.night ? null : sunMap(ctx);
      if (!p.night && !map) return null;
      place = p;
      depthMap = map ?? null;
      shadowMap = map ? (texture(map) as unknown as TextureNode) : null;
      return airFor(p, seen, shadowMap);
    },
    reduced,
    () => {
      const p = ctx.place;
      if (p !== place) return true;
      const map = p && !p.night ? sunMap(ctx) : null;
      if (map && map !== depthMap) {
        depthMap = map;
        if (shadowMap) shadowMap.value = map;
      }
      return false;
    },
  );
}
