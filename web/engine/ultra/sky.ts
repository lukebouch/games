// Ultra's sky: the same gradient, sun and moon as shading.ts `skyDome`, with volumetric clouds by day.
import {
  cameraPosition,
  float,
  Fn,
  If,
  Loop,
  Break,
  max,
  mix,
  positionLocal,
  reference,
  screenCoordinate,
  smoothstep,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { BackSide, MeshBasicNodeMaterial, type Color, type Node, type Vector3 } from 'three/webgpu';
import { weatherUV } from './common.ts';
import { u } from './uniforms.ts';
import type { Ctx } from './context.ts';

type V3 = Node<'vec3'>;
const CLOUD_BASE = 96;
const STEPS = 24;

/** The exact same sky as the dome at the far clip (shading.ts GRADIENT). */
export function gradient(dir: V3, sun: V3, horizon: V3, high: V3, night: boolean) {
  const up = dir.y.max(0);
  const sky = mix(horizon, high, smoothstep(0, 0.52, up))
    .mul(smoothstep(0.27, 1, up).mul(-0.34).add(1))
    .toVar();
  if (!night) {
    // Warm scattered light gathers close to the sun. Keep a cooler opposite horizon.
    const d = dir.dot(sun).oneMinus().max(0);
    const arc = smoothstep(0, 0.89, d);
    const band = smoothstep(0.02, 0.58, up)
      .oneMinus()
      .mul(mix(float(1), smoothstep(-0.17, -0.01, dir.y), u.sunk));
    sky.assign(mix(sky, u.dusk.rgb, arc.mul(band).mul(u.dusk.a)));
    sky.addAssign(u.warm.rgb.mul(arc.oneMinus().mul(band).mul(u.warm.a)));
  }
  return sky;
}

function density(p: V3) {
  const h = p.y.sub(CLOUD_BASE).div(32);
  const uv = weatherUV(p.xz);
  const field = u.weatherMap.sample(uv).level(float(0)).rg.add(vec2(u.weather.x, 0));
  const rho = float(0).toVar();
  If(field.r.greaterThanEqual(0.29), () => {
    // Billows on two upright planes give the sides and undersides relief independently of the footprint.
    const side = u.weatherMap
      .sample(
        vec2(uv.x.add(uv.y.mul(0.38)), h.mul(0.056))
          .mul(2.4)
          .add(field.g.mul(0.035)),
      )
      .level(float(0)).rg;
    const end = u.weatherMap
      .sample(
        vec2(uv.y.sub(uv.x.mul(0.45)), h.mul(0.045))
          .mul(3.3)
          .add(side.r.mul(0.045))
          .sub(u.drift.mul(0.0004)),
      )
      .level(float(0)).rg;
    const billows = vec2(field.g, field.g).add(side).add(end).sub(1.5).dot(vec2(0.092, 0.068));
    const dome = h.mul(2).sub(0.75);
    const profile = dome.mul(dome).mul(0.24).add(h.mul(0.06));
    rho.assign(
      smoothstep(0.445, 0.575, field.r.add(billows).sub(profile))
        .mul(smoothstep(0, 0.1, h))
        .mul(smoothstep(0.75, 1, h).oneMinus()),
    );
  });
  return rho;
}

/** Marches the cloud layer above the field from the eye (weather.ts `cloudSky`). */
function cloudSky(sky: V3, dir: V3, sun: V3, sunlight: V3, own: boolean) {
  const out = vec3(sky).toVar();
  If(u.mainView.and(dir.y.greaterThan(0.085)).and(cameraPosition.y.lessThan(CLOUD_BASE + 32)), () => {
    const start = float(CLOUD_BASE).sub(cameraPosition.y).div(dir.y).max(0);
    const stride = float(CLOUD_BASE + 32)
      .sub(cameraPosition.y)
      .div(dir.y)
      .sub(start)
      .div(STEPS);
    // Break up horizon bands without a repeating screen-space pattern.
    const hash = vec3(screenCoordinate.x, screenCoordinate.y, screenCoordinate.x)
      .mul(vec3(0.1031, 0.103, 0.0973))
      .fract()
      .toVar();
    hash.addAssign(hash.dot(hash.yzx.add(33.33)));
    const phase = hash.x.add(hash.y).mul(hash.z).fract().mul(0.28).add(0.36);
    const halo = dir.dot(sun).max(0).pow(8);
    const sunset = smoothstep(0.28, 0.7, sun.y).oneMinus();
    const underside = own ? u.shade.mul(0.8) : mix(vec3(0.34, 0.48, 0.69), vec3(0.43, 0.31, 0.53), sunset);
    const cap = own ? u.cream.mul(0.95) : mix(vec3(0.92, 0.95, 1), vec3(0.99, 0.67, 0.54), sunset);
    const col = vec3(0).toVar();
    const transmit = float(1).toVar();
    Loop(STEPS, ({ i }) => {
      const p = cameraPosition.add(dir.mul(start.add(float(i).add(phase).mul(stride))));
      const rho = density(p).toVar();
      If(rho.greaterThan(0.001), () => {
        const h = p.y.sub(CLOUD_BASE).div(32);
        const light = density(p.add(sun.mul(6)))
          .mul(-2.6)
          .exp();
        const shade = mix(underside, cap, h);
        const glow = mix(sunlight, cap, 0.3).mul(halo.mul(0.89).add(0.61)).mul(light);
        const opacity = rho.mul(stride).mul(-0.22).exp().oneMinus();
        col.addAssign(shade.add(glow).mul(transmit.mul(opacity)));
        transmit.mulAssign(opacity.oneMinus());
      });
      If(transmit.lessThan(0.01), () => {
        Break();
      });
    });
    out.assign(mix(sky, col.add(sky.mul(transmit)), smoothstep(0.085, 0.32, dir.y)));
  });
  return out;
}

/** The square sun or moon, its halo and the gradient down to the horizon. `aurora` adds northern lights. */
export function skyMaterial(
  o: { high: Color; horizon: Color; night: boolean; moon: boolean; disc: number; east: Vector3; polar?: boolean },
  ctx: Ctx,
) {
  const aurora = o.moon && o.polar ? ctx.place?.aurora : undefined;
  const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const ray = varying(positionLocal);
  const own = !!ctx.place?.w.heavens;
  const high = own
    ? (reference('value', 'color', { value: o.high }) as unknown as V3)
    : vec3(o.high.r, o.high.g, o.high.b);
  const horizon = own ? u.air : vec3(o.horizon.r, o.horizon.g, o.horizon.b);
  const east = vec3(o.east.x, o.east.y, o.east.z);
  m.outputNode = Fn(() => {
    const dir = ray.normalize();
    const sun = u.sun;
    const d = dir.dot(sun).oneMinus().max(0);
    const sky = gradient(dir, sun, horizon, high, o.night).toVar();
    if (aurora) sky.addAssign(aurora(dir));
    If(d.lessThan(0.6), () => {
      const veil = smoothstep(0, 0.22, u.weather.x).mul(-0.94).add(1);
      const glow = smoothstep(0, 0.6, d).oneMinus().div(d.mul(42).add(1)).mul(veil);
      sky.addAssign((o.moon ? vec3(0.04, 0.08, 0.16) : vec3(1.07, 0.69, 0.23)).mul(glow));
      if (!o.moon) sky.addAssign(u.sunColour.mul(u.glow.mul(0.21).div(d.mul(78).add(1))).mul(veil));
      const box = max(dir.dot(east).abs(), dir.dot(sun.cross(east)).abs());
      const size = (o.moon ? 0.039 : 0.063) * o.disc;
      const disc = o.night
        ? vec3(0.67 * 1.4, 0.78 * 1.4, 1.4)
        : o.moon
          ? u.sunColour.mul(1.4)
          : vec3(4.5, 4.5, 0.88 * 4.5);
      sky.assign(mix(mix(sky, disc, veil), sky, smoothstep(size - 0.0018, size + 0.0018, box)));
    });
    return vec4(
      o.night
        ? sky
        : cloudSky(sky, dir, sun, own ? u.sunColour.mul(u.weather.y).mul(o.moon ? 0.16 : 1) : vec3(u.sunColour), own),
      1,
    );
  })();
  return m;
}
