// How well the field is drawn: puts it in the materials of each quality, and gets those ready before they are needed.
import { type DataTexture, Mesh, type Material, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { saving } from '../../kit/canvas/battery.ts';
import type { Level } from '../../kit/three/quality.ts';
import { tuning } from '../../shared/client/probe.ts';
import { ContactShading } from '../contact-shading.ts';
import { seen } from '../shading/seen.ts';
import { type Veil, VeilPass } from '../veil.ts';
import { cloudNoise } from '../weather.ts';
import type { World } from '../world.ts';
import type { Air } from './air.ts';
import type { FieldLights } from './lights.ts';
import type { Outlook } from './outlook.ts';
import { show } from './parts.ts';
import { Programs } from './programs.ts';
import type { Site } from './site.ts';
import { TracedDaylight } from './traced-daylight.ts';
import type { Waters } from './waters.ts';

type Drawing = {
  gl: WebGLRenderer;
  scene: Scene;
  cam: PerspectiveCamera;
  outlook: Outlook;
  air: Air;
  lights: FieldLights;
  waters: Waters;
  site: Site;
  /** The context is lost. */
  lost: () => boolean;
};

export class Rendition {
  /** What it is drawn at now, or nothing before the first frame of a world and after anything is added to it. */
  level: Level | null = null;
  readonly programs: Programs;
  /** Draws the field to a picture off screen first, on Medium and High. */
  composite?: ContactShading;
  veil?: VeilPass;
  /** The map wears the daylight traced for it. */
  wearsTraced = false;
  private readonly traced = new TracedDaylight();
  /** Where the world's daylight worked out ahead is, if it has any. */
  private daylightFile?: string;
  private clouds?: DataTexture;
  /** The world whose materials for Low are compiled, or being so. */
  private low?: { w: World | null; ready: boolean };
  private readonly o: Drawing;

  constructor(o: Drawing) {
    this.o = o;
    const { gl, scene, cam, lost } = o;
    this.programs = new Programs({ gl, scene, cam, lost, offscreen: start => this.offscreen(start) });
  }

  setWorld(daylightFile?: string) {
    this.daylightFile = daylightFile;
  }

  /** Has all of it gone over again before the next frame. */
  refresh() {
    this.level = null;
  }

  /** `traced` says whether the best lighting is wanted, and `saver` whether the battery is being saved. */
  apply(level: Level, saver: boolean, best: boolean) {
    const { outlook, waters, lights, site } = this.o;
    const { night } = outlook;
    const traced = this.wantsTraced(best && !saver && !night);
    if (this.level === level && this.wearsTraced === traced) return;
    const low = level === 'Low' || saver;
    site.wardrobe.undress();
    if (low || (this.wearsTraced && !traced)) {
      this.composite?.rest();
      if (!traced) waters.rest();
    }
    this.wearsTraced = traced;
    // The lightweight composite also runs on Auto. Only traced daylight draws reflections.
    if (!low)
      this.composite ??= new ContactShading(night, !!outlook.world?.heavens, !!waters.sea, this.o.cam.reversedDepth);
    this.level = level;
    const cloudy = outlook.polar || (!night && !low);
    seen.weatherMap.value = cloudy ? (this.clouds ??= cloudNoise()) : null;
    this.shade();
    seen.breeze.value = low ? 0 : seen.weather.value.w ** 0.65;
    if (!low) lights.fitShadows(level);
    this.clothe(low);
    this.reveal(low);
  }

  /** Puts the field in the materials of Low, or of what is above it. */
  private clothe(low: boolean) {
    const { site, waters } = this.o;
    site.wardrobe.clothe(site.parts, low, this.wearsTraced && !low ? this.traced.light : undefined);
    waters.clothe(low);
  }

  /** Shows what the last quality hid. Low goes by distance each frame (culling.ts), and has no far country. */
  private reveal(low: boolean) {
    const { outlook, air, site } = this.o;
    const { parts } = site;
    if (!outlook.night) show(parts.clouds, !low);
    show(parts.vistaFar, !low);
    show(parts.vistaTrees, !low);
    if (low || outlook.night) return;
    show(parts.land, true);
    show(parts.vistaNear, true);
    show(parts.vistaMid, true);
    show(parts.water, true);
    air.clear();
  }

  /**
   * How the sun's and lamps' shadows are sampled: not at all on Low, or where an admin turned them off. Ultra keeps its
   * own.
   */
  shade() {
    const { level } = this;
    const none = tuning.now.noShadows || !level || level === 'Low' || saving();
    const some = level === 'Medium' ? 1 : 2;
    seen.shadowMode.value = none ? 0 : some;
  }

  /** Whether the traced daylight can be worn. It is asked for the first time it is wanted. */
  private wantsTraced(wanted: boolean) {
    const { traced } = this;
    if (!wanted) {
      if (!traced.light) traced.cancel();
      return false;
    }
    if (this.daylightFile && !traced.asked) {
      void this.fetchDaylight().catch(e => {
        if (e.name !== 'AbortError') console.warn(e);
      });
    }
    return !!traced.light;
  }

  /** Play starts with the local lighting. The offline picture renderer can wait for the bake. */
  async fetchDaylight() {
    const { traced, daylightFile } = this;
    const { gl, scene, cam, outlook, site, lost } = this.o;
    const { parts, ground } = site;
    if (!outlook.world || !ground || outlook.night || traced.asked || !daylightFile) return;
    await traced.load(daylightFile, outlook.world, parts, ground, async light => {
      // Pre-compile the traced shaders asynchronously before swapping them onto the live field.
      if (lost() || !parts.solid.length) return;
      const probes: Promise<unknown>[] = [];
      const probe = (like: Mesh, material: Material) =>
        probes.push(gl.compileAsync(new Mesh(like.geometry, material), cam, scene));
      this.offscreen(() => {
        probe(parts.solid[0], light.solid);
        if (parts.ground.length) probe(parts.ground[0], light.floor);
      });
      await Promise.all(probes);
    });
  }

  /** Something in the air with no surface to it (veil.ts), or nothing. */
  veiled(v: Veil | null, level: Level) {
    if (this.veil?.veil === v || (!v && !this.veil)) return;
    this.veil?.dispose();
    this.veil = v ? new VeilPass(v) : undefined;
    if (this.composite) void this.veil?.compileAsync(this.o.gl, level === 'Medium' ? 'Medium' : 'High');
  }

  /** Runs `start` with what the field is drawn to first being drawn to, which takes programs of its own. */
  offscreen(start: () => void) {
    if (this.composite) this.composite.compileOffscreen(this.o.gl, start);
    else start();
  }

  /**
   * Compiles all there is in the field as it is now, and as it will be drawn under water, so that nobody's first dive
   * stutters.
   */
  compileDressed() {
    const { programs } = this;
    const { wardrobe, parts } = this.o.site;
    wardrobe.dress(parts, false);
    const all = [programs.compileField()];
    if (wardrobe.deep) {
      wardrobe.dress(parts, true);
      all.push(programs.compileField());
      wardrobe.dress(parts, false);
    }
    programs.meet();
    return Promise.all(all);
  }

  /**
   * Low has materials of its own, and draws straight to the canvas, which takes a program of its own for everything
   * else. Compiled as they are first drawn, they stop the game for a second or two.
   */
  async warmLow() {
    const { outlook, site, waters, lost } = this.o;
    if (lost() || this.low?.w === outlook.world) return;
    const low = { w: outlook.world, ready: false };
    this.low = low;
    let done: Promise<unknown> | undefined;
    site.wardrobe.lend(site.parts, waters.far?.mesh, () => {
      this.clothe(true);
      done = this.compileDressed();
    });
    await done?.catch(() => {});
    low.ready = true;
  }

  /** What to draw at when `wanted` is. Auto turns to Low only once that can be drawn at once. */
  settleFor(wanted: Level, saver: boolean): Level {
    const { level, low } = this;
    if (wanted !== 'Low' || saver || !level || level === 'Low') return wanted;
    const begun = low?.w === this.o.outlook.world;
    if (begun && low?.ready) return wanted;
    if (!begun) void this.warmLow();
    return level;
  }

  /** Before the world is taken down. */
  leave() {
    this.veil?.dispose();
    this.veil = undefined;
    this.traced.cancel();
    this.wearsTraced = false;
    seen.weatherMap.value = null;
    this.clouds?.dispose();
    this.clouds = undefined;
    this.composite?.dispose();
    this.composite = undefined;
    this.level = null;
    this.low = undefined;
    this.programs.forget();
  }

  get daylight() {
    return this.traced.light;
  }

  /** Once nothing wears it any more. */
  dropDaylight() {
    this.traced.dispose();
  }
}
