import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { lightAt } from './bake.ts';
import { groundAt, type Water, type World } from './world.ts';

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

/** A patch must lie on one mirror plane, even where a millrace meets a creek. */
export function waterPatches(w: World, step = 48) {
  const planes = new Map<number, Water[]>();
  for (const q of w.water) {
    let strips = planes.get(q.y);
    if (!strips) planes.set(q.y, strips = []);
    strips.push(q);
  }
  return Array.from(planes, ([y, strips]) => ({ y, patches: planePatches(w, strips, step) }));
}

/** One-metre grid for play, with shared vertices along the joins between strips. */
function planePatches(w: World, strips: Water[], step: number): BufferGeometry[] {
  const pos: number[] = [], idx: number[] = [], light: number[] = [], channel: number[] = [], depth: number[] = [], count: number[] = [];
  const cells = new Set<number>(), at = new Map<number, number>(), l = [0, 0, 0, 0];
  // Cache water lighting on a 2 m grid (smooth ambient + lamps over water), cutting water raycasts 4x.
  const lightCache = new Map<number, [number, number, number, number]>();
  const v = [0, 0, 0, 0];
  for (const q of strips) {
    const flow = q.flow;
    const cx = (q.x0 + q.x1) * 0.5, cz = (q.z0 + q.z1) * 0.5;
    for (let z = q.z0; z < q.z1; z++) {
      const rz = Math.round(z), zKey = (rz + 1024) * 2048;
      const lzKey = ((rz >> 1) + 512) * 1024;
      for (let x = q.x0; x < q.x1; x++) {
        const rx = Math.round(x), key = zKey + (rx + 1024);
        if (cells.has(key)) continue;
        cells.add(key);
        const lk = lzKey + ((rx >> 1) + 512);
        let lc = lightCache.get(lk);
        if (!lc) {
          lightAt(w, (rx & ~1) + 1, q.y + 0.25, (rz & ~1) + 1, l);
          lightCache.set(lk, lc = [l[0], l[1], l[2], l[3]]);
        }
        const d = Math.max(0, q.y - groundAt(w, x + 0.5, z + 0.5));
        for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) {
          const a = x + i, b = z + j;
          const k = (Math.round(b) + 1024) * 2048 + (Math.round(a) + 1024);
          let n = at.get(k);
          if (n === undefined) {
            at.set(k, n = count.length);
            pos.push(a, q.y, b); light.push(0, 0, 0, 0); channel.push(0, 0, 0, 0); depth.push(0); count.push(0);
          }
          v[j * 2 + i] = n;
          const o = n * 4;
          count[n]++; depth[n] += d;
          light[o] += lc[0]; light[o + 1] += lc[1]; light[o + 2] += lc[2]; light[o + 3] += lc[3];
          if (flow) {
            const [dx, dz, offset] = flow;
            channel[o] += a * dx + b * dz;
            channel[o + 1] += (b - cz) * dx - (a - cx) * dz - offset;
            channel[o + 2]++;
          }
        }
        idx.push(v[0], v[2], v[3], v[0], v[3], v[1]);
      }
    }
  }
  const totalV = count.length;
  const shallows = new Float32Array(totalV);
  for (let i = 0; i < totalV; i++) {
    const n = count[i], invN = 1 / n, inv2N = 0.5 * invN, o = i * 4;
    light[o] *= inv2N; light[o + 1] *= inv2N; light[o + 2] *= inv2N; light[o + 3] *= invN;
    channel[o] *= invN; channel[o + 1] *= invN; channel[o + 2] *= invN;
    const open = Math.min(1, depth[i] / (4 * 0.7));
    shallows[i] = 1 - open;
    channel[o + 3] = n < 4 ? 0 : open * (1 - 0.48 * channel[o + 2]);
  }
  const lists = new Map<number, number[]>();
  const invStep = 1 / step;
  for (let i = 0; i < idx.length; i += 3) {
    const vi = idx[i] * 3, k = Math.floor(pos[vi] * invStep) * 1024 + Math.floor(pos[vi + 2] * invStep);
    let list = lists.get(k);
    if (!list) lists.set(k, list = []);
    list.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const remap = new Int32Array(totalV);
  const out: BufferGeometry[] = [];
  for (const list of lists.values()) {
    remap.fill(-1);
    const uniq: number[] = [], outIdx = new Uint32Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      let d = remap[s];
      if (d < 0) { d = uniq.length; remap[s] = d; uniq.push(s); }
      outIdx[i] = d;
    }
    const n = uniq.length;
    const pArr = new Float32Array(n * 3), nArr = new Int8Array(n * 4), sArr = new Float32Array(n), cArr = new Float32Array(n * 4), lArr = new Float32Array(n * 4);
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i++) {
      const s = uniq[i], s3 = s * 3, d3 = i * 3, s4 = s * 4, d4 = i * 4;
      const px = pos[s3], py = pos[s3 + 1], pz = pos[s3 + 2];
      pArr[d3] = px; pArr[d3 + 1] = py; pArr[d3 + 2] = pz;
      nArr[d4 + 1] = 127;
      sArr[i] = shallows[s];
      cArr[d4] = channel[s4]; cArr[d4 + 1] = channel[s4 + 1]; cArr[d4 + 2] = channel[s4 + 2]; cArr[d4 + 3] = channel[s4 + 3];
      lArr[d4] = light[s4]; lArr[d4 + 1] = light[s4 + 1]; lArr[d4 + 2] = light[s4 + 2]; lArr[d4 + 3] = light[s4 + 3];
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
      if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
    }
    // Pad Y slightly for wave swell height so frustum culling stays conservative.
    const box = new Box3(new Vector3(minX, minY - 0.12, minZ), new Vector3(maxX, maxY + 0.12, maxZ));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pArr, 3));
    g.setAttribute('normal', new BufferAttribute(nArr, 4, true));
    g.setAttribute('shallows', new BufferAttribute(sArr, 1));
    g.setAttribute('channel', new BufferAttribute(cArr, 4));
    g.setAttribute('light', new BufferAttribute(lArr, 4));
    g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new Sphere());
    out.push(g);
  }
  return out;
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
uniform bool ultra;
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
float g1 = 1.0 - clamp(dot(eye, up), 0.0, 1.0);
float g2 = g1 * g1;
float grazing = g2 * g2;
float sparkle = pow(clamp(dot(reflect(-eye, up), sun), 0.0, 1.0), 140.0);
float band = sin(dot(p, vec2(0.29, -0.17)) - time * 0.4 + sin(0.48 * p.y));
float tone = bands(0.83 + 0.09 * band + 0.105 * wave * fine, 9.0);
vec3 base = mix(deep, shallow, shore) * tone;
vec3 skyTint = mix(skyColour, vec3(0.78, 0.93, 1.0), 0.55);
diffuseColor.rgb = mix(base, skyTint, 0.045 + 0.62 * bands(grazing, 9.0));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.96, 1.0), bands(clamp(foam, 0.0, 1.0), 5.0) * fine);
`;

/** Lightweight water lighting for distant vista water and Low quality: skips derivatives, ripple loops, and fine foam. */
export const WATER_LIGHT_FAST = `
vec2 p = pixel(vWater.xz);
float shore = bands(smoothstep(0.0, 0.92, vWater.w), 5.0);
float band = sin(dot(p, vec2(0.29, -0.17)) - time * 0.4);
float tone = bands(0.85 + 0.09 * band, 7.0);
vec3 base = mix(deep, shallow, shore) * tone;
vec3 eye = normalize(cameraPosition - vWater.xyz);
float g1 = 1.0 - clamp(eye.y, 0.0, 1.0);
float g2 = g1 * g1;
float grazing = g2 * g2;
float sparkle = 0.0;
normal = viewMatrix[1].xyz;
vec3 skyTint = mix(skyColour, vec3(0.78, 0.93, 1.0), 0.55);
diffuseColor.rgb = mix(base, skyTint, 0.045 + 0.62 * bands(grazing, 7.0));
`;
