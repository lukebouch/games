// Shader functions Ultra's materials share, written in three's shading language (TSL).
// Each follows the GLSL the old WebGL Ultra used (before ultra/ replaced it), or that the WebGL presets still use:
// shading/, weather.ts, exposure.ts.
import { float, mix, smoothstep, texture3D, vec2, vec3, vec4 } from 'three/tsl';
import { ReferenceAttributeNode, type Data3DTexture, type Node } from 'three/webgpu';
import { u } from './uniforms.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Compress the bright end of linear light, keeping the hue of painted surfaces (exposure.ts). */
export function highlights(c: V3) {
  const peak = c.r.max(c.g).max(c.b);
  const over = peak.sub(0.62).max(0);
  const white = over.div(over.div(0.38).add(1)).add(0.62);
  const paint = c.mul(white.div(peak.max(0.001)).min(1));
  return mix(paint, vec3(white), smoothstep(0.15, 2.6, over).mul(0.24));
}

/** Where the clouds start, in metres. */
export const CLOUD_BASE = 96;
export const weatherUV = (p: V2) => p.sub(vec2(2.3, 0.82).mul(u.drift)).div(680);
/** Projected to the bulk of the cloud layer, with a soft penumbra (weather.ts `cloudCover`). */
export function cloudCover(p: V3, light: V3) {
  const uv = weatherUV(p.xz.add(light.xz.mul(float(CLOUD_BASE + 10).sub(p.y)).div(light.y.max(0.1))));
  return smoothstep(0.455, 0.655, u.weatherMap.sample(uv).level(float(0)).r.add(u.weather.x));
}
/** A large softbox overhead. Direct light comes and goes, bounced light stays. */
export const cloudLight = (p: V3, light: V3) => cloudCover(p, light).mul(-0.52).add(1);

/** Fog that lies low, over what is seen of `at` from `eye` (heavens.ts BANK). */
export function lowFog(col: V3, eye: V3, at: V3) {
  const { x: lies, y: thick, z: soft } = u.bank;
  const way = at.sub(eye).toVar();
  const far = way.length().max(0.001);
  const to = eye.add(way.mul(float(1400).div(far).min(1))).toVar();
  const z = far.min(1400);
  const tall = lies.add(soft.mul(1.5));
  const over = (y: F) => soft.mul(lies.sub(y).div(soft).clamp(-30, 30).exp().add(1).log());
  const above = eye.y.greaterThan(tall);
  const into = above.and(to.y.lessThan(tall)).select(eye.y.sub(tall).div(eye.y.sub(to.y)), float(0));
  const top = mix(eye.xz, to.xz, above.select(into, float(26).div(to.xz.sub(eye.xz).length().max(1)).min(1)));
  const flow = top.sub(vec2(1.6, 0.7).mul(u.drift)).div(520);
  const cloud = (p: V2) => u.weatherMap.sample(p).level(float(0)).r;
  const roll = cloud(flow)
    .mul(0.7)
    .add(cloud(flow.mul(3.1).add(0.37)).mul(0.3))
    .toVar();
  const drop = eye.y.sub(to.y);
  const level = eye.y.sub(lies).div(soft).clamp(-30, 30).exp().add(1).reciprocal();
  const mean = drop
    .abs()
    .lessThan(0.02)
    .select(level, over(to.y).sub(over(eye.y)).div(drop))
    .max(0);
  const hidden = thick
    .negate()
    .mul(smoothstep(0.3, 0.7, roll).mul(1.3).add(0.35))
    .mul(mean)
    .mul(z)
    .exp()
    .oneMinus();
  const high = smoothstep(0, 40, eye.y.sub(tall));
  return mix(col, u.air.mul(mix(float(1), roll.mul(0.3).add(0.86), high)), hidden);
}

/**
 * A slow gust front bends neighbouring plants together. The shorter waves flutter at different rates on different
 * branches.
 */
export function gustAt(p: V3, t: F) {
  const along = p.xz.dot(vec2(0.19, 0.068));
  const front = smoothstep(-0.4, 0.9, along.sub(t.mul(1.45)).add(p.z.mul(0.22).sub(t).sin().mul(0.65)).sin());
  return front
    .mul(along.mul(4).add(p.y.mul(2.3)).sub(t.mul(5)).sin().mul(0.23).add(1))
    .add(p.x.mul(2.1).add(p.z).sub(t.mul(3)).sin().mul(0.12));
}
/** Crowns sway in the breeze. The trunk and every hard surface (`stiff` 1) stay put. */
export function inWind(p: V3, stiff: F) {
  const t = u.drift;
  const wave = p.xz.dot(vec2(0.23, 0.11)).sub(t.mul(1.8));
  const gust = wave
    .sin()
    .add(wave.mul(1.65).add(p.y.mul(0.8)).sub(t).sin().mul(0.36))
    .mul(0.65)
    .add(gustAt(p, t).mul(1.65));
  const give = stiff.oneMinus().mul(t.min(1).max(0)).mul(u.breeze).mul(stiff.lessThan(0.999).select(1, 0));
  return vec3(p.x, p.y, p.z).add(vec3(0.115, 0, 0.047).mul(gust.mul(give)));
}

/** A number from 0 to 1 for each whole-numbered spot. */
export function hashCell(p: V2) {
  const a = vec3(p.x, p.y, p.x)
    .mul(vec3(0.1031, 0.103, 0.0973))
    .fract()
    .toVar();
  a.addAssign(a.dot(a.yzx.add(33.33)));
  return a.x.add(a.y).mul(a.z).fract();
}

/** Where lamps shine (lamplight.ts): the summed direction of their light, and how much reaches here. */
export type LampGrid = { grid: Data3DTexture; origin: Node<'vec3'>; scale: Node<'vec3'> };
export function lampsAt(lamps: LampGrid, p: V3) {
  const coord = p.sub(lamps.origin).mul(lamps.scale);
  const outside = coord.sub(0.5).abs().greaterThan(vec3(0.5)).any();
  return outside.select(vec4(128 / 255, 128 / 255, 128 / 255, 0), texture3D(lamps.grid, coord).level(float(0)));
}

/** Where an instance stands, and its colour, for what works on its own mesh before three places it. */
export const instanceMatrix = () => new ReferenceAttributeNode('instanceMatrix', 'mat4') as unknown as Node<'mat4'>;
export const instanceColour = () => new ReferenceAttributeNode('instanceColor', 'vec3') as unknown as V3;
