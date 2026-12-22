// Shader functions Ultra's materials share, written in three's shading language (TSL).
// Each follows the GLSL the old WebGL Ultra used (before ultra/ replaced it), or that the WebGL presets still use: shading.ts, weather.ts, exposure.ts.
import { attribute, cameraPosition, float, fwidth, If, int, mix, reflect, smoothstep, texture, texture3D, varying, vec2, vec3, vec4 } from 'three/tsl';
import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, type Data3DTexture, type Node } from 'three/webgpu';
import { u } from './uniforms.ts';
import type { Place } from './context.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Compress the bright end of linear light, keeping the hue of painted surfaces (exposure.ts). */
export function highlights(c: V3) {
  const peak = c.r.max(c.g).max(c.b);
  const over = peak.sub(.62).max(0);
  const white = over.div(over.div(.38).add(1)).add(.62);
  const paint = c.mul(white.div(peak.max(.001)).min(1));
  return mix(paint, vec3(white), smoothstep(.15, 2.6, over).mul(.24));
}

const CLOUD_BASE = 96;
export const weatherUV = (p: V2) => p.sub(vec2(2.3, .82).mul(u.drift)).div(680);
/** Projected to the bulk of the cloud layer, with a soft penumbra (weather.ts `cloudCover`). */
export function cloudCover(p: V3, light: V3) {
  const uv = weatherUV(p.xz.add(light.xz.mul(float(CLOUD_BASE + 10).sub(p.y)).div(light.y.max(.1))));
  return smoothstep(.455, .655, u.weatherMap.sample(uv).level(float(0)).r.add(u.weather.x));
}
/** A large softbox overhead. Direct light comes and goes, bounced light stays. */
export const cloudLight = (p: V3, light: V3) => cloudCover(p, light).mul(-.52).add(1);

/** Fog that lies low, over what is seen of `at` from `eye` (heavens.ts BANK). */
export function lowFog(col: V3, eye: V3, at: V3) {
  const { x: lies, y: thick, z: soft } = u.bank, way = at.sub(eye).toVar(), far = way.length().max(.001);
  const to = eye.add(way.mul(float(1400).div(far).min(1))).toVar(), z = far.min(1400), tall = lies.add(soft.mul(1.5));
  const over = (y: F) => soft.mul(lies.sub(y).div(soft).clamp(-30, 30).exp().add(1).log());
  const above = eye.y.greaterThan(tall), into = above.and(to.y.lessThan(tall)).select(eye.y.sub(tall).div(eye.y.sub(to.y)), float(0));
  const top = mix(eye.xz, to.xz, above.select(into, float(26).div(to.xz.sub(eye.xz).length().max(1)).min(1)));
  const flow = top.sub(vec2(1.6, .7).mul(u.drift)).div(520), cloud = (p: V2) => u.weatherMap.sample(p).level(float(0)).r;
  const roll = cloud(flow).mul(.7).add(cloud(flow.mul(3.1).add(.37)).mul(.3)).toVar();
  const drop = eye.y.sub(to.y), level = eye.y.sub(lies).div(soft).clamp(-30, 30).exp().add(1).reciprocal();
  const mean = drop.abs().lessThan(.02).select(level, over(to.y).sub(over(eye.y)).div(drop)).max(0);
  const hidden = thick.negate().mul(smoothstep(.3, .7, roll).mul(1.3).add(.35)).mul(mean).mul(z).exp().oneMinus();
  const high = smoothstep(0, 40, eye.y.sub(tall));
  return mix(col, u.air.mul(mix(float(1), roll.mul(.3).add(.86), high)), hidden);
}

/** A slow gust front bends neighbouring plants together. The shorter waves flutter at different rates on different branches. */
export function gustAt(p: V3, t: F) {
  const along = p.xz.dot(vec2(.19, .068));
  const front = smoothstep(-.4, .9, along.sub(t.mul(1.45)).add(p.z.mul(.22).sub(t).sin().mul(.65)).sin());
  return front.mul(along.mul(4).add(p.y.mul(2.3)).sub(t.mul(5)).sin().mul(.23).add(1)).add(p.x.mul(2.1).add(p.z).sub(t.mul(3)).sin().mul(.12));
}
/** Crowns sway in the breeze. The trunk and every hard surface (`stiff` 1) stay put. */
export function inWind(p: V3, stiff: F) {
  const t = u.drift;
  const wave = p.xz.dot(vec2(.23, .11)).sub(t.mul(1.8));
  const gust = wave.sin().add(wave.mul(1.65).add(p.y.mul(.8)).sub(t).sin().mul(.36)).mul(.65).add(gustAt(p, t).mul(1.65));
  const give = stiff.oneMinus().mul(t.min(1).max(0)).mul(u.breeze).mul(stiff.lessThan(.999).select(1, 0));
  return vec3(p.x, p.y, p.z).add(vec3(.115, 0, .047).mul(gust.mul(give)));
}

const NOISE = 128;
function cellHash(x: number, y: number) {
  let ax = (x * 0.1031) % 1; if (ax < 0) ax += 1;
  let ay = (y * 0.1030) % 1; if (ay < 0) ay += 1;
  let az = (x * 0.0973) % 1; if (az < 0) az += 1;
  const d = ax * (ay + 33.33) + ay * (az + 33.33) + az * (ax + 33.33);
  ax += d; ay += d; az += d;
  const v = ((ax + ay) * az) % 1;
  return v < 0 ? v + 1 : v;
}
let noise: DataTexture | undefined;
/** Tileable value noise for surface grain. */
function grainTexture() {
  if (noise) return noise;
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++) for (let x = 0; x < NOISE; x++) { const i = (y * NOISE + x) * 4; data[i] = Math.round(cellHash(x, y) * 255); data[i + 3] = 255; }
  noise = new DataTexture(data, NOISE, NOISE, RGBAFormat);
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.needsUpdate = true;
  return noise;
}
const grain = texture(grainTexture());
const grainAt = (p: V2) => grain.sample(p.add(.5).mul(1 / NOISE)).r;
export function hashCell(p: V2) {
  const a = vec3(p.x, p.y, p.x).mul(vec3(.1031, .1030, .0973)).fract().toVar();
  a.addAssign(a.dot(a.yzx.add(33.33)));
  return a.x.add(a.y).mul(a.z).fract();
}

/** The finish of each face, read from the fourth byte of the normal. Vertex stage. */
export function faceOf() {
  const surface = attribute('surface', 'vec4');
  const bits = int(surface.w.mul(127).round());
  return {
    face: varying(surface.xyz).setInterpolation('flat'),
    // Bare ground has kind 7 (finish.ts). Here it is finished like the paving round it.
    kind: varying(float(bits.shiftRight(4)).mod(7)).setInterpolation('flat'),
    edge: varying(vec4(float(bits.bitAnd(1)), float(bits.bitAnd(2)).div(2), float(bits.bitAnd(4)).div(4), float(bits.bitAnd(8)).div(8))),
  };
}
export type Face = ReturnType<typeof faceOf>;

/** Where lamps shine (lamplight.ts): the summed direction of their light, and how much reaches here. */
export type LampGrid = { grid: Data3DTexture; origin: Node<'vec3'>; scale: Node<'vec3'> };
export function lampsAt(lamps: LampGrid, p: V3) {
  const coord = p.sub(lamps.origin).mul(lamps.scale);
  const outside = coord.sub(.5).abs().greaterThan(vec3(.5)).any();
  return outside.select(vec4(128 / 255, 128 / 255, 128 / 255, 0), texture3D(lamps.grid, coord).level(float(0)));
}

/** The rounded lip and grain of a block, lit by `key`. `face` is null for textured ground. Fragment stage. */
export function finishSurface(col: V3, p: V3, direct: V3, key: V3, daytime: boolean, face: Face | null, place: Pick<Place, 'lamps' | 'rain'> = {}) {
  const lamps = place.lamps;
  const out = vec3(col).toVar();
  const eyeRay = cameraPosition.sub(p);
  const dist = eyeRay.length();
  const eye = eyeRay.div(dist.max(.001));
  const nearField = smoothstep(16, 52, dist).oneMinus();
  let n: V3, kind: F, uv: V2, bevel: V3;
  if (!face) {
    n = vec3(0, 1, 0); kind = float(0); uv = p.xz; bevel = vec3(0);
  } else {
    n = face.face; kind = face.kind;
    const uAxis = n.x.abs().greaterThan(.5).select(vec3(0, 0, 1), vec3(1, 0, 0));
    const vAxis = n.y.abs().greaterThan(.5).select(vec3(0, 0, 1), vec3(0, 1, 0));
    uv = vec2(p.dot(uAxis), p.dot(vAxis));
    const footprint = fwidth(uv).max(vec2(.0001));
    const rate = fwidth(face.edge);
    const radius = kind.equal(3).select(.075, kind.equal(5).select(.028, .048));
    const width = rate.mul(vec4(radius.div(footprint.x).add(.65), radius.div(footprint.x).add(.65), radius.div(footprint.y).add(.65), radius.div(footprint.y).add(.65))).clamp(.0001, .48);
    const lip = smoothstep(vec4(0), width, face.edge.oneMinus()).oneMinus().mul(smoothstep(.32, .92, rate).oneMinus());
    const b = uAxis.mul(lip.y.sub(lip.x)).add(vAxis.mul(lip.w.sub(lip.z)));
    // Floor slabs meet flush. A high white rim here reads as a gap in the paving.
    bevel = n.y.greaterThan(.96).and(kind.equal(0)).select(b.mul(.28), b);
  }
  const footprint = fwidth(uv).max(vec2(.0001));
  const edge = bevel.length().min(1).mul(nearField);
  If(kind.equal(4), () => {
    // Luminous paper keeps its dark ribs, even in front of a bright sunset.
    out.assign(col.mul(daytime ? .96 : 1.85).mul(edge.mul(-.16).add(1)));
  }).ElseIf(nearField.greaterThan(0), () => {
    const curved = n.add(bevel.mul(nearField)).normalize();
    const refl = reflect(eye.negate(), curved);
    const light = direct.r.max(direct.g).max(direct.b);
    const brightness = out.r.max(out.g).max(out.b).toVar();
    const gloss = kind.equal(1).select(.14, kind.equal(2).select(.42, kind.equal(5).select(.76, kind.equal(6).select(.20, .065))));
    if (daytime) If(kind.equal(3), () => {
      const back = eye.negate().dot(key).max(0);
      out.mulAssign(vec3(.75, .51, .08).mul(nearField.mul(back).mul(back)).add(1));
    });
    If(kind.equal(5), () => { out.mulAssign(smoothstep(-.18, .24, refl.y).sub(.5).mul(nearField).mul(.34).add(1)); });
    const fine = smoothstep(.009, .065, footprint.x.max(footprint.y)).oneMinus();
    If(kind.equal(1), () => {
      const knot = grainAt(uv.mul(vec2(1, 3)));
      const rings = grainAt(vec2(uv.x.mul(1.8), uv.y.mul(32).add(knot.mul(2))));
      out.mulAssign(rings.sub(.5).mul(.12).mul(fine).add(knot.sub(.5).mul(.045).mul(nearField)).add(1));
    }).ElseIf(kind.equal(5), () => {
      out.mulAssign(grainAt(uv.mul(vec2(3, 78))).sub(.5).mul(fine).mul(.05).add(1));
    }).ElseIf(kind.equal(6), () => {
      const sparkle = smoothstep(.96, 1, hashCell(uv.mul(38).floor()));
      const flash = eye.dot(vec3(31, 48, 13)).add(grainAt(uv.mul(38)).mul(20)).sin().mul(.5).add(.5);
      out.addAssign(direct.mul(sparkle.mul(flash).mul(fine).mul(.8)));
      out.mulAssign(mix(vec3(1), vec3(.83, .94, 1.09), edge));
    }).ElseIf(kind.equal(0), () => {
      out.mulAssign(grainAt(uv.mul(29)).sub(.5).mul(.06).mul(fine).add(grainAt(uv.mul(4)).sub(.5).mul(.036).mul(nearField)).add(1));
    });
    const facing = curved.dot(key).max(0);
    const r1 = curved.dot(eye).clamp().oneMinus();
    const rim = r1.mul(r1).mul(r1).mul(r1);
    const spec = light.greaterThan(.001).select(refl.dot(key).max(0).pow(gloss.mul(100).add(18)), 0);
    const tint = daytime ? vec3(1, .82, .55) : vec3(.48, .66, 1);
    // A broad reflection of the sky on upward edges, a sharper glint in the sun.
    const sky = curved.y.max(0).mul(edge);
    out.mulAssign(edge.mul(bevel.dot(key).mul(.5).add(.06)).add(1));
    out.addAssign(nearField.mul(
      tint.mul(light.min(1).mul(spec).mul(gloss.add(edge.mul(.36))).mul(facing))
        .add(vec3(.73, .86, 1).mul(brightness.min(.62).mul(gloss.mul(rim).add(edge.mul(.18)).add(sky.mul(.32))))),
    ));
    if (lamps) If(brightness.greaterThan(.003), () => {
      const lamp = lampsAt(lamps, p.add(n.mul(.45)));
      If(lamp.a.greaterThan(.004), () => {
        const incoming = lamp.rgb.sub(128 / 255);
        const strength = incoming.length();
        const direction = incoming.div(strength.max(.001));
        const shine = refl.dot(direction).max(0).pow(gloss.mul(58).add(12));
        // Suppress leakage where the baked surface itself is in deep shadow.
        const warm = smoothstep(.003, .05, brightness).mul(nearField).mul(lamp.a.min(strength.mul(3)));
        out.addAssign(vec3(1, .52, .17).mul(warm.mul(gloss.add(edge.mul(.26)).mul(shine).add(edge.mul(.08)).add(rim.mul(.035)))));
      });
    });
    if (place.rain) out.assign(place.rain(out, p, uv, n, rim, nearField));
  });
  return out;
}
