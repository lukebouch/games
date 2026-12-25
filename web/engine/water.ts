import { Box3, BufferAttribute, BufferGeometry, Sphere } from 'three';
import { isSea, lightAt, seaLevel } from './bake.ts';
import { groundAt, type Water, type World } from './world.ts';

// Height in metres, horizontal wave vector and angular frequency. The path tracer takes a still at t = 0.
export const waves = [
  [0.044, 1.12, 0.46, 3.45],
  [0.026, 0.65, -1.64, 4.15],
  [0.016, 2.58, 1.14, 5.26],
];
/** Bends crossing wave fronts so the low sun breaks up into little flecks. */
export const bent = (x: number, z: number) =>
  [x + 0.67 * Math.sin(z * 0.52 + x * 0.17), z + 0.67 * Math.sin(x * 0.43 - z * 0.21)] as const;
export const SWELL = `uniform float time;
float swell(vec2 p) {
  // Bend crossing wave fronts so the low sun breaks up into little flecks.
  p += .67 * sin(p.yx * vec2(.52, .43) + p * vec2(.17, -.21));
  return ${waves.map(([h, x, z, speed]) => `${h} * sin(dot(p, vec2(${x}, ${z})) - time * ${speed})`).join(' + ')};
}`;

/**
 * Half-metre grid shared across strips, including bends and islands. The banks and the join to the distant scenery stay
 * fixed.
 */
export function pool(w: World, picture = false) {
  const corners = halfMetres(w, !picture);
  const { pos, light, channel, depth, count, idx } = corners;
  const shallows = new Float32Array(count.length);
  for (let i = 0; i < count.length; i++) {
    const n = count[i];
    const o = i * 4;
    const x = pos[i * 3];
    const z = pos[i * 3 + 2];
    for (let c = 0; c < 4; c++) {
      light[o + c] /= n * (c === 3 ? 1 : 2);
      channel[o + c] /= n;
    }
    // Dry neighbours count as zero depth. Smaller waves in the shallows and in narrow running water.
    const neighbours = (Number.isInteger(x) ? 2 : 1) * (Number.isInteger(z) ? 2 : 1);
    const open = Math.min(1, depth[i] / (neighbours * OPEN));
    shallows[i] = 1 - open;
    const amplitude = n < neighbours ? 0 : open * (1 - 0.48 * channel[o + 2]);
    channel[o + 3] = amplitude;
    if (picture) {
      const [u, v] = bent(x, z);
      for (const [h, a, b] of waves) pos[i * 3 + 1] += amplitude * h * Math.sin(u * a + v * b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.setAttribute('shallows', new BufferAttribute(shallows, 1));
  g.setAttribute('channel', new BufferAttribute(new Float32Array(channel), 4));
  g.setAttribute('light', new BufferAttribute(new Float32Array(light), 4));
  g.computeVertexNormals();
  return g;
}

/** Adds up what each metre of water gives the nine corners of its quarters. */
function halfMetres(w: World, lit: boolean): Corners {
  const corners = newCorners();
  const { light, channel, depth, count, idx } = corners;
  const cells = new Set<string>();
  const numbers = new Map<string, number>();
  const l = [0, 0, 0, 0];
  const cornerAt = (x: number, y: number, z: number) => {
    const key = `${x},${z},${y}`;
    let n = numbers.get(key);
    if (n === undefined) {
      numbers.set(key, (n = count.length));
      addCorner(corners, x, y, z);
    }
    return n;
  };
  for (const q of w.water) {
    for (let z = q.z0; z < q.z1; z++) {
      for (let x = q.x0; x < q.x1; x++) {
        const key = `${x},${z},${q.y}`;
        if (cells.has(key)) continue;
        cells.add(key);
        if (lit) lightAt(w, x + 0.5, q.y + 0.25, z + 0.5, l);
        const d = Math.max(0, q.y - groundAt(w, x + 0.5, z + 0.5));
        const v: number[] = [];
        for (let j = 0; j <= 2; j++) {
          for (let i = 0; i <= 2; i++) {
            const a = x + i / 2;
            const b = z + j / 2;
            const n = cornerAt(a, q.y, b);
            v.push(n);
            const o = n * 4;
            count[n]++;
            depth[n] += d;
            for (let c = 0; c < 4; c++) light[o + c] += l[c];
            if (q.flow) {
              const [dx, dz, offset] = q.flow;
              channel[o] += a * dx + b * dz;
              channel[o + 1] += (b - (q.z0 + q.z1) / 2) * dx - (a - (q.x0 + q.x1) / 2) * dz - offset;
              channel[o + 2]++;
            }
          }
        }
        for (const i of [0, 1, 3, 4]) idx.push(v[i], v[i + 3], v[i + 4], v[i], v[i + 4], v[i + 1]);
      }
    }
  }
  return corners;
}

/** A patch must lie on one mirror plane, even where a millrace meets a creek. */
export function waterPatches(w: World, step = 48) {
  const planes = new Map<number, Water[]>();
  for (const q of w.water) {
    let strips = planes.get(q.y);
    if (!strips) planes.set(q.y, (strips = []));
    strips.push(q);
  }
  return Array.from(planes, ([y, strips]) => ({ y, patches: planePatches(w, strips, step) }));
}

/** More than the swell ever rises or falls, in metres. */
const SWELL_ROOM = 0.12;
/** How deep water is where its waves are at their full height, in metres. */
const OPEN = 0.7;

/**
 * The corners of a grid over some water, by number. While they are gathered, light, channel and depth are the sums over
 * the metres that meet there, of which there are `count`.
 */
type Corners = {
  pos: number[];
  light: number[];
  channel: number[];
  depth: number[];
  count: number[];
  /** Triangles. */
  idx: number[];
};

const newCorners = (): Corners => ({ pos: [], light: [], channel: [], depth: [], count: [], idx: [] });

function addCorner(c: Corners, x: number, y: number, z: number) {
  c.pos.push(x, y, z);
  c.light.push(0, 0, 0, 0);
  c.channel.push(0, 0, 0, 0);
  c.depth.push(0);
  c.count.push(0);
}

/** The whole metres that strips of water lie in. */
function boundsOf(strips: readonly Water[]) {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const q of strips) {
    x0 = Math.min(x0, Math.round(q.x0));
    z0 = Math.min(z0, Math.round(q.z0));
    x1 = Math.max(x1, Math.round(q.x1) + 1);
    z1 = Math.max(z1, Math.round(q.z1) + 1);
  }
  return { x0, z0, x1, z1 };
}

/** Daylight and lamplight over the water every 2 m, which cuts its raycasts 4x. Worked out as it is asked for. */
function lightGrid(w: World, { x0, z0, x1, z1 }: ReturnType<typeof boundsOf>) {
  const left = x0 >> 1;
  const top = z0 >> 1;
  const wide = (x1 >> 1) - left + 1;
  const known = new Uint8Array(wide * ((z1 >> 1) - top + 1));
  const lights = new Float64Array(known.length * 4);
  const l = [0, 0, 0, 0];
  /** Where in `lights` the light at a metre begins. */
  const at = (x: number, y: number, z: number) => {
    const k = ((z >> 1) - top) * wide + (x >> 1) - left;
    const o = k * 4;
    if (!known[k]) {
      known[k] = 1;
      lightAt(w, (x & ~1) + 1, y + 0.25, (z & ~1) + 1, l);
      for (let c = 0; c < 4; c++) lights[o + c] = l[c];
    }
    return o;
  };
  return { lights, at };
}

/**
 * Adds up what each metre of water gives its four corners. In grids over all of it, as a sea has hundreds of thousands
 * of corners, and with nothing made for each.
 */
function gather(w: World, strips: readonly Water[]): Corners {
  const corners = newCorners();
  const { light, channel, depth, count, idx } = corners;
  const bounds = boundsOf(strips);
  const { x0: left, z0: top } = bounds;
  const wide = bounds.x1 - left + 1;
  /** Which metres are in, and the number each corner has plus one. */
  const cells = new Uint8Array(wide * (bounds.z1 - top + 1));
  const numbers = new Int32Array(cells.length);
  const grid = lightGrid(w, bounds);
  const { lights } = grid;
  const v = [0, 0, 0, 0];
  for (const q of strips) {
    const { flow } = q;
    const cx = (q.x0 + q.x1) * 0.5;
    const cz = (q.z0 + q.z1) * 0.5;
    for (let z = q.z0; z < q.z1; z++) {
      const rz = Math.round(z);
      const row = (rz - top) * wide - left;
      for (let x = q.x0; x < q.x1; x++) {
        const rx = Math.round(x);
        if (cells[row + rx]) continue;
        cells[row + rx] = 1;
        const lo = grid.at(rx, q.y, rz);
        const d = Math.max(0, q.y - groundAt(w, x + 0.5, z + 0.5));
        for (let j = 0; j <= 1; j++) {
          for (let i = 0; i <= 1; i++) {
            const a = x + i;
            const b = z + j;
            const k = (Math.round(b) - top) * wide + Math.round(a) - left;
            let n = numbers[k] - 1;
            if (n < 0) {
              numbers[k] = (n = count.length) + 1;
              addCorner(corners, a, q.y, b);
            }
            v[j * 2 + i] = n;
            const o = n * 4;
            count[n]++;
            depth[n] += d;
            light[o] += lights[lo];
            light[o + 1] += lights[lo + 1];
            light[o + 2] += lights[lo + 2];
            light[o + 3] += lights[lo + 3];
            if (flow) {
              const [dx, dz, offset] = flow;
              channel[o] += a * dx + b * dz;
              channel[o + 1] += (b - cz) * dx - (a - cx) * dz - offset;
              channel[o + 2]++;
            }
          }
        }
        idx.push(v[0], v[2], v[3], v[0], v[3], v[1]);
      }
    }
  }
  return corners;
}

/**
 * Turns the sums into averages. Returns how shallow it is at each corner, and leaves how high its waves are in
 * `channel`.
 */
function settle({ light, channel, depth, count }: Corners, sea: boolean) {
  const shallows = new Float32Array(count.length);
  for (let i = 0; i < count.length; i++) {
    const n = count[i];
    const share = 1 / n;
    const half = 0.5 * share;
    const o = i * 4;
    light[o] *= half;
    light[o + 1] *= half;
    light[o + 2] *= half;
    light[o + 3] *= share;
    channel[o] *= share;
    channel[o + 1] *= share;
    channel[o + 2] *= share;
    const open = Math.min(1, depth[i] / (4 * OPEN));
    // Below nothing in the sea, by how deep it is: depth is (1 - shallows) * OPEN.
    shallows[i] = sea ? 1 - depth[i] / (4 * OPEN) : 1 - open;
    channel[o + 3] = n < 4 ? 0 : open * (1 - 0.48 * channel[o + 2]);
  }
  return shallows;
}

/** The triangles in each square of `step` metres. */
function squares({ pos, idx }: Corners, step: number) {
  const lists = new Map<number, number[]>();
  const perStep = 1 / step;
  for (let i = 0; i < idx.length; i += 3) {
    const at = idx[i] * 3;
    const k = Math.floor(pos[at] * perStep) * 1024 + Math.floor(pos[at + 2] * perStep);
    let list = lists.get(k);
    if (!list) lists.set(k, (list = []));
    list.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return lists.values();
}

/** `size` numbers a corner, for these corners only. */
function taken(from: ArrayLike<number>, size: number, which: readonly number[]) {
  const out = new Float32Array(which.length * size);
  for (let i = 0; i < which.length; i++) {
    for (let c = 0; c < size; c++) out[i * size + c] = from[which[i] * size + c];
  }
  return out;
}

/** One-metre grid for play, with shared vertices along the joins between strips. */
function planePatches(w: World, strips: Water[], step: number): BufferGeometry[] {
  const corners = gather(w, strips);
  const shallows = settle(corners, isSea(seaLevel(w), strips[0]));
  /** The number each corner has in the patch being made, or -1. */
  const own = new Int32Array(corners.count.length).fill(-1);
  return Array.from(squares(corners, step), list => {
    const used: number[] = [];
    const idx = new Uint32Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (own[n] < 0) own[n] = used.push(n) - 1;
      idx[i] = own[n];
    }
    for (const n of used) own[n] = -1;
    const count = used.length;
    const normal = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) normal[i * 4 + 1] = 127;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(taken(corners.pos, 3, used), 3));
    g.setAttribute('normal', new BufferAttribute(normal, 4, true));
    g.setAttribute('shallows', new BufferAttribute(taken(shallows, 1, used), 1));
    g.setAttribute('channel', new BufferAttribute(taken(corners.channel, 4, used), 4));
    g.setAttribute('light', new BufferAttribute(taken(corners.light, 4, used), 4));
    g.setIndex(new BufferAttribute(count <= 65535 ? new Uint16Array(idx) : idx, 1));
    g.boundingBox = swellBox(corners.pos, used);
    g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
    return g;
  });
}

/** Room for these corners, with a little over for the height of the swell, so that none is ever culled by mistake. */
function swellBox(pos: readonly number[], which: readonly number[]) {
  const box = new Box3();
  for (const n of which) {
    const i = n * 3;
    box.min.set(Math.min(box.min.x, pos[i]), Math.min(box.min.y, pos[i + 1]), Math.min(box.min.z, pos[i + 2]));
    box.max.set(Math.max(box.max.x, pos[i]), Math.max(box.max.y, pos[i + 1]), Math.max(box.max.z, pos[i + 2]));
  }
  box.min.y -= SWELL_ROOM;
  box.max.y += SWELL_ROOM;
  return box;
}

export const MAX_RINGS = 12;
export const LIFETIME = 1.45;
export const MAX_FISH = 3;
export class Ripples {
  readonly count = { value: 0 };
  readonly rings = { value: new Float32Array(MAX_RINGS * 4) };
  readonly fishShadows = { value: new Float32Array(MAX_FISH * 4) };
  private wakes = 0;
  private shadows = 0;
  private put(x: number, z: number, age: number, strength: number) {
    const a = this.rings.value;
    const i = this.count.value++ * 4;
    a[i] = x;
    a[i + 1] = z;
    a[i + 2] = age;
    a[i + 3] = strength;
  }
  // Scenery borrows unused slots just for this frame. The fish know the exact
  // age of each wake, so a skipped frame never loses a splash or repeats one.
  wake(x: number, z: number, age: number, strength: number) {
    if (age < 0 || age > LIFETIME || this.count.value >= MAX_RINGS) return;
    this.put(x, z, age, strength);
    this.wakes++;
  }
  shadow(x: number, z: number, height: number, scale: number, alongZ: boolean) {
    if (this.shadows >= MAX_FISH || scale <= 0) return;
    const a = this.fishShadows.value;
    const i = this.shadows++ * 4;
    a[i] = x;
    a[i + 1] = z;
    a[i + 2] = alongZ ? -scale : scale;
    a[i + 3] = Math.max(0, height);
  }
  private clearWakes() {
    this.count.value = Math.max(0, this.count.value - this.wakes);
    if (this.shadows) this.fishShadows.value.fill(0);
    this.wakes = this.shadows = 0;
  }
  clear() {
    this.clearWakes();
    this.count.value = 0;
  }
  add(x: number, z: number, strength: number) {
    this.clearWakes();
    if (this.count.value === MAX_RINGS) {
      this.rings.value.copyWithin(0, 4);
      this.count.value--;
    }
    this.put(x, z, 0, strength);
  }
  advance(dt: number) {
    this.clearWakes();
    const a = this.rings.value;
    let n = 0;
    for (let i = 0; i < this.count.value * 4; i += 4) {
      a[i + 2] += dt;
      if (a[i + 2] > LIFETIME) continue;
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
uniform vec4 fishShadows[${MAX_FISH}];

// Keep the pixels on the world grid as the camera and the water move.
vec2 pixel(vec2 p) { return (floor(p * 6.0) + 0.5) / 6.0; }
float bands(float x, float steps) { return floor(x * steps + 0.5) / steps; }

// Carry a trace of the turquoise shallows across open water. The same colours
// continue past the fence, where there is no swell or mirror.
vec3 lagoon(float shore, float tone, float grazing, bool sunlit) {
  vec3 base = mix(deep, shallow, sunlit ? 0.14 + 0.86 * shore : shore) * tone;
  vec3 skyTint = mix(skyColour, vec3(0.78, 0.93, 1.0), 0.55);
  return mix(base, skyTint, 0.045 + 0.55 * bands(grazing, 9.0));
}

// Keep the painted blue-green body of the water under bright sky reflections.
// At night preserve the deeper mirror for the glow of the lanterns.
vec3 mirrorWater(vec3 base, vec3 reflected, float grazing, float shore, bool sunlit) {
  float fresnel = (sunlit ? 0.13 + 0.58 * grazing : 0.24 + 0.67 * grazing) * (1.0 - 0.8 * shore);
  vec3 tint = sunlit ? vec3(0.55, 0.82, 0.88) : vec3(0.28, 0.52, 0.61);
  return mix(base * tint, reflected * vec3(0.85, 0.97, 1.0), fresnel);
}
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
  float fade = r.w * (1.0 - smoothstep(0.08, ${LIFETIME}, r.z));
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
float band = sin(dot(p, vec2(0.29, -0.17)) - time * 0.4 + sin(0.48 * p.y));
float tone = bands(0.92 + 0.08 * band + 0.065 * wave * fine, 10.0);
diffuseColor.rgb = lagoon(shore, tone, grazing, day);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.96, 1.0), bands(clamp(foam, 0.0, 1.0), 5.0) * fine);
foam *= fine;
`;

/** Light on the water after the mirror. The direct term already knows about
 * roofs, bridges and passing clouds, so the shaded parts stay quiet. */
export const WATER_FINISH = `
if (day && reflectedLight.directDiffuse.g > 0.001) {
  float sunlit = min(1.0, reflectedLight.directDiffuse.g / max(0.04, diffuseColor.g));
  float glint = smoothstep(0.977, 0.999, dot(reflect(-eye, up), sun));
  float crest = smoothstep(0.65, 1.48, wave) * fine;
  outgoingLight += vec3(1., 0.96, 0.78) * (sunlit * glint * (0.12 + 1.28 * crest));
  if (fine > 0.0 && band > -0.69) {
    // Two staggered grids make broad, six-sided pools of light. Bend the
    // corners with the waves and let just a few of their edges catch the sun.
    vec2 tile = p * vec2(0.72, 0.59) + 0.17 * sin(p.yx * 2.1 + time * vec2(0.8, -0.64));
    vec2 span = vec2(1.0, 1.73205);
    vec2 a = mod(tile, span) - 0.5 * span;
    vec2 b = mod(tile + 0.5 * span, span) - 0.5 * span;
    vec2 cell = abs(dot(a, a) < dot(b, b) ? a : b);
    float lip = max(cell.x, dot(cell, vec2(0.5, 0.866025)));
    float caustic = smoothstep(0.37, 0.49, lip) * smoothstep(-0.45, 0.85, band + 0.24 * bend);
    outgoingLight += vec3(0.38, 0.96, 1.) * (sunlit * fine * caustic * (0.15 + 0.24 * shore));
  }
}
// A soft pool directly under each airborne fish. Broaden and lighten it
// towards the top of the arc. The sign of the scale picks the long axis.
for (int i = 0; i < ${MAX_FISH}; i++) {
  vec4 fish = fishShadows[i];
  if (fish.z == 0.) break;
  vec2 offset = vWater.xz - fish.xy + sun.xz * (0.18 * fish.w);
  vec2 radius = (vec2(0.45, 0.19) + 0.15 * fish.w) * abs(fish.z);
  vec2 local = (fish.z < 0. ? offset.yx : offset) / radius;
  float shade = (1. - smoothstep(0., 1., dot(local, local))) * (0.42 - 0.18 * fish.w);
  outgoingLight *= 1. - shade * vec3(1., 0.85, 0.68);
}
`;

/**
 * Lightweight water lighting for distant vista water and Low quality: skips derivatives, ripple loops, and fine foam.
 */
export const WATER_LIGHT_FAST = `
vec2 p = pixel(vWater.xz);
float shore = bands(smoothstep(0.0, 0.92, vWater.w), 5.0);
float band = sin(dot(p, vec2(0.29, -0.17)) - time * 0.4);
float tone = bands(0.92 + 0.08 * band, 10.0);
vec3 eye = normalize(cameraPosition - vWater.xyz);
float g1 = 1.0 - clamp(eye.y, 0.0, 1.0);
float g2 = g1 * g1;
float grazing = g2 * g2;
normal = viewMatrix[1].xyz;
diffuseColor.rgb = lagoon(shore, tone, grazing, day);
`;
