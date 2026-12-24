// Ultra's props: paint on the field, the gun in your hands, the neighbours' varnished vehicles, ball streaks,
// the soft footprint under players and the night's stars. Each follows the GLSL of the WebGL material it stands in for.
import {
  attribute, cameraPosition, cross, dFdx, dFdy, diffuseColor, Discard, exp, float, Fn, fwidth, If, materialOpacity, mix, modelWorldMatrix,
  normalGeometry, normalWorld, PI, positionGeometry, positionLocal, positionView, positionWorld, reference, reflect, select, smoothstep, step, uint,
  varying, vec2, vec3, vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, PointsNodeMaterial, ReferenceAttributeNode, type MeshLambertMaterial, type Node } from 'three/webgpu';
import { rgb } from '../../../kit/three/color.ts';
import { C } from '../look.ts';
import { IRON, STEEL, WOODS } from '../guns.ts';
import { DRY, WET_FOR, type Paintwork } from '../paintwork.ts';
import { PX } from '../splat.ts';
import { cloudCover, inWind } from './common.ts';
import type { Maker } from './context.ts';
import { litFog, litMaterial, shadeLit } from './field.ts';
import { lit, skyLight } from './light.ts';
import { litOptions } from './twins.ts';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type U = Node<'uint'>;

// ---- The splash's shape (splat.ts SHAPE) ----

/** The same number from the same seed and index here and in `roll` (splat.ts). */
const roll = Fn(([seed, i]: [U, U]) => {
  const h = seed.mul(uint(0x9e3779b1)).add(i.mul(uint(0x85ebca77))).toVar();
  h.assign(h.bitXor(h.shiftRight(uint(15))).mul(uint(0x2c1b3c6d)));
  h.assign(h.bitXor(h.shiftRight(uint(12))).mul(uint(0x297a2d39)));
  h.assign(h.bitXor(h.shiftRight(uint(15))));
  return float(h).div(4294967296);
}).setLayout({ name: 'paintRoll', type: 'float', inputs: [{ name: 'seed', type: 'uint' }, { name: 'i', type: 'uint' }] }) as unknown as (seed: U, i: U) => F;
const rollAt = (seed: U, i: number) => roll(seed, uint(i));

const smin = (a: F, b: F, k: number) => {
  const h = float(k).sub(a.sub(b).abs()).max(0).div(k);
  return a.min(b).sub(h.mul(h).mul(k * .25));
};
const box = (p: V2) => p.x.abs().max(p.y.abs());
const capsule = (p: V2, a: V2, b: V2, r: F) => {
  const pa = p.sub(a), ba = b.sub(a);
  const h = pa.dot(ba).div(ba.dot(ba).max(1e-6)).clamp(0, 1);
  return box(pa.sub(ba.mul(h))).sub(r);
};
/** A spring: 0 at first, up past 1, then settling on 1. */
const pop = (t: F, a: number, b: number) => select(t.lessThanEqual(0), float(0), select(t.greaterThan(2), float(1), exp(t.mul(-a)).mul(t.mul(b).cos()).oneMinus()));
const TAU = Math.PI * 2;
const BLEND = .04;

/** Distance to the edge, negative inside, and how far into the shine. */
const shapeAt = Fn(([p, seed, age, drips]: [V2, U, F, V2]) => {
  const R = rollAt(seed, 0).mul(.07).add(.16).toVar();
  const sc = pop(age, 23, 45).toVar();
  const reach = R.mul(3.15).mul(sc.max(1));
  const outside = p.x.abs().greaterThan(reach).or(p.y.greaterThan(reach)).or(p.y.lessThan(reach.add(drips.x.max(drips.y).mul(1.25)).negate()));
  const ang = rollAt(seed, 1).mul(TAU).toVar();
  const n = rollAt(seed, 2).mul(3).floor().add(3).toVar();
  const d = float(1e3).toVar();
  const shine = float(1e3).toVar();
  If(sc.greaterThan(0), () => {
    const q = p.div(sc).toVar();
    const o = ang.add(float(Math.PI).div(n));
    const off = vec2(o.cos(), o.sin()).mul(R.mul(.3));
    const b = smin(box(q).sub(R), box(q.sub(off)).sub(R.mul(.82)), BLEND).toVar();
    for (let k = 0; k < 5; k++) If(n.greaterThan(k), () => {
      const a = ang.add(float(TAU).mul(rollAt(seed, 3 + k).sub(.5).mul(.3).add(k)).div(n));
      const len = R.mul(rollAt(seed, 8 + k).mul(.6).add(1.2)), tip = R.mul(rollAt(seed, 13 + k).mul(.12).add(.24));
      const e = vec2(a.cos(), a.sin()).mul(len).toVar();
      b.assign(smin(b, capsule(q, vec2(0), e, tip.mul(.62)).min(box(q.sub(e)).sub(tip)), BLEND));
    });
    d.assign(b.mul(sc));
    // A jelly-bean shine along the upper left of the body, and a dot beside it.
    const s0 = q.sub(vec2(-.4, .36).mul(R));
    const c = .7071;
    const s1 = vec2(s0.x.mul(c).add(s0.y.mul(c)), s0.y.mul(c).sub(s0.x.mul(c)));
    const bean = s1.div(vec2(.34, .16)).length().sub(R).mul(.16);
    shine.assign(bean.min(q.sub(vec2(-.02, .66).mul(R)).length().sub(R.mul(.1))).mul(sc));
  });
  const m = rollAt(seed, 20).mul(3).floor().add(3).toVar();
  for (let j = 0; j < 5; j++) If(m.greaterThan(j), () => {
    const s = pop(age.sub(.008 + .01 * j), 26, 50).toVar();
    If(s.greaterThan(0), () => {
      const a = ang.add(float(TAU).mul(float(j).mod(n).add(.5).add(rollAt(seed, 21 + j).sub(.5).mul(.35))).div(n));
      const dist = R.mul(rollAt(seed, 26 + j).mul(.6).add(1.75).add(select(n.lessThanEqual(j), float(.55), float(0))));
      d.assign(d.min(box(p.sub(vec2(a.cos(), a.sin()).mul(dist))).sub(R.mul(rollAt(seed, 31 + j).mul(.12).add(.14)).mul(s))));
    });
  });
  const g = pop(age.sub(.1), 8, 16).min(1.22).toVar();
  for (let k = 0; k < 2; k++) {
    const len = (k ? drips.y : drips.x).mul(g).toVar();
    If(len.greaterThan(0), () => {
      const stem = R.mul(rollAt(seed, 42 + k).mul(.08).add(.17));
      const x = R.mul(rollAt(seed, 40 + k).mul(.45).add(.1)).mul(k ? 1 : -1), top = R.mul(-.5);
      const end = vec2(x, top.sub(len)).toVar();
      d.assign(smin(d, smin(capsule(p, vec2(x, top), end, stem), box(p.sub(end)).sub(stem.mul(1.5)), BLEND), BLEND));
    });
  }
  return select(outside, vec2(1), vec2(d, shine));
}).setLayout({
  name: 'paintShapeAt', type: 'vec2',
  inputs: [{ name: 'p', type: 'vec2' }, { name: 'seed', type: 'uint' }, { name: 'age', type: 'float' }, { name: 'drips', type: 'vec2' }],
}) as unknown as (p: V2, seed: U, age: F, drips: V2) => V2;

/** A single square fleck of the given half-width, never less than the two by two pixels about its middle. */
const fleckAt = Fn(([p, r0, age]: [V2, F, F]) => {
  const sc = pop(age, 26, 50).toVar();
  const r = r0.max(.047);
  const at = vec2(box(p).sub(r.mul(sc)), p.sub(vec2(-.32, .32).mul(r).mul(sc)).length().sub(r.mul(.22).mul(sc)));
  return select(sc.lessThanEqual(0), vec2(1e3), at);
}).setLayout({
  name: 'paintFleckAt', type: 'vec2', inputs: [{ name: 'p', type: 'vec2' }, { name: 'r', type: 'float' }, { name: 'age', type: 'float' }],
}) as unknown as (p: V2, r: F, age: F) => V2;

// ---- Paint (paintwork.ts) ----

/** `under` is for the depth of wet patches alone (paintwork.ts). */
function paintMaterial(m: MeshLambertMaterial, paint: Paintwork, ctx: Parameters<Maker>[2], under = false) {
  const l = ctx.lights, o = litOptions(m, { kind: 'paint' });
  const t = new MeshBasicNodeMaterial({ fog: false, vertexColors: true });
  if (o.polygonOffset) { t.polygonOffset = true; t.polygonOffsetFactor = o.polygonOffset[0]; t.polygonOffsetUnits = o.polygonOffset[1]; }
  const elapsed = reference('value', 'float', paint.elapsed), wash = reference('value', 'float', paint.wash);
  const local = attribute('local', 'vec3'), shape = attribute('shape', 'vec4');
  const vAt = varying(local.xy);
  // Flat, so the seed comes through exactly.
  const vFleck = varying(local.z).setInterpolation('flat');
  const vShape = varying(vec4(shape.x, elapsed.sub(shape.y), shape.zw)).setInterpolation('flat');
  const light = varying(attribute('light', 'vec4'));
  t.outputNode = Fn(() => {
    const paintAt = (p: V2, age: F) => {
      const r = vec2(0).toVar();
      If(vFleck.greaterThan(0), () => { r.assign(fleckAt(p, vFleck, age)); })
        .Else(() => { r.assign(shapeAt(p, uint(vShape.x.add(.5)), age, vShape.zw)); });
      return r;
    };
    const age = vShape.y.toVar();
    // The snapped outline agrees with Cover. The lip follows the continuous shape.
    const at = vAt.div(PX).floor().add(.5).mul(PX).toVar();
    const found = paintAt(at, age);
    // Thin flecks dry first. The deep centre keeps its sheen after the rim goes matte.
    const thickness = smoothstep(0, .12, found.x.negate()).toVar();
    const gloss = smoothstep(thickness.mul(2).add(1), mix(float(8), float(DRY), thickness), age).oneMinus().toVar();
    if (paint.watery) gloss.assign(smoothstep(.2, 4, age).oneMinus());
    const liquid = gloss.greaterThan(0);
    const n0 = normalWorld.toVar();
    const n = vec3(n0).toVar();
    If(liquid, () => {
      // A thick bead at the perimeter, a flatter pool inside. Take the slope before discarding.
      const depth = paintAt(vAt, age).x.negate().toVar();
      const height = smoothstep(-.018, .035, depth).mul(.014).add(smoothstep(0, .16, depth).mul(.009)).toVar();
      // A damped ripple runs out from impact, leaving small ridges in the pool.
      const r = vAt.length();
      const ripple = r.mul(85).sub(age.mul(32)).sin().mul(exp(age.mul(-4).sub(r.sub(age.mul(.65)).abs().mul(14))));
      const ridges = vAt.x.mul(43).add(vAt.y.mul(29).sin()).sin().mul(vAt.y.mul(62).add(vShape.x).sin());
      const fine = smoothstep(.01, .04, fwidth(vAt).length()).oneMinus();
      height.addAssign(fine.mul(smoothstep(0, .04, depth)).mul(ripple.mul(.006).add(ridges.mul(.0013))));
      const dx = dFdx(positionWorld), dy = dFdy(positionWorld);
      const a = cross(dy, n0), b = cross(n0, dx);
      // The ratio holds whichever way the screen's y runs, so keep the sign of the denominator.
      const den = dx.dot(a);
      const slope = a.mul(dFdx(height)).add(b.mul(dFdy(height))).div(select(den.lessThan(0), den.min(-1e-10), den.max(1e-10)));
      n.assign(n0.sub(slope.mul(gloss)).normalize());
    });
    Discard(found.x.greaterThanEqual(0));
    if (paint.watery) {
      const left = smoothstep(mix(float(8), float(13), thickness), WET_FOR, age).oneMinus().toVar();
      Discard(left.lessThanEqual(0));
      if (under) return vec4(0, 0, 0, 1);
      // Lit as if it were white, to know how much light there is to shine. It darkens what is under it, and reflects the sky while it is fresh.
      const s = shadeLit(l, vec3(1), n, light, null), full = s.indirect.add(s.direct), day = u.day.greaterThan(.5);
      const here = full.clamp(vec3(.02), vec3(1.1)).toVar(), dark = left.mul(.42).toVar();
      const eye = cameraPosition.sub(positionWorld).normalize(), ray = reflect(eye.negate(), n).toVar(), rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
      const edge = select(vFleck.equal(0).and(found.x.greaterThan(-PX * .75)), float(.2), float(0));
      const glint = ray.dot(u.sun).max(0).pow(90).mul(select(day, float(.8), float(.3)));
      const bright = edge.add(rim.mul(.7)).add(.06).add(glint).max(select(found.y.lessThan(0), float(.75), float(0))).mul(gloss).min(.85).toVar();
      const a = dark.add(bright).sub(dark.mul(bright)).toVar();
      const col = here.mul(vec3(.02, .10, .20).mul(dark).mul(bright.oneMinus()).add(select(found.y.lessThan(0), vec3(.86, .97, 1), vec3(.45, .82, 1)).mul(bright))).div(a.max(.001));
      return vec4(litFog(col, s.world), a);
    }
    const diff = diffuseColor.rgb.toVar();
    // Flecks are too small for an edge. Ultra always draws the paint wet (`wet` in paintwork.ts), so the shine is left to the reflection.
    If(vFleck.equal(0).and(found.x.greaterThan(-PX * .75)), () => { diff.mulAssign(.64); });
    If(wash.greaterThan(0), () => {
      const streak = select(n0.y.abs().greaterThan(.5), float(.7), step(.55, vAt.x.div(PX).floor().mul(12.9898).add(vShape.x.mod(97)).sin().mul(43758.5453).fract()).mul(.75).add(.25));
      diff.assign(mix(diff, vec3(.8, .86, .9), wash.mul(.55).mul(streak).mul(smoothstep(.3, .7, light.a)).mul(smoothstep(1.5, 30, age))));
    });
    const s = shadeLit(l, diff, n, light, null);
    const day = u.day.greaterThan(.5);
    const lambert = diff.mul(s.indirect.add(s.direct));
    const col = select(day, mix(lambert, diff, .85), lambert.max(diff.mul(.1))).toVar();
    If(liquid, () => {
      const eye = cameraPosition.sub(positionWorld).normalize();
      const ray = reflect(eye.negate(), n).toVar();
      const rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
      const facing = ray.dot(u.sun).max(0);
      const glint = facing.pow(24).mul(.45).add(facing.pow(220).mul(2.4));
      const sky = skyLight(ray).mul(light.a.div(PI)).toVar();
      // Actual direct light includes shadowing and flashlights. Avoid a white highlight in darkness.
      const incident = diff.mul(s.direct).div(diff.max(vec3(.012)));
      // Reflect the same moving banks as the sky.
      If(day.and(ray.y.greaterThan(.05)), () => {
        const overcast = cloudCover(positionWorld, ray);
        sky.addAssign(mix(vec3(.06, .22, .48), vec3(.94, .96, 1), overcast).mul(light.a).mul(smoothstep(.05, .3, ray.y)));
      });
      const reflection = sky.add(light.rgb.mul(u.lamps).mul(2)).mul(rim.mul(.76).add(.13)).toVar();
      reflection.addAssign(incident.mul(select(day, glint.mul(1.65), ray.dot(eye).max(0).pow(32).mul(.65))));
      If(found.y.lessThan(0), () => { reflection.addAssign(sky.add(incident).mul(.5)); });
      col.mulAssign(gloss.mul(thickness.oneMinus().mul(.18).add(.12).add(rim.mul(.22))).oneMinus());
      col.addAssign(reflection.mul(gloss));
    });
    return vec4(litFog(col, s.world), 1);
  })();
  return t;
}

// ---- The gun in your hands (gun-finish.ts) ----

const instanceMatrix = () => new ReferenceAttributeNode('instanceMatrix', 'mat4') as unknown as Node<'mat4'>;
const instanceColour = () => new ReferenceAttributeNode('instanceColor', 'vec3') as unknown as V3;
const near = (c: V3, hex: string) => c.distance(vec3(...rgb(hex))).lessThan(.001);

/** The grain of the wood (gun-finish.ts woodGrain). `kind` is 1 along a piece or 2 across its end. */
const woodGrain = (p: V2, seed: F, kind: F): F => {
  const q = p.sub(vec2(seed.mul(3.1).sin().mul(.07), seed.mul(5.3).sin().mul(.015)));
  const knot = exp(q.x.mul(q.x).mul(-900).sub(q.y.mul(q.y).mul(5000))).mul(.85).oneMinus();
  const along = q.y.mul(knot).add(p.x.mul(24).add(seed).sin().mul(.0022)).add(p.x.mul(61).add(seed.mul(2)).sin().mul(.0009)).mul(85);
  const rings = p.add(vec2(seed.sin().mul(.011), seed.mul(1.7).sin().mul(.007))).length().mul(115);
  const f = select(kind.greaterThan(1.5), rings, along).toVar(), t = f.fract();
  const line = smoothstep(.45, .85, t).mul(smoothstep(.88, 1, t).oneMinus()).mul(smoothstep(.3, .8, fwidth(f)).oneMinus());
  return float(1.05).sub(line.mul(.36)).sub(f.mul(1.9).add(seed).sin().mul(.07));
};

function gunMaterial(m: MeshLambertMaterial, ctx: Parameters<Maker>[2]) {
  const l = ctx.lights;
  const t = new MeshBasicNodeMaterial({ fog: false });
  // Work on the two axes of each face, in metres after the rig scales the unit cube.
  const box = instanceMatrix(), ic = instanceColour();
  const uAxis = select(normalGeometry.x.abs().greaterThan(.5), vec3(0, 0, 1), vec3(1, 0, 0));
  const vAxis = cross(normalGeometry, uAxis);
  const toWorld = (d: V3) => modelWorldMatrix.mul(box.mul(vec4(d, 0))).xyz;
  const mu = toWorld(uAxis), size = vec2(mu.length(), toWorld(vAxis).length());
  const faceSize = varying(size).setInterpolation('flat');
  const faceAt = varying(vec2(positionGeometry.dot(uAxis), positionGeometry.dot(vAxis)).mul(size));
  const along = varying(mu.normalize()).setInterpolation('flat');
  // The same rig draws the sleeves and hands. Keep fabric matte, polish the metal and lens, and pick out the tiny blocks of paint poured in a reload.
  const metal = near(ic, STEEL).or(near(ic, IRON));
  const polish = varying(select(metal, float(.78), select(near(ic, C.lens), float(1), select(near(ic, C.ink), float(.36),
    select(size.x.max(size.y).lessThan(.05), float(.64), float(.08)))))).setInterpolation('flat');
  // Grain runs along the longest side of each piece of wood.
  const whole = vec3(box.mul(vec4(1, 0, 0, 0)).xyz.length(), box.mul(vec4(0, 1, 0, 0)).xyz.length(), box.mul(vec4(0, 0, 1, 0)).xyz.length());
  const way = select(whole.x.greaterThan(whole.y.max(whole.z)), vec3(1, 0, 0), select(whole.y.greaterThan(whole.z), vec3(0, 1, 0), vec3(0, 0, 1)));
  const end = normalGeometry.dot(way).abs().greaterThan(.5), at = positionGeometry.mul(whole);
  const grainAt = varying(vec2(at.dot(select(end, way.yzx, way)), at.dot(select(end, way.zxy, cross(normalGeometry, way)))));
  const seed = varying(whole.dot(vec3(91, 57, 23)).add(normalGeometry.dot(vec3(1, 2, 4)))).setInterpolation('flat');
  const timber = near(ic, WOODS[0]).or(near(ic, WOODS[1]));
  const kind = varying(select(timber, select(end, float(2), float(1)), float(0))).setInterpolation('flat');
  const light = varying(attribute('light', 'vec4'));
  t.outputNode = Fn(() => {
    const colour = diffuseColor.rgb.mul(select(kind.greaterThan(.5), woodGrain(grainAt, seed, kind), float(1))).toVar();
    const margin = faceSize.mul(.5).sub(faceAt.abs());
    const slope = faceAt.sign().mul(smoothstep(vec2(0), faceSize.mul(.3).min(vec2(.0038)), margin).oneMinus());
    const n0 = normalWorld;
    const n = n0.add(along.mul(slope.x).add(cross(n0, along).mul(slope.y)).mul(.82)).normalize().toVar();
    const s = shadeLit(l, colour, n, light, null);
    const col = s.diffuse.mul(s.indirect.add(s.direct)).toVar();
    // The near camera stays at the origin: the eye is where the camera is.
    const eye = cameraPosition.sub(positionWorld).normalize();
    const ray = reflect(eye.negate(), n);
    const rim = n.dot(eye).clamp(0, 1).oneMinus().pow(4);
    const glint = ray.dot(u.sun.normalize()).max(0).pow(mix(float(14), float(110), polish));
    const sky = skyLight(ray).mul(light.a.div(PI));
    const lampsHere = light.rgb.mul(u.lamps).mul(2);
    col.addAssign(sky.add(lampsHere).mul(rim.mul(.37).add(.045)).add(lit.sun.mul(glint.mul(.24))).mul(polish));
    // The hands' scene has no fog.
    return vec4(col, diffuseColor.a);
  })();
  void m;
  return t;
}

// ---- Stars (scene.ts `stars`) ----

/** WebGPU draws points a pixel across. The bigger stars keep the light their 2 and 3 pixel sprites gave. */
function starsMaterial() {
  const t = new PointsNodeMaterial({ fog: false });
  const p = positionGeometry;
  const key = p.dot(vec3(.00251, .00473, .00811)).fract();
  const sparkle = u.drift.mul(key.add(1)).add(p.x).sin().mul(.14).add(.86);
  const warmth = key.mul(123.7).fract();
  const size = select(key.greaterThanEqual(.981), float(3.32), select(key.greaterThanEqual(.82), float(1.47), float(1)));
  const tint = varying(mix(vec3(.53, .66, 1), vec3(1, .86, .64), warmth).mul(key.pow(5).mul(.73).add(.047)).mul(sparkle).mul(size));
  t.outputNode = vec4(tint, .86);
  return t;
}

export const makers: Record<string, Maker> = {
  paint: (m, r, c) => paintMaterial(m as MeshLambertMaterial, r.paint as Paintwork, c, !!r.under),
  gun: (m, _, c) => gunMaterial(m as MeshLambertMaterial, c),
  // Broad sky reflection on painted wood, and a soft glint when it turns through sunlight.
  varnish: (m, r, c) => litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r), s => {
    const eye = cameraPosition.sub(positionWorld).normalize();
    const ray = reflect(eye.negate(), s.n);
    const edge = s.n.dot(eye).max(0).oneMinus();
    const gleam = ray.dot(u.sun.normalize()).max(0).pow(26);
    return s.diffuse.mul(s.indirect.add(s.direct))
      .add(skyLight(ray).mul(edge.mul(edge).mul(.053).add(.012)))
      .add(s.diffuse.mul(s.direct).mul(gleam.mul(.18)));
  }),
  // The ball flies along local -Z. Fade and taper a translucent box behind it.
  streak: (m, r, c) => {
    const t = litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r));
    const fade = float(.5).sub(positionGeometry.z);
    const tapered = vec3(positionGeometry.xy.mul(fade.mul(.65).add(.35)), positionGeometry.z);
    // Instancing has already moved positionLocal: taper the box itself and place it again.
    t.positionNode = instanceMatrix().mul(vec4(tapered, 1)).xyz;
    t.opacityNode = materialOpacity.mul(varying(fade));
    return t;
  },
  // Grass and flowers bend with the breeze and come up out of the ground as you come near (undergrowth.ts).
  undergrowth: (m, r, c) => {
    // Instancing has already put positionLocal in its place. Reading the matrix again would ask for more inputs than a graphics card takes.
    const t = litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r)), at = positionLocal.toVar();
    const foot = attribute('foot', 'float'), reach = reference('value', 'float', r.far as object), up = at.y.sub(foot).max(0);
    const stands = smoothstep(reach.mul(.72), reach, at.xz.sub(cameraPosition.xz).length()).oneMinus();
    t.positionNode = inWind(vec3(at.x, foot.add(up.mul(stands)), at.z), up.mul(1.6).min(1).oneMinus());
    return t;
  },
  // Feather a single instanced footprint, strongest just under the feet.
  contact: () => {
    const t = new MeshBasicNodeMaterial({ fog: false });
    const footprint = varying(positionGeometry.xz.mul(2));
    t.outputNode = Fn(() => {
      const a = diffuseColor.a.mul(smoothstep(.03, 1, footprint.dot(footprint)).oneMinus());
      return vec4(mix(diffuseColor.rgb, u.air, smoothstep(u.fogNear, u.fogFar, positionView.z.negate())), a);
    })();
    return t;
  },
  stars: () => starsMaterial(),
};
