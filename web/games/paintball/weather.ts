// Ultra's weather moves in world space. The sky, the light on surfaces and the
// light scattered along a sightline all sample the same bank of clouds.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, type Color, DataTexture, type DirectionalLight, DoubleSide, FloatType, InstancedBufferGeometry, LinearFilter, Mesh, Points, RepeatWrapping, RGBAFormat, RGFormat, type Scene, ShaderMaterial, type Texture, Vector3 } from 'three';
import { GRASS } from './kit.ts';
import type { World } from './world.ts';

function randomSequence(seed: number) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

export function cloudNoise() {
  // Two seamless scales of value noise. Bake the octaves once, so a ray step
  // can sample the whole bank with just a few bilinear lookups.
  const size = 256, data = new Uint8Array(size * size * 2);
  const grid = Float32Array.from({ length: size * size }, randomSequence(431));
  const ease = (t: number) => t * t * (3 - 2 * t);
  function noise(x: number, y: number, n: number) {
    const u = x * n / size, v = y * n / size, i = Math.floor(u), j = Math.floor(v);
    const t = ease(u - i), s = ease(v - j);
    const row = (z: number) => grid[z * size + i] * (1 - t) + grid[z * size + (i + 1) % n] * t;
    return row(j) * (1 - s) + row((j + 1) % n) * s;
  }
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const a = noise(x, y, 8), b = noise(x, y, 16), c = noise(x, y, 32), d = noise(x, y, 64);
    data[i++] = 255 * (.53 * a + .27 * b + .14 * c + .06 * d);
    data[i++] = 255 * (.59 * c + .28 * d + .13 * noise(x, y, 128));
  }
  const tex = new DataTexture(data, size, size, RGFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** A metre per texel. Mist collects over water and in open low ground. Keep
 * grass out of the creek bed, buildings and paving, even on a grassy map. */
export function weatherGround(w: World) {
  const data = new Float32Array(w.w * w.d * 4);
  const grasses = new Set<string>([...GRASS.flat(), ...w.backdrop.ground]);
  for (let i = 0; i < w.terrain.h.length; i++) {
    const y = w.terrain.h[i], c = w.terrain.cap[i], colour = parseInt(c.slice(1), 16);
    data[4 * i] = y;
    data[4 * i + 1] = (.36 + .36 * (w.backdrop.land?.mist ?? 0)) / (1 + .08 * Math.max(0, y));
    if (grasses.has(c) && (colour >> 8 & 255) > (colour >> 16)) data[4 * i + 2] = colour;
  }
  for (const q of w.water) {
    for (let z = Math.max(0, Math.ceil(q.z0 + w.d / 2 - .5)); z < Math.min(w.d, q.z1 + w.d / 2 - .5); z++) {
      for (let x = Math.max(0, Math.ceil(q.x0 + w.w / 2 - .5)); x < Math.min(w.w, q.x1 + w.w / 2 - .5); x++) {
        const j = 4 * (z * w.w + x);
        if (data[j] >= q.y) continue;
        data[j] = q.y; data[j + 1] = 1; data[j + 2] = 0;
      }
    }
  }
  const { start, ids } = w.grid;
  for (let i = 0; i < w.w * w.d; i++) {
    const x = i % w.w - w.w / 2 + .5, z = Math.floor(i / w.w) - w.d / 2 + .5;
    for (let j = start[i]; j < start[i + 1]; j++) {
      const b = w.boxes[ids[j]];
      if (b.hide || b.y1 < data[i * 4] || x < b.x0 || x >= b.x1 || z < b.z0 || z >= b.z1) continue;
      if (b.y0 < data[i * 4] + .25) data[i * 4 + 2] = 0;
      if (b.y1 > data[i * 4] + .4 && !b.breeze) data[i * 4 + 1] = 0;
    }
  }
  // Thin floors and paving are decoration, so the collision grid misses them.
  // Clear every cell they touch, including fractional strips along the walls.
  for (const b of w.boxes) {
    if (!b.deco || b.hide || b.breeze || b.rx || b.ry || b.rz || b.y1 - b.y0 > .25 || b.x1 - b.x0 < .6 || b.z1 - b.z0 < .6) continue;
    const x0 = Math.max(0, Math.floor(b.x0 + w.w / 2 + 1e-6)), x1 = Math.min(w.w, b.x1 + w.w / 2 - 1e-6);
    const z0 = Math.max(0, Math.floor(b.z0 + w.d / 2 + 1e-6)), z1 = Math.min(w.d, b.z1 + w.d / 2 - 1e-6);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const i = 4 * (z * w.w + x);
      if (b.y0 < data[i] + .25 && b.y1 > data[i]) data[i + 2] = 0;
    }
  }
  const tex = new DataTexture(data, w.w, w.d, RGBAFormat, FloatType);
  tex.needsUpdate = true;
  return tex;
}

export const CLOUDS = `
uniform sampler2D weatherMap;
uniform float drift;
const float cloudBase = 96.;
vec2 weatherUV(vec2 p) {
  return (p - vec2(2.3, .82) * drift) / 680.;
}
// Project to the bulk of the layer. A soft penumbra leaves sky light in the shade.
float cloudCover(vec3 p, vec3 light) {
  vec2 uv = weatherUV(p.xz + (cloudBase + 10. - p.y) * light.xz / max(.1, light.y));
  return smoothstep(.455, .655, textureLod(weatherMap, uv, 0.).r);
}
// A large softbox overhead. Direct light comes and goes, bounced light stays.
float cloudLight(vec3 p, vec3 light) {
  return 1. - .52 * cloudCover(p, light);
}`;

/** Stepped cumulus for the presets below volumetric sky. Each bank is one draw.
 * Stack a few unequal puffs over a common base. Face and height give each one a
 * cool belly, a sunlit side and a pale cap even as the bank circles the valley. */
export function cloudBank(sun: Vector3, horizon: Color, seed: number, count: number, low: boolean) {
  const random = randomSequence(413 + seed * 71 + (low ? 31 : 0));
  const pos: number[] = [], nor: number[] = [], level: number[] = [], idx: number[] = [];
  const cube = new BoxGeometry(), v = cube.getAttribute('position'), n = cube.getAttribute('normal');
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996 + seed * .31;
    const r = low ? 300 + random() * 170 : 410 + random() * 630;
    const x = r * Math.cos(angle), z = r * Math.sin(angle);
    const y = low ? 43 + random() * 42 : 115 + random() * 195;
    const k = .9 + random() * 1.75, rise = low ? .3 : .5 + random() * .96;
    const turn = random() > .5;
    function block(dx: number, dy: number, dz: number, w: number, h: number, d: number) {
      const start = level.length;
      for (let j = 0; j < v.count; j++) {
        const u = v.getX(j), t = v.getY(j) + .5, a = v.getZ(j);
        pos.push(x + k * (turn ? dz + d * u : dx + w * u),
                 y + k * rise * (dy + h * t),
                 z + k * (turn ? dx + w * a : dz + d * a));
        nor.push(n.getX(j), n.getY(j), n.getZ(j));
        level.push(Math.min(1, (dy + h * t) / 24));
      }
      for (const j of cube.index!.array) idx.push(j + start);
    }
    const size = 46 + random() * 42;
    block(0, 0, 0, size, 6, 26);
    // A bank of mist below the ridges is intentionally thinner and flatter.
    const stacks = low ? 2 : Math.floor(3 + random() * 3);
    for (let j = 0; j < stacks; j++) {
      const f = (j + .25 + random() * .5) / stacks - .5;
      const dx = size * f, dz = (random() - .5) * 20;
      const w = 20 + random() * 14, h = 6 + random() * (1 - Math.abs(f)) * 18;
      const d = 22 + random() * 17, foot = .5 + random() * 4.5;
      block(dx, foot, dz, w, h, d);
      if (!low && h > 9) block(dx, foot + h, dz, w * .62, h * .42, d * .67);
    }
    if (!low && random() > .45) block(size * .7, 2, -4, 12 + random() * 14, 5, 16);
  }
  cube.dispose();
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('loft', new BufferAttribute(new Float32Array(level), 1));
  g.setIndex(idx);
  return new Mesh(g, new ShaderMaterial({
    transparent: low, depthWrite: !low,
    uniforms: { horizon: { value: horizon }, sun: { value: sun }, opacity: { value: low ? .19 : 1 } },
    vertexShader: `
attribute float loft;
uniform vec3 horizon, sun;
varying vec3 tint;
void main() {
  vec3 world = (modelMatrix * vec4(position, 1.)).xyz;
  vec3 dir = normalize(world - cameraPosition);
  vec3 face = mat3(modelMatrix) * normal;
  float sunset = 1. - smoothstep(.28, .7, sun.y);
  float halo = pow(max(0., dot(dir, sun)), 4.);
  float sunward = smoothstep(-.42, .72, dot(face, sun));
  vec3 shade = mix(vec3(.51, .68, .9), vec3(.51, .39, .61), sunset);
  vec3 cream = mix(vec3(1., .98, .89), vec3(1., .68, .46), sunset);
  float lit = clamp(.3 * loft + .18 + .58 * sunward + .17 * face.y, 0., 1.);
  tint = mix(shade, cream, lit) + halo * (cream * .45 + .12);
  tint = mix(tint, horizon, .08 + .48 * smoothstep(460., 1050., length(world)));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`,
    fragmentShader: `
varying vec3 tint;
uniform float opacity;
void main() {
  gl_FragColor = vec4(tint, opacity);
  #include <colorspace_fragment>
}`,
  }));
}

export const CLOUD_SKY = `
float density(vec3 p) {
  float h = (p.y - cloudBase) / 32.;
  vec2 uv = weatherUV(p.xz);
  vec2 field = textureLod(weatherMap, uv, 0.).rg;
  if (field.r < .29) return 0.;
  // Billows on two upright planes give the sides and undersides relief
  // independently of the horizontal footprint.
  vec2 side = textureLod(weatherMap, vec2(uv.x + .38 * uv.y, h * .056) * 2.4 + field.g * .035, 0.).rg;
  vec2 end = textureLod(weatherMap, vec2(uv.y - .45 * uv.x, h * .045) * 3.3 + side.r * .045 - drift * .0004, 0.).rg;
  float billows = dot(field.gg + side + end - 1.5, vec2(.092, .068));
  float dome = 2. * h - .75;
  float profile = .24 * dome * dome + .06 * h;
  return smoothstep(.445, .575, field.r + billows - profile) * smoothstep(0., .1, h) * (1. - smoothstep(.75, 1., h));
}
vec3 cloudSky(vec3 sky, vec3 dir) {
  if (dir.y < .055 || cameraPosition.y >= cloudBase + 32.) return sky;
  float start = max(0., (cloudBase - cameraPosition.y) / dir.y);
  float stride = ((cloudBase + 32. - cameraPosition.y) / dir.y - start) / 28.;
  // Break up horizon bands without a repeating screen-space pattern.
  vec3 hash = fract(gl_FragCoord.xyx * vec3(.1031, .103, .0973));
  hash += dot(hash, hash.yzx + 33.33);
  float phase = .36 + .28 * fract((hash.x + hash.y) * hash.z);
  float halo = pow(max(0., dot(dir, sun)), 8.);
  float sunset = 1. - smoothstep(.28, .7, sun.y);
  vec3 underside = mix(vec3(.34, .48, .69), vec3(.43, .31, .53), sunset);
  vec3 cap = mix(vec3(.92, .95, 1.), vec3(.99, .67, .54), sunset);
  vec3 col = vec3(0.);
  float transmit = 1.;
  for (int i = 0; i < 28; ++i) {
    vec3 p = cameraPosition + dir * (start + (float(i) + phase) * stride);
    float rho = density(p);
    if (rho <= .001) continue;
    float h = (p.y - cloudBase) / 32.;
    float light = exp(-2.6 * density(p + sun * 6.));
    vec3 shade = mix(underside, cap, h);
    vec3 glow = mix(sunlight, cap, .3) * (.61 + halo * .89) * light;
    float opacity = 1. - exp(-rho * stride * .22);
    col += transmit * opacity * (shade + glow);
    transmit *= 1. - opacity;
    if (transmit < .01) break;
  }
  return mix(sky, col + transmit * sky, smoothstep(.085, .32, dir.y));
}`;

// A slow gust front bends neighbouring plants together. The shorter waves
// flutter at different rates on different branches.
export const GUST = `
float gustAt(vec3 p, float t) {
  float along = dot(p.xz, vec2(.19, .068));
  float front = smoothstep(-.4, .9, sin(along - 1.45 * t + .65 * sin(p.z * .22 - t)));
  return front * (1. + .23 * sin(along * 4. + p.y * 2.3 - t * 5.)) + .12 * sin(p.x * 2.1 + p.z - t * 3.);
}`;

const OUTDOORS = `
${CLOUDS}
uniform sampler2D groundAir;
uniform vec3 lightDir;
uniform mat4 sunMatrix;
uniform highp sampler2DShadow sunDepth;
vec3 terrainAt(vec2 xz) {
  ivec2 size = textureSize(groundAir, 0);
  ivec2 cell = ivec2(floor(xz)) + size / 2;
  if (any(lessThan(cell, ivec2(0))) || any(greaterThanEqual(cell, size))) return vec3(0.);
  return texelFetch(groundAir, cell, 0).rgb;
}
float sunshine(vec3 p) {
  vec3 sc = (sunMatrix * vec4(p, 1.)).xyz;
  return texture(sunDepth, sc - vec3(0., 0., .00015)) * cloudLight(p, lightDir);
}`;

function meadow(uniforms: ShaderMaterial['uniforms']) {
  // Recycle a 72 m square of blades as the eye moves. Seed each by its world
  // cell, so nothing shifts underfoot and cost is independent of map size.
  const g = new InstancedBufferGeometry();
  g.instanceCount = 144 * 144;
  g.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, -.35, .6, 0, .35, .6, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const m = new ShaderMaterial({
    // Draw against the solid field, but leave its depth intact. Otherwise
    // each moving blade casts a flickering patch of screen-space occlusion.
    uniforms, side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    vertexShader: `
${OUTDOORS}
${GUST}
varying vec4 tint;
void main() {
  vec2 grid = floor(cameraPosition.xz * 2.) + vec2(gl_InstanceID % 144, gl_InstanceID / 144) - 72.;
  vec3 seed = fract(grid.xyx * vec3(.1031, .1030, .0973));
  seed += dot(seed, seed.yzx + 33.33);
  seed = fract((seed.xxy + seed.yzz) * seed.zyx);
  vec2 root = (grid + seed.xy) * .5;
  vec3 land = terrainAt(root);
  float dist = distance(root, cameraPosition.xz);
  if (land.z == 0. || dist >= 35.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = vec3(root.x, land.x, root.y);
  float h = position.y, scale = .55 + .65 * seed.z;
  float gust = gustAt(p, drift);
  vec2 side = vec2(cos(seed.y * 6.28), sin(seed.y * 6.28));
  p.xz += scale * (.062 * position.x * side + h * h * (side * .055 + vec2(.105, .038) * gust));
  p.y += scale * h * (.19 - .038 * gust) - .012;
  vec3 grass = vec3((ivec3(int(land.z)) >> ivec3(16, 8, 0)) & 255) / 255.;
  tint.rgb = grass * grass * (.32 + .94 * sunshine(p + vec3(0., .06, 0.))) * (.65 + h * .55);
  tint.rgb += vec3(.09, .075, .006) * h * h * seed.x;
  // Fade into the turf instead of shrinking into subpixel specks.
  tint.a = 1. - smoothstep(8., 35., dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `
varying vec4 tint;
void main() {
  gl_FragColor = tint;
  #include <colorspace_fragment>
}`,
  });
  return new Mesh(g, m);
}

function pollen(uniforms: ShaderMaterial['uniforms']) {
  const g = new BufferGeometry();
  const seeds = Float32Array.from({ length: 900 * 3 }, randomSequence(791));
  g.setAttribute('position', new BufferAttribute(seeds, 3));
  const m = new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `
${OUTDOORS}
varying float brightness;
void main() {
  vec3 span = vec3(22., 9., 22.);
  vec3 p = position * span + vec3(.38, -.07, .136) * drift;
  p += .34 * sin(position.yzx * 48. + drift * vec3(.61, .9, .72));
  vec3 offset = mod(p - cameraPosition + .5 * span, span) - .5 * span;
  p = cameraPosition + offset;
  vec3 land = terrainAt(p.xz);
  float d = length(offset);
  float fade = smoothstep(.65, 2., d) * (1. - smoothstep(6., 11., d)) * (1. - smoothstep(3., 4.5, abs(offset.y)));
  brightness = land.y > 0. && p.y > land.x ? fade * sunshine(p) * (.23 + position.z * .7) : 0.;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(13. / max(1., d), 2., 6.);
}`,
    fragmentShader: `
varying float brightness;
void main() {
  float glow = 1. - smoothstep(.04, .5, length(gl_PointCoord - .5));
  gl_FragColor = vec4(1.5, 1.18, .64, brightness * glow * glow);
  #include <colorspace_fragment>
}`,
  });
  return new Points(g, m);
}

export class Weather {
  readonly uniforms;
  private plants;
  private motes;
  constructor(w: World, scene: Scene, night: boolean, drift: { value: number }, sun: DirectionalLight) {
    this.uniforms = {
      weatherMap: { value: cloudNoise() }, groundAir: { value: weatherGround(w) },
      lightDir: { value: new Vector3(...w.sun) }, drift,
    };
    if (night) return;
    const sunDepth = { value: null as Texture | null };
    const uniforms = { ...this.uniforms, sunMatrix: { value: sun.shadow.matrix }, sunDepth };
    this.plants = meadow(uniforms);
    this.motes = pollen(uniforms);
    for (const mesh of [this.plants, this.motes]) {
      mesh.frustumCulled = false;
      mesh.onBeforeRender = () => { sunDepth.value = sun.shadow.map!.depthTexture; };
      scene.add(mesh);
    }
  }
  show(visible: boolean, calm: boolean) {
    if (this.plants) this.plants.visible = visible;
    if (this.motes) this.motes.visible = visible && !calm;
  }
  dispose() {
    this.uniforms.weatherMap.value.dispose();
    this.uniforms.groundAir.value.dispose();
    for (const mesh of [this.plants, this.motes]) {
      if (!mesh) continue;
      mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose();
    }
  }
}
