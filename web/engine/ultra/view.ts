// Ultra draws with three's WebGPU renderer, on a canvas of its own laid over the field's. Falls back to WebGL 2 where
// there is no WebGPU. Each frame it swaps the field's materials for twins written in three's shading language (TSL),
// and puts them back after. The field keeps drawing with WebGL whenever Ultra can't: the presets below it, and the
// night scope and binoculars.
import {
  Color,
  HalfFloatType,
  PerspectiveCamera,
  RenderPipeline,
  RenderTarget,
  Scene,
  WebGPURenderer,
  type DirectionalLight,
  type HemisphereLight,
  type Material,
  type Mesh,
  type NodeMaterial,
  type Object3D,
  type Vector3,
} from 'three/webgpu';
import { Fn, mix, mrt, output, pass, screenUV, texture, uniform, vec4, velocity } from 'three/tsl';
import type { Veil } from '../veil.ts';
import type { World } from '../world.ts';
import type { Ctx, Frame, Place } from './context.ts';
import { Lights } from './light.ts';
import { chain, update } from './post.ts';
import { syncUniforms, state } from './uniforms.ts';
import { twinOf } from './twins.ts';
import { prepare as prepareNight, relight } from './night.ts';
import { prepare as prepareOutdoors, regrow } from './outdoors.ts';
import { warmMirror } from './mirror.ts';
import { MOVERS, prepare as prepareMovers } from './movers.ts';

/** A camera that keeps the field's own view offset (the arrival shot) under the jitter TRAA adds. */
class Eye extends PerspectiveCamera {
  base: PerspectiveCamera['view'] = null;
  override setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number, width: number, height: number) {
    const b = this.base;
    if (b) {
      const k = fullWidth / b.fullWidth;
      x += b.offsetX * k;
      y += b.offsetY * k;
    }
    super.setViewOffset(fullWidth, fullHeight, x, y, width, height);
  }
  override clearViewOffset() {
    const b = this.base;
    if (b) super.setViewOffset(b.fullWidth, b.fullHeight, b.offsetX, b.offsetY, b.width, b.height);
    else super.clearViewOffset();
  }
  follow(cam: PerspectiveCamera) {
    this.position.copy(cam.position);
    this.quaternion.copy(cam.quaternion);
    this.fov = cam.fov;
    this.aspect = cam.aspect;
    this.near = cam.near;
    this.far = cam.far;
    this.zoom = cam.zoom;
    this.base = cam.view?.enabled ? { ...cam.view } : null;
    this.clearViewOffset();
    this.updateMatrixWorld();
  }
}

/** What the field gives Ultra to draw each frame. */
export type Draw = Frame & {
  near: Scene;
  nearCam: PerspectiveCamera;
  hands: boolean;
  sky: HemisphereLight;
  nearSun: DirectionalLight;
  nearSky: HemisphereLight;
  clear: Color;
  eye: Vector3;
  veil?: Veil;
};

export class UltraView {
  readonly canvas: HTMLCanvasElement;
  private renderer: WebGPURenderer;
  readonly lights: Lights;
  private ctx: Ctx;
  private eye = new Eye();
  // WebGL can leave reversed depth on its hand camera after a dive. Ultra uses ordinary depth,
  // and its renderer also changes the camera's clip coordinates, so keep the two cameras separate.
  private handEye = new Eye();
  private pipeline: RenderPipeline;
  private field: ReturnType<typeof pass>;
  private overlay: ReturnType<typeof pass>;
  private overlays = new Scene();
  private watched?: Scene;
  ready = false;
  failed = false;
  /** Settles once the renderer has started, or failed to. */
  readonly started: Promise<void>;
  private swapped: [Mesh, Material | Material[]][] = [];
  private hidden: Object3D[] = [];
  private warned = new Set<string>();
  /** The hands, drawn first with their own light and laid over the finished frame, as the field does. */
  private hands = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true });
  private showHands = uniform(0);
  constructor(under: HTMLCanvasElement, sun: DirectionalLight) {
    const c = (this.canvas = document.createElement('canvas'));
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    c.setAttribute('aria-hidden', 'true');
    // Draws in place of the field's canvas while shown (e2e `painted` reads it).
    c.dataset.over = '';
    under.after(c);
    this.renderer = new WebGPURenderer({
      canvas: c,
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    // Ultra's materials light themselves (light.ts). Three's own lighting would draw shadows for the field's lights,
    // which WebGL keeps.
    this.renderer.lighting.enabled = false;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.lights = new Lights(sun);
    const field = (this.field = pass(new Scene(), this.eye));
    field.setMRT(mrt({ output, velocity }));
    // Overlays add light over black.
    this.overlays.background = new Color(0);
    this.overlay = pass(this.overlays, this.eye);
    this.ctx = { lights: this.lights, depth: field.getTextureNode('depth') };
    this.pipeline = this.build();
    // The eye sees the movers, which spend Ultra's frames on a layer of their own (movers.ts).
    this.eye.layers.enable(MOVERS);
    this.started = this.renderer.init().then(
      () => {
        this.ready = true;
      },
      e => {
        this.failed = true;
        console.warn('Ultra could not start', e);
      },
    );
  }
  get backend() {
    return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }
  show(on: boolean) {
    this.canvas.style.display = on ? 'block' : 'none';
    if (!on) this.detach();
  }
  /** Leave the shared scene clean whenever WebGL takes over. */
  private detach() {
    for (const o of this.ctx.place?.objects ?? []) o.removeFromParent();
  }
  setSize(width: number, height: number, ratio: number) {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.hands.setSize(Math.round(width * ratio), Math.round(height * ratio));
  }
  /** A new map, or none. `casters` are the arena's moving parts that cast moving shadows by day. */
  setWorld(w: World | null, night = false, casters: Object3D[] = []) {
    const old = this.ctx.place;
    this.detach();
    this.overlays.clear();
    if (old) {
      for (const d of old.dispose.splice(0)) d();
    }
    this.ctx.place = undefined;
    if (!w) return;
    const place: Place = {
      w,
      night,
      casters,
      objects: [],
      overlays: [],
      frame: [],
      after: [],
      dispose: [],
      keep: new Map(),
    };
    this.ctx.place = place;
    this.watched = undefined;
    prepareNight(place, this.ctx);
    prepareOutdoors(place, this.ctx);
    prepareMovers(place, this.ctx);
    if (place.overlays.length) this.overlays.add(...place.overlays);
    // Only rainy maps need a full-size overlay. Else the pass just clears to black.
    this.overlay.setResolutionScale(place.overlays.length ? 1 : 0.125);
  }
  /**
   * The same map with something else standing on it. What was made for the map is kept, as all of its materials would
   * have to be compiled again.
   */
  adapt(w: World, casters: Object3D[] = []) {
    const { place } = this.ctx;
    if (!place || place.night) {
      this.setWorld(w, place?.night, casters);
      return;
    }
    const lamps = place.w.lamps.length !== w.lamps.length;
    place.w = w;
    place.casters = casters;
    regrow(place);
    if (lamps) relight(place);
  }
  private build() {
    const p = this.field;
    const pipeline = new RenderPipeline(this.renderer);
    const field = chain({
      beauty: p.getTextureNode('output'),
      depth: p.getTextureNode('depth'),
      motion: p.getTextureNode('velocity'),
      eye: this.eye,
      ctx: this.ctx,
      overlay: this.overlay.getTextureNode('output'),
    });
    const hands = texture(this.hands.texture, screenUV);
    pipeline.outputNode = Fn(() => vec4(mix(field.rgb, hands.rgb, hands.a.mul(this.showHands)), 1))();
    return pipeline;
  }
  /** Swaps in Ultra's materials for everything drawn, leaving out what has none yet. */
  private dress(root: Object3D) {
    root.traverseVisible(o => {
      const mesh = o as Mesh;
      const m = mesh.material as Material | Material[] | undefined;
      if (!m || Array.isArray(m) || (m as NodeMaterial).isNodeMaterial) return;
      const twin = twinOf(m, this.ctx);
      if (twin === m) return;
      if (twin) {
        this.swapped.push([mesh, m]);
        mesh.material = twin;
        return;
      }
      o.visible = false;
      this.hidden.push(o);
      if (twin === null) return;
      const kind = (m.userData.ultra?.kind as string | undefined) ?? m.type;
      if (!this.warned.has(kind)) {
        this.warned.add(kind);
        console.warn(`Ultra has no material for ${kind} yet`);
      }
    });
  }
  private undress() {
    for (const [mesh, m] of this.swapped) mesh.material = m;
    for (const o of this.hidden) o.visible = true;
    this.swapped.length = 0;
    this.hidden.length = 0;
  }
  /**
   * Compiles Ultra's twins for everything in `scene`, and in its mirrors, and sends it all to the graphics card without
   * drawing, so that neither the first frame nor the first look at any of it stalls.
   */
  async warm(scene: Scene, cam: PerspectiveCamera) {
    await this.started;
    const { renderer: r, field } = this;
    const place = this.ctx.place;
    if (!this.ready || this.failed || !place) return;
    if (place.objects.length && place.objects[0].parent !== scene) scene.add(...place.objects);
    this.eye.follow(cam);
    // As the field's pass draws it, or none of what is compiled would be of use to it.
    await this.compile(scene, () => {
      field.renderTarget.samples = r.samples;
      field.renderTarget.texture.type = r.getOutputBufferType();
      r.setRenderTarget(field.renderTarget);
      r.setMRT(field.getMRT());
      return r.compileAsync(scene, this.eye);
    });
    if (this.ctx.place === place)
      await this.compile(scene, () => warmMirror(place, r, cam => r.compileAsync(scene, cam)));
  }
  /**
   * Has `start` compile the field in Ultra's materials with all of it in view. The renderer takes what it needs at
   * once, so everything is as it was when this returns, though the work isn't done.
   */
  private compile(scene: Scene, start: () => Promise<unknown> | undefined) {
    const r = this.renderer;
    const target = r.getRenderTarget();
    const outputs = r.getMRT();
    const were: [Object3D, boolean, boolean][] = [];
    // Whatever is behind the camera or too far off to be drawn yet is wanted too.
    scene.traverse(o => {
      were.push([o, o.visible, o.frustumCulled]);
      if ((o as Mesh).material) {
        o.visible = true;
        o.frustumCulled = false;
      }
    });
    try {
      this.dress(scene);
      return start();
    } finally {
      r.setRenderTarget(target);
      r.setMRT(outputs);
      this.undress();
      for (const [o, visible, culled] of were) {
        o.visible = visible;
        o.frustumCulled = culled;
      }
    }
  }
  /** Draws the frame. False if Ultra can't yet, and the field should draw it with WebGL. */
  draw(f: Draw) {
    if (!this.ready) return false;
    // `warm` works on between frames, and three leaves what it was compiling for set after each piece. The frame would
    // be drawn into that.
    this.renderer.setRenderTarget(null);
    this.renderer.setMRT(null);
    this.renderer.info.reset();
    this.field.scene = f.scene;
    this.showHands.value = f.hands ? 1 : 0;
    if (f.hands) this.drawHands(f);
    // Beams installs its fixed set of lights when the field loads a world.
    if (this.watched !== f.scene) {
      this.lights.watch(f.scene);
      this.watched = f.scene;
    }
    this.lights.sync(f.sky);
    syncUniforms(f.scene.fog as { near: number; far: number; color: Color } | null, f.night);
    state.eye.copy(f.eye);
    this.eye.follow(f.cam);
    this.renderer.setClearColor(f.clear);
    const place = this.ctx.place;
    if (place) place.veil = this.backend === 'WebGPU' ? f.veil : undefined;
    update(f, place?.veil);
    if (place) {
      for (const hook of place.frame) hook(f);
    }
    if (place?.objects.length && place.objects[0].parent !== f.scene) f.scene.add(...place.objects);
    this.dress(f.scene);
    try {
      this.pipeline.render();
    } finally {
      this.undress();
      if (place) {
        for (const hook of place.after) hook();
      }
    }
    return true;
  }
  /** Before the field, so the field's lights are the ones left set for its pass. */
  private drawHands(f: Draw) {
    const r = this.renderer;
    this.lights.near(f.nearSun, f.nearSky);
    this.dress(f.near);
    r.setRenderTarget(this.hands);
    r.setClearColor(0x000000, 0);
    try {
      r.clear();
      this.handEye.follow(f.nearCam);
      r.render(f.near, this.handEye);
    } finally {
      r.setRenderTarget(null);
      r.setClearColor(f.clear, 1);
      this.undress();
    }
  }
  stats() {
    const i = this.renderer.info;
    return {
      calls: i.render.drawCalls,
      triangles: i.render.triangles,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
    };
  }
  dispose() {
    this.setWorld(null);
    this.pipeline.dispose();
    this.hands.dispose();
    this.lights.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
