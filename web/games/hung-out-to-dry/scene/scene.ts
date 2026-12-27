// The island and everything over it, drawn with three.js. Only flight.ts may import this, or everyone would download
// three.js.
import {
  DirectionalLight,
  DoubleSide,
  Fog,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  type Object3D,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import * as look from './look.ts';
import { grain } from './grain.ts';
import { painted, weather } from './paint.ts';
import { FAR, NEAR, Painting } from './painting.ts';
import { V } from '../plane/parts.ts';
import { Hangar } from '../plane/hangar.ts';
import { Heavens } from './heavens.ts';
import { Hoops } from './hoop.ts';
import { Island, type Built } from './island.ts';
import { Pace } from './pace.ts';
import { Puffs } from '../marks/puffs.ts';
import { Strokes } from '../marks/strokes.ts';
import { Village } from './village.ts';
import { Washing } from '../line/washing.ts';
import { Wreck } from '../plane/wreck.ts';
import { Display } from '../../../kit/three/display.ts';
import { easing, saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';

/** Each kind of thing in it has a file of its own. This has the light, the camera, and what draws it all. */
export class World {
  readonly cam = new PerspectiveCamera(58, 16 / 9, NEAR, FAR);
  readonly canvas: HTMLCanvasElement;
  readonly planes: Hangar;
  readonly washing: Washing;
  readonly puffs: Puffs;
  readonly strokes: Strokes;
  readonly wreck: Wreck;
  readonly hoops: Hoops;
  private island: Island | null = null;
  private village: Village | null = null;
  private heavens: Heavens;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private art: Painting;
  private noise = grain();
  private time = { value: 0 };
  private aloft: Vector3[] = [];
  private sun = new DirectionalLight(look.LIGHT.sun, look.LIGHT.strength);
  private craftMat = painted({ craft: true, vertexColors: true, side: DoubleSide });
  private display: Display;
  private pace: Pace;
  private drew = 0;

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement, lost: (on: boolean) => void) {
    this.canvas = canvas;
    const test = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    const strong = !!test;
    test?.getExtension('WEBGL_lose_context')?.loseContext();
    this.display = new Display(
      { canvas, antialias: false, alpha: false, depth: false, stencil: false },
      {
        lost: () => lost(true),
        restored: () => {
          this.heavens.repaint();
          this.sunlight();
          this.first = true;
          lost(false);
        },
      },
    );
    this.gl = this.display.gl;
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.pace = new Pace(strong ? Math.min(devicePixelRatio || 1, 1.5) : 0.6, strong);
    this.art = new Painting(this.gl, this.noise, strong ? 4 : 0);
    this.art.brushed = strong;
    const s = this.sun;
    const dir = V(...look.SUN).normalize();
    const big = strong ? 4096 : 1024;
    s.position.copy(dir).multiplyScalar(900);
    s.castShadow = true;
    s.shadow.autoUpdate = false;
    s.shadow.mapSize.set(
      Math.min(big, this.gl.capabilities.maxTextureSize),
      Math.min(big, this.gl.capabilities.maxTextureSize),
    );
    Object.assign(s.shadow.camera, { left: -640, right: 640, top: 480, bottom: -480, near: 50, far: 2000 });
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 1;
    s.shadow.radius = 1.4;
    this.scene.add(s, s.target, new HemisphereLight(look.LIGHT.sky, look.LIGHT.ground, look.LIGHT.ambient));
    weather.cloudNoise.value = this.noise;
    weather.drift.value = 0;
    this.scene.fog = new Fog(look.LIGHT.haze, ...look.FOG);
    this.heavens = new Heavens(this.gl, this.scene, strong);

    this.planes = new Hangar(this.scene, this.time);
    this.washing = new Washing(this.scene, this.craftMat);
    this.puffs = new Puffs(this.scene, this.time);
    this.strokes = new Strokes(this.scene, this.cam.position);
    this.wreck = new Wreck(this.scene, this.puffs, this.time);
    this.hoops = new Hoops(this.scene);
  }
  private sunlight() {
    this.sun.shadow.needsUpdate = true;
    this.gl.shadowMap.needsUpdate = true;
  }
  setLand(b: Built) {
    this.island = new Island(this.scene, b, this.noise, this.time);
    this.village = new Village(this.scene, b.shade, this.time, this.noise);
    this.sunlight();
  }
  /** Before a frame's planes and washing are put in. */
  begin() {
    this.planes.begin(this.cam);
    this.washing.begin(this.cam.position);
    this.strokes.begin();
  }

  render(dt: number, width: number, height: number) {
    if (this.display.lost || !width || !height || !this.island) return;
    // By the clock, as `dt` is never more than a tenth of a second, however long a frame took.
    const now = performance.now();
    const took = (now - this.drew) / 1000;
    this.drew = now;
    this.pace.frame(took);
    const brushed = this.pace.brushed && !easing();
    if (this.art.brushed !== brushed) this.art.brushed = brushed;
    const slow = still() ? dt * 0.25 : dt;
    this.time.value = (this.time.value + slow) % 1000;
    // Kept apart from the flapping clock, which wraps, so the clouds never jump.
    weather.drift.value += still() ? 0 : dt;
    // The battery saver draws no more pixels than CSS does, as in every game.
    const most = easing() ? 0.6 : saving() ? 1 : Infinity;
    if (this.display.fit(width, height, Math.min(most, this.pace.ratio))) {
      this.art.size(this.canvas.width, this.canvas.height);
      this.cam.aspect = width / height;
    }
    this.cam.updateProjectionMatrix();
    const p = this.cam.position;
    this.washing.end();
    this.strokes.end();
    this.wreck.update(dt);
    this.puffs.update(dt, p);
    this.heavens.update(p);
    this.village!.update(this.time.value, slow, this.planes.aloft(this.aloft));
    this.planes.nearest(weather.gusts.value, weather.noses.value);
    this.island.update(p);
    this.gl.info.reset();
    if (this.first) this.rehearse();
    this.art.render(() => this.gl.render(this.scene, this.cam));
  }
  private first = true;
  /**
   * Draws one of everything behind the first real frame, as a browser only gets a material ready when it is first
   * drawn, which can take long enough to see.
   */
  private rehearse() {
    this.first = false;
    const all: Object3D[] = [
      ...this.hoops.groups,
      ...this.hoops.groups.flatMap(g => g.children),
      this.hoops.beam,
      ...this.puffs.hidden,
      ...this.strokes.hidden,
      ...this.island!.trees,
      ...this.village!.still,
    ];
    const was = all.map(o => [o.visible, o.frustumCulled] as const);
    const counts = [...this.planes.counted, ...this.washing.counted, ...this.puffs.counted, ...this.wreck.counted];
    const n = counts.map(m => m.count);
    for (const o of all) {
      o.visible = true;
      o.frustumCulled = false;
    }
    for (const m of counts) m.count = 1;
    const shadow = this.sun.shadow.needsUpdate;
    const map = this.gl.shadowMap.needsUpdate;
    this.art.render(() => this.gl.render(this.scene, this.cam));
    this.sun.shadow.needsUpdate = shadow;
    this.gl.shadowMap.needsUpdate = map;
    all.forEach((o, i) => {
      [o.visible, o.frustumCulled] = was[i];
    });
    counts.forEach((m, i) => {
      m.count = n[i];
    });
  }
  stats() {
    const { calls, triangles } = this.gl.info.render;
    const { geometries, textures } = this.gl.info.memory;
    return {
      calls,
      triangles,
      geometries,
      textures,
      ratio: this.pace.ratio,
      brushed: this.art.brushed,
      width: this.canvas.width,
      height: this.canvas.height,
    };
  }
  dispose() {
    for (const t of [
      this.planes,
      this.washing,
      this.puffs,
      this.strokes,
      this.wreck,
      this.hoops,
      this.heavens,
      this.island,
      this.village,
      this.craftMat,
      this.noise,
    ])
      t?.dispose();
    this.sun.dispose();
    this.art.dispose();
    this.display.dispose();
  }
}
