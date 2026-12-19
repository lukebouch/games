import { AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, FloatType, LineSegments, RedFormat, ShaderMaterial, Vector2, type Texture } from 'three';
import type { World } from './world.ts';
import { Reflection } from './reflection.ts';

// Both the rain and the wet finish read the same canopy. A roof shields everything below it.
export function canopy(w: World) {
  const width = w.w * 2, height = w.d * 2;
  const top = new Float32Array(width * height);
  for (let z = 0; z < height; z++) for (let x = 0; x < width; x++) top[z * width + x] = w.terrain.h[(z >> 1) * w.w + (x >> 1)];
  for (const b of w.boxes) {
    if (b.hide || b.axle || b.x1 - b.x0 < 0.45 || b.z1 - b.z0 < 0.45) continue;
    const x0 = Math.max(0, Math.round(2 * b.x0) + w.w), x1 = Math.min(width, Math.round(2 * b.x1) + w.w);
    const z0 = Math.max(0, Math.round(2 * b.z0) + w.d), z1 = Math.min(height, Math.round(2 * b.z1) + w.d);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const i = z * width + x;
      top[i] = Math.max(top[i], b.y1);
    }
  }
  const tex = new DataTexture(top, width, height, RedFormat, FloatType);
  tex.needsUpdate = true;
  return tex;
}

/** Lantern Express's main streets are at sea level. One clipped view covers all their puddles. */
export class Rain {
  mirror = new Reflection();
  uniforms;
  streaks;
  constructor(w: World, drift: { value: number }) {
    this.uniforms = {
      roof: { value: canopy(w) }, fieldSize: { value: new Vector2(w.w, w.d) },
      puddles: { value: null as Texture | null }, streetProjection: this.mirror.projection, reflected: this.mirror.enabled,
    };
    // Drop positions wrap around the eye in world space, so strafing doesn't drag rain along.
    const g = new BufferGeometry(), points = new Float32Array(5200 * 6);
    for (let i = 0; i < points.length; i += 6) {
      const x = Math.random() * 36, y = Math.random() * 18, z = Math.random() * 36;
      points.set([x, y, z, x, y + 0.19, z], i);
    }
    g.setAttribute('position', new BufferAttribute(points, 3));
    this.streaks = new LineSegments(g, new ShaderMaterial({
      uniforms: { ...this.uniforms, drift }, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `
uniform sampler2D roof;
uniform vec2 fieldSize;
uniform float drift;
varying float strength;
void main() {
  float tip = float(gl_VertexID % 2);
  vec3 size = vec3(36., 18., 36.);
  vec3 p = position - vec3(0., tip * 0.19, 0.) + vec3(1.2, -12., 0.3) * drift;
  vec3 d = mod(p - cameraPosition + size * 0.5, size) - size * 0.5;
  p = cameraPosition + d;
  float stop = texture2D(roof, p.xz / fieldSize + 0.5).r;
  strength = smoothstep(0.0, 0.15, p.y - stop) * (1.0 - smoothstep(8., 17., length(d))) * smoothstep(0.5, 2., length(d));
  p += vec3(-0.019, 0.19, -0.005) * tip;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
      fragmentShader: `
varying float strength;
void main() {
  gl_FragColor = vec4(vec3(0.49, 0.66, 0.94), strength * 0.095);
}`,
    }));
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 2;
  }
  dispose() {
    this.streaks.removeFromParent();
    this.streaks.geometry.dispose();
    this.streaks.material.dispose();
    this.uniforms.roof.value.dispose();
    this.mirror.dispose();
  }
}
