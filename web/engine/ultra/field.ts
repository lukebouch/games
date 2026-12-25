// Ultra's materials for the field and everything three lights with a Lambert material: the same light as
// the GLSL in engine/shading/, with shadows from Ultra's own copies of the lights (light.ts).
import {
  attribute,
  cameraPosition,
  clamp,
  float,
  Fn,
  If,
  ivec2,
  mix,
  positionLocal,
  positionView,
  positionWorld,
  normalWorld,
  reference,
  smoothstep,
  step,
  textureLoad,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
  diffuseColor,
  PI,
  select,
} from 'three/tsl';
import { DoubleSide, MeshBasicNodeMaterial, type DataTexture, type Node, type Vector2 } from 'three/webgpu';
import { DAY_HDR } from '../patches.ts';
import { cloudLight, highlights, inWind } from './common.ts';
import { faceOf, finishSurface } from './finish.ts';
import { lit, skyLight, spotAt, SPOTS, type Lights } from './light.ts';
import type { Ctx, Place } from './context.ts';
import { u } from './uniforms.ts';

type V3 = Node<'vec3'>;
type F = Node<'float'>;

/** How much of the sunlight baked as thrown back off what is near shows (shading/surface.ts BOUNCE). */
const BOUNCE = 0.85;
const SKY_DIR = vec3(0, 0.87621591, -0.48191875);

export type Ground = {
  map: { value: DataTexture };
  lightMap: { value: DataTexture };
  bounceMap: { value: DataTexture };
  halfSize: { value: Vector2 };
  size: { value: Vector2 };
};

/** Unlit by three: the colour is worked out here, fog and all. Three's own fog is left off. */
function base(side?: typeof DoubleSide) {
  const m = new MeshBasicNodeMaterial({ fog: false });
  if (side) m.shadowSide = side;
  return m;
}

/** The field's air: haze between rows of cover, fog to the sky, and valley mist (shading/surface.ts). */
function airAround(col: V3, wp: V3, viewDepth: F, field: boolean) {
  const out = vec3(col).toVar();
  const toEye = cameraPosition.sub(wp);
  const viewDist = toEye.length();
  const away = viewDist.div(u.fogNear).sub(0.13).max(0);
  const haze = away.mul(0.22).div(away.add(1.85));
  if (field) {
    out.assign(mix(out, u.air, haze));
  } else {
    // Separate the playable rooftops from the country. The ridge opposite the setting sun goes lilac while the side
    // facing it catches peach.
    const forward = toEye.negate().dot(u.sun).div(viewDist.max(0.01)).max(0);
    const air = mix(u.ridge, u.air, forward.mul(forward).mul(0.66).add(0.28));
    const hills = smoothstep(0.42, 2.8, viewDist.div(u.fogNear));
    out.assign(mix(out, air, haze.add(hills.mul(0.29))));
  }
  out.assign(mix(out, u.air, smoothstep(u.fogNear, u.fogFar, viewDepth)));
  If(u.mist.greaterThan(0), () => {
    const valley = smoothstep(8, 115, wp.y).oneMinus();
    const bank = smoothstep(u.fogNear, u.fogNear.add(245), viewDist);
    out.assign(mix(out, u.air, u.mist.mul(bank).mul(valley.mul(0.23).add(0.08))));
  });
  return out;
}

/** The ground's own colour and light, a metre a texel (shading/day.ts GROUND_TEX). */
function groundAt(g: Ground, xz: Node<'vec2'>, traced: boolean) {
  const half = reference('value', 'vec2', g.halfSize);
  const size = reference('value', 'vec2', g.size);
  const cell = ivec2(clamp(xz.add(half).floor(), vec2(0), size.sub(1)));
  const diff = textureLoad(g.map.value, cell).rgb;
  const luv = xz.add(half).add(0.5).div(size.add(1));
  const lt = texture(g.lightMap.value, luv);
  const bn = texture(g.bounceMap.value, traced ? xz.add(half).div(size) : luv).rgb;
  return { diff, lt, bn };
}

const ambientLight = (sky: F) =>
  sky
    .mul(1.3)
    .min(1)
    .mul(smoothstep(0.15, 0.75, sky).mul(0.25).add(0.75));

/** Static daylight, baked into the map or traced offline (shading/day.ts `dayStaticMat`). */
export function dayStatic(
  c: Ctx,
  opts: { traced?: boolean; bounce: boolean; shadows: boolean; field?: boolean; ground?: Ground },
) {
  const l = c.lights;
  const place: Partial<Place> = c.place ?? {};
  const m = base(opts.field ? DoubleSide : undefined);
  const hdr = DAY_HDR;
  const ground = opts.ground;
  const face = opts.field && !ground ? faceOf() : null;
  const ind = attribute('ind', 'vec4');
  if (!ground) m.positionNode = inWind(positionLocal, ind.a);
  if (ground)
    m.receivedShadowPositionNode = positionLocal.add(vec3(0, reference('normalBias', 'float', l.sun.shadow), 0));
  const fill0 = ground
    ? null
    : varying(opts.traced ? attribute('radiance', 'vec3').mul(attribute('radiance', 'vec3')).mul(2) : ind.rgb.mul(hdr));
  const dirBaked = ground || !opts.shadows ? null : attribute('dir', 'vec4');
  m.outputNode = Fn(() => {
    const wp = positionWorld;
    const sunUp = u.sun.y.greaterThan(0);
    const sh = float(1).toVar();
    let fill: V3, beam: V3;
    if (ground) {
      const { diff, lt, bn } = groundAt(ground, wp.xz, !!opts.traced);
      if (opts.shadows)
        If(u.mainView.and(sunUp), () => {
          sh.assign(l.sunShadow);
          if (place.movingShade) sh.mulAssign(place.movingShade(wp));
        });
      const hemi = mix(lit.ground, lit.sky, SKY_DIR.y.mul(0.5).add(0.5)).div(PI);
      const indirect = opts.traced
        ? bn.mul(bn).add(lt.rgb.mul(u.lamps)).mul(2)
        : hemi
            .mul(ambientLight(lt.a))
            .add(lt.rgb.mul(mix(float(1), u.lamps, step(0.02, lt.a)).mul(2)))
            .add(bn.mul(2 * BOUNCE));
      const direct = lit.sun.mul(u.sun.y.max(0).div(PI)).mul(lt.a.mul(1.15).min(1).mul(0.2).add(0.8).mul(sh));
      fill = diff.mul(indirect);
      beam = diff.mul(direct);
    } else if (dirBaked) {
      const dir = varying(dirBaked);
      If(u.mainView.and(dir.r.add(dir.g).add(dir.b).greaterThan(0)).and(dir.a.greaterThan(0.5)), () => {
        sh.assign(l.sunShadow);
        if (place.movingShade) sh.mulAssign(place.movingShade(wp));
      });
      fill = fill0!;
      beam = dir.rgb.mul(hdr).mul(sh);
    } else {
      fill = fill0!;
      beam = vec3(0);
    }
    const col = vec3(0).toVar();
    if (opts.field) {
      // Cool open shade, warm key. Keep the sky fill when a cloud crosses the sun.
      const b = beam
        .mul(opts.traced ? vec3(1.34, 1.23, 1.1) : vec3(1.23, 1.17, 1.08))
        .mul(cloudLight(wp, u.sun))
        .mul(u.weather.y)
        .toVar();
      const f = fill.mul(u.weather.z).mul(opts.traced ? vec3(0.86, 0.94, 1.09) : vec3(0.8, 0.9, 1.09));
      col.assign(f.add(b));
      If(u.mainView, () => {
        col.assign(finishSurface({ col, at: wp, direct: b, key: u.sun, daytime: true, face, place }));
      });
    } else {
      col.assign(highlights(fill.mul(u.weather.z).add(beam.mul(u.weather.y))));
    }
    return vec4(airAround(col, wp, positionView.z.negate(), !!opts.field), 1);
  })();
  return m;
}

/** Static moonlight, lamplight and torches (shading/night.ts `nightStaticMat`). */
export function nightStatic(
  c: Ctx,
  opts: { highLights?: boolean; shadows: boolean; field?: boolean; ground?: Ground },
) {
  const l = c.lights;
  const place: Partial<Place> = c.place ?? {};
  const m = base(opts.field ? DoubleSide : undefined);
  const ground = opts.ground;
  const face = opts.field && !ground ? faceOf() : null;
  const colour = attribute('color', 'vec4');
  const light = attribute('light', 'vec4');
  if (!ground) m.positionNode = inWind(positionLocal, colour.a);
  else m.receivedShadowPositionNode = positionLocal.add(vec3(0, reference('normalBias', 'float', l.sun.shadow), 0));
  const vDiff = ground ? null : varying(colour.rgb);
  const vLight = ground ? null : varying(light);
  m.outputNode = Fn(() => {
    const wp = positionWorld;
    let diff: V3, lightA: F, lamp: V3, n: V3;
    if (ground) {
      const g = groundAt(ground, wp.xz, false);
      diff = g.diff;
      lightA = g.lt.a;
      lamp = g.lt.rgb;
      n = vec3(0, 1, 0);
    } else {
      diff = vDiff!;
      lightA = vLight!.a;
      lamp = vLight!.rgb;
      n = normalWorld;
    }
    const spotScale = lightA.mul(1.15).min(1).mul(0.62).add(0.38);
    const hemi = ground ? lit.sky.div(PI) : skyLight(n).div(PI);
    const indirect = hemi.mul(lightA).add(lamp.mul(mix(float(1), u.lamps, step(0.02, lightA)).mul(2)));
    const direct = lit.sun.mul(n.dot(u.sun).max(0).div(PI).mul(spotScale)).toVar();
    if (opts.shadows)
      If(u.mainView.and(direct.r.add(direct.g).add(direct.b).greaterThan(0)), () => {
        direct.mulAssign(l.sunShadow);
        if (place.movingShade) direct.mulAssign(place.movingShade(wp));
      });
    If(u.mainView.and(lit.spots), () => {
      const spot = vec3(0).toVar();
      for (let i = 0; i < SPOTS; i++) {
        const s = spotAt(i, wp, n).toVar();
        if (opts.shadows && i < l.spotShadows.length)
          If(s.r.add(s.g).add(s.b).greaterThan(0), () => {
            s.mulAssign(l.spotShadows[i]);
          });
        spot.addAssign(s);
      }
      direct.addAssign(spot.div(PI).mul(spotScale));
    });
    const col = diff.mul(indirect.add(direct)).toVar();
    if (opts.field)
      If(u.mainView, () => {
        col.assign(finishSurface({ col, at: wp, direct, key: u.sun, daytime: false, face, place }));
      });
    // Only the bulbs high above the park shine past the normal night visibility limit.
    const range = opts.highLights
      ? select(lightA.lessThan(0.02).and(wp.y.greaterThan(8)), float(165), u.fogFar)
      : u.fogFar;
    return vec4(mix(col, u.air, smoothstep(u.fogNear, range, positionView.z.negate())), 1);
  })();
  return m;
}

/** What three lights with a Lambert material, plus lamplight, baked daylight and bounce (shading/lit.ts `lit`). */
type LitOptions = {
  bounce?: boolean;
  fog?: boolean;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  vertexColors?: boolean;
  polygonOffset?: [number, number];
};
/** The parts of a lit surface, for materials that add their own finish. */
export type Shade = { diffuse: V3; n: V3; world: V3; light: Node<'vec4'>; direct: V3; indirect: V3 };

/** Light reaching a Lambert surface of colour `diffuse` facing `n`, both world space. Fragment stage. */
export function shadeLit(
  l: Lights,
  diffuse: V3,
  n: V3,
  light: Node<'vec4'>,
  bounce: V3 | null,
  clouds?: Node<'float'>,
): Shade {
  const world = u.eye.add(positionWorld.sub(cameraPosition));
  // Three divides the sky's light by π; the lamps and bounce are added after, as they are (shading/lit.ts `lit`).
  const indirect = skyLight(n)
    .mul(light.a)
    .mul(u.weather.z)
    .div(PI)
    .add(light.rgb.mul(mix(float(1), u.lamps, step(0.02, light.a)).mul(2)))
    .toVar();
  if (bounce) indirect.addAssign(bounce.mul(u.day.mul(2 * BOUNCE)));
  const dotNL = n.dot(u.sun).max(0);
  const sun = lit.sun.mul(dotNL).mul(u.weather.y).toVar();
  If(u.mainView.and(dotNL.greaterThan(0)).and(lit.shadowed.greaterThan(0.5)), () => {
    sun.mulAssign(l.sunShadow);
  });
  // Clouds cross the sun only by day.
  If(u.day.greaterThan(0.5), () => {
    const c = cloudLight(world, u.sun);
    sun.mulAssign(clouds ? mix(float(1), c, clouds) : c);
  });
  const direct = sun.mul(light.a.mul(1.15).min(1).mul(0.2).add(0.8)).toVar();
  If(u.mainView.and(lit.spots), () => {
    for (let i = 0; i < SPOTS; i++) {
      const s = spotAt(i, positionWorld, n).toVar();
      if (i < l.spotShadows.length)
        If(s.r.add(s.g).add(s.b).greaterThan(0), () => {
          s.mulAssign(l.spotShadows[i]);
        });
      direct.addAssign(s);
    }
  });
  return { diffuse, n, world, light, direct: direct.div(PI), indirect };
}

/** Three's fog for a Lambert surface, then the extra haze and mist the field adds (shading/lit.ts `lit`). */
export function litFog(col: V3, world: V3) {
  const out = vec3(col).toVar();
  const viewDist = positionView.length();
  out.assign(mix(out, u.air, smoothstep(u.fogNear, u.fogFar, positionView.z.negate())));
  If(u.day.greaterThan(0.5), () => {
    const away = viewDist.div(u.fogNear).sub(0.06).max(0);
    out.assign(mix(out, u.air, away.mul(0.25).div(away.add(1.6))));
  });
  If(u.mist.greaterThan(0), () => {
    const valley = smoothstep(8, 115, world.y).oneMinus();
    const bank = smoothstep(u.fogNear, u.fogNear.add(245), viewDist);
    out.assign(mix(out, u.air, u.mist.mul(bank).mul(valley.mul(0.23).add(0.08))));
  });
  return out;
}

/** A plain lit surface. `finish` adds to the light, before fog. */
export function litMaterial(l: Lights, o: LitOptions, finish?: (s: Shade) => V3) {
  const m = new MeshBasicNodeMaterial({
    fog: false,
    transparent: o.transparent ?? false,
    opacity: o.opacity ?? 1,
    depthWrite: o.depthWrite ?? true,
    vertexColors: o.vertexColors ?? false,
  });
  if (o.polygonOffset) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = o.polygonOffset[0];
    m.polygonOffsetUnits = o.polygonOffset[1];
  }
  const light = varying(attribute('light', 'vec4'));
  const bounce = o.bounce ? varying(attribute('bounce', 'vec4').rgb) : null;
  m.outputNode = Fn(() => {
    const s = shadeLit(l, diffuseColor.rgb, normalWorld, light, bounce);
    let col: V3 = s.diffuse.mul(s.indirect.add(s.direct));
    if (finish) col = finish(s);
    return vec4(o.fog === false ? col : litFog(col, s.world), diffuseColor.a);
  })();
  return m;
}
