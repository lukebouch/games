// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import { type BufferGeometry, PerspectiveCamera, Points, Scene, type WebGLRenderer } from 'three';
import { easing, saving } from '../kit/canvas/battery.ts';
import { still } from '../kit/canvas/motion.ts';
import type { Boxes } from '../kit/three/boxes.ts';
import { type Level, Quality } from '../kit/three/quality.ts';
import { tuning } from '../shared/client/probe.ts';
import { lightAt, type Scene as Shot, seaLevel } from './bake.ts';
import type { Beam } from './beams.ts';
import { fieldParts } from './daylight.ts';
import { Air } from './field/air.ts';
import { cullDetail, cullLand } from './field/culling.ts';
import { Dive } from './field/dive.ts';
import { Batches } from './field/batches.ts';
import { FieldLights } from './field/lights.ts';
import { poseMovers } from './field/movers.ts';
import { nextPaint } from './field/next-paint.ts';
import { type Frame, Outlook } from './field/outlook.ts';
import { show } from './field/parts.ts';
import { drawHands, fieldRenderer } from './field/renderer.ts';
import { Rendition } from './field/rendition.ts';
import { type Ring, RingWall } from './field/ring-wall.ts';
import { fieldCamera, Sight } from './field/sight.ts';
import { Site } from './field/site.ts';
import { Splatter } from './field/splatter.ts';
import { retint } from './field/tones.ts';
import { UltraHost } from './field/ultra-host.ts';
import { Waters } from './field/waters.ts';
import type { Sky } from './heavens.ts';
import type { Lighting } from './lighting.ts';
import { handFov } from './look.ts';
import { TurnBlur } from './motion-blur.ts';
import { Paintwork } from './paintwork.ts';
import { patches } from './patches.ts';
import type { SceneryCue } from './scenery.ts';
import { ABOVE, type Flow, sea } from './sea.ts';
import { EYES, SCOPE, seen, type Vision } from './shading/seen.ts';
import type { Veil } from './veil.ts';
import type { Box, World } from './world.ts';

export { nextPaint };

type FieldOptions = {
  /** The game, as problems are reported under. */
  name: string;
  lighting?: Lighting;
  /** The colours of the two sides, for the walls of their bases. */
  sides?: readonly string[];
  /** Boxes at most in someone's own hands. */
  hands?: number;
  /** Leaves wet patches that dry, in place of paint. */
  watery?: boolean;
  /** Keep thin scenery distinct from the ground even from hundreds of metres up. */
  longSight?: boolean;
  /** Where a world's daylight worked out ahead is, if it has any. */
  daylight?(w: World): string | undefined;
};

export class Field {
  readonly cam: PerspectiveCamera;
  readonly turnBlur = new TurnBlur();
  /** Everything that moves. */
  readonly things: Boxes;
  readonly streaks: Boxes;
  /** Your own hands and gun, drawn over the rest. */
  readonly hands: Boxes;
  readonly shades: Boxes;
  /** Heat seen through leaves with the binoculars, drawn over whatever is in front. */
  readonly ghosts: Boxes;
  private chosen: Lighting;
  lost = false;
  hearScenery?: SceneryCue;
  private readonly batches: Batches;

  private readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly near = new Scene();
  private readonly nearCam = new PerspectiveCamera(62, 16 / 9, 0.02, 10);
  private readonly quality = new Quality();
  private readonly outlook = new Outlook();
  private readonly air: Air;
  private readonly lights: FieldLights;
  private readonly waters: Waters;
  private readonly dive: Dive;
  private readonly wall: RingWall;
  private readonly paint: Paintwork;
  private readonly splatter: Splatter;
  private readonly ultra: UltraHost;
  private readonly site: Site;
  private readonly rendition: Rendition;
  private readonly sight: Sight;
  private readonly daylightOf: FieldOptions['daylight'];
  private ratio = 1;
  private w = 0;
  private h = 0;
  /** The render switches as last taken up. */
  private tuned = 0;
  /** Thrown away, which takes its context too: nothing went wrong. */
  private gone = false;

  /** Throws if there is no WebGL to draw with. */
  constructor(
    canvas: HTMLCanvasElement,
    { name, lighting = 'Auto', sides = [], hands = 160, watery = false, longSight = false, daylight }: FieldOptions,
  ) {
    this.chosen = lighting;
    this.daylightOf = daylight;
    const { scene, near, outlook } = this;
    const gl = (this.gl = fieldRenderer(canvas, name, {
      longSight,
      lost: () => {
        if (!this.gone) this.lost = true;
        return !this.gone;
      },
      restored: () => {
        this.lost = false;
        this.lights.redrawShadows();
      },
    }));
    const cam = (this.cam = fieldCamera(longSight, gl.capabilities.reversedDepthBuffer));
    const lights = (this.lights = new FieldLights(gl, outlook));
    const air = (this.air = new Air(gl, scene, outlook));
    const dive = (this.dive = new Dive(outlook, lights, air));
    this.sight = new Sight(cam, outlook, air, longSight);
    this.ultra = new UltraHost(gl, lights.sun);
    // Things that are drawn go in order of when they were made, where nothing else decides it.
    const waters = (this.waters = new Waters(air.sky));
    const wall = (this.wall = new RingWall());
    const paint = (this.paint = new Paintwork(watery));
    const batches = (this.batches = new Batches(hands));
    this.splatter = new Splatter(paint, watery);
    const { frustum } = this.sight;
    const site = (this.site = new Site({
      gl,
      scene,
      frustum,
      outlook,
      air,
      lights,
      waters,
      dive,
      wall,
      paint,
      batches,
      sides,
    }));
    this.rendition = new Rendition({ gl, scene, cam, outlook, air, lights, waters, site, lost: () => this.lost });
    this.things = batches.things;
    this.streaks = batches.streaks;
    this.hands = batches.hands;
    this.shades = batches.shades;
    this.ghosts = batches.ghosts;
    scene.add(lights.sun, lights.sun.target, lights.sky, paint.mesh);
    batches.addTo(scene);
    scene.add(wall.mesh);
    near.add(lights.nearSun, lights.nearSky, this.hands.mesh);
    cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }

  get ripples() {
    return this.waters.ripples;
  }

  /** Paint spreading in deep water (spray.ts), where there is any. */
  get murk() {
    return this.dive.murk;
  }

  /**
   * Whether the camera is under water. Not in a dry room down there. Known from `updateFrustum` on, before anything of
   * the frame is drawn.
   */
  get under() {
    return !!this.waters.sea?.under;
  }

  /** The lighting drawn: what the player chose, unless an admin had it lowered for them. */
  get lighting(): Lighting {
    return easing() ? 'Low' : this.chosen;
  }
  set lighting(l: Lighting) {
    this.chosen = l;
  }

  /**
   * They are asked before a lighting they chose is lowered, so the picture is kept sharp until they answer. `slow` is
   * when to ask.
   */
  set asks(on: boolean) {
    this.quality.asks = on;
  }

  get slow() {
    return this.quality.slow && !this.lost;
  }

  get fps() {
    return this.quality.fps;
  }

  // Putting up a world, and taking it down.

  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    const { site } = this;
    this.beginWorld(w, b, night, watching);
    site.mountLand(w, b, fieldParts(w, b, site.day));
    const country = site.vista(b);
    while (!country.next().done);
    this.finishWorld(w, b);
  }

  /** Builds the field in small slices and compiles shaders off the main thread so the loading screen stays smooth. */
  async loadWorld(
    w: World,
    b: Shot,
    night = false,
    watching = false,
    onProgress?: (p: number) => void,
    signal?: AbortSignal,
  ) {
    const { site } = this;
    const stopped = () => !!signal?.aborted || this.lost;
    this.beginWorld(w, b, night, watching);
    const land = (part: Shot['detailNear'], step: number) =>
      part ? patches(part, step, false, site.day, seaLevel(w)) : [];
    let solid: BufferGeometry[] = [];
    const steps: [progress: number, work: () => void | Promise<void>][] = [
      [0.2, () => void (solid = land(b, Math.max(36, Math.ceil(Math.max(w.w, w.d) / 7))))],
      [0.4, () => site.mountLand(w, b, { solid, near: land(b.detailNear, 36), mid: land(b.detailMid, 40) })],
      [0.6, () => site.vistaInSlices(b, signal)],
      [0.75, () => this.finishWorld(w, b)],
      // Apply the initial quality tier before compiling shaders once.
      [0.84, () => this.applyQuality(this.firstLevel(), saving())],
      [0.96, () => this.warmShaders()],
    ];
    for (const [progress, work] of steps) {
      if (stopped()) return this.clearWorld();
      await work();
      if (stopped()) return this.clearWorld();
      onProgress?.(progress);
      await nextPaint();
    }
  }

  /** What the first frame is drawn at. */
  private firstLevel(): Level {
    if (saving()) return 'Low';
    if (this.lighting === 'Ultra') return 'High';
    return this.lighting === 'Auto' ? this.quality.start : this.lighting;
  }

  private beginWorld(w: World, b: Shot, night: boolean, watching: boolean) {
    this.clearWorld();
    const { outlook } = this;
    outlook.world = w;
    outlook.night = night;
    outlook.watching = watching;
    outlook.polar = night && !!w.decor?.aurora;
    this.splatter.setWorld(w);
    this.rendition.setWorld(night ? undefined : this.daylightOf?.(w));
    this.site.begin(w, b, this.quality.level);
    this.sight.setWorld(w);
    this.look(EYES);
  }

  private finishWorld(w: World, b: Shot) {
    this.site.finish(w, b);
    this.rendition.refresh();
    this.lights.redrawShadows();
    this.clearPaint();
    this.ultra.view?.setWorld(w, this.outlook.night, this.site.parts.casters());
  }

  /**
   * What stands on the field for one match only: `w` is the world with it, and each of `shots` some of it, baked by
   * itself where it stands. Whatever stood there before is taken away.
   */
  guests(w: World, shots: readonly Shot[]) {
    if (!this.site.guests(shots)) return;
    this.outlook.world = w;
    this.splatter.adapt(w);
    // Drawn at the quality in use from the next frame, with the sun's shadows done again.
    this.rendition.refresh();
    this.lights.redrawShadows();
    this.ultra.view?.adapt(w, this.site.parts.casters());
  }

  private clearWorld() {
    const { rendition } = this;
    rendition.leave();
    this.ultra.view?.setWorld(null);
    this.waters.ebb();
    this.paint.wet.value = false;
    this.site.clear(rendition.daylight);
    rendition.dropDaylight();
    this.splatter.clear();
  }

  private async warmShaders() {
    if (this.lost) return;
    const { gl, rendition } = this;
    const { composite } = rendition;
    const tasks: Promise<unknown>[] = [gl.compileAsync(this.near, this.nearCam), this.turnBlur.compileAsync(gl)];
    // Night scopes and thermal binoculars bypass the composite. Queue their
    // canvas variant first so the ordinary view is ready for the opening frame.
    if (this.outlook.night && composite) tasks.push(gl.compileAsync(this.scene, this.cam));
    rendition.offscreen(() => {
      tasks.push(rendition.compileDressed());
    });
    if (composite) tasks.push(composite.compileAsync(gl));
    if (this.lighting === 'Ultra' && !saving()) tasks.push(this.loadUltra().then(() => this.warmUltra()));
    await Promise.all(tasks);
    rendition.programs.ready();
    // Auto may turn to Low at any time. It waits for this, and the match doesn't.
    if (this.lighting === 'Auto' && !saving()) void rendition.warmLow();
  }

  /**
   * Gets ready what this match has added to the field since it was loaded, while the first frames are still behind the
   * loading card. Only Ultra needs to: WebGL's first frames do as much by themselves.
   */
  async settle() {
    if (this.lighting === 'Ultra' && !saving() && !this.lost) await this.warmUltra();
  }

  private warmUltra() {
    return this.ultra.view?.warm(this.scene, this.cam);
  }

  /** Play starts with the local lighting. The offline picture renderer can wait for the bake. */
  prepareDaylight() {
    return this.rendition.fetchDaylight();
  }

  /** Until it is ready, and wherever it fails, WebGL draws Ultra as High. */
  private loadUltra() {
    return this.ultra.load(
      () => this.lost,
      view => {
        const { world, night } = this.outlook;
        if (world) view.setWorld(world, night, this.site.parts.casters());
      },
    );
  }

  private applyQuality(level: Level, saver: boolean) {
    // Ultra draws with its own renderer (ultra/view.ts). WebGL draws it as High when Ultra can't.
    if (this.lighting === 'Ultra' && !saver) void this.loadUltra();
    this.rendition.apply(level, saver, this.lighting === 'Ultra' || this.lighting === 'High');
  }

  /** Takes up the render switches an admin set for this player, when they change: see shared/client/probe.ts. */
  private tune() {
    if (this.tuned === tuning.version) return;
    this.tuned = tuning.version;
    this.sight.reach();
    this.rendition.shade();
    this.waters.drain(this.site.parts, !!tuning.now.noWater);
  }

  // What the games ask of it and tell it.

  /**
   * What the water at that height is made of, for a game that draws its own there for a while, whether everything is
   * drawn the plain way just now, and how light it is out there, about 1.4 being a fine noon.
   */
  waterAt(y: number) {
    const { time, ripples } = this.waters;
    const plane = this.waters.at(y);
    return {
      time,
      ripples,
      sky: this.air.sky,
      reflection: plane?.reflection,
      clear: !!plane?.fast,
      far: !!this.outlook.world?.backdrop.land?.far,
      light: this.dive.white.g,
      plain: this.rendition.level === 'Low' || saving(),
    };
  }

  /**
   * Leaves out the water at that height and the open sea, for a game that says where they are instead, or shows them
   * again.
   */
  moveWater(y: number, flow: Flow | null) {
    this.waters.move(y, flow, this.site.parts);
  }

  /** Lowers the entire sea by a uniform offset, leaving ponds and rivers at their own levels. */
  tide(offset: number) {
    this.waters.tide(offset);
  }

  /**
   * The sky and the air as they are now, in a world with heavens of its own, and how much of the paint out in the open
   * the rain has washed out, 0 to 1. Everything drawn from now on goes by it.
   */
  skies(s: Sky, wash = 0) {
    const heavens = this.outlook.world?.heavens;
    if (!heavens) return;
    this.paint.wash.value = wash;
    retint(s, !!heavens.moon);
    this.air.skies(s, this.rendition.level === 'Low');
  }

  /**
   * Whether a veil can be drawn as things are. Low has no picture of how far off everything is, and Ultra needs WebGPU
   * for it.
   */
  get veils(): false | 'WebGL' | 'WebGPU' {
    if (this.ultra.shown) return this.ultra.view!.backend === 'WebGPU' ? 'WebGPU' : false;
    return this.rendition.composite && this.rendition.level !== 'Low' ? 'WebGL' : false;
  }

  /** Something in the air with no surface to it (veil.ts), or nothing. */
  veiled(v: Veil | null) {
    this.rendition.veiled(v, this.quality.level);
  }

  /** Changes what it is looked at with. By day it is always bare eyes. */
  look(v: Vision, postcard = false) {
    const { outlook } = this;
    const { parts } = this.site;
    const vision = outlook.night ? v : EYES;
    outlook.postcard = postcard;
    outlook.vision = seen.vision.value = vision;
    this.lights.look();
    this.air.look();
    for (const m of parts.heavens) m.visible = vision === EYES || (vision === SCOPE && m instanceof Points);
    if (!outlook.dark) show(parts.inHaze, true);
  }

  /** Updates the camera frustum once per frame so dynamic entities and spotlights can cull against it. */
  updateFrustum(width: number, height: number) {
    if (width && height) this.cam.aspect = width / height;
    this.sight.look();
    this.waters.sea?.look(this.cam, this.waters.time.value);
  }

  /** Whether a bounding sphere is inside the camera view and visible through night fog. */
  inView(x: number, y: number, z: number, r: number): boolean {
    return this.sight.sees(x, y, z, r);
  }

  /** Takes in a batch of boxes that another game on this engine fills by itself. It goes when the field does. */
  adopt(b: Boxes) {
    this.batches.adopted.push(b);
    this.scene.add(b.mesh);
    this.site.parts.unmirrored.push(b.mesh);
  }

  /** Every light that is on. */
  shine(all: readonly Beam[]) {
    const { world, dark, vision } = this.outlook;
    const { beams } = this.site;
    if (world && beams) {
      const cast = { Low: 0, Medium: 2, High: 4 }[this.quality.level];
      const farthest = dark ? this.air.fog.far : Infinity;
      beams.show(world, all, this.cam.position, vision, this.sight.frustum, farthest, cast);
    }
    this.lights.torch = all.some(b => b.mine);
  }

  /** Takes off the paint where `wet` says. */
  rinse(wet: (x: number, y: number, z: number) => boolean) {
    this.paint.rinse(wet);
  }

  clearPaint() {
    this.paint.clear();
    this.ripples.clear();
  }

  /**
   * Gold motes off a bell just found. Not for anyone who asked for less motion, or while saving power: the scenery
   * stands still then.
   */
  sparkle(bell: Box) {
    if (!still() && !saving()) this.site.outdoors?.sparkle(bell, seen.drift.value);
  }

  /** Only new impacts disturb the scenery. Loading an old wall of paint leaves it at rest. */
  startle(at: readonly number[], n: readonly number[]) {
    if (this.quality.level === 'Low' || still() || saving()) return;
    const eye = this.cam.position;
    if ((eye.x - at[0]) ** 2 + (eye.y - at[1]) ** 2 + (eye.z - at[2]) ** 2 < 86 ** 2)
      this.site.outdoors?.startle(at, n, seen.drift.value);
  }

  /** Leaves paint on solid surfaces. Returns the waterline instead where there should be spray. */
  splat(seed: number, at: readonly number[], n: readonly number[], c: string, fresh = true, fleck = 0) {
    const { world } = this.outlook;
    if (world) return this.splatter.hit(world, { seed, at, n, colour: c, fresh, fleck });
  }

  /** What it draws on, for a game that lays something over it. */
  get canvas() {
    return this.gl.domElement;
  }

  /** Light where something is, for drawing it. */
  light(x: number, y: number, z: number, out: Float32Array) {
    const { world } = this.outlook;
    if (!world) return;
    lightAt(world, x, y, z, out);
    for (let i = 0; i < 3; i++) out[i] *= 0.5;
  }

  /** Where Elimination's ring is now, or null for none. */
  ring(ring: Ring | null) {
    this.wall.show(ring, this.outlook.world);
  }

  // Drawing a frame.

  render(dt: number, showHands: boolean, width: number, height: number, coasterTime = 0, scoped = false, focus = 0) {
    if (this.lost || !this.outlook.world || !width || !height) return;
    const saver = saving();
    const level = this.pace(dt, saver);
    const low = level === 'Low' || saver;
    const calm = still();
    const f: Frame = { dt, width, height, level, low, saver, calm, coasterTime, scoped, focus, showHands };
    this.applyQuality(level, saver);
    this.rendition.programs.greet(low, () => this.lighting === 'Auto');
    this.advance(f);
    this.animate(f);
    this.resize(width, height);
    this.cull(f);
    seen.grain.value = calm ? 0 : Math.floor(performance.now() / 50) % 97;
    this.dip(f);
    if (!this.drawUltra(f)) this.drawWebGL(f);
  }

  /** Times the frames, and says how well to draw this one. */
  private pace(dt: number, saver: boolean): Level {
    const { quality } = this;
    quality.above = this.lighting === 'Ultra' ? 'Ultra' : undefined;
    this.tune();
    const density = Math.min(devicePixelRatio || 1, tuning.now.ratio ?? Infinity);
    quality.frame(dt, this.lighting === 'Ultra' ? 'High' : this.lighting, saver, density);
    if (this.ratio !== quality.ratio) {
      this.ratio = quality.ratio;
      this.w = 0;
    }
    return this.rendition.settleFor(quality.level, saver);
  }

  /** Moves the clocks that everything goes by on. */
  private advance({ dt, level, low, calm, saver, coasterTime }: Frame) {
    const { outlook, paint, waters } = this;
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    const ease = (now: number) => now + (1 - now) * step;
    seen.glow.value = low ? 0 : ease(seen.glow.value);
    seen.detail.value = level === 'High' && !outlook.night ? ease(seen.detail.value) : 0;
    paint.wet.value = this.mirrors;
    paint.elapsed.value += dt;
    paint.tidy();
    if (outlook.aurora) this.lights.aurora(coasterTime, calm || saver);
    if (calm) {
      waters.ripples.clear();
      return;
    }
    waters.ripples.advance(dt);
    waters.time.value = (waters.time.value + dt) % 6400;
    if (!saver) seen.drift.value += dt;
  }

  /** Whether water mirrors what is over it, which takes traced daylight. */
  private get mirrors() {
    return this.outlook.bareEyes && this.rendition.wearsTraced;
  }

  /** Has everything that moves by itself where it is now. */
  private animate(f: Frame) {
    const { outlook, site } = this;
    const { wildlife, smoke } = this.batches;
    const eye = this.cam.position;
    const time = seen.drift.value;
    seen.eye.value.copy(eye);
    poseMovers(site.parts.moving, f, eye, this.waters.moving, (x, y, z, r) => this.inView(x, y, z, r));
    wildlife.begin();
    smoke.begin();
    const lively = !f.low && !f.calm && !f.scoped && outlook.bareEyes;
    site.neighbours?.draw(eye, time, lively, this.shades.rig);
    site.undergrowth?.update(eye, this.growthRange(f));
    if (lively) {
      site.outdoors?.draw(
        outlook.world!,
        wildlife,
        smoke.rig,
        eye,
        time,
        outlook.moonlit,
        this.hearScenery,
        seen.weather.value.w,
      );
    }
    wildlife.end();
    smoke.end();
  }

  /** How far off grass and flowers grow, in metres. */
  private growthRange({ saver, low, level }: Frame) {
    if (saver) return 0;
    if (low) return 13;
    return level === 'Medium' ? 27 : 40;
  }

  private resize(width: number, height: number) {
    if (width !== this.w || height !== this.h) {
      this.w = width;
      this.h = height;
      this.gl.setPixelRatio(this.ratio);
      this.gl.setSize(width, height, false);
      this.cam.aspect = this.nearCam.aspect = width / height;
      this.nearCam.fov = handFov(width < height);
      this.nearCam.updateProjectionMatrix();
    }
    this.sight.refit();
  }

  private cull(f: Frame) {
    const { air, cam, outlook, ratio } = this;
    const { parts } = this.site;
    const eye = cam.position;
    if (f.low && !outlook.night) air.drawIn(ratio, cam.fov, eye.y);
    const shadows = this.lights.sun.shadow.needsUpdate;
    const view = { eye, fov: cam.fov, ratio, haze: air.hides(f.low), shadows };
    cullLand(parts, outlook, f, view);
    cullDetail(parts, f, view);
    if (tuning.now.noWater) this.waters.drain(parts, true);
  }

  /** Has a sea as it is from here, on it or under it. */
  private dip({ dt, width, height }: Frame) {
    const { dive, cam, waters } = this;
    const { sea: deep } = waters;
    if (!deep) return;
    const { domElement: canvas } = this.gl;
    const tall = canvas.height || height;
    deep.look(cam, waters.time.value);
    deep.lens(cam, canvas.width || width, tall);
    dive.light(deep);
    // While a game moves the sea it may be over anything, and leaves all it has been over wet.
    const wading = sea.mode.value !== ABOVE || !!waters.flow;
    this.site.wardrobe.dress(this.site.parts, wading);
    dive.showBed(cam.position, deep, wading);
    dive.drift(cam, tall, saving() ? 0.3 : { Low: 0.3, Medium: 0.6, High: 1 }[this.quality.level]);
    dive.under(deep, cam.position, dt);
  }

  /** Sends all that has moved to the graphics card. */
  private sendMoved(focus: number) {
    this.batches.end();
    this.murk?.end();
    this.site.parts.follow(this.cam.position);
    this.paint.mesh.visible = !focus;
    if (!focus) this.paint.flush();
  }

  private readyHands(dt: number, shown: boolean) {
    if (shown) this.lights.onHands(dt, this.cam.position);
    this.nearCam.rotation.copy(this.cam.rotation);
    this.hands.end();
  }

  /** Whether Ultra drew the frame. */
  private drawUltra({ dt, width, height, calm, saver, focus, showHands }: Frame) {
    const { ultra, lights, outlook, cam } = this;
    if (!ultra.view) return false;
    // Ultra has no water to look at from underneath, so WebGL draws that.
    const dipped = this.waters.sea && sea.mode.value !== ABOVE;
    if (this.lighting !== 'Ultra' || saver || !outlook.bareEyes || ultra.view.failed || dipped) {
      ultra.hide();
      return false;
    }
    this.sendMoved(focus);
    ultra.resize(width, height, this.ratio);
    this.readyHands(dt, showHands);
    const drawn = ultra.draw({
      scene: this.scene,
      cam,
      near: this.near,
      nearCam: this.nearCam,
      hands: showHands,
      dt,
      calm,
      sky: lights.sky,
      nearSun: lights.nearSun,
      nearSky: lights.nearSky,
      night: outlook.night,
      clear: this.air.sky,
      eye: cam.position,
      focus,
      veil: this.rendition.veil?.veil,
    });
    if (drawn && !focus) this.paint.sent();
    return drawn;
  }

  private drawWebGL({ dt, level, low, focus, showHands }: Frame) {
    const { gl, scene, cam } = this;
    const { veil } = this.rendition;
    const composite = this.outlook.bareEyes && !low && this.rendition.composite;
    gl.info.reset();
    if (!composite) gl.clear(true, true, false);
    this.sendMoved(focus);
    if (this.mirrors) this.drawMirrors();
    if (composite) {
      composite.draw(gl, scene, cam, this.lights.sun, focus);
      if (!this.dive.below) veil?.draw(gl, cam, composite.depths, level === 'High' ? level : 'Medium');
    } else gl.render(scene, cam);
    this.dive.surface();
    this.turnBlur.draw(gl);
    if (!focus) this.paint.sent();
    if (!showHands) return;
    this.readyHands(dt, true);
    drawHands(gl, this.near, this.nearCam);
  }

  private drawMirrors() {
    const { gl, scene, cam } = this;
    const { beams, parts } = this.site;
    beams?.mute(true);
    try {
      this.waters.mirror(!!tuning.now.noWater, plane =>
        plane.reflection.draw(
          gl,
          scene,
          cam,
          this.sight.frustum,
          this.outlook.world!,
          plane,
          parts.water,
          parts.unmirrored,
        ),
      );
    } finally {
      beams?.mute(false);
    }
  }

  // For tools, and for whoever puts the field up.

  /** The time decorations go by, which stands still for anyone saving their battery or who asked for less motion. */
  get clock() {
    return seen.drift.value;
  }

  hideClouds(hidden: boolean) {
    for (const m of this.site.parts.clouds) m.layers.set(hidden ? 1 : 0);
  }

  /** The map pictures push the fog back to see the whole field. */
  get stage() {
    return this.scene;
  }

  /** For shared/client/probe.ts: its context, and whether that is what draws now, and not Ultra's. */
  get context() {
    return this.gl.getContext();
  }

  get webgl() {
    return !this.ultra.shown;
  }

  stats() {
    const { ratio, ultra } = this;
    const { info } = this.gl;
    if (ultra.view?.ready && ultra.shown)
      return { programs: 0, ...ultra.view.stats(), ratio, lighting: `Ultra (${ultra.view.backend})` };
    return {
      programs: info.programs?.length ?? 0,
      calls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      ratio,
      lighting: this.quality.level,
    };
  }

  dispose() {
    this.gone = true;
    this.clearWorld();
    this.wall.dispose();
    this.turnBlur.dispose();
    this.batches.dispose();
    this.paint.dispose();
    this.waters.plain.dispose();
    this.lights.dispose();
    this.ultra.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
