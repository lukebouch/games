// Flashlights and the lights on guns: the lights they cast, and the haze and flare of each beam.
import {
  AdditiveBlending,
  BufferAttribute,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Frustum,
  Mesh,
  MeshBasicMaterial,
  Scene,
  Sphere,
  SpotLight,
  Sprite,
  SpriteMaterial,
  WebGLRenderer,
} from 'three';
import { BEAM, BEAM_FAR } from './numbers.ts';
import { cast, type World } from './world.ts';
import type { Lamp, Shining } from './lamps.ts';
import { SCOPE, seen, THERMAL, type Vision } from './shading.ts';

/**
 * Someone's light, from their eye, and how it shines. `mine` is the one at the camera, which needs no shadows: whatever
 * it can't reach can't be seen.
 */
export type Beam = Shining & Lamp & { mine: boolean; hideGlare?: boolean };
/** Other people's lights that light things up. Any more are only seen shining. */
const CAST = 4;
const SHAFTS = 7;
const SHAFT = 6;
/** The lights that are on, and what can be seen of them. */
export class Beams {
  private own = new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5);
  private spots = Array.from({ length: CAST }, () => new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5));
  private spotKey = Array.from({ length: CAST }, () => ({
    x: NaN,
    y: NaN,
    z: NaN,
    yaw: NaN,
    pitch: NaN,
    angle: NaN,
    far: NaN,
  }));
  private cone = new CylinderGeometry(0.05, SHAFT * Math.tan(0.31), SHAFT, 14, 1, true);
  private haze = new MeshBasicMaterial({
    color: '#b9b095',
    vertexColors: true,
    transparent: true,
    opacity: 0.13,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  });
  private glow: DataTexture;
  private shafts: { cone: Mesh; flare: Sprite }[] = [];
  private gl: WebGLRenderer;
  private bound = new Sphere();
  constructor(gl: WebGLRenderer, scene: Scene) {
    this.gl = gl;
    const N = 32;
    const px = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      const d = Math.hypot((i % N) - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2);
      const v = Math.max(0, 1 - d) ** 2 + (d < 0.16 ? 0.6 : 0);
      px.fill(Math.min(255, v * 255), i * 4, i * 4 + 4);
    }
    this.glow = new DataTexture(px, N, N);
    this.glow.needsUpdate = true;
    // Its tip at the middle, opening along -z, and fading as it goes.
    this.cone.translate(0, -SHAFT / 2, 0);
    this.cone.rotateX(Math.PI / 2);
    const p = this.cone.getAttribute('position');
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(Math.abs(p.getZ(i)) < 0.1 ? 1 : 0, i * 3, i * 3 + 3);
    this.cone.setAttribute('color', new BufferAttribute(c, 3));
    for (const s of this.spots) {
      s.castShadow = true;
      s.shadow.mapSize.set(512, 512);
      s.shadow.bias = -0.0008;
      s.shadow.normalBias = 0.03;
      s.shadow.camera.near = 0.1;
      s.shadow.autoUpdate = false;
    }
    for (const s of [this.own, ...this.spots]) scene.add(s, s.target);
    for (let i = 0; i < SHAFTS; i++) {
      const cone = new Mesh(this.cone, this.haze);
      const flare = new Sprite(
        new SpriteMaterial({
          map: this.glow,
          color: '#fff6df',
          blending: AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      );
      cone.frustumCulled = false;
      cone.rotation.order = 'YXZ';
      this.shafts.push({ cone, flare });
      scene.add(cone, flare);
    }
  }
  // No flashlights in mirrors. Leave lights in the scene so three keeps the same
  // shader program and still updates their shadow maps for the main view.
  get reflectionSkip() {
    return this.shafts.flatMap(s => [s.cone, s.flare]);
  }
  private lights = [this.own, ...this.spots];
  private levels = new Float64Array(this.lights.length);
  private savedCast = 0;
  private savedOwn = 0;
  mute(muted: boolean) {
    if (muted) {
      this.savedCast = seen.castSpots.value;
      this.savedOwn = seen.ownSpot.value;
      seen.castSpots.value = 0;
      seen.ownSpot.value = 0;
    } else {
      seen.castSpots.value = this.savedCast;
      seen.ownSpot.value = this.savedOwn;
    }
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i];
      if (muted) {
        this.levels[i] = light.intensity;
        light.intensity = 0;
      } else {
        light.intensity = this.levels[i];
      }
    }
  }
  private rr = 0;
  private aim(s: SpotLight, b: Beam) {
    s.angle = b.angle;
    s.distance = b.far;
    s.penumbra = b.soft;
    s.intensity = b.power;
    const c = Math.cos(b.pitch);
    s.position.set(b.x, b.y, b.z);
    s.target.position.set(b.x - Math.sin(b.yaw) * c, b.y + Math.sin(b.pitch), b.z - Math.cos(b.yaw) * c);
  }
  show(
    w: World,
    all: readonly Beam[],
    cam: { x: number; y: number; z: number },
    vision: Vision,
    frustum: Frustum,
    maxDist: number,
    maxCast = CAST,
  ) {
    let mine: Beam | undefined;
    const rest: { b: Beam; d: number }[] = [];
    for (const b of all) {
      if (b.mine) {
        mine = b;
        continue;
      }
      const d = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z);
      if (d > maxDist + b.far) continue;
      // Sphere around the beam's illuminated reach: skip lights completely outside the camera frustum.
      const c = Math.cos(b.pitch);
      const half = b.far * 0.5;
      this.bound.center.set(
        b.x - Math.sin(b.yaw) * c * half,
        b.y + Math.sin(b.pitch) * half,
        b.z - Math.cos(b.yaw) * c * half,
      );
      this.bound.radius = half + 1.5;
      if (!frustum.intersectsSphere(this.bound)) continue;
      rest.push({ b, d });
    }
    rest.sort((p, q) => p.d - q.d);
    this.own.intensity = 0;
    const ownOn = !!mine && vision !== THERMAL;
    if (ownOn && mine) this.aim(this.own, mine);
    let castOn = 0;
    let updates = 0;
    const maxUpdates = maxCast <= 2 ? 1 : 2;
    const start = this.rr++ % CAST;
    for (let step = 0; step < CAST; step++) {
      const i = (start + step) % CAST;
      const s = this.spots[i];
      const b = i < maxCast ? rest[i]?.b : undefined;
      const k = this.spotKey[i];
      if (!b || vision === THERMAL) {
        s.intensity = 0;
        continue;
      }
      castOn = Math.max(castOn, i + 1);
      this.aim(s, b);
      const moved =
        Number.isNaN(k.x) ||
        Math.abs(b.x - k.x) + Math.abs(b.y - k.y) + Math.abs(b.z - k.z) > 0.03 ||
        Math.abs(b.yaw - k.yaw) + Math.abs(b.pitch - k.pitch) > 0.012 ||
        Math.abs(b.angle - k.angle) > 0.005 ||
        Math.abs(b.far - k.far) > 0.1;
      if (moved && updates < maxUpdates) {
        k.x = b.x;
        k.y = b.y;
        k.z = b.z;
        k.yaw = b.yaw;
        k.pitch = b.pitch;
        k.angle = b.angle;
        k.far = b.far;
        s.shadow.needsUpdate = true;
        this.gl.shadowMap.needsUpdate = true;
        updates++;
      }
    }
    seen.castSpots.value = castOn;
    seen.ownSpot.value = ownOn ? 1 : 0;
    this.haze.color.set(vision === SCOPE ? '#3cff6a' : '#b9b095');
    this.shafts.forEach(({ cone, flare }, i) => {
      const r = rest[i];
      // The front camera looks straight into our own light. Keep the spot
      // and the glowing lens on the model, with the face clear behind it.
      cone.visible = flare.visible = !!r && !r.b.hideGlare && vision !== THERMAL;
      if (!r || !cone.visible) return;
      const { b, d } = r;
      const c = Math.cos(b.pitch);
      const dx = -Math.sin(b.yaw) * c;
      const dy = Math.sin(b.pitch);
      const dz = -Math.cos(b.yaw) * c;
      const h = cast(w, b.x, b.y, b.z, dx, dy, dz, SHAFT + 1);
      const out = Math.min(0.9, Math.max(0, (h ? h.dist : 9) - 0.05));
      const x = b.x + dx * out;
      const y = b.y - 0.3 + dy * out;
      const z = b.z + dz * out;
      cone.position.set(x, y, z);
      cone.rotation.set(b.pitch, b.yaw, 0);
      const l = Math.max(0.02, Math.min(1, ((h ? h.dist : SHAFT + 1) - out) / SHAFT));
      // The haze is as wide as the beam's bright middle.
      const wide = Math.tan(Math.min(1.2, b.angle * 0.39)) / Math.tan(0.31);
      cone.scale.set(l * wide, l * wide, l);
      // Blinding when it points at you, and only a lit lens from the side.
      const to = d
        ? (dx * (cam.x - x) + dy * (cam.y - y) + dz * (cam.z - z)) /
          Math.max(0.1, Math.hypot(cam.x - x, cam.y - y, cam.z - z))
        : 0;
      const size =
        to > -0.2
          ? (0.3 + 2.4 * Math.max(0, to) ** ((6 * BEAM) / b.angle) * Math.min(1, 0.4 + d / 14)) * Math.sqrt(b.power / 7)
          : 0;
      flare.visible = size > 0;
      const near = Math.min(0.3, d / 4) / Math.max(0.1, d);
      flare.position.set(x + (cam.x - x) * near, y + (cam.y - y) * near, z + (cam.z - z) * near);
      flare.scale.set(size, size, 1);
      flare.material.color.set(vision === SCOPE ? '#a8ffbe' : '#fff6df');
    });
  }
  dispose(scene: Scene) {
    for (const s of [this.own, ...this.spots]) {
      scene.remove(s, s.target);
      s.dispose();
    }
    for (const { cone, flare } of this.shafts) {
      scene.remove(cone, flare);
      flare.material.dispose();
    }
    this.cone.dispose();
    this.haze.dispose();
    this.glow.dispose();
  }
}
