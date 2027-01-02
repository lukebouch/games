// Ultra's water: the swell, ripples, foam, glints and caustics of water.ts, lit as shading/water.ts `water()` lights
// it, with a mirror of the field (mirror.ts).
import {
  attribute,
  Break,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dFdx,
  dFdy,
  float,
  floor,
  Fn,
  fwidth,
  If,
  int,
  Loop,
  mix,
  nodeObject,
  normalize,
  positionLocal,
  positionWorld,
  reference,
  reflect,
  select,
  smoothstep,
  step,
  texture,
  uniformArray,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, Vector4, type Color, type Material, type Node, type VarNode } from 'three/webgpu';
import type { Reflection } from '../reflection.ts';
import { LIFETIME, MAX_FISH, MAX_RINGS, waves, type Ripples } from '../water.ts';
import type { Ctx, Maker, Place } from './context.ts';
import { cloudLight } from './common.ts';
import { behind, intoSky } from './far.ts';
import { litFog, shadeLit } from './field.ts';
import { lit, skyLight, spotAt, SPOTS } from './light.ts';
import { mirrorIn } from './mirror.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
type Colour = VarNode<'vec3', V3>;

/**
 * Water that a game moves itself: where each spot of its mesh is, what stands in for what the still water's mesh says
 * there, and what lies over its colours, which gives how much of the mirror shows there, and how much it hides of what
 * is under it.
 */
export type Moved = {
  at: V3;
  shallows: F;
  channel: Node<'vec4'>;
  cover(diffuse: V3, foam: F, up: V3, at: V3): { mirrors: F; hides: F };
};
type Recipe = {
  kind: string;
  fast: boolean;
  /** The sea, whose bed shows in the shallows. */
  clear?: boolean;
  /** The rest of it, out to islands kilometres off (far/look.ts `farSea`). */
  far?: boolean;
  reflection?: Reflection;
  time: { value: number };
  ripples: Ripples;
  sky: Color;
  moved?: (place?: Place) => Moved;
  /** The level it is mirrored at, for that. */
  y?: number;
};

/** Keep the pixels on the world grid as the camera and the water move. */
const pixel = (p: V2) => floor(p.mul(6)).add(0.5).div(6);
const bands = (x: F, steps: number) => floor(x.mul(steps).add(0.5)).div(steps);
/** GLSL's mod, which floors. */
const fmod = (x: V2, y: V2) => x.sub(y.mul(floor(x.div(y))));
const isDay = () => u.day.greaterThan(0.5);

/** The sum of crossing waves (water.ts SWELL). */
function swell(p0: V2, t: F) {
  const p = p0.add(
    p0.yx
      .mul(vec2(0.52, 0.43))
      .add(p0.mul(vec2(0.17, -0.21)))
      .sin()
      .mul(0.67),
  );
  let sum: F = float(0);
  for (const [h, x, z, speed] of waves) sum = sum.add(p.dot(vec2(x, z)).sub(t.mul(speed)).sin().mul(h));
  return sum;
}

/** A trace of the turquoise shallows across open water (water.ts `lagoon`). */
function lagoon(shore: F, tone: F, grazing: F, sky: V3) {
  const base = mix(u.deep, u.shallow, select(isDay(), shore.mul(0.86).add(0.14), shore)).mul(tone);
  const skyTint = mix(sky, vec3(0.78, 0.93, 1), 0.55);
  return mix(base, skyTint, bands(grazing, 9).mul(0.55).add(0.045));
}

/** The painted body of the water under the mirror (water.ts `mirrorWater`). */
function mirrorWater(base: V3, reflected: V3, grazing: F, shore: F) {
  const fresnel = select(isDay(), grazing.mul(0.58).add(0.13), grazing.mul(0.67).add(0.24)).mul(shore.mul(-0.8).add(1));
  const tint = select(isDay(), vec3(0.55, 0.82, 0.88), vec3(0.28, 0.52, 0.61));
  return mix(base.mul(tint), reflected.mul(vec3(0.85, 0.97, 1)), fresnel);
}

/** The water's own surface: unlit by three, its colour worked out here. */
function base() {
  return new MeshBasicNodeMaterial({ fog: false });
}

/** Distant vista water, without swell, ripples or mirror (water.ts WATER_LIGHT_FAST). Its mesh takes no shadows. */
function fastWater(r: Recipe, night: boolean, moon: boolean) {
  const m = base();
  const time = reference('value', 'float', r.time);
  const sky = reference('sky', 'color', r) as unknown as V3;
  const shallows = varying(attribute('shallows', 'float'));
  const light = varying(attribute('light', 'vec4'));
  m.outputNode = Fn(() => {
    const at = positionWorld;
    const p = pixel(at.xz);
    const shore = bands(smoothstep(0, 0.92, shallows), 5);
    const band = p.dot(vec2(0.29, -0.17)).sub(time.mul(0.4)).sin();
    const tone = bands(band.mul(0.08).add(0.92), 10);
    const eye = normalize(cameraPosition.sub(at));
    const g1 = clamp(eye.y, 0, 1).oneMinus();
    const g2 = g1.mul(g1);
    const diffuse = lagoon(shore, tone, g2.mul(g2), sky);
    // Three's Lambert light facing straight up, as in shading/lit.ts `lit`, without shadows.
    const up = vec3(0, 1, 0);
    // Three divides the sky's light by π, not the lamps added after it.
    const indirect = skyLight(up)
      .mul(light.a)
      .mul(u.weather.z)
      .div(Math.PI)
      .add(light.rgb.mul(mix(float(1), u.lamps, step(0.02, light.a)).mul(2)));
    const sun = lit.sun
      .mul(u.sun.y.max(0))
      .mul(u.weather.y)
      .mul(select(isDay(), cloudLight(at, u.sun), float(1)));
    const direct = sun.mul(light.a.mul(1.15).min(1).mul(0.2).add(0.8)).toVar();
    If(u.mainView.and(lit.spots), () => {
      for (let i = 0; i < SPOTS; i++) direct.addAssign(spotAt(i, at, up));
    });
    const col = litFog(diffuse.mul(indirect.add(direct.div(Math.PI))), at);
    return vec4(r.far ? intoSky(col, at, sky, night, moon) : col, 1);
  })();
  return m;
}

/** The rings and the fish's shadows on the water, which water.ts keeps as plain numbers. */
function ripplesOf(ripples: Ripples) {
  const listOf = (size: number, from: { value: ArrayLike<number> }) => {
    const data = Array.from({ length: size }, () => new Vector4());
    return uniformArray(data, 'vec4').onRenderUpdate(() => {
      for (let i = 0; i < size; i++) data[i].fromArray(from.value as number[], i * 4);
    });
  };
  return {
    rings: listOf(MAX_RINGS, ripples.rings),
    fishes: listOf(MAX_FISH, ripples.fishShadows),
    ringCount: reference('value', 'int', ripples.count),
  };
}
type Rippled = ReturnType<typeof ripplesOf>;

/** What the water's vertices hand on: its shallows, which way it runs and how fast, and the light on it. */
type Laid = { shallows: F; channel: V3; light: V4 };

/** Puts the swell in the mesh of `m`, wherever the water is. */
function lay(m: MeshBasicNodeMaterial, r: Recipe, time: F, moved?: Moved): Laid {
  const channel = moved?.channel ?? (r.far ? vec4(0) : attribute('channel', 'vec4'));
  if (moved)
    m.positionNode = Fn(() => {
      const p = vec3(moved.at).toVar();
      p.y.addAssign(swell(p.xz, time).mul(channel.w));
      return p;
    })();
  else if (!r.far) m.positionNode = positionLocal.add(vec3(0, swell(positionLocal.xz, time).mul(channel.w), 0));
  return {
    shallows: moved?.shallows ?? varying(attribute('shallows', 'float')),
    channel: moved ? vec3(0) : varying(channel.xyz),
    light: moved ? vec4(0, 0, 0, 1) : varying(attribute('light', 'vec4')),
  };
}

/** Gusts that come and go over open water, and leave a pond alone. */
function gustOver(p: V2, time: F) {
  const front = p
    .dot(vec2(0.13, 0.05))
    .add(p.y.mul(0.09).sin().mul(2))
    .add(time.mul(0.11))
    .sin()
    .add(p.dot(vec2(-0.06, 0.17)).add(p.x.mul(0.07).sin().mul(2)).sin().mul(0.8));
  return smoothstep(-0.5, 1.3, front);
}

/** The ripples on the water at a pixel, painted in squares, and the foam they make. */
function rippling(r: Recipe, time: F, { shallows, channel }: Laid) {
  const at = positionWorld;
  const open = r.clear || r.far;
  /** 1 near by, 0 where the squares are smaller than pixels. */
  const fine = smoothstep(0.055, 0.3, fwidth(at.xz).length()).oneMinus();
  const p = pixel(at.xz);
  const river = channel.z;
  // Turquoise goes on out over the sand banks of the sea, where a pond is as blue as it gets.
  const depth = shallows.oneMinus().mul(0.7).max(0);
  const edge = smoothstep(0, 0.92, shallows);
  const shore = bands(r.clear ? edge.max(depth.mul(-0.34).exp().mul(0.8)) : edge, 5);
  const stream = pixel(channel.xy).sub(vec2(time.mul(1.65), 0));
  // On the sea the crests bend this way and that, and come in gusts (shading/water.ts `water`).
  const roam = p.yx
    .mul(vec2(0.171, 0.137))
    .add(vec2(0.4, 2.1))
    .sin()
    .mul(2.3)
    .add(p.yx.mul(vec2(-0.43, 0.39)).add(p.mul(0.11)).sin().mul(0.9));
  const gust = open ? gustOver(p, time) : float(1);
  const q = open ? p.add(roam) : p;
  const wind = q.sub(vec2(0.78, 0.19).mul(time));
  const uv = mix(wind, stream, river);
  const bend = uv.dot(vec2(1.7, 3.8)).add(time.mul(0.8)).sin().toVar();
  const wave = uv
    .dot(vec2(5.8, 1.3))
    .add(bend)
    .sin()
    .add(uv.dot(vec2(8.6, -4.3)).sub(bend.mul(1.6)).sin().mul(0.63))
    .toVar();
  const lane = stream.y.mul(7.3).add(stream.x.mul(1.5).add(time.mul(0.85)).sin());
  const streak = lane.sin().add(stream.x.mul(3.7).add(lane.mul(0.7)).add(bend.mul(0.4)).sin());
  const foam = select(
    river.greaterThan(0),
    river.mul(smoothstep(1.42, 1.89, streak.add(wave.mul(0.24)))).mul(shore.mul(0.38).add(0.49)),
    // A few bright, broken crests on the open lake.
    smoothstep(1.65, 1.94, wave.add(wind.dot(vec2(-1.4, 5.7)).sin().mul(0.45)))
      .mul(0.48)
      .mul(gust),
  ).toVar();
  return { at, fine, p, q, depth, shore, gust, bend, wave, foam };
}
type Rippling = ReturnType<typeof rippling>;

/** Rings: a broken leading edge and a fainter trailing wave, clipped by the water mesh. */
function addRings({ rings, ringCount }: Rippled, { p, wave, foam }: Rippling) {
  Loop(MAX_RINGS, ({ i }) => {
    If(int(i).greaterThanEqual(ringCount), () => {
      Break();
    });
    const ring = rings.element(i) as unknown as V4;
    const radius = ring.z.mul(ring.w.mul(1.13).add(0.75)).add(0.13);
    const delta = p.sub(ring.xy);
    If(delta.dot(delta).lessThanEqual(radius.add(0.35).mul(radius.add(0.35))), () => {
      const d = delta.length().sub(radius).add(wave.mul(0.035));
      const fade = ring.w.mul(smoothstep(0.08, LIFETIME, ring.z).oneMinus());
      const edge = smoothstep(0.04, 0.16, d.abs()).oneMinus();
      const wake = smoothstep(0.02, 0.12, d.add(0.36).abs()).oneMinus();
      foam.addAssign(fade.mul(edge.add(wake.mul(0.54))).mul(wave.mul(0.27).add(0.9)));
    });
  });
}

/** Which way the water faces: flat-lit triangles on the swell, with smaller facets for wind ripples. */
function facing({ at, fine, wave, bend }: Rippling) {
  const flat = normalize(dFdx(at).cross(dFdy(at))).toVar();
  If(flat.y.lessThan(0), () => {
    flat.assign(flat.negate());
  });
  return normalize(flat.add(vec3(wave, 0, bend).mul(fine.mul(0.073)))).toVar();
}

/** Lays the mirror over `out`, shaken by the ripples, and the foam over that. `mirrors` is how much of it shows. */
function addMirror(
  out: Colour,
  { mirror, drawn }: ReturnType<typeof mirrorIn>,
  s: Rippling & { up: V3; g2: F },
  mirrors: F | undefined,
) {
  const { at, up, wave, shore, fine } = s;
  const mp = reference('projection', 'mat4', mirror);
  If((nodeObject(drawn) as unknown as F).greaterThan(0.5), () => {
    const projected = mp.mul(vec4(at, 1));
    const ndc = projected.xy.div(projected.w);
    const ripple = cameraViewMatrix.mul(vec4(up.x, 0, up.z, 0)).xy;
    const shift = vec2(ripple.x, wave.mul(0.1).add(ripple.y))
      .mul(vec2(0.027, 0.058))
      .mul(shore.oneMinus())
      .mul(fine.mul(0.7).add(0.3));
    // Render targets are read top down.
    const screen = ndc.mul(0.5).add(0.5).add(shift);
    const reflected = texture(mirror.target.texture, clamp(vec2(screen.x, screen.y.oneMinus()), 0.001, 0.999)).rgb;
    const shown = mirrorWater(out, reflected, s.g2, shore);
    out.assign(mirrors ? mix(out, shown, mirrors) : shown);
    out.addAssign(vec3(0.35, 0.46, 0.5).mul(s.foam));
  });
}

/**
 * Bright, six-sided pools of light on the bed. Two staggered grids make them, and a few of their edges catch the sun.
 */
function caustics({ p, q, bend }: Rippling, band: F, time: F) {
  const tile = q.mul(vec2(0.72, 0.59)).add(
    p.yx
      .mul(2.1)
      .add(time.mul(vec2(0.8, -0.64)))
      .sin()
      .mul(0.17),
  );
  const span = vec2(1, 1.73205);
  const a = fmod(tile, span).sub(span.mul(0.5));
  const b = fmod(tile.add(span.mul(0.5)), span).sub(span.mul(0.5));
  const cell = select(a.dot(a).lessThan(b.dot(b)), a, b).abs();
  const lip = cell.x.max(cell.dot(vec2(0.5, 0.866025)));
  return smoothstep(0.37, 0.49, lip).mul(smoothstep(-0.45, 0.85, band.add(bend.mul(0.24))));
}

/** A soft pool directly under each airborne fish, broader and lighter towards the top of the arc. */
function addFish(out: Colour, { fishes }: Rippled, at: V3) {
  Loop(MAX_FISH, ({ i }) => {
    const fish = fishes.element(i) as unknown as V4;
    If(fish.z.equal(0), () => {
      Break();
    });
    const offset = at.xz.sub(fish.xy).add(u.sun.xz.mul(fish.w.mul(0.18)));
    const radius = vec2(0.45, 0.19).add(fish.w.mul(0.15)).mul(fish.z.abs());
    const local = select(fish.z.lessThan(0), offset.yx, offset).div(radius);
    const shade = smoothstep(0, 1, local.dot(local)).oneMinus().mul(fish.w.mul(-0.18).add(0.42));
    out.mulAssign(vec3(1).sub(vec3(1, 0.85, 0.68).mul(shade)));
  });
}

/**
 * How solid the sea is: clear at the edge, and its own colour within a few metres down or out across it, for Ultra has
 * no light in the water to draw its bed by.
 */
function solidity(out: V3, diffuse: V3, { depth, foam }: Rippling, eye: V3, g2: F) {
  const level = eye.y.max(0);
  const run = depth.div(level.mul(level).oneMinus().mul(-0.5625).add(1).sqrt());
  const seen = run.mul(-0.62).exp().mul(0.9).mul(g2.mul(1.25).min(1).oneMinus());
  return seen.oneMinus().max(clamp(foam.mul(1.2).add(out.sub(diffuse.mul(1.5)).dot(vec3(0.5))), 0, 1));
}

/** Water in play: the swell, ripples, rings, foam, mirror and sunlight (water.ts WATER_LIGHT and WATER_FINISH). */
function fullWater(r: Recipe, material: Material, ctx: Ctx) {
  const m = base();
  const { place } = ctx;
  const time = reference('value', 'float', r.time);
  const sky = reference('sky', 'color', r) as unknown as V3;
  const ripples = ripplesOf(r.ripples);
  const night = !!place?.night;
  const moon = moonlit(ctx);
  const moved = r.moved?.(place);
  const laid = lay(m, r, time, moved);
  const mirror =
    r.reflection && place
      ? mirrorIn(place, material, { reflection: r.reflection, moved: !!r.moved, y: r.y ?? 0 })
      : undefined;
  m.outputNode = Fn(() => {
    const s = rippling(r, time, laid);
    const { at, fine, p, shore, wave, foam } = s;
    addRings(ripples, s);
    const up = facing(s);
    const eye = normalize(cameraPosition.sub(at));
    const g1 = clamp(eye.dot(up), 0, 1).oneMinus();
    const g2 = g1.mul(g1);
    const grazing = g2.mul(g2);
    const band = p.dot(vec2(0.29, -0.17)).sub(time.mul(0.4)).add(p.y.mul(0.48).sin()).sin();
    const tone = bands(band.mul(0.08).add(0.92).add(wave.mul(0.065).mul(fine)), 10);
    const diffuse = mix(
      lagoon(shore, tone, grazing, sky),
      vec3(0.78, 0.96, 1),
      bands(clamp(foam, 0, 1), 5).mul(fine),
    ).toVar();
    foam.mulAssign(fine);
    const { mirrors, hides } = moved?.cover(diffuse, foam, up, at) ?? {};
    // One cloud's shadow is hardly there on the open sea, but a sky full of them is another matter.
    const clouds = r.clear || r.far ? mix(float(0.25), float(1), smoothstep(0, 0.2, u.weather.x)) : undefined;
    const shade = shadeLit(ctx.lights, diffuse, up, laid.light, null, clouds);
    const directDiffuse = diffuse.mul(shade.direct);
    const body = diffuse.mul(shade.indirect).add(directDiffuse);
    const out = body.toVar();
    if (mirror) addMirror(out, mirror, { ...s, up, g2 }, mirrors);
    // The open sea reflects just the sky. Fade to that before the edge so reflections of islands
    // don't end in a straight line across the water.
    const skyMirror = () => mirrorWater(body, behind(reflect(eye.negate(), up), sky, night, moon), g2, shore);
    if (r.far) {
      const mirrored = skyMirror();
      out.assign(hides ? mix(mirrored, out, hides) : mirrored);
    } else if (r.clear && place) {
      const margin = vec2(place.w.w / 2, place.w.d / 2).sub(at.xz.abs());
      const gap = margin.x.min(margin.y);
      If(gap.lessThan(18), () => {
        const fade = smoothstep(0, 18, gap);
        out.assign(mix(skyMirror(), out, hides ? fade.max(hides) : fade));
      });
    }
    // Light on the water after the mirror. The direct term already knows about roofs, bridges and passing clouds.
    If(isDay().and(directDiffuse.g.greaterThan(0.001)), () => {
      const sunlit = directDiffuse.g.div(diffuse.g.max(0.04)).min(1);
      const glint = smoothstep(0.977, 0.999, reflect(eye.negate(), up).dot(u.sun));
      const crest = smoothstep(0.65, 1.48, wave).mul(fine);
      out.addAssign(vec3(1, 0.96, 0.78).mul(sunlit.mul(glint).mul(crest.mul(1.28).add(0.12))));
      If(fine.greaterThan(0).and(band.greaterThan(-0.69)), () => {
        const caustic = caustics(s, band, time);
        out.addAssign(
          vec3(0.38, 0.96, 1).mul(sunlit.mul(fine).mul(caustic).mul(shore.mul(0.24).add(0.15)).mul(s.gust)),
        );
      });
    });
    addFish(out, ripples, at);
    const hazy = litFog(out, shade.world);
    if (r.far) return vec4(intoSky(hazy, shade.world, sky, night, moon), 1);
    if (!r.clear) return vec4(hazy, 1);
    const solid = solidity(out, diffuse, s, eye, g2);
    return vec4(hazy, hides ? solid.max(hides) : solid);
  })();
  return m;
}

const moonlit = ({ place }: Ctx) => !!(place?.night || place?.w.heavens?.moon);

export const makers: Record<string, Maker> = {
  water: (material, r, ctx) => {
    const recipe = r as unknown as Recipe;
    return recipe.fast ? fastWater(recipe, ctx.place?.night ?? false, moonlit(ctx)) : fullWater(recipe, material, ctx);
  },
};
