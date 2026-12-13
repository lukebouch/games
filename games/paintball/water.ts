import { BufferAttribute, BufferGeometry } from 'three';
import { lightAt } from './bake.ts';
import { groundAt, waterAt, type World } from './world.ts';

// Height in metres, horizontal wave vector and angular frequency. The path tracer takes a still at t = 0.
const waves = [
  [0.044, 1.12, 0.46, 3.45],
  [0.026, 0.65, -1.64, 4.15],
  [0.016, 2.58, 1.14, 5.26],
];
export const SWELL = `uniform float time;
float swell(vec2 p) {
  return ${waves.map(([h, x, z, speed]) => `${h} * sin(dot(p, vec2(${x}, ${z})) - time * ${speed})`).join(' + ')};
}`;

/** Half-metre grid shared across strips, including bends and islands. The banks and the join to the distant scenery stay fixed. */
export function pool(w: World, picture = false) {
  const pos: number[] = [], idx: number[] = [], light: number[] = [], channel: number[] = [], depth: number[] = [], count: number[] = [];
  const cells = new Set<string>(), at = new Map<string, number>(), l = [0, 0, 0, 0];
  for (const q of w.water) for (let z = q.z0; z < q.z1; z++) for (let x = q.x0; x < q.x1; x++) {
    const key = `${x},${z},${q.y}`;
    if (cells.has(key)) continue;
    cells.add(key);
    if (!picture) lightAt(w, x + 0.5, q.y + 0.25, z + 0.5, l);
    const d = Math.max(0, q.y - groundAt(w, x + 0.5, z + 0.5));
    const v: number[] = [];
    for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) {
      const a = x + i / 2, b = z + j / 2, k = `${a},${b},${q.y}`;
      let n = at.get(k);
      if (n === undefined) {
        at.set(k, n = pos.length / 3);
        pos.push(a, q.y, b); light.push(0, 0, 0, 0); channel.push(0, 0, 0, 0); depth.push(0); count.push(0);
      }
      v.push(n);
      const o = n * 4;
      count[n]++; depth[n] += d;
      for (let c = 0; c < 4; c++) light[o + c] += l[c];
      if (q.flow) {
        const [dx, dz, offset] = q.flow;
        channel[o] += a * dx + b * dz;
        channel[o + 1] += (b - (q.z0 + q.z1) / 2) * dx - (a - (q.x0 + q.x1) / 2) * dz - offset;
        channel[o + 2]++;
      }
    }
    for (const i of [0, 1, 3, 4]) idx.push(v[i], v[i + 3], v[i + 4], v[i], v[i + 4], v[i + 1]);
  }
  const shallows = new Float32Array(count.length);
  for (let i = 0; i < count.length; i++) {
    const n = count[i], o = i * 4, x = pos[i * 3], z = pos[i * 3 + 2];
    for (let c = 0; c < 4; c++) {
      light[o + c] /= n * (c === 3 ? 1 : 2);
      channel[o + c] /= n;
    }
    // Dry neighbours count as zero depth. Smaller waves in the shallows and in narrow running water.
    const neighbours = (Number.isInteger(x) ? 2 : 1) * (Number.isInteger(z) ? 2 : 1);
    const open = Math.min(1, depth[i] / (neighbours * 0.7));
    shallows[i] = 1 - open;
    const amplitude = n < neighbours ? 0 : open * (1 - 0.48 * channel[o + 2]);
    channel[o + 3] = amplitude;
    if (picture) for (const [h, a, b] of waves) pos[i * 3 + 1] += amplitude * h * Math.sin(x * a + z * b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  g.setAttribute('shallows', new BufferAttribute(shallows, 1));
  g.setAttribute('channel', new BufferAttribute(new Float32Array(channel), 4));
  g.setAttribute('light', new BufferAttribute(new Float32Array(light), 4));
  g.computeVertexNormals();
  return g;
}

/** Feet crossing down through the mean surface, once per landing. Grounded steps down the bank are gentler. */
export function waterEntry(w: World, x: number, y: number, z: number, before: number, dt: number, stepping: boolean) {
  if (before <= y || dt <= 0) return;
  const surface = waterAt(w, x, y, z);
  if (surface === undefined || before <= surface) return;
  const strength = stepping ? 0.48 : Math.max(0.48, Math.min(1.2, (before - y) / dt / 7));
  return { surface, strength };
}

const MAX_RINGS = 12;
export class Ripples {
  readonly count = { value: 0 };
  readonly rings = { value: new Float32Array(MAX_RINGS * 4) };
  add(x: number, z: number, strength: number) {
    const a = this.rings.value;
    if (this.count.value === MAX_RINGS) a.copyWithin(0, 4);
    else this.count.value++;
    a.set([x, z, 0, strength], (this.count.value - 1) * 4);
  }
  advance(dt: number) {
    const a = this.rings.value;
    let n = 0;
    for (let i = 0; i < this.count.value * 4; i += 4) {
      a[i + 2] += dt;
      if (a[i + 2] > 1.45) continue;
      if (n !== i) a.copyWithin(n, i, i + 4);
      n += 4;
    }
    this.count.value = n / 4;
  }
}

// Fine waves travel in channel coordinates so their crests and streaks turn with the banks.
// Filter the short wavelengths away in the distance, where a pixel can span several crests.
export const WATER_PARS = `varying vec4 vWater;
varying vec3 vChannel;
uniform float time;
uniform vec3 deep, shallow, skyColour;
uniform int ringCount;
uniform vec4 rings[${MAX_RINGS}];

// Keep the pixels on the world grid as the camera and the water move.
vec2 pixel(vec2 p) { return (floor(p * 6.0) + 0.5) / 6.0; }
float bands(float x, float steps) { return floor(x * steps + 0.5) / steps; }
`;

export const WATER_LIGHT = `
float fine = 1.0 - smoothstep(0.055, 0.3, length(fwidth(vWater.xz)));
vec2 p = pixel(vWater.xz);
float river = vChannel.z;
float shore = bands(smoothstep(0.0, 0.92, vWater.w), 5.0);
vec2 stream = pixel(vChannel.xy) - vec2(time * 1.65, 0.0);
vec2 wind = p - vec2(0.78, 0.19) * time;
vec2 uv = mix(wind, stream, river);
float bend = sin(dot(uv, vec2(1.7, 3.8)) + time * 0.8);
float wave = sin(dot(uv, vec2(5.8, 1.3)) + bend)
           + 0.63 * sin(dot(uv, vec2(8.6, -4.3)) - 1.6 * bend);
float foam = 0.0;
if (river > 0.0) {
  float lane = stream.y * 7.3 + sin(stream.x * 1.5 + time * 0.85);
  float streak = sin(lane) + sin(stream.x * 3.7 + 0.7 * lane + bend * 0.4);
  foam = river * smoothstep(1.42, 1.89, streak + 0.24 * wave) * (0.49 + 0.38 * shore);
} else {
  // A few bright, broken crests on the open lake.
  foam = 0.48 * smoothstep(1.65, 1.94, wave + 0.45 * sin(dot(wind, vec2(-1.4, 5.7))));
}
// A broken leading edge and a fainter trailing wave, clipped by the water mesh.
for (int i = 0; i < ringCount; i++) {
  vec4 r = rings[i];
  float radius = 0.13 + r.z * (0.75 + 1.13 * r.w);
  vec2 delta = p - r.xy;
  if (dot(delta, delta) > (radius + 0.35) * (radius + 0.35)) continue;
  float d = length(delta) - radius + 0.035 * wave;
  float fade = r.w * (1.0 - smoothstep(0.08, 1.45, r.z));
  float edge = 1.0 - smoothstep(0.04, 0.16, abs(d));
  float wake = 1.0 - smoothstep(0.02, 0.12, abs(d + 0.36));
  foam += fade * (edge + 0.54 * wake) * (0.9 + 0.27 * wave);
}
// Flat-lit triangles on the swell, with smaller facets for wind ripples.
vec3 up = normalize(cross(dFdx(vWater.xyz), dFdy(vWater.xyz)));
if (up.y < 0.0) up = -up;
up.xz += vec2(wave, bend) * (0.073 * fine);
up = normalize(up);
normal = mat3(viewMatrix) * up;
vec3 eye = normalize(cameraPosition - vWater.xyz);
float grazing = pow(1.0 - clamp(dot(eye, up), 0.0, 1.0), 4.0);
float sparkle = pow(clamp(dot(reflect(-eye, up), sun), 0.0, 1.0), 140.0);
float band = sin(dot(p, vec2(0.29, -0.17)) - time * 0.4 + sin(0.48 * p.y));
float tone = bands(0.83 + 0.09 * band + 0.105 * wave * fine, 9.0);
vec3 base = mix(deep, shallow, shore) * tone;
vec3 skyTint = mix(skyColour, vec3(0.78, 0.93, 1.0), 0.55);
diffuseColor.rgb = mix(base, skyTint, 0.045 + 0.62 * bands(grazing, 9.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.96, 1.0), bands(clamp(foam, 0.0, 1.0), 5.0) * fine);
`;
