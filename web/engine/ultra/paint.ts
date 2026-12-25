// Ultra's paint on the field: wet and glossy at first, drying from the rim in, and the wet patches water leaves
// (paintwork.ts).
import {
  attribute,
  cameraPosition,
  cross,
  dFdx,
  dFdy,
  diffuseColor,
  Discard,
  exp,
  float,
  Fn,
  fwidth,
  If,
  mix,
  normalWorld,
  PI,
  positionWorld,
  reference,
  reflect,
  select,
  smoothstep,
  step,
  uint,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type MeshLambertMaterial, type Node } from 'three/webgpu';
import { DRY, WET_FOR, type Paintwork } from '../paintwork.ts';
import { PX } from '../splat.ts';
import { cloudCover } from './common.ts';
import type { Ctx } from './context.ts';
import { litFog, shadeLit } from './field.ts';
import { skyLight, type Lights } from './light.ts';
import { fleckAt, shapeAt } from './splash.ts';
import { litOptions } from './twins.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** What the vertices hand on: the spot within the splash, and what splash it is. */
type Splash = {
  at: V2;
  /** Half the width of a fleck, or 0 for a whole splash. */
  fleck: F;
  /** Seed, age in seconds, and the length of its two drips. */
  shape: V4;
  light: V4;
};

/** The paint at a pixel. */
type Wet = Splash & {
  age: F;
  /** Distance to its edge, negative inside, and to its shine. */
  found: V2;
  thickness: F;
  /** 1 fresh, 0 dry. */
  gloss: F;
  liquid: Node<'bool'>;
  /** The way it faces, bumps and all. */
  n: V3;
};

/** Distance to the edge of a fleck or a splash at `p`, and to its shine. */
function paintAt({ fleck, shape }: Splash, p: V2, age: F) {
  const r = vec2(0).toVar();
  If(fleck.greaterThan(0), () => {
    r.assign(fleckAt(p, fleck, age));
  }).Else(() => {
    r.assign(shapeAt(p, uint(shape.x.add(0.5)), age, shape.zw));
  });
  return r;
}

/** Which way wet paint faces: a thick bead at the perimeter, a flatter pool inside, and ripples from the impact. */
function wetNormal(s: Splash, age: F, gloss: F, n0: V3) {
  const { at } = s;
  const depth = paintAt(s, at, age).x.negate().toVar();
  const height = smoothstep(-0.018, 0.035, depth)
    .mul(0.014)
    .add(smoothstep(0, 0.16, depth).mul(0.009))
    .toVar();
  // A damped ripple runs out from impact, leaving small ridges in the pool.
  const r = at.length();
  const ripple = r
    .mul(85)
    .sub(age.mul(32))
    .sin()
    .mul(exp(age.mul(-4).sub(r.sub(age.mul(0.65)).abs().mul(14))));
  const ridges = at.x.mul(43).add(at.y.mul(29).sin()).sin().mul(at.y.mul(62).add(s.shape.x).sin());
  const fine = smoothstep(0.01, 0.04, fwidth(at).length()).oneMinus();
  height.addAssign(fine.mul(smoothstep(0, 0.04, depth)).mul(ripple.mul(0.006).add(ridges.mul(0.0013))));
  const dx = dFdx(positionWorld);
  const dy = dFdy(positionWorld);
  const a = cross(dy, n0);
  const b = cross(n0, dx);
  // The ratio holds whichever way the screen's y runs, so keep the sign of the denominator.
  const den = dx.dot(a);
  const slope = a
    .mul(dFdx(height))
    .add(b.mul(dFdy(height)))
    .div(select(den.lessThan(0), den.min(-1e-10), den.max(1e-10)));
  return n0.sub(slope.mul(gloss)).normalize();
}

/** Within a splash, but at its very edge. Flecks are too small for an edge. */
const atRim = ({ fleck, found }: Wet) => fleck.equal(0).and(found.x.greaterThan(-PX * 0.75));

/**
 * What water leaves. Lit as if it were white, to know how much light there is to shine. It darkens what is under it,
 * and reflects the sky while it is fresh. `left` is how much of it hasn't dried up.
 */
function wetPatch(l: Lights, p: Wet, left: F) {
  const { found, gloss, n } = p;
  const s = shadeLit(l, vec3(1), n, p.light, null);
  const full = s.indirect.add(s.direct);
  const day = u.day.greaterThan(0.5);
  const here = full.clamp(vec3(0.02), vec3(1.1)).toVar();
  const dark = left.mul(0.42).toVar();
  const eye = cameraPosition.sub(positionWorld).normalize();
  const ray = reflect(eye.negate(), n).toVar();
  const rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
  const edge = select(atRim(p), float(0.2), float(0));
  const glint = ray
    .dot(u.sun)
    .max(0)
    .pow(90)
    .mul(select(day, float(0.8), float(0.3)));
  const bright = edge
    .add(rim.mul(0.7))
    .add(0.06)
    .add(glint)
    .max(select(found.y.lessThan(0), float(0.75), float(0)))
    .mul(gloss)
    .min(0.85)
    .toVar();
  const a = dark.add(bright).sub(dark.mul(bright)).toVar();
  const col = here
    .mul(
      vec3(0.02, 0.1, 0.2)
        .mul(dark)
        .mul(bright.oneMinus())
        .add(select(found.y.lessThan(0), vec3(0.86, 0.97, 1), vec3(0.45, 0.82, 1)).mul(bright)),
    )
    .div(a.max(0.001));
  return vec4(litFog(col, s.world), a);
}

/** The colour of the paint, with its dark rim, paler where rain has washed it. */
function washedColour(p: Wet, wash: F, n0: V3) {
  const diff = diffuseColor.rgb.toVar();
  // Ultra always draws the paint wet (`wet` in paintwork.ts), so the shine is left to the reflection.
  If(atRim(p), () => {
    diff.mulAssign(0.64);
  });
  If(wash.greaterThan(0), () => {
    const streak = select(
      n0.y.abs().greaterThan(0.5),
      float(0.7),
      step(0.55, p.at.x.div(PX).floor().mul(12.9898).add(p.shape.x.mod(97)).sin().mul(43758.5453).fract())
        .mul(0.75)
        .add(0.25),
    );
    diff.assign(
      mix(
        diff,
        vec3(0.8, 0.86, 0.9),
        wash
          .mul(0.55)
          .mul(streak)
          .mul(smoothstep(0.3, 0.7, p.light.a))
          .mul(smoothstep(1.5, 30, p.age)),
      ),
    );
  });
  return diff;
}

/** The paint itself, lit, with the sky, sun and lamps reflected in it while it is wet. */
function solidPaint(l: Lights, p: Wet, wash: F, n0: V3) {
  const { found, gloss, n, light } = p;
  const diff = washedColour(p, wash, n0);
  const s = shadeLit(l, diff, n, light, null);
  const day = u.day.greaterThan(0.5);
  const lambert = diff.mul(s.indirect.add(s.direct));
  const col = select(day, mix(lambert, diff, 0.85), lambert.max(diff.mul(0.1))).toVar();
  If(p.liquid, () => {
    const eye = cameraPosition.sub(positionWorld).normalize();
    const ray = reflect(eye.negate(), n).toVar();
    const rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
    const facing = ray.dot(u.sun).max(0);
    const glint = facing.pow(24).mul(0.45).add(facing.pow(220).mul(2.4));
    const sky = skyLight(ray).mul(light.a.div(PI)).toVar();
    // Actual direct light includes shadowing and flashlights. Avoid a white highlight in darkness.
    const incident = diff.mul(s.direct).div(diff.max(vec3(0.012)));
    // Reflect the same moving banks as the sky.
    If(day.and(ray.y.greaterThan(0.05)), () => {
      const overcast = cloudCover(positionWorld, ray);
      sky.addAssign(
        mix(vec3(0.06, 0.22, 0.48), vec3(0.94, 0.96, 1), overcast)
          .mul(light.a)
          .mul(smoothstep(0.05, 0.3, ray.y)),
      );
    });
    const reflection = sky.add(light.rgb.mul(u.lamps).mul(2)).mul(rim.mul(0.76).add(0.13)).toVar();
    reflection.addAssign(incident.mul(select(day, glint.mul(1.65), ray.dot(eye).max(0).pow(32).mul(0.65))));
    If(found.y.lessThan(0), () => {
      reflection.addAssign(sky.add(incident).mul(0.5));
    });
    col.mulAssign(gloss.mul(p.thickness.oneMinus().mul(0.18).add(0.12).add(rim.mul(0.22))).oneMinus());
    col.addAssign(reflection.mul(gloss));
  });
  return vec4(litFog(col, s.world), 1);
}

/** `under` is for the depth of wet patches alone (paintwork.ts). */
export function paintMaterial(m: MeshLambertMaterial, paint: Paintwork, ctx: Ctx, under = false) {
  const o = litOptions(m, { kind: 'paint' });
  const t = new MeshBasicNodeMaterial({ fog: false, vertexColors: true });
  if (o.polygonOffset) {
    t.polygonOffset = true;
    t.polygonOffsetFactor = o.polygonOffset[0];
    t.polygonOffsetUnits = o.polygonOffset[1];
  }
  const elapsed = reference('value', 'float', paint.elapsed);
  const wash = reference('value', 'float', paint.wash);
  const local = attribute('local', 'vec3');
  const shape = attribute('shape', 'vec4');
  const splash: Splash = {
    at: varying(local.xy),
    // Flat, so the seed comes through exactly.
    fleck: varying(local.z).setInterpolation('flat'),
    shape: varying(vec4(shape.x, elapsed.sub(shape.y), shape.zw)).setInterpolation('flat'),
    light: varying(attribute('light', 'vec4')),
  };
  t.outputNode = Fn(() => {
    const age = splash.shape.y.toVar();
    // The snapped outline agrees with Cover. The lip follows the continuous shape.
    const snapped = splash.at.div(PX).floor().add(0.5).mul(PX).toVar();
    const found = paintAt(splash, snapped, age);
    // Thin flecks dry first. The deep centre keeps its sheen after the rim goes matte.
    const thickness = smoothstep(0, 0.12, found.x.negate()).toVar();
    const gloss = smoothstep(thickness.mul(2).add(1), mix(float(8), float(DRY), thickness), age)
      .oneMinus()
      .toVar();
    if (paint.watery) gloss.assign(smoothstep(0.2, 4, age).oneMinus());
    const liquid = gloss.greaterThan(0);
    const n0 = normalWorld.toVar();
    const n = vec3(n0).toVar();
    // Take the slope before discarding.
    If(liquid, () => {
      n.assign(wetNormal(splash, age, gloss, n0));
    });
    Discard(found.x.greaterThanEqual(0));
    const wet: Wet = { ...splash, age, found, thickness, gloss, liquid, n };
    if (!paint.watery) return solidPaint(ctx.lights, wet, wash, n0);
    const left = smoothstep(mix(float(8), float(13), thickness), WET_FOR, age)
      .oneMinus()
      .toVar();
    Discard(left.lessThanEqual(0));
    if (under) return vec4(0, 0, 0, 1);
    return wetPatch(ctx.lights, wet, left);
  })();
  return t;
}
