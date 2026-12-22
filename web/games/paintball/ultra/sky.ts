// Ultra's sky: the same gradient, sun and moon as shading.ts `skyDome`, with volumetric clouds by day.
import { cameraPosition, float, Fn, If, Loop, Break, max, mix, positionLocal, screenCoordinate, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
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
  const sky = mix(horizon, high, smoothstep(0, .52, up)).mul(smoothstep(.27, 1, up).mul(-.34).add(1)).toVar();
  if (!night) {
    // Warm scattered light gathers close to the sun. Keep a cooler opposite horizon.
    const d = dir.dot(sun).oneMinus().max(0);
    const late = smoothstep(.28, .72, sun.y).oneMinus();
    const arc = smoothstep(0, .89, d);
    const band = smoothstep(.02, .58, up).oneMinus();
    const dusk = mix(vec3(.40, .65, .98), vec3(.49, .37, .76), late);
    sky.assign(mix(sky, dusk, arc.mul(band).mul(late.mul(.37).add(.30))));
    sky.addAssign(vec3(1, .38, .096).mul(arc.oneMinus().mul(band).mul(late.mul(.22).add(.07))));
  }
  return sky;
}

/** What the sun or moon adds to the sky round about it. */
export function halo(dir: V3, sun: V3, night: boolean) {
  const d = dir.dot(sun).oneMinus().max(0);
  const glow = (night ? vec3(.04, .08, .16) : vec3(1.07, .69, .23)).mul(smoothstep(0, .6, d).oneMinus().div(d.mul(42).add(1)));
  return night ? glow : glow.add(u.sunColour.mul(u.glow.mul(.21).div(d.mul(78).add(1))));
}

function density(p: V3) {
  const h = p.y.sub(CLOUD_BASE).div(32);
  const uv = weatherUV(p.xz);
  const field = u.weatherMap.sample(uv).level(float(0)).rg;
  const rho = float(0).toVar();
  If(field.r.greaterThanEqual(.29), () => {
    // Billows on two upright planes give the sides and undersides relief independently of the footprint.
    const side = u.weatherMap.sample(vec2(uv.x.add(uv.y.mul(.38)), h.mul(.056)).mul(2.4).add(field.g.mul(.035))).level(float(0)).rg;
    const end = u.weatherMap.sample(vec2(uv.y.sub(uv.x.mul(.45)), h.mul(.045)).mul(3.3).add(side.r.mul(.045)).sub(u.drift.mul(.0004))).level(float(0)).rg;
    const billows = vec2(field.g, field.g).add(side).add(end).sub(1.5).dot(vec2(.092, .068));
    const dome = h.mul(2).sub(.75);
    const profile = dome.mul(dome).mul(.24).add(h.mul(.06));
    rho.assign(smoothstep(.445, .575, field.r.add(billows).sub(profile)).mul(smoothstep(0, .1, h)).mul(smoothstep(.75, 1, h).oneMinus()));
  });
  return rho;
}

/** Marches the cloud layer above the field from the eye (weather.ts `cloudSky`). */
function cloudSky(sky: V3, dir: V3, sun: V3, sunlight: V3) {
  const out = vec3(sky).toVar();
  If(u.mainView.and(dir.y.greaterThan(.085)).and(cameraPosition.y.lessThan(CLOUD_BASE + 32)), () => {
    const start = float(CLOUD_BASE).sub(cameraPosition.y).div(dir.y).max(0);
    const stride = float(CLOUD_BASE + 32).sub(cameraPosition.y).div(dir.y).sub(start).div(STEPS);
    // Break up horizon bands without a repeating screen-space pattern.
    const hash = vec3(screenCoordinate.x, screenCoordinate.y, screenCoordinate.x).mul(vec3(.1031, .103, .0973)).fract().toVar();
    hash.addAssign(hash.dot(hash.yzx.add(33.33)));
    const phase = hash.x.add(hash.y).mul(hash.z).fract().mul(.28).add(.36);
    const halo = dir.dot(sun).max(0).pow(8);
    const sunset = smoothstep(.28, .7, sun.y).oneMinus();
    const underside = mix(vec3(.34, .48, .69), vec3(.43, .31, .53), sunset);
    const cap = mix(vec3(.92, .95, 1), vec3(.99, .67, .54), sunset);
    const col = vec3(0).toVar(), transmit = float(1).toVar();
    Loop(STEPS, ({ i }) => {
      const p = cameraPosition.add(dir.mul(start.add(float(i).add(phase).mul(stride))));
      const rho = density(p).toVar();
      If(rho.greaterThan(.001), () => {
        const h = p.y.sub(CLOUD_BASE).div(32);
        const light = density(p.add(sun.mul(6))).mul(-2.6).exp();
        const shade = mix(underside, cap, h);
        const glow = mix(sunlight, cap, .3).mul(halo.mul(.89).add(.61)).mul(light);
        const opacity = rho.mul(stride).mul(-.22).exp().oneMinus();
        col.addAssign(shade.add(glow).mul(transmit.mul(opacity)));
        transmit.mulAssign(opacity.oneMinus());
      });
      If(transmit.lessThan(.01), () => { Break(); });
    });
    out.assign(mix(sky, col.add(sky.mul(transmit)), smoothstep(.085, .32, dir.y)));
  });
  return out;
}

/** The square sun or moon, its halo and the gradient down to the horizon. `aurora` adds northern lights. */
export function skyMaterial(o: { high: Color; horizon: Color; night: boolean; disc: number; east: Vector3; polar?: boolean; ocean?: boolean }, ctx: Ctx) {
  const aurora = o.night && o.polar ? ctx.place?.aurora : undefined;
  const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const ray = varying(positionLocal);
  const high = vec3(o.high.r, o.high.g, o.high.b), horizon = vec3(o.horizon.r, o.horizon.g, o.horizon.b), east = vec3(o.east.x, o.east.y, o.east.z);
  m.outputNode = Fn(() => {
    const dir = ray.normalize();
    const sun = u.sun;
    const d = dir.dot(sun).oneMinus().max(0);
    const sky = gradient(dir, sun, horizon, high, o.night).toVar();
    if (aurora) sky.addAssign(aurora(dir));
    If(d.lessThan(.6), () => {
      sky.addAssign(halo(dir, sun, o.night));
      const box = max(dir.dot(east).abs(), dir.dot(sun.cross(east)).abs());
      const size = (o.night ? .039 : .063) * o.disc;
      const disc = o.night ? vec3(.67 * 1.4, .78 * 1.4, 1.4) : vec3(4.5, 4.5, .88 * 4.5);
      sky.assign(mix(disc, sky, smoothstep(size - .0018, size + .0018, box)));
    });
    // Over a sea it goes on below the horizon as the haze the water ends in.
    if (o.ocean) sky.assign(mix(u.air, sky, smoothstep(-.05, 0, dir.y)));
    return vec4(o.night ? sky : cloudSky(sky, dir, sun, vec3(u.sunColour)), 1);
  })();
  return m;
}
