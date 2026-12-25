// The colour of the sky behind everything, and the haze that things fade into with distance.
import { Color, Fog, type Scene, type WebGLRenderer } from 'three';
import type { Sky } from '../heavens.ts';
import { SCOPE, seen, THERMAL, type Vision } from '../shading/seen.ts';
import type { World } from '../world.ts';
import { NIGHT, NIGHT_AIR } from './lights.ts';
import type { Outlook } from './outlook.ts';

/** How far off things are lost on a clear day, and on one so thick that nothing past the shore shows, in metres. */
const FINE = 1050;
const THICK = 560;

/** The sky at night, by what it is looked at with. */
const nightSky = (vision: Vision) => {
  if (vision === SCOPE) return '#03240c';
  return vision === THERMAL ? '#07090b' : NIGHT.sky;
};

/** Where haze begins and ends at night. The scope and the binoculars see through the dark, and watchers see more. */
const nightReach = (o: Outlook) => {
  if (o.postcard) return [28, 185];
  return o.bareEyes && !o.watching ? [12, 65] : [25, 130];
};

export class Air {
  /** The top of the sky, which is also behind everything drawn. */
  readonly sky = new Color();
  /** Where haze begins and ends by day, unless Low draws it in. */
  private near = 110;
  private far = FINE;
  private readonly gl: WebGLRenderer;
  private readonly scene: Scene;
  private readonly outlook: Outlook;

  constructor(gl: WebGLRenderer, scene: Scene, outlook: Outlook) {
    this.gl = gl;
    this.scene = scene;
    this.outlook = outlook;
  }

  /** There is always some once there is a world. */
  get fog() {
    return this.scene.fog as Fog;
  }

  setWorld(w: World, night: boolean, mist: number) {
    const { land } = w.backdrop;
    const p = w.palette;
    this.sky.set(night ? NIGHT.sky : p.sky);
    this.gl.setClearColor(this.sky);
    this.near = land ? 110 - mist * 24 : 60;
    this.far = land ? FINE - mist * 260 : 190;
    // Out where there are islands kilometres off, the air is clearer, and the eye sees them.
    if (land?.far) {
      this.near = land.far.clear * 0.06;
      this.far = seen.clear.value = land.far.clear;
    }
    this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : new Fog(p.fog, this.near, this.far);
    seen.air.value = this.scene.fog.color;
  }

  /** By night the haze goes by what it is looked at with. */
  look() {
    const { outlook, fog } = this;
    if (!outlook.night) return;
    this.sky.set(nightSky(outlook.vision));
    this.gl.setClearColor(this.sky);
    const bare = outlook.postcard ? NIGHT_AIR.postcard : NIGHT_AIR.field;
    fog.color.set(outlook.vision === SCOPE ? '#1c2c22' : bare);
    [fog.near, fog.far] = nightReach(outlook);
  }

  /** Takes on a sky that changes. On Low the haze is as near as the device needs instead: see `drawIn`. */
  skies(s: Sky, low: boolean) {
    const { fog } = this;
    this.sky.copy(s.high);
    this.gl.setClearColor(this.sky);
    fog.color.copy(s.air);
    // Islands kilometres off are there to be seen on a clear day, and lost like everything else on a thick one.
    const islands = this.outlook.world!.backdrop.land?.far;
    const fine = Math.min(1, Math.max(0, (s.far - THICK) / (FINE - THICK)));
    this.near = s.near;
    this.far = s.far * (islands ? 1 + (islands.clear / FINE - 1) * fine * fine : 1);
    if (islands) seen.clear.value = this.far;
    if (!low) this.clear();
  }

  /** The haze of the day, as far off as it should be. */
  clear() {
    this.fog.near = this.near;
    this.fog.far = this.far;
  }

  /**
   * On Low the haze of the day comes nearer the harder the device finds it, which `ratio` says, and goes further off
   * through a scope.
   */
  drawIn(ratio: number, fov: number, height: number) {
    const ease = Math.max(0, Math.min(1, (ratio - 0.5) / 0.4));
    const zoomed = fov < 45 ? 1.55 : 1;
    const climbed = this.outlook.world!.heavens ? 4 * Math.max(0, height - 25) : 0;
    const far = Math.min(this.far, (112 + 118 * ease) * zoomed + climbed);
    this.fog.near = Math.min(this.near, far * 0.36);
    this.fog.far = far;
  }

  /** Nothing further off than this shows through the haze, in metres, where it is thick enough to hide anything. */
  hides(low: boolean) {
    const { outlook } = this;
    return outlook.dark || (low && !outlook.night) ? this.fog.far + 2 : Infinity;
  }
}
