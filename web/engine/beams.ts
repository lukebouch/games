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
/** Beams in the haze that are drawn at the most, and how long each is, in metres. */
const SHAFTS = 7;
const SHAFT = 6;

type Point = { x: number; y: number; z: number };
/** Someone else's light, and how far off they are. */
type Other = { beam: Beam; away: number };
/** One as it is seen: its haze, and the bright lens it comes from. */
type Shaft = { cone: Mesh; flare: Sprite };

/** A soft round light with a bright middle. */
function lens() {
  const N = 32;
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const d = Math.hypot((i % N) - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2);
    const v = Math.max(0, 1 - d) ** 2 + (d < 0.16 ? 0.6 : 0);
    px.fill(Math.min(255, v * 255), i * 4, i * 4 + 4);
  }
  const t = new DataTexture(px, N, N);
  t.needsUpdate = true;
  return t;
}

/** A cone with its tip at the middle, opening along -z, and fading as it goes. */
function shaft() {
  const g = new CylinderGeometry(0.05, SHAFT * Math.tan(0.31), SHAFT, 14, 1, true);
  g.translate(0, -SHAFT / 2, 0);
  g.rotateX(Math.PI / 2);
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(Math.abs(p.getZ(i)) < 0.1 ? 1 : 0, i * 3, i * 3 + 3);
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}

const AIM = ['x', 'y', 'z', 'yaw', 'pitch', 'angle', 'far'] as const;
type Aim = Record<(typeof AIM)[number], number>;

/** Whether a light has moved enough for its shadows to look wrong. */
const moved = (now: Aim, then: Aim) =>
  Number.isNaN(then.x) ||
  Math.abs(now.x - then.x) + Math.abs(now.y - then.y) + Math.abs(now.z - then.z) > 0.03 ||
  Math.abs(now.yaw - then.yaw) + Math.abs(now.pitch - then.pitch) > 0.012 ||
  Math.abs(now.angle - then.angle) > 0.005 ||
  Math.abs(now.far - then.far) > 0.1;

/**
 * How wide the flare of a light looks, in metres: blinding when it points at you, and only a lit lens from the side.
 */
function flareSize({ beam, away }: Other, towards: number) {
  if (towards <= -0.2) return 0;
  const glare = Math.max(0, towards) ** ((6 * BEAM) / beam.angle);
  return (0.3 + 2.4 * glare * Math.min(1, 0.4 + away / 14)) * Math.sqrt(beam.power / 7);
}

/** Puts a shaft where the light comes out, just past whoever holds it, and as far as the first thing it hits. */
function pose({ cone, flare }: Shaft, w: World, other: Other, cam: Point) {
  const { beam: b, away } = other;
  const level = Math.cos(b.pitch);
  const dx = -Math.sin(b.yaw) * level;
  const dy = Math.sin(b.pitch);
  const dz = -Math.cos(b.yaw) * level;
  const hit = cast(w, b.x, b.y, b.z, dx, dy, dz, SHAFT + 1);
  const out = Math.min(0.9, Math.max(0, (hit ? hit.dist : 9) - 0.05));
  const x = b.x + dx * out;
  const y = b.y - 0.3 + dy * out;
  const z = b.z + dz * out;
  cone.position.set(x, y, z);
  cone.rotation.set(b.pitch, b.yaw, 0);
  const length = Math.max(0.02, Math.min(1, ((hit ? hit.dist : SHAFT + 1) - out) / SHAFT));
  // The haze is as wide as the beam's bright middle.
  const wide = Math.tan(Math.min(1.2, b.angle * 0.39)) / Math.tan(0.31);
  cone.scale.set(length * wide, length * wide, length);
  const [ex, ey, ez] = [cam.x - x, cam.y - y, cam.z - z];
  const towards = away ? (dx * ex + dy * ey + dz * ez) / Math.max(0.1, Math.hypot(ex, ey, ez)) : 0;
  const size = flareSize(other, towards);
  flare.visible = size > 0;
  const near = Math.min(0.3, away / 4) / Math.max(0.1, away);
  flare.position.set(x + ex * near, y + ey * near, z + ez * near);
  flare.scale.set(size, size, 1);
}

/** The lights that are on, and what can be seen of them. */
export class Beams {
  private own = new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5);
  private spots = Array.from({ length: CAST }, () => new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5));
  /** How each of them was when its shadows were last drawn. */
  private shadowed = Array.from({ length: CAST }, () => ({
    x: NaN,
    y: NaN,
    z: NaN,
    yaw: NaN,
    pitch: NaN,
    angle: NaN,
    far: NaN,
  }));
  private cone = shaft();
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
  private shafts: Shaft[] = [];
  private gl: WebGLRenderer;
  private bound = new Sphere();
  constructor(gl: WebGLRenderer, scene: Scene) {
    this.gl = gl;
    this.glow = lens();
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
  /** Which spot's shadows may be drawn again first. */
  private turn = 0;
  private aim(s: SpotLight, b: Beam) {
    s.angle = b.angle;
    s.distance = b.far;
    s.penumbra = b.soft;
    s.intensity = b.power;
    const c = Math.cos(b.pitch);
    s.position.set(b.x, b.y, b.z);
    s.target.position.set(b.x - Math.sin(b.yaw) * c, b.y + Math.sin(b.pitch), b.z - Math.cos(b.yaw) * c);
  }
  /**
   * Shows everyone's lights as they are now, from `cam`. None further off than `maxDist` is seen, and the nearest
   * `maxCast` light things up.
   */
  show(w: World, all: readonly Beam[], cam: Point, vision: Vision, frustum: Frustum, maxDist: number, maxCast = CAST) {
    // Through the binoculars there is only heat.
    const dark = vision === THERMAL;
    const mine = dark ? undefined : all.findLast(b => b.mine);
    const others = this.others(all, cam, frustum, maxDist);
    this.own.intensity = 0;
    if (mine) this.aim(this.own, mine);
    seen.castSpots.value = this.light(dark ? [] : others.slice(0, maxCast), maxCast <= 2 ? 1 : 2);
    seen.ownSpot.value = mine ? 1 : 0;
    const scoped = vision === SCOPE;
    this.haze.color.set(scoped ? '#3cff6a' : '#b9b095');
    this.shafts.forEach((shaft, i) => {
      const { cone, flare } = shaft;
      const other = others[i];
      // The front camera looks straight into our own light. Keep the spot
      // and the glowing lens on the model, with the face clear behind it.
      cone.visible = flare.visible = !!other && !other.beam.hideGlare && !dark;
      if (!cone.visible) return;
      pose(shaft, w, other, cam);
      flare.material.color.set(scoped ? '#a8ffbe' : '#fff6df');
    });
  }

  /** Other people's lights whose reach is in view, nearest first. */
  private others(all: readonly Beam[], cam: Point, frustum: Frustum, maxDist: number) {
    const others: Other[] = [];
    for (const beam of all) {
      if (beam.mine) continue;
      const away = Math.hypot(beam.x - cam.x, beam.y - cam.y, beam.z - cam.z);
      if (away > maxDist + beam.far) continue;
      // Sphere around the beam's illuminated reach: skip lights completely outside the camera frustum.
      const level = Math.cos(beam.pitch);
      const half = beam.far * 0.5;
      this.bound.center.set(
        beam.x - Math.sin(beam.yaw) * level * half,
        beam.y + Math.sin(beam.pitch) * half,
        beam.z - Math.cos(beam.yaw) * level * half,
      );
      this.bound.radius = half + 1.5;
      if (frustum.intersectsSphere(this.bound)) others.push({ beam, away });
    }
    return others.sort((p, q) => p.away - q.away);
  }

  /**
   * Has the spots light the field as these do, and returns how many are on. Shadows are drawn again for those that have
   * moved, but only so many a frame, and each spot is first in its turn.
   */
  private light(casting: readonly Other[], updates: number) {
    let on = 0;
    const first = this.turn++ % CAST;
    for (let step = 0; step < CAST; step++) {
      const i = (first + step) % CAST;
      const spot = this.spots[i];
      const beam = casting[i]?.beam;
      if (!beam) {
        spot.intensity = 0;
        continue;
      }
      on = Math.max(on, i + 1);
      this.aim(spot, beam);
      const last = this.shadowed[i];
      if (!updates || !moved(beam, last)) continue;
      for (const k of AIM) last[k] = beam[k];
      spot.shadow.needsUpdate = true;
      this.gl.shadowMap.needsUpdate = true;
      updates--;
    }
    return on;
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
