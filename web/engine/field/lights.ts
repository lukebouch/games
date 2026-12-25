// The sun or the moon and the light of the sky, on the field and on your own hands.
import { Color, DirectionalLight, HemisphereLight, type Vector3, type WebGLRenderer } from 'three';
import type { Level } from '../../kit/three/quality.ts';
import { auroraAt, illuminatePass } from '../aurora.ts';
import { sunny } from '../bake.ts';
import type { DayBake } from '../patches.ts';
import { SCOPE, seen } from '../shading/seen.ts';
import { isLarge, type World } from '../world.ts';
import type { Outlook } from './outlook.ts';

export const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** The haze of a night by bare eyes, over the whole map from outside and in the field. */
export const NIGHT_AIR = { postcard: '#202c51', field: '#131e36' };

/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = {
  day: [1.95, 3.7],
  night: [0.036, 0.07],
  scope: [1.1, 0.7],
  watching: [0.3, 0.35],
  postcard: [0.38, 0.56],
} as const;

/** How a night is lit for bare eyes. */
const byNight = (o: Outlook) => {
  if (o.postcard) return LIT.postcard;
  return o.watching ? LIT.watching : LIT.night;
};

const lit = (o: Outlook) => {
  if (!o.night) return o.world?.heavens?.light ?? LIT.day;
  return o.vision === SCOPE ? LIT.scope : byNight(o);
};

/** The daylight baked into the map. */
export function dayBake(w: World): DayBake {
  const p = w.palette;
  const [sky, sun] = w.heavens?.light ?? LIT.day;
  const colour = (c: string, strength: number): [number, number, number] => {
    const { r, g, b } = new Color(c).multiplyScalar(strength);
    return [r, g, b];
  };
  return {
    sun: w.sun,
    sunCol: colour(p.sun, sun),
    hemiSky: colour(p.hemiSky, sky),
    hemiGround: colour(p.hemiGround, sky),
    bounce: true,
    shadows: true,
  };
}

export class FieldLights {
  readonly sun = new DirectionalLight();
  readonly sky = new HemisphereLight();
  /** The same two for your own hands, which are drawn by themselves. */
  readonly nearSun = new DirectionalLight();
  readonly nearSky = new HemisphereLight();
  /** How far from the middle of the map the sun casts shadows, in metres. */
  reach = 100;
  /** Your own torch is on. */
  torch = false;
  /** How much of the sun is on you, eased. */
  private sunshine = 1;
  private readonly gl: WebGLRenderer;
  private readonly outlook: Outlook;

  constructor(gl: WebGLRenderer, outlook: Outlook) {
    this.gl = gl;
    this.outlook = outlook;
    this.sun.castShadow = true;
    const { shadow } = this.sun;
    shadow.autoUpdate = false;
    const size = Math.min(2048, gl.capabilities.maxTextureSize);
    shadow.mapSize.set(size, size);
    shadow.bias = -0.0002;
    shadow.radius = 0.6;
  }

  /** The sun's shadows are drawn once, and again after this. */
  redrawShadows() {
    this.sun.shadow.needsUpdate = true;
    this.gl.shadowMap.needsUpdate = true;
  }

  /** `seen.sun` says where it is. */
  setWorld(w: World, night: boolean, level: Level) {
    const p = w.palette;
    this.nearSun.position.copy(seen.sun.value);
    for (const sun of [this.sun, this.nearSun]) sun.color.set(night ? NIGHT.moon : p.sun);
    for (const sky of [this.sky, this.nearSky]) {
      sky.color.set(night ? NIGHT.high : p.hemiSky);
      sky.groundColor.set(night ? NIGHT.low : p.hemiGround);
      // More open sky on the north side. Even two faces out of the sun read separately.
      sky.position.set(0, 1, night ? 0 : -0.55);
    }
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12;
    this.reach = r;
    this.fitShadows(level);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 1;
    c.far = 2 * r + 80;
    c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
  }

  /** How sharp the sun's shadows are at each quality. */
  fitShadows(level: Level) {
    const { world, night } = this.outlook;
    if (!world) return;
    const { shadow } = this.sun;
    // Large daytime maps use 4096 on High; Medium and night maps (dim moonlight) use 2048 to stay L2-cache friendly.
    const wanted = level === 'High' && isLarge(world) && !night ? 4096 : 2048;
    const size = Math.min(this.gl.capabilities.maxTextureSize, wanted);
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
      this.redrawShadows();
    }
    // A shadow texel covers more ground on a big map. Offset by enough to avoid stripes on sunlit faces.
    shadow.normalBias = Math.max(0.04, (2.4 * this.reach) / shadow.mapSize.x);
  }

  look() {
    const { outlook } = this;
    [this.sky.intensity, this.sun.intensity] = lit(outlook);
    if (!outlook.night) return;
    // Expose the night establishing shot for the distant scenery. Revert
    // to the short range of bare eyes before any live entities are shown.
    seen.lamps.value = outlook.postcard ? 0.52 : 0.2;
    // The aurora colours the light, but only for bare eyes.
    if (outlook.polar && !outlook.bareEyes) {
      this.sun.color.set(NIGHT.moon);
      this.sky.color.set(NIGHT.high);
      this.sky.groundColor.set(NIGHT.low);
    }
  }

  /** The aurora lights the field as it moves. */
  aurora(time: number, still: boolean) {
    const phase = auroraAt(seen.aurora.value, time, still);
    const [ambient, direct] = byNight(this.outlook);
    const fog = seen.air.value.set(this.outlook.postcard ? NIGHT_AIR.postcard : NIGHT_AIR.field);
    illuminatePass(phase, this.sky, this.sun, fog, ambient, direct);
  }

  /** The light on your own hands: the sun when you stand in it. */
  onHands(dt: number, at: Vector3) {
    const { world, night, polar, aurora } = this.outlook;
    if (!world) return;
    this.sunshine += ((sunny(world, at.x, at.y, at.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
    const [sky, sun] = night ? LIT.night : (world.heavens?.light ?? LIT.day);
    if (polar) {
      this.nearSun.color.copy(this.sun.color);
      this.nearSky.color.copy(this.sky.color);
      this.nearSky.groundColor.copy(this.sky.groundColor);
    }
    this.nearSun.intensity = (aurora ? this.sun.intensity : sun) * this.sunshine;
    this.nearSky.intensity = (aurora ? this.sky.intensity : sky) + (this.torch ? 0.25 : 0);
  }

  dispose() {
    this.sun.dispose();
    this.nearSun.dispose();
  }
}
