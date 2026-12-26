// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Fog,
  FrontSide,
  Frustum,
  HemisphereLight,
  type InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NearestFilter,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Points,
  ShaderMaterial,
  RGBAFormat,
  SRGBColorSpace,
  Scene,
  Sphere,
  Vector2,
  type Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { decoNear, isSea, rgb, lightAt, seaLevel, sunny, type GroundTex, type Scene as Shot } from './bake.ts';
import { countryOf, freight, type Country } from './land.ts';
import { handFov } from './look.ts';
import { seedOf, splash, vary } from './splat.ts';
import { still } from '../kit/canvas/motion.ts';
import { Boxes } from '../kit/three/boxes.ts';
import { isLarge, type Box, type World } from './world.ts';
import { report } from '../shared/client/report.ts';
import { animate, meteors, nightShow, Outdoors, type SceneryCue, sweepRadius, WILDLIFE } from './scenery.ts';
import { auroraAt, illuminatePass } from './aurora.ts';
import { lighthouse } from './lighthouse.ts';
import { Neighbours } from './neighbours.ts';
import { Undergrowth } from './undergrowth.ts';
import type { Lighting } from './lighting.ts';
import { Quality, type Level } from '../kit/three/quality.ts';
import { Ripples, waterPatches } from './water.ts';
import { saving } from '../kit/canvas/battery.ts';
import { tuning } from '../shared/client/probe.ts';
import { patches, shape, type DayBake } from './patches.ts';
import {
  contact,
  dayLowMat,
  dayStaticMat,
  EYES,
  type GroundUniforms,
  halos,
  lit,
  nightLowMat,
  nightStaticMat,
  reverse,
  SCOPE,
  seen,
  skyDome,
  sunk,
  THERMAL,
  type Vision,
  water,
} from './shading.ts';
import { type Beam, Beams } from './beams.ts';
import { fieldParts } from './daylight.ts';
import { loadDaylight } from './daylight-file.ts';
import { Reflection, type WaterPlane } from './reflection.ts';
import { ABOVE, BELOW, curtain, type Flow, FOOT, Sea, sea } from './sea.ts';
import { seabed } from './seabed.ts';
import { Underwater } from './underwater.ts';
import { streakMaterial, TurnBlur } from './motion-blur.ts';
import { VeilPass, type Veil } from './veil.ts';
import { ContactShading } from './contact-shading.ts';
import { cloudBank, cloudNoise } from './weather.ts';
import { skyBy, type Sky } from './heavens.ts';
import { FAR_EYE, FAR_SKY, farMeshes, farSea } from './far/look.ts';
import { gunFinish } from './hand-finish.ts';
import { style, type Drawn, type Frame as StyleFrame, type Style } from './style.ts';
import { shapes } from '../kit/three/shapes-on.ts';
import { DRY, Paintwork, SETTLED, WET_FOR } from './paintwork.ts';
import type { UltraView } from './ultra/view.ts';

const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = {
  day: [1.95, 3.7],
  night: [0.036, 0.07],
  scope: [1.1, 0.7],
  watching: [0.3, 0.35],
  postcard: [0.38, 0.56],
} as const;

/** Nothing further off than this shows through the water, in metres. */
const SEEN = 68;

/** Yields long enough for the browser to paint, without stalling in a background tab. */
export const nextPaint = () =>
  new Promise<void>(resolve => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(finish);
    setTimeout(finish, 32);
  });

type Mover = {
  mesh?: Mesh;
  pose: (time: number, coasterTime: number) => void;
  x?: number;
  y?: number;
  z?: number;
  r?: number;
  /** Small local prop (cow tail, swinging sign, door) that can be distance-culled when far away. */
  small?: boolean;
  /** It floats on the sea, and goes up and down with it when a game moves that. */
  floats?: boolean;
  /** Large arena mover inside the sun shadow frustum that casts a dynamic shadow on Ultra. */
  cast?: boolean;
};
/** How far off things are lost on a clear day, and on one so thick that nothing past the shore shows, in metres. */
const FINE = 1050;
const THICK = 560;

/** How many times the graphics card has stopped since the page loaded. */
let losses = 0;
export type FieldOptions = {
  /** The game, as problems are reported under. */ name: string;
  lighting?: Lighting;
  /** The colours of the two sides, for the walls of their bases. */ sides?: readonly string[];
  /** Boxes at most in someone's own hands. */ hands?: number;
  /** Leaves wet patches that dry, in place of paint. */ watery?: boolean;
  /** A look of its own, for a game that has one. */ look?: Style | null;
  /** Where a world's daylight worked out ahead is, if it has any. */ daylight?(w: World): string | undefined;
};
export class Field {
  readonly cam = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  /** Everything that moves. */
  readonly things: Boxes;
  readonly streaks: Boxes;
  readonly turnBlur = new TurnBlur();
  private veil?: VeilPass;
  /** Your own hands and gun, drawn over the rest. */
  readonly hands: Boxes;
  readonly shades: Boxes;
  /** Heat seen through leaves with the binoculars, drawn over whatever is in front. */
  readonly ghosts: Boxes;
  /** Paint spreading in deep water (spray.ts), where there is any. */
  murk?: Boxes;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private near = new Scene();
  private nearCam = new PerspectiveCamera(62, 16 / 9, 0.02, 10);
  private nearSun = new DirectionalLight();
  private nearSky = new HemisphereLight();
  private sun = new DirectionalLight();
  private sky = new HemisphereLight();
  private paint: Paintwork;
  private time = { value: 0 };
  readonly ripples = new Ripples();
  private bg = new Color();
  private contactShading?: ContactShading;
  private waterPlanes: (WaterPlane & {
    reflection: Reflection;
    material: Material;
    /** For Low, where it isn't `waterFast`. */ fast?: Material;
  })[] = [];
  private reflectionSkip: Object3D[] = [];
  private groundUniforms?: GroundUniforms;
  private daylight?: Awaited<ReturnType<typeof loadDaylight>>;
  private daylightFile?: string;
  private request?: AbortController;
  private traced = false;
  private cloudShade?: DataTexture;
  private waterFast = water(this.time, this.ripples, this.bg, true);
  /** Deep water, on a map that has it. */
  private sea?: Sea;
  private farSea?: { mesh: Mesh; material: Material; fast: Material };
  /**
   * Whether the camera is under water. Not in a dry room down there. Known from `updateFrustum` on, before anything of
   * the frame is drawn.
   */
  get under() {
    return !!this.sea?.under;
  }
  /**
   * What is wholly above the sea is drawn as on any map, by materials that know nothing of water. These are their twins
   * that do, for what
   * is in it, and for everything while the eye is under it or near enough to dip in.
   */
  private wetOf = new Map<Material, Material>();
  private dryOf = new Map<Material, Material>();
  private wading?: boolean;
  /** The country, the clouds and the trees, which nobody under water can see, and the bed beyond the fence. */
  private ashore: Object3D[] = [];
  private bed?: Mesh;
  private underwater?: Underwater;
  private land: Mesh[] = [];
  private landSolid: Mesh[] = [];
  private landGround: Mesh[] = [];
  private detailNear: Mesh[] = [];
  private detailMid: Mesh[] = [];
  private waterMeshes: Mesh[] = [];
  private vistaNear: Mesh[] = [];
  private vistaMid: Mesh[] = [];
  private vistaFar: Mesh[] = [];
  private vistaTrees: Mesh[] = [];
  private cloudMeshes: Mesh[] = [];
  private matMain: ShaderMaterial | null = null;
  private matMainLow: ShaderMaterial | null = null;
  private matGround: ShaderMaterial | null = null;
  private matGroundLow: ShaderMaterial | null = null;
  private matVistaNear: Material | null = null;
  private matVistaNearLow: Material | null = null;
  private matVistaFar: Material | null = null;
  private matVistaFarLow: Material | null = null;
  hearScenery?: SceneryCue;
  private outdoors?: Outdoors;
  private neighbours?: Neighbours;
  private undergrowth?: Undergrowth;
  private readonly wildlife: Boxes;
  private readonly smoke: Boxes;
  private moving: Mover[] = [];
  private extras: (Mesh | Points)[] = [];
  /** Static opaque meshes that can be distance-culled when completely hidden in night or Low-tier fog. */
  private fogCull: Mesh[] = [];
  private fogCullSet = new Set<Mesh>();
  private groundTex: DataTexture[] = [];
  private beams: Beams | null = null;
  private frustum = new Frustum();
  private projScreen = new Matrix4();
  private testSphere = new Sphere();
  private lastFov = 0;
  private lastAspect = 0;
  private dayFogNear = 110;
  private dayFogFar = 1050;
  private shadowR = 100;
  private appliedLevel: Level | null = null;
  /** Elimination's ring, as a wall from deep underground to high in the sky, scaled to its size each frame. */
  private wall: Mesh<BufferGeometry, MeshBasicMaterial> = new Mesh(
    new CylinderGeometry(1, 1, 1, 160, 1, true),
    sunk(
      new MeshBasicMaterial({
        color: '#ff3d7f',
        transparent: true,
        opacity: 0.3,
        side: DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  /** Nothing of these is warm. */
  private heavens: (Mesh | Points)[] = [];
  private world: World | null = null;
  private deco: (x: number, z: number) => Box[] = () => [];
  lighting: Lighting;
  private quality = new Quality();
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
  /** Ultra's own renderer, loaded the first time Ultra is chosen. */
  private ultra?: UltraView;
  private ultraLoading?: Promise<void>;
  private ultraSize = '';
  private ratio = 1;
  private w = 0;
  private h = 0;
  lost = false;
  /** Thrown away, which takes its context too: nothing went wrong. */
  private gone = false;

  private readonly watery: boolean;
  /** A look of its own, for a game that has one, and the world as it draws it. */
  private readonly look_: Style | null;
  private drawn?: Drawn;
  private readonly o: FieldOptions;
  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement, o: FieldOptions) {
    const { watery = false, look = null } = o;
    this.o = o;
    this.lighting = o.lighting ?? 'Auto';
    this.look_ = style.now = look;
    shapes.on = !!look;
    this.watery = watery;
    this.paint = new Paintwork(watery);
    // Why the browser won't give a context, which three only writes in the console.
    canvas.addEventListener('webglcontextcreationerror', e =>
      report(
        'error',
        `${o.name} webgl`,
        `No WebGL context: ${(e as WebGLContextEvent).statusMessage || 'no reason given'}`,
      ),
    );
    this.gl = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
      reversedDepthBuffer: !!look,
    });
    for (const c of [this.cam, this.nearCam]) reverse(c, this.gl.capabilities.reversedDepthBuffer);
    // Depths are so much coarser without that far things flicker, and half as coarse from twice as far off. It is still
    // nearer than anyone gets to a wall.
    if (look && !this.cam.reversedDepth) this.cam.near = 0.12;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    const gpu = (() => {
      try {
        const g = this.gl.getContext();
        return String(g.getParameter(g.RENDERER)).slice(0, 80);
      } catch {
        return '';
      }
    })();
    canvas.addEventListener('webglcontextlost', e => {
      if (this.gone) return;
      // Numbered, as the same report is only sent once.
      e.preventDefault();
      this.lost = true;
      report('error', `${o.name} webgl`, 'WebGL context lost', { detail: { gpu, time: ++losses } });
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.sunlight();
    });
    const s = this.sun;
    s.castShadow = true;
    s.shadow.autoUpdate = false;
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.bias = -0.0002;
    s.shadow.radius = 0.6;
    const size = this.gl.capabilities.maxTextureSize;
    if (size < 2048) s.shadow.mapSize.set(size, size);
    this.scene.add(s, s.target, this.sky, this.paint.mesh);
    // Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260
    // drops, 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen
    // of the one and a dozen and a half of the other. 24 dressed ones all in the air together, under canopies, are up
    // to 5200.
    this.things = new Boxes(9000, lit(new MeshLambertMaterial()));
    this.things.mesh.receiveShadow = true;
    // Up to 56, midway through a reload.
    this.hands = new Boxes(
      o.hands ?? 160,
      look ? lit(new MeshLambertMaterial()) : gunFinish(lit(new MeshLambertMaterial())),
    );
    // Not before the look is set, which it goes by.
    this.streaks = new Boxes(800, streakMaterial());
    this.wildlife = new Boxes(WILDLIFE, lit(new MeshLambertMaterial()));
    this.smoke = new Boxes(64, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false })));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(
      3000,
      new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false }),
    );
    this.ghosts.shade = '#fff';
    this.ghosts.mesh.renderOrder = 3;
    this.wildlife.mesh.receiveShadow = true;
    this.scene.add(
      this.wildlife.mesh,
      this.smoke.mesh,
      this.things.mesh,
      this.streaks.mesh,
      this.shades.mesh,
      this.ghosts.mesh,
    );
    if (look) {
      this.wall.material.dispose();
      this.wall.material = look.ring() as MeshBasicMaterial;
    }
    this.wall.visible = false;
    this.wall.renderOrder = 2;
    this.scene.add(this.wall);
    this.near.add(this.nearSun, this.nearSky, this.hands.mesh);
    if (look) {
      this.things.outline(look.line(false));
      this.hands.outline(look.line(true));
      this.hands.fine = true;
    }
    this.cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }
  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    const setup = this.beginWorld(w, b, night, watching);
    if (this.look_) {
      for (const it = this.draws(this.look_, w, b); !it.next().done;) {
        /* sync */
      }
      this.finishWorld(w, b, night, setup.shows);
      return;
    }
    const parts = fieldParts(w, b, setup.dayWorld);
    this.mountLand(parts.solid, parts.near, parts.mid, b, night, setup.shows, setup.gStep);
    this.vista(b.vista, setup.r, night, setup.dayWorld);
    this.finishWorld(w, b, night, setup.shows);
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
    const check = () => !!signal?.aborted || this.lost;
    const setup = this.beginWorld(w, b, night, watching);
    if (this.look_) {
      const it = this.draws(this.look_, w, b);
      for (let t = performance.now(), r = it.next(); !r.done; r = it.next()) {
        if (performance.now() - t > 24) {
          onProgress?.(r.value * 0.7);
          await nextPaint();
          if (check()) {
            this.clearWorld();
            return;
          }
          t = performance.now();
        }
      }
      this.finishWorld(w, b, night, setup.shows);
      onProgress?.(0.8);
      await nextPaint();
      if (check()) {
        this.clearWorld();
        return;
      }
      this.applyQuality(
        saving()
          ? 'Low'
          : this.lighting === 'Ultra'
            ? 'High'
            : this.lighting === 'Auto'
              ? this.quality.start
              : this.lighting,
        saving(),
      );
      await this.warmShaders();
      if (check()) {
        this.clearWorld();
        return;
      }
      onProgress?.(0.96);
      await nextPaint();
      return;
    }
    const solidStep = Math.max(36, Math.ceil(Math.max(w.w, w.d) / 7));
    const level = seaLevel(w);
    const solid = patches(b, solidStep, false, setup.dayWorld, level);
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.2);
    await nextPaint();
    if (check()) {
      this.clearWorld();
      return;
    }

    const near = b.detailNear ? patches(b.detailNear, 36, false, setup.dayWorld, level) : [];
    const mid = b.detailMid ? patches(b.detailMid, 40, false, setup.dayWorld, level) : [];
    this.mountLand(solid, near, mid, b, night, setup.shows, setup.gStep);
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.4);
    await nextPaint();
    if (check()) {
      this.clearWorld();
      return;
    }

    await this.vistaAsync(b.vista, setup.r, night, setup.dayWorld, signal);
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.6);
    await nextPaint();
    if (check()) {
      this.clearWorld();
      return;
    }

    this.finishWorld(w, b, night, setup.shows);
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.75);
    await nextPaint();
    if (check()) {
      this.clearWorld();
      return;
    }

    // Apply the initial quality tier before compiling shaders once.
    const saver = saving();
    const setting = this.lighting === 'Ultra' ? 'High' : this.lighting;
    const tier: Level = saver ? 'Low' : setting === 'Auto' ? this.quality.start : setting;
    this.applyQuality(tier, saver);
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.84);
    await nextPaint();
    if (check()) {
      this.clearWorld();
      return;
    }

    await this.warmShaders();
    if (check()) {
      this.clearWorld();
      return;
    }
    onProgress?.(0.96);
    await nextPaint();
  }
  private beginWorld(w: World, b: Shot, night: boolean, watching: boolean) {
    this.clearWorld();
    this.world = w;
    this.deco = decoNear(w);
    this.flood(w);
    this.daylightFile = night ? undefined : this.o.daylight?.(w);
    this.outdoors = new Outdoors(w, b.wheels, this.ripples);
    if (!night && w.backdrop.land) {
      this.neighbours = new Neighbours(w, this.frustum);
      this.scene.add(this.neighbours.mesh);
    }
    const p = w.palette;
    const span = Math.max(w.w, w.d);
    const gStep = Math.max(64, Math.ceil(span / 4));
    const shows = night ? w.boxes.filter(box => box.emit === 'show') : [];
    const dayWorld: DayBake | undefined = night
      ? undefined
      : (() => {
          const [sky, sun] = w.heavens?.light ?? LIT.day;
          const cSun = new Color(p.sun).multiplyScalar(sun);
          const cSky = new Color(p.hemiSky).multiplyScalar(sky);
          const cGnd = new Color(p.hemiGround).multiplyScalar(sky);
          return {
            sun: w.sun,
            sunCol: [cSun.r, cSun.g, cSun.b],
            hemiSky: [cSky.r, cSky.g, cSky.b],
            hemiGround: [cGnd.r, cGnd.g, cGnd.b],
            bounce: true,
            shadows: true,
          };
        })();
    this.dayWorld = dayWorld;
    this.matMain = this.twofold(sea =>
      night
        ? nightStaticMat({ shadows: true, field: true, highLights: shows.length > 0, sea })
        : dayStaticMat({ bounce: true, shadows: true, field: true, sea }),
    );
    this.matMainLow = this.twofold(sea =>
      night ? nightLowMat({ highLights: shows.length > 0, sea }) : dayLowMat({ hasDir: true, sky: this.bg, sea }),
    );
    seen.drift.value = seen.glow.value = seen.detail.value = 0;
    seen.breeze.value = 1;
    seen.sunColour.value.set(p.sun);
    seen.sun.value.set(...w.sun);
    this.nearSun.position.copy(seen.sun.value);
    seen.deep.value.set(p.deep);
    seen.shallow.value.set(p.shallow);
    seen.sunk.value = w.heavens || this.sea ? 1 : 0;
    seen.shaft.value.setRGB(1, 0.76, 0.47);
    skyBy(w.sun[1], {
      warm: seen.warm.value,
      dusk: seen.dusk.value,
      ridge: seen.ridge.value,
      shade: seen.shade.value,
      cream: seen.cream.value,
      weather: seen.weather.value,
      bank: seen.bank.value,
    });
    sea.uniforms.seaHorizon.value.set(night ? '#192648' : p.fog);
    const mist = night ? 0 : (w.backdrop.land?.mist ?? 0);
    seen.mist.value = mist;
    seen.day.value = !night;
    seen.grainy.value = w.undergrowth ? 1 : 0;
    this.bg.set(night ? NIGHT.sky : p.sky);
    this.gl.setClearColor(this.bg);
    this.dayFogNear = w.backdrop.land ? 110 - mist * 24 : 60;
    this.dayFogFar = w.backdrop.land ? 1050 - mist * 260 : 190;
    // Out where there are islands kilometres off, the air is clearer, and the eye sees them.
    const far = w.backdrop.land?.far;
    if (far) {
      this.dayFogNear = far.clear * 0.06;
      this.dayFogFar = seen.clear.value = far.clear;
    }
    seen.moon.value = night || !!w.heavens?.moon;
    this.sight = far ? FAR_EYE : 1600;
    this.reach();
    this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : new Fog(p.fog, this.dayFogNear, this.dayFogFar);
    seen.air.value = this.scene.fog.color;
    this.sun.color.set(p.sun);
    this.sky.color.set(p.hemiSky);
    this.sky.groundColor.set(p.hemiGround);
    this.nearSun.color.set(p.sun);
    this.nearSky.color.set(p.hemiSky);
    this.nearSky.groundColor.set(p.hemiGround);
    // More open sky on the north side. Even two faces out of the sun read separately.
    for (const sky of [this.sky, this.nearSky]) sky.position.set(0, 1, night ? 0 : -0.55);
    this.night = night;
    this.watching = watching;
    this.polar = night && !!w.decor?.aurora;
    if (night) {
      for (const s of [this.sun, this.nearSun]) s.color.set(NIGHT.moon);
      for (const s of [this.sky, this.nearSky]) {
        s.color.set(NIGHT.high);
        s.groundColor.set(NIGHT.low);
      }
      this.beams = new Beams(this.gl, this.scene);
    }
    seen.lamps.value = 1;
    this.look(EYES);
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12;
    const c = this.sun.shadow.camera;
    this.shadowR = r;
    this.fitShadowMap(this.quality.level);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.near = 1;
    c.far = 2 * r + 80;
    c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
    this.country = countryOf(w);
    return { gStep, shows, dayWorld, r };
  }
  private *draws(look: Style, w: World, b: Shot) {
    this.drawn = look.world({
      gl: this.gl,
      scene: this.scene,
      cam: this.cam,
      w,
      b,
      things: this.things,
      hands: this.hands,
      shades: this.shades,
      drift: seen.drift,
      ripples: this.ripples,
      ashore: (this.drawnAshore = []),
    });
    yield* this.drawn.build();
  }
  private drawnAshore: Object3D[] = [];
  private mountLand(
    solid: BufferGeometry[],
    near: BufferGeometry[],
    mid: BufferGeometry[],
    b: Shot,
    night: boolean,
    shows: Box[],
    gStep: number,
  ) {
    const stuff = this.matMain!;
    // Every map is split into compact frustum-culled patches sized to balance culling and low draw-call count.
    // Read the finish and original edges from the fourth normal byte in the same GPU buffer.
    for (const parts of [solid, near, mid]) {
      for (const g of parts) g.setAttribute('surface', g.getAttribute('normal'));
    }
    this.landSolid = solid.map(g => new Mesh(g, stuff));
    this.land = [...this.landSolid];
    if (b.ground && b.ground.mesh.idx.length) {
      const gt = (this.groundUniforms = this.makeGround(b.ground));
      const gMat = (this.matGround = this.twofold(sea =>
        night
          ? nightStaticMat({ shadows: true, field: true, ground: gt, sea })
          : dayStaticMat({ bounce: true, shadows: true, field: true, ground: gt, sea }),
      ));
      this.matGroundLow = this.twofold(sea =>
        night ? nightLowMat({ ground: gt, sea }) : dayLowMat({ ground: gt, sky: this.bg, sea }),
      );
      for (const g of patches(b.ground.mesh, gStep, true, undefined, this.sea?.level)) {
        const m = new Mesh(g, gMat);
        this.landGround.push(m);
        this.land.push(m);
      }
    }
    const groundSet = new Set(this.landGround);
    for (const m of this.land) {
      // Flat ground never blocks eye-height night spotlights; skip it from night shadow passes.
      m.castShadow = !night || !groundSet.has(m);
      m.receiveShadow = true;
      m.frustumCulled = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.scene.add(m);
      if (!shows.length || m.geometry.boundingBox!.max.y <= 8) {
        this.fogCull.push(m);
        this.fogCullSet.add(m);
      }
    }
    // Small decorative trim/props live in separate non-shadow-casting distance-culled patches.
    if (b.detailNear && b.detailNear.idx.length) {
      this.detailNear = near.map(g => new Mesh(g, stuff));
      for (const m of this.detailNear) {
        m.castShadow = false;
        m.receiveShadow = true;
        m.frustumCulled = true;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        this.scene.add(m);
      }
    }
    if (b.detailMid && b.detailMid.idx.length) {
      this.detailMid = mid.map(g => new Mesh(g, stuff));
      for (const m of this.detailMid) {
        m.castShadow = false;
        m.receiveShadow = true;
        m.frustumCulled = true;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        this.scene.add(m);
      }
    }
  }
  private finishWorld(w: World, b: Shot, night: boolean, shows: Box[]) {
    const mist = night ? 0 : (w.backdrop.land?.mist ?? 0);
    for (const q of w.bases) {
      const m = new Mesh(
        new BoxGeometry(q.x1 - q.x0, q.y1 - q.y0 - 0.04, q.z1 - q.z0),
        new MeshBasicMaterial({
          color: this.o.sides?.[q.side] ?? '#ffffff',
          transparent: true,
          opacity: night ? 0.05 : 0.2,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      m.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2);
      m.renderOrder = 2;
      this.extras.push(m);
    }
    const level = seaLevel(w);
    if (!this.look_) {
      for (const { y, patches: waterP } of waterPatches(w)) {
        const clear = isSea(level, { y });
        const reflection = new Reflection();
        const material = water(this.time, this.ripples, this.bg, false, reflection, clear ? 'clear' : undefined);
        if (clear) material.side = DoubleSide;
        const meshes = waterP.map(g => {
          const m = new Mesh(g, material);
          m.receiveShadow = true;
          m.renderOrder = clear ? -1 : 1;
          return m;
        });
        const fast = clear ? water(this.time, this.ripples, this.bg, true, undefined, 'clear') : undefined;
        if (fast) fast.side = DoubleSide;
        this.waterPlanes.push({ y, meshes, reflection, material, ...(fast ? { fast } : {}) });
        this.waterMeshes.push(...meshes);
        this.extras.push(...meshes);
      }
    }
    const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
    if (!this.look_ && (!w.backdrop.land || night)) {
      for (const q of w.backdrop.clouds) {
        for (const [cw, dx, dy] of [
          [13, 0, 0],
          [7, 1, 2.6],
        ]) {
          const m = new Mesh(new BoxGeometry(cw * q.k, 2.6 * q.k, 4), white);
          const a = Math.atan2(q.x, q.z);
          m.rotation.y = a;
          m.position.set(q.x + dx * q.k * Math.cos(a), q.y + dy * q.k, q.z - dx * q.k * Math.sin(a));
          m.renderOrder = 2;
          this.extras.push(m);
          if (night) this.heavens.push(m);
          else this.cloudMeshes.push(m);
        }
      }
    }
    for (const box of shows) {
      const show = nightShow(box);
      this.extras.push(show.sparks, show.cone);
      this.moving.push({ pose: t => show.pose(t, t > 0 && this.vision === EYES) });
    }
    const wheelSet = new Set(b.wheels);
    const moving = [...b.wheels, ...b.vista.moving];
    if (moving.length) {
      const look = this.look_;
      const stepped = (m: MeshLambertMaterial) => {
        if (look) m.defines = { ...m.defines, STEPPED: 1 };
        return lit(m);
      };
      const material = stepped(new MeshLambertMaterial({ vertexColors: true }));
      const rides = shows.length ? stepped(new MeshLambertMaterial({ vertexColors: true, fog: false })) : material;
      for (const part of moving) {
        const way = part.motion;
        const inArena = wheelSet.has(part);
        // By night a train beyond the fence is a ghost of itself, seen through the dark and gone at either end.
        const ghost =
          night && way.kind === 'freight'
            ? new MeshBasicMaterial({
                color: '#8fdcff',
                transparent: true,
                opacity: 0,
                blending: AdditiveBlending,
                depthWrite: false,
                fog: false,
              })
            : null;
        const g = shape(part);
        if (look) g.setAttribute('up', new BufferAttribute(look.steps(part), 1));
        const m = new Mesh(g, ghost ?? ('lit' in way && way.lit ? rides : material));
        m.receiveShadow = true;
        const pose = animate(m, way);
        if (ghost && way.kind === 'freight') {
          this.heavens.push(m);
          this.moving.push({
            mesh: m,
            pose: t => {
              pose(t);
              ghost.opacity = 0.5 * Math.min(1, (way.l / 2 + 70 - Math.abs(freight(t, way.l).at)) / 50);
            },
          });
        } else if (way.kind === 'train' && way.track.coaster) {
          this.moving.push({ mesh: m, pose: (_, time) => pose(time), cast: inArena });
        } else if (shows.length && 'lit' in way && way.lit) {
          // The park's illuminated rides ignore night fog. Frustum-cull their
          // moving parts like the rim, so a distant wheel keeps its face.
          this.moving.push({ mesh: m, pose, cast: inArena });
        } else if (
          way.kind === 'rock' ||
          way.kind === 'wheel' ||
          way.kind === 'sails' ||
          way.kind === 'boat' ||
          way.kind === 'carousel' ||
          way.kind === 'clock' ||
          (way.kind === 'train' && way.track.miniature)
        ) {
          const r = sweepRadius(m, way);
          const small = way.kind === 'train' || (way.kind === 'rock' && r < 3.5);
          this.moving.push({
            mesh: m,
            pose,
            x: way.x,
            y: way.y,
            z: way.z,
            r,
            small,
            floats: way.kind === 'boat',
            cast: inArena && !small && way.kind !== 'clock',
          });
        } else {
          this.moving.push({ mesh: m, pose, cast: inArena });
        }
        this.extras.push(m);
      }
    }
    if (!this.look_) this.heaven(w, night, mist);
    for (const m of this.extras) {
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.scene.add(m);
    }
    if (level !== undefined) {
      this.murk = new Boxes(180, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.42, depthWrite: false })));
      this.scene.add(this.murk.mesh);
      this.bed = new Mesh(seabed(w, level), lit(new MeshLambertMaterial({ vertexColors: true })));
      this.bed.frustumCulled = false;
      this.bed.renderOrder = 1;
      this.scene.add(this.bed);
      if (!this.look_) {
        this.underwater = new Underwater(w);
        this.scene.add(...this.underwater.parts);
      }
      this.ashore = [
        ...this.vistaNear,
        ...this.vistaMid,
        ...this.vistaFar,
        ...this.vistaTrees,
        ...this.cloudMeshes,
        ...this.moving.flatMap(m => (m.mesh && !m.cast ? [m.mesh] : [])),
        ...(this.neighbours ? [this.neighbours.mesh] : []),
        ...this.drawnAshore,
      ];
    }
    this.reflectionSkip = [
      ...this.adopted.map(b => b.mesh),
      ...(this.murk ? [this.murk.mesh] : []),
      ...(this.underwater?.parts ?? []),
      this.things.mesh,
      this.streaks.mesh,
      this.ghosts.mesh,
      this.shades.mesh,
      this.wall,
      this.paint.mesh,
      this.wildlife.mesh,
      this.smoke.mesh,
      ...this.detailNear,
      ...this.detailMid,
      ...this.vistaTrees,
      ...(this.beams?.reflectionSkip ?? []),
    ];
    if (this.neighbours) this.reflectionSkip.push(this.neighbours.mesh);
    if (!this.look_ && w.undergrowth && b.ground) {
      this.undergrowth = new Undergrowth(w, b.ground);
      this.scene.add(this.undergrowth.group);
      this.reflectionSkip.push(this.undergrowth.group);
    }
    for (const p of this.waterPlanes) p.reflection.skip = this.reflectionSkip;
    this.appliedLevel = null;
    this.sunlight();
    this.clearPaint();
    this.ultra?.setWorld(w, night, this.casters());
  }
  /** The sky, what is in it, and lamplight. */
  private heaven(w: World, night: boolean, mist: number) {
    const p = w.palette;
    // A sky that changes shares its colours with the air, so that both change at once.
    const own = night ? undefined : w.heavens;
    const horizon = own ? seen.air.value : new Color(night ? '#192648' : p.fog);
    const dome = (wet: boolean) =>
      skyDome(
        night ? NIGHT.sky : own ? this.bg : p.sky,
        horizon,
        night,
        p.disc,
        own ? own.polar : this.polar,
        night || own?.moon,
        wet,
      );
    const sky = dome(false);
    if (this.sea) {
      const wet = dome(true);
      wet.geometry.dispose();
      this.pair(sky.material as Material, wet.material as Material);
    }
    this.distant.push(sky);
    if (own?.moon) this.distant.push(this.stars());
    if (w.backdrop.land?.far) sky.scale.setScalar(FAR_SKY);
    if (night) {
      this.distant.push(this.stars());
      for (const box of w.boxes) {
        if (box.emit === 'meteors') {
          const sky = meteors(box);
          this.distant.push(sky.mesh);
          this.moving.push({ pose: sky.pose });
        }
      }
    } else if (w.backdrop.land) {
      for (const low of [false, true]) {
        const count = low ? Math.round(15 * mist) : (own?.banks ?? 28);
        if (!count) continue;
        const m = cloudBank(seen.sun.value, horizon, w.backdrop.land.seed, count, low, seen);
        m.renderOrder = 2;
        this.extras.push(m);
        this.cloudMeshes.push(m);
        this.moving.push({
          pose: t => {
            m.rotation.y = t * (low ? 0.0011 : 0.0018);
            m.updateMatrix();
          },
        });
      }
    }
    this.heavens.push(...this.distant);
    this.extras.push(...this.distant);
    if (w.lamps.length) this.extras.push(halos(w, night || !!own?.moon, !!this.sea));
    for (const b of w.boxes) {
      if (b.emit === 'sweep') this.extras.push(lighthouse(b, night || !!own?.moon));
    }
  }
  private dayWorld: DayBake | undefined;
  private guest: Mesh[] = [];
  /**
   * What stands on the field for one match only: `w` is the world with it, and each of `shots` some of it, baked by
   * itself where it stands. Whatever stood there before is taken away.
   */
  guests(w: World, shots: readonly Shot[]) {
    const stuff = this.matMain;
    if (!stuff) return;
    if (this.look_) {
      this.world = w;
      this.deco = decoNear(w);
      this.drawn?.guests(w, shots);
      return;
    }
    const gone = new Set(this.guest);
    const stay = <T extends Mesh | Points>(l: T[]) => l.filter(m => !gone.has(m as Mesh));
    for (const m of gone) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.moving = this.moving.filter(m => !m.mesh || !gone.has(m.mesh));
    this.land = stay(this.land);
    this.landSolid = stay(this.landSolid);
    this.detailNear = stay(this.detailNear);
    this.detailMid = stay(this.detailMid);
    this.extras = stay(this.extras);
    this.fogCull = stay(this.fogCull);
    this.guest = [];
    this.world = w;
    this.deco = decoNear(w);
    const add = (g: BufferGeometry, material: Material, cast: boolean) => {
      const m = new Mesh(g, material);
      m.castShadow = cast;
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.guest.push(m);
      this.scene.add(m);
      return m;
    };
    let ride: Material | undefined;
    for (const b of shots) {
      const parts = (q: Shot['detailNear'], cast: boolean) =>
        (q?.idx.length ? patches(q, 40, false, this.dayWorld) : []).map(g => {
          g.setAttribute('surface', g.getAttribute('normal'));
          return add(g, stuff, cast);
        });
      const solid = parts(b, true);
      this.landSolid.push(...solid);
      this.land.push(...solid);
      this.fogCull.push(...solid);
      for (const m of solid) this.fogCullSet.add(m);
      this.detailNear.push(...parts(b.detailNear, false));
      this.detailMid.push(...parts(b.detailMid, false));
      for (const part of b.wheels) {
        const m = add(shape(part), (ride ??= lit(new MeshLambertMaterial({ vertexColors: true }))), false);
        const way = part.motion;
        const pose = animate(m, way);
        this.extras.push(m);
        this.moving.push({ mesh: m, pose, x: way.x, y: way.y, z: way.z, r: sweepRadius(m, way) });
      }
    }
    // Drawn at the quality in use from the next frame, with the sun's shadows done again.
    this.appliedLevel = null;
    this.sunlight();
    this.ultra?.adapt(w, this.casters());
  }
  /** The arena's large moving parts, which cast moving shadows on Ultra by day. */
  private casters() {
    return this.moving.flatMap(m => (m.cast && m.mesh && !this.heavens.includes(m.mesh) ? [m.mesh] : []));
  }
  private compileField(start: () => void) {
    if (this.contactShading) this.contactShading.compileOffscreen(this.gl, start);
    else start();
  }
  private async warmShaders() {
    if (this.lost) return;
    const tasks: Promise<unknown>[] = [
      this.gl.compileAsync(this.near, this.nearCam),
      this.turnBlur.compileAsync(this.gl),
    ];
    // Night scopes and thermal binoculars bypass the composite. Queue their
    // canvas variant first so the ordinary view is ready for the opening frame.
    if (this.night && this.contactShading) tasks.push(this.gl.compileAsync(this.scene, this.cam));
    this.compileField(() => {
      tasks.push(this.compileDressed());
    });
    if (this.contactShading) tasks.push(this.contactShading.compileAsync(this.gl));
    if (this.lighting === 'Ultra' && !saving() && !this.look_)
      tasks.push(this.loadUltra().then(() => this.ultra?.warm(this.scene, this.cam)));
    await Promise.all(tasks);
    this.warmed = true;
    // Auto may turn to Low at any time. It waits for this, and the match doesn't.
    if (this.lighting === 'Auto' && !saving() && !this.look_) void this.warmLow();
  }
  /**
   * Gets ready what this match has added to the field since it was loaded, while the first frames are still behind the
   * loading card. Only Ultra needs to: WebGL's first frames do as much by themselves.
   */
  async settle() {
    if (this.lighting === 'Ultra' && !saving() && !this.lost) await this.ultra?.warm(this.scene, this.cam);
  }
  /**
   * Compiles all there is in the field as it is now, and as it will be drawn under water, so that nobody's first dive
   * stutters.
   */
  private compileDressed() {
    this.dress(false);
    const all = [this.compiled(this.scene.children)];
    if (this.sea) {
      this.dress(true);
      all.push(this.compiled(this.scene.children));
      this.dress(false);
    }
    for (const o of this.scene.children) this.met.add(o);
    return Promise.all(all);
  }
  /**
   * Compiles what is needed to draw these without holding up the page, for whatever is being drawn to now. Most meshes
   * share a material, so only one of each sort is looked at.
   */
  private async compiled(objects: readonly Object3D[]) {
    const root = new Object3D();
    const sorts = new Set<string>();
    for (const o of objects)
      o.traverse(o => {
        const { material: m, geometry: g } = o as Mesh;
        const many = o as InstancedMesh;
        if (!m || Array.isArray(m)) return;
        const sort = `${m.uuid} ${o.type} ${!!many.isInstancedMesh} ${!!many.instanceColor} ${g.getAttribute('color')?.itemSize}`;
        // Not `add`, which would take it out of the field.
        if (!sorts.has(sort)) {
          sorts.add(sort);
          root.children.push(o);
        }
      });
    // Drawing changes which program a material has at hand, so it is these that are waited for, not the materials.
    type Program = { program?: unknown; isReady(): boolean };
    const programs = [...this.gl.compile(root, this.cam, this.scene)].flatMap(
      m => (this.gl.properties.get(m) as { currentProgram?: Program }).currentProgram ?? [],
    );
    while (!this.lost && programs.some(p => p.program && !p.isReady())) await new Promise(done => setTimeout(done, 10));
  }
  /** The world whose materials for Low are compiled, or being so. */
  private low?: { w: World | null; ready: boolean };
  /**
   * Low has materials of its own, and draws straight to the canvas, which takes a program of its own for everything
   * else. Compiled as they are first drawn, they stop the game for a second or two.
   */
  private async warmLow() {
    if (this.lost || this.low?.w === this.world) return;
    const low: NonNullable<Field['low']> = (this.low = { w: this.world, ready: false });
    const worn = [
      ...this.land,
      ...this.detailNear,
      ...this.detailMid,
      ...this.vistaNear,
      ...this.vistaMid,
      ...this.vistaFar,
      ...this.vistaTrees,
      ...this.distant,
      ...this.waterMeshes,
      ...(this.farSea ? [this.farSea.mesh] : []),
    ].map(m => [m, m.material, m.receiveShadow] as const);
    const { wading } = this;
    let done: Promise<unknown>;
    try {
      this.wading = undefined;
      this.clothe(true, false);
      done = this.compileDressed();
    } finally {
      for (const [m, material, shaded] of worn) {
        m.material = material;
        m.receiveShadow = shaded;
      }
      this.wading = wading;
    }
    await done.catch(() => {});
    low.ready = true;
  }
  /** What has been in the field while it was got ready, and the last of it when last looked at. */
  private met = new WeakSet<Object3D>();
  private newest?: Object3D;
  private warmed = false;
  /**
   * Whatever comes into the field during a match, such as a twister's dust, is left out for the moment it takes to get
   * ready rather than stopping everything.
   */
  private greet(low: boolean) {
    const all = this.scene.children;
    const last = all[all.length - 1];
    if (!this.warmed || last === this.newest) return;
    this.newest = last;
    const fresh = all.filter(o => !this.met.has(o));
    for (const o of fresh) this.met.add(o);
    const cold: Object3D[] = [];
    for (const o of fresh)
      o.traverse(o => {
        const m = (o as Mesh).material;
        if (m && !Array.isArray(m) && !(this.gl.properties.get(m) as { currentProgram?: unknown }).currentProgram)
          cold.push(o);
      });
    if (!cold.length) return;
    const masks = cold.map(o => o.layers.mask);
    const compile = async (low: boolean) => {
      let done: Promise<void> | undefined;
      if (low) done = this.compiled(cold);
      else
        this.compileField(() => {
          done = this.compiled(cold);
        });
      await done;
    };
    for (const o of cold) o.layers.mask = 0;
    void compile(low)
      .catch(() => {})
      .then(() => {
        cold.forEach((o, i) => {
          o.layers.mask = masks[i];
        });
        if (this.lighting === 'Auto' && !this.lost) return compile(!low);
      })
      .catch(() => {});
  }
  private fitShadowMap(level: Level) {
    if (!this.world) return;
    const cap = this.gl.capabilities.maxTextureSize;
    // Large daytime maps use 4096 on High; Medium and night maps (dim moonlight) use 2048 to stay L2-cache friendly.
    const want = Math.min(cap, level === 'High' && isLarge(this.world) && !this.night ? 4096 : 2048);
    if (this.sun.shadow.mapSize.x !== want) {
      this.sun.shadow.mapSize.set(want, want);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sunlight();
    }
    // A shadow texel covers more ground on a big map. Offset by enough to avoid stripes on sunlit faces.
    this.sun.shadow.normalBias = Math.max(0.04, (2.4 * this.shadowR) / this.sun.shadow.mapSize.x);
  }
  private makeGround(g: GroundTex): GroundUniforms {
    const tex = new DataTexture(g.data, g.w, g.d, RGBAFormat);
    tex.minFilter = tex.magFilter = NearestFilter;
    tex.colorSpace = SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    const lTex = new DataTexture(g.lightData, g.w + 1, g.d + 1, RGBAFormat);
    lTex.minFilter = lTex.magFilter = LinearFilter;
    lTex.generateMipmaps = false;
    lTex.needsUpdate = true;
    const bTex = new DataTexture(g.bounceData, g.w + 1, g.d + 1, RGBAFormat);
    bTex.minFilter = bTex.magFilter = LinearFilter;
    bTex.generateMipmaps = false;
    bTex.needsUpdate = true;
    this.groundTex.push(tex, lTex, bTex);
    return {
      map: { value: tex },
      lightMap: { value: lTex },
      bounceMap: { value: bTex },
      halfSize: { value: new Vector2(g.w / 2, g.d / 2) },
      size: { value: new Vector2(g.w, g.d) },
    };
  }
  /**
   * What lies beyond the fence. Only the inner ring (within 48 m of the fence) receives map shadows; distant rings skip
   * shadow math altogether.
   */
  private vista(v: Shot['vista'], shadowR: number, night: boolean, dayWorld?: DayBake) {
    const it = this.vistaSteps(v, shadowR, night, dayWorld);
    while (!it.next().done) {
      /* sync */
    }
  }
  private async vistaAsync(
    v: Shot['vista'],
    shadowR: number,
    night: boolean,
    dayWorld?: DayBake,
    signal?: AbortSignal,
  ) {
    const it = this.vistaSteps(v, shadowR, night, dayWorld);
    for (let t = performance.now(); !it.next().done;) {
      if (performance.now() - t > 12) {
        await nextPaint();
        if (signal?.aborted) return;
        t = performance.now();
      }
    }
  }
  private *vistaSteps(v: Shot['vista'], shadowR: number, night: boolean, dayWorld?: DayBake) {
    const dayNear = dayWorld ? { ...dayWorld, bounce: false, shadows: true } : undefined;
    const dayFar = dayWorld ? { ...dayWorld, bounce: false, shadows: false } : undefined;
    const nearMat: Material = this.twofold(sea =>
      night ? nightStaticMat({ shadows: true, sea }) : dayStaticMat({ bounce: false, shadows: true, sea }),
    );
    const farMat: Material = this.twofold(sea =>
      night ? nightStaticMat({ shadows: false, sea }) : dayStaticMat({ bounce: false, shadows: false, sea }),
    );
    const nearLow: Material | null = this.twofold(sea =>
      night ? nightLowMat({ sea }) : dayLowMat({ hasDir: true, sky: this.bg, sea }),
    );
    const farLow: Material | null = this.twofold(sea =>
      night ? nightLowMat({ sea }) : dayLowMat({ hasDir: false, sky: this.bg, sea }),
    );
    let usedNear = false;
    let usedFar = false;
    const midEnd = v.mid ?? v.parts.length;
    for (let i = 0; i < v.parts.length; i++) {
      const isNear = v.near !== undefined ? i < v.near : undefined;
      const g = shape(v.parts[i], isNear === true ? dayNear : isNear === false ? dayFar : dayNear);
      const box = g.boundingBox!;
      const inShadow =
        isNear !== undefined
          ? isNear
          : box.min.x <= shadowR && box.max.x >= -shadowR && box.min.z <= shadowR && box.max.z >= -shadowR;
      if (inShadow) usedNear = true;
      else usedFar = true;
      const m = new Mesh(g, inShadow ? nearMat : farMat);
      m.receiveShadow = inShadow;
      m.renderOrder = 1;
      this.extras.push(m);
      this.fogCull.push(m);
      if (inShadow) this.vistaNear.push(m);
      else if (i < midEnd) this.vistaMid.push(m);
      else this.vistaFar.push(m);
      yield;
    }
    if (v.trees) {
      for (const part of v.trees) {
        const g = shape(part, dayFar);
        const m = new Mesh(g, farMat);
        usedFar = true;
        m.receiveShadow = false;
        m.renderOrder = 1;
        this.extras.push(m);
        this.fogCull.push(m);
        this.vistaTrees.push(m);
        yield;
      }
    }
    if (usedNear) {
      this.matVistaNear = nearMat;
      this.matVistaNearLow = nearLow;
    } else {
      nearMat.dispose();
      nearLow?.dispose();
    }
    if (usedFar) {
      this.matVistaFar = farMat;
      this.matVistaFarLow = farLow;
    } else {
      farMat.dispose();
      farLow?.dispose();
    }
    if (v.water) {
      const n = v.water.pos.length / 3;
      const g = new BufferGeometry();
      const nor = new Int8Array(n * 4);
      const light = new Uint8Array(n * 4);
      g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('channel', new BufferAttribute(new Uint8Array(n * 4), 4));
      for (let i = 0; i < n; i++) {
        nor[i * 4 + 1] = 127;
        light[i * 4 + 3] = 255;
      }
      g.setAttribute('position', new BufferAttribute(v.water.pos, 3));
      g.setAttribute('normal', new BufferAttribute(nor, 4, true));
      g.setAttribute('light', new BufferAttribute(light, 4, true));
      g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(v.water.idx) : v.water.idx, 1));
      // Distant vista ocean/lake has no ripples or shadows, so always use the lightweight water shader.
      const m: Mesh = new Mesh(g, this.waterFast);
      m.renderOrder = 1;
      m.userData.openSea = true;
      this.extras.push(m);
      // Unless there is a sea on both sides of the fence, which is all one, or islands far out in it.
      if (v.far || this.sea) {
        const make = (fast: boolean) => farSea(this.time, this.ripples, this.bg, fast);
        const fast = make(true);
        this.farSea = { mesh: m, fast, material: this.sea ? make(false) : fast };
        m.material = this.farSea.material;
      }
    }
    if (v.far) this.extras.push(...farMeshes(v.far, this.bg));
  }
  /** Goes with the camera, so the sky is never any nearer. */
  private distant: (Mesh | Points)[] = [];
  private country: Country | null = null;
  /** The sun's shadows are drawn once. */
  private sunlight() {
    this.sun.shadow.needsUpdate = true;
    this.gl.shadowMap.needsUpdate = true;
  }
  private polar = false;
  private postcard = false;
  private night = false;
  private watching = false;
  private vision: Vision = EYES;
  /** Stars, at the same places every night. */
  private stars() {
    const at: number[] = [];
    const count = this.polar ? 1360 : 450;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const y = 0.06 + ((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1) * 0.92;
      const r = Math.sqrt(1 - y * y);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Leave a gap for the moon.
      if (
        x * seen.sun.value.x + y * seen.sun.value.y + z * seen.sun.value.z <
        1 - 0.003 * (this.world?.palette.disc ?? 1) ** 2
      )
        at.push(x * 1400, y * 1400, z * 1400);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    // A few bright guiding stars, many quiet pinpricks. Use the shared
    // clock so the sky rests along with the world in reduced motion.
    const stars = new Points(
      g,
      new ShaderMaterial({
        userData: { ultra: { kind: 'stars' } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { time: seen.drift },
        vertexShader: `
uniform float time;
varying vec3 tint;
void main() {
  float key = fract(dot(position, vec3(.00251, .00473, .00811)));
  float sparkle = .86 + .14 * sin(time * (1. + key) + position.x);
  float warmth = fract(key * 123.7);
  tint = mix(vec3(.53, .66, 1.), vec3(1., .86, .64), warmth);
  tint *= (.047 + .73 * pow(key, 5.)) * sparkle;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_PointSize = 1. + step(.82, key) + step(.981, key);
}`,
        fragmentShader: `
varying vec3 tint;
void main() {
  vec2 d = gl_PointCoord - .5;
  gl_FragColor = vec4(tint * exp(-8. * dot(d, d)), .86);
  #include <colorspace_fragment>
}`,
      }),
    );
    stars.renderOrder = 3;
    return stars;
  }
  /**
   * What the water at that height is made of, for a game that draws its own there for a while, whether everything is
   * drawn the plain way just now, and how light it is out there, about 1.4 being a fine noon.
   */
  waterAt(y: number) {
    const plane = this.waterPlanes.find(p => Math.abs(p.y - y) < 0.01);
    return {
      time: this.time,
      ripples: this.ripples,
      sky: this.bg,
      reflection: plane?.reflection,
      clear: !!plane?.fast || !!this.look_,
      far: !!this.world?.backdrop.land?.far,
      light: this.white.g,
      plain: this.appliedLevel === 'Low' || saving(),
    };
  }
  private flow: Flow | null = null;
  /**
   * Leaves out the water at that height and the open sea, for a game that says where they are instead, or shows them
   * again.
   */
  moveWater(y: number, flow: Flow | null) {
    this.drawn?.moveWater(y, flow);
    const plane = this.waterPlanes.find(p => Math.abs(p.y - y) < 0.01);
    const hidden = !!flow;
    if (this.sea?.level === y) this.sea.flow((this.flow = flow));
    // Whether each is drawn at all is for the quality to say.
    for (const m of [...(plane?.meshes ?? []), ...this.extras]) {
      if (plane?.meshes.includes(m as Mesh) || m.userData.openSea) m.layers.set(hidden ? 31 : 0);
    }
  }
  /**
   * The sky and the air as they are now, in a world with heavens of its own, and how much of the paint out in the open
   * the rain has washed out, 0 to 1. Everything drawn from now on goes by it.
   */
  skies(s: Sky, wash = 0) {
    const fog = this.scene.fog as Fog | null;
    if (!this.world?.heavens || !fog) return;
    this.paint.wash.value = wash;
    this.bg.copy(s.high);
    this.gl.setClearColor(this.bg);
    fog.color.copy(s.air);
    for (const k of ['warm', 'dusk', 'weather', 'bank'] as const) seen[k].value.copy(s[k]);
    for (const k of ['ridge', 'shade', 'cream'] as const) seen[k].value.copy(s[k]);
    sea.uniforms.seaHorizon.value.copy(s.air);
    // Moonlight between the trees is faint, and there is none of either under thick cloud.
    seen.shaft.value
      .setRGB(1, 0.76, 0.47)
      .lerp(seen.sunColour.value, 0.5)
      .multiplyScalar(
        (this.world.heavens.moon ? 0.1 : 1) * Math.min(1, s.weather.y) * Math.max(0, 1 - 4 * Math.max(0, s.weather.x)),
      );
    // Islands kilometres off are there to be seen on a clear day, and lost like everything else on a thick one.
    const far = this.world.backdrop.land?.far;
    const fine = Math.min(1, Math.max(0, (s.far - THICK) / (FINE - THICK)));
    this.dayFogNear = s.near;
    this.dayFogFar = s.far * (far ? 1 + (far.clear / FINE - 1) * fine * fine : 1);
    if (far) seen.clear.value = this.dayFogFar;
    // On Low, render() draws them in as far as the device needs.
    if (this.appliedLevel !== 'Low') {
      fog.near = this.dayFogNear;
      fog.far = this.dayFogFar;
    }
    this.drawn?.skies(s, wash, fog);
  }
  /**
   * Whether a veil can be drawn as things are. Low has no picture of how far off everything is, and Ultra needs WebGPU
   * for it.
   */
  get veils(): false | 'WebGL' | 'WebGPU' {
    return this.canvasUltra()
      ? this.ultra!.backend === 'WebGPU' && 'WebGPU'
      : !!this.contactShading && this.appliedLevel !== 'Low' && 'WebGL';
  }
  /** Something in the air with no surface to it (veil.ts), or nothing. */
  veiled(v: Veil | null) {
    if (this.veil?.veil === v || (!v && !this.veil)) return;
    this.veil?.dispose();
    this.veil = v ? new VeilPass(v) : undefined;
    if (this.contactShading) void this.veil?.compileAsync(this.gl, this.quality.level === 'Medium' ? 'Medium' : 'High');
  }
  /** Changes what it is looked at with. By day it is always bare eyes. */
  look(v: Vision, postcard = false) {
    this.postcard = postcard;
    this.vision = v = this.night ? v : EYES;
    seen.vision.value = v;
    const [sky, sun] =
      (!this.night && this.world?.heavens?.light) ||
      LIT[!this.night ? 'day' : v === SCOPE ? 'scope' : postcard ? 'postcard' : this.watching ? 'watching' : 'night'];
    this.sky.intensity = sky;
    this.sun.intensity = sun;
    if (this.night) {
      // Expose the night establishing shot for the distant scenery. Revert
      // to the short range of bare eyes before any live entities are shown.
      seen.lamps.value = postcard ? 0.52 : 0.2;
      if (this.polar && v !== EYES) {
        this.sun.color.set(NIGHT.moon);
        this.sky.color.set(NIGHT.high);
        this.sky.groundColor.set(NIGHT.low);
      }
      this.bg.set(v === SCOPE ? '#03240c' : v === THERMAL ? '#07090b' : NIGHT.sky);
      this.gl.setClearColor(this.bg);
      (this.scene.fog as Fog).color.set(v === SCOPE ? '#1c2c22' : postcard ? '#202c51' : '#131e36');
    }
    // Bare eyes see little further than a bright light reaches. The scope and the binoculars see through the dark, and
    // whoever is watching sees more.
    if (this.night) {
      const f = this.scene.fog as Fog;
      const short = v === EYES && !this.watching;
      f.near = postcard ? 28 : short ? 12 : 25;
      f.far = postcard ? 185 : short ? 65 : 130;
    }
    for (const m of this.heavens) m.visible = v === EYES || (v === SCOPE && m instanceof Points);
    if (!this.night || v !== EYES) {
      for (const m of this.fogCull) m.visible = true;
    }
  }
  /** Updates the camera frustum once per frame so dynamic entities and spotlights can cull against it. */
  updateFrustum(width: number, height: number) {
    if (width && height) this.cam.aspect = width / height;
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) {
      this.lastFov = this.cam.fov;
      this.lastAspect = this.cam.aspect;
      this.cam.updateProjectionMatrix();
    }
    this.cam.updateMatrixWorld();
    this.projScreen.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen, undefined, this.cam.reversedDepth);
    this.sea?.look(this.cam, this.time.value);
  }
  /** Whether a bounding sphere is inside the camera view and visible through night fog. */
  inView(x: number, y: number, z: number, r: number): boolean {
    if (this.sea && sea.mode.value === BELOW) {
      const far = SEEN + r;
      const p = this.cam.position;
      if ((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2 > far * far) return false;
    }
    if (this.night && this.vision === EYES) {
      const far = (this.scene.fog as Fog).far + r;
      const dx = x - this.cam.position.x;
      const dy = y - this.cam.position.y;
      const dz = z - this.cam.position.z;
      if (dx * dx + dy * dy + dz * dz > far * far) return false;
    }
    this.testSphere.center.set(x, y, z);
    this.testSphere.radius = r;
    return this.frustum.intersectsSphere(this.testSphere);
  }
  /** Takes in a batch of boxes that another game on this engine fills by itself. It goes when the field does. */
  adopt(b: Boxes) {
    this.adopted.push(b);
    this.scene.add(b.mesh);
    this.reflectionSkip.push(b.mesh);
  }
  private adopted: Boxes[] = [];
  /** Every light that is on. */
  shine(all: readonly Beam[]) {
    if (this.world && this.beams) {
      const maxDist = this.night && this.vision === EYES ? (this.scene.fog as Fog).far : Infinity;
      const lvl = this.quality.level;
      const maxCast = lvl === 'Low' ? 0 : lvl === 'Medium' ? 2 : 4;
      this.beams.show(this.world, all, this.cam.position, this.vision, this.frustum, maxDist, maxCast);
    }
    this.torch = all.some(b => b.mine);
  }
  private torch = false;
  private clearWorld() {
    this.veiled(null);
    this.drawn?.dispose();
    this.drawn = undefined;
    this.drawnAshore = [];
    this.ultra?.setWorld(null);
    this.sea?.dispose();
    this.sea = undefined;
    this.flow = null;
    this.request?.abort();
    this.request = undefined;
    this.traced = this.paint.wet.value = false;
    seen.weatherMap.value = null;
    this.cloudShade?.dispose();
    this.cloudShade = undefined;
    this.contactShading?.dispose();
    this.contactShading = undefined;
    this.beams?.dispose(this.scene);
    this.beams = null;
    this.heavens = [];
    this.fogCull = [];
    this.fogCullSet.clear();
    seen.castSpots.value = 0;
    seen.ownSpot.value = 0;
    const mats = new Set<Material>();
    for (const plane of this.waterPlanes) {
      plane.reflection.dispose();
      mats.add(plane.material);
      if (plane.fast) mats.add(plane.fast);
    }
    this.waterPlanes = [];
    if (this.farSea) {
      mats.add(this.farSea.material);
      mats.add(this.farSea.fast);
    }
    this.farSea = undefined;
    this.reflectionSkip = [];
    for (const m of [...this.land, ...this.detailNear, ...this.detailMid, ...this.extras]) {
      this.scene.remove(m);
      m.geometry.dispose();
      if (m.material !== this.waterFast && m.material !== this.daylight?.solid && m.material !== this.daylight?.floor)
        mats.add(m.material as Material);
    }
    for (const mat of [
      this.matMain,
      this.matMainLow,
      this.matGround,
      this.matGroundLow,
      this.matVistaNear,
      this.matVistaNearLow,
      this.matVistaFar,
      this.matVistaFarLow,
    ]) {
      if (mat) mats.add(mat);
    }
    for (const [dry, wet] of this.wetOf) {
      mats.add(dry);
      mats.add(wet);
    }
    this.wetOf.clear();
    this.dryOf.clear();
    this.wading = undefined;
    for (const mat of mats) mat.dispose();
    this.daylight?.dispose();
    this.daylight = undefined;
    this.groundUniforms = undefined;
    for (const t of this.groundTex) t.dispose();
    this.groundTex = [];
    this.neighbours?.dispose();
    this.neighbours = undefined;
    if (this.murk) {
      this.scene.remove(this.murk.mesh);
      this.murk.dispose();
      this.murk = undefined;
    }
    if (this.bed) {
      this.scene.remove(this.bed);
      this.bed.geometry.dispose();
      (this.bed.material as Material).dispose();
      this.bed = undefined;
    }
    if (this.underwater) {
      this.scene.remove(...this.underwater.parts);
      this.underwater.dispose();
      this.underwater = undefined;
    }
    this.ashore = [];
    if (this.undergrowth) {
      this.scene.remove(this.undergrowth.group);
      this.undergrowth.dispose();
      this.undergrowth = undefined;
    }
    this.outdoors = undefined;
    this.moving = [];
    this.land = [];
    this.landSolid = [];
    this.landGround = [];
    this.detailNear = [];
    this.detailMid = [];
    this.waterMeshes = [];
    this.vistaNear = [];
    this.vistaMid = [];
    this.vistaFar = [];
    this.vistaTrees = [];
    this.cloudMeshes = [];
    this.matMain = this.matMainLow = this.matGround = this.matGroundLow = null;
    this.matVistaNear = this.matVistaNearLow = this.matVistaFar = this.matVistaFarLow = null;
    this.extras = [];
    this.distant = [];
    this.country = null;
    this.guest = [];
    this.appliedLevel = null;
    this.low = undefined;
    this.warmed = false;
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
    if (!still() && !saving()) this.outdoors?.sparkle(bell, seen.drift.value);
  }
  /** Only new impacts disturb the scenery. Loading an old wall of paint leaves it at rest. */
  startle(at: readonly number[], n: readonly number[]) {
    if (this.quality.level === 'Low' || still() || saving()) return;
    const eye = this.cam.position;
    if ((eye.x - at[0]) ** 2 + (eye.y - at[1]) ** 2 + (eye.z - at[2]) ** 2 < 86 ** 2)
      this.outdoors?.startle(at, n, seen.drift.value);
  }
  private tmp = new Float32Array(4);
  /** Leaves paint on solid surfaces. Returns the waterline instead where there should be spray. */
  splat(seed: number, at: readonly number[], n: readonly number[], c: string, fresh = true, fleck = 0) {
    const w = this.world;
    if (!w) return;
    // The server treats everything beyond the fence as level ground. Here it can be open sea.
    const land = this.country;
    if (land && land.out(at[0], at[2]) > 0) {
      const y = land.block(Math.floor(at[0]) + 0.5, Math.floor(at[2]) + 0.5, 1);
      if (y < land.ground.water) return land.ground.water;
      if (y) return;
    }
    const { tiles, drips, water } = splash(w, this.deco, seed, at, n, fleck);
    if (!tiles.length) return water;
    lightAt(w, at[0] + n[0] * 0.1, at[1] + n[1] * 0.1, at[2] + n[2] * 0.1, this.tmp);
    // What was there before a joiner came is well on its way to dry.
    const now = this.paint.elapsed.value;
    const born = this.watery
      ? now - (fresh ? (still() ? SETTLED : 0) : WET_FOR * (0.5 + (seedOf(seed) % 16) / 64))
      : fresh && !still()
        ? now
        : -DRY;
    // Flecks all share seed 0, so tell them apart by where they land.
    const col = vary(
      rgb(c),
      fleck
        ? Math.round(at[0] * 100) * 7919 + Math.round(at[1] * 100) * 104729 + Math.round(at[2] * 100)
        : seedOf(seed),
    );
    this.paint.add(tiles, at, n, seed, drips, fleck, col, this.tmp, born);
  }
  /** Light where something is, for drawing it. */
  /** What it draws on, for a game that lays something over it. */
  get canvas() {
    return this.gl.domElement;
  }
  light(x: number, y: number, z: number, out: Float32Array) {
    if (!this.world) return;
    lightAt(this.world, x, y, z, out);
    for (let i = 0; i < 3; i++) out[i] *= 0.5;
  }
  private sunshine = 1;
  /** Play starts with the local lighting. The offline picture renderer can wait for the bake. */
  async prepareDaylight() {
    const w = this.world;
    const gt = this.groundUniforms;
    if (!w || !gt || this.night || this.request) return;
    const url = this.daylightFile;
    if (!url) return;
    const request = (this.request = new AbortController());
    const data = await loadDaylight(
      url,
      w,
      [...this.landSolid, ...this.detailNear, ...this.detailMid],
      gt,
      request.signal,
    );
    if (request.signal.aborted) {
      data.dispose();
      return;
    }
    // Pre-compile the traced shaders asynchronously before swapping them onto the live field.
    if (!this.lost && this.landSolid.length) {
      const probes: Promise<unknown>[] = [];
      this.compileField(() => {
        probes.push(this.gl.compileAsync(new Mesh(this.landSolid[0].geometry, data.solid), this.cam, this.scene));
        if (this.landGround.length)
          probes.push(this.gl.compileAsync(new Mesh(this.landGround[0].geometry, data.floor), this.cam, this.scene));
      });
      await Promise.all(probes);
    }
    if (request.signal.aborted) data.dispose();
    else this.daylight = data;
  }
  /** Starts Ultra's renderer. Until it is ready, and wherever it fails, WebGL draws Ultra as High. */
  private loadUltra() {
    return (this.ultraLoading ??= import('./ultra/view.ts')
      .then(({ UltraView }) => {
        if (this.lost) return;
        this.ultra = new UltraView(this.gl.domElement, this.sun);
        if (this.world) this.ultra.setWorld(this.world, this.night, this.casters());
      })
      .catch(e => console.warn('Ultra could not load', e)));
  }
  /** Puts the field in the materials of Low, or of what is above it. */
  private clothe(low: boolean, traced: boolean) {
    const mMain = traced ? this.daylight!.solid : low && this.matMainLow ? this.matMainLow : this.matMain;
    if (mMain) {
      for (const m of this.landSolid) {
        m.material = mMain;
        m.receiveShadow = !low;
      }
      for (const m of this.detailNear) {
        m.material = mMain;
        m.receiveShadow = !low;
      }
      for (const m of this.detailMid) {
        m.material = mMain;
        m.receiveShadow = !low;
      }
    }
    const mGround = traced ? this.daylight!.floor : low && this.matGroundLow ? this.matGroundLow : this.matGround;
    if (mGround) {
      for (const m of this.landGround) {
        m.material = mGround;
        m.receiveShadow = !low;
      }
    }
    const mVN = low && this.matVistaNearLow ? this.matVistaNearLow : this.matVistaNear;
    if (mVN) {
      for (const m of this.vistaNear) {
        m.material = mVN;
        m.receiveShadow = !low;
      }
    }
    const mVF = low && this.matVistaFarLow ? this.matVistaFarLow : this.matVistaFar;
    if (mVF) {
      for (const m of this.vistaMid) m.material = mVF;
    }
    for (const { material, meshes, fast } of this.waterPlanes) {
      for (const m of meshes) {
        m.material = low ? (fast ?? this.waterFast) : material;
        m.receiveShadow = !low;
      }
    }
    if (this.farSea) this.farSea.mesh.material = low ? this.farSea.fast : this.farSea.material;
  }
  private applyQuality(level: Level, saver: boolean) {
    // Ultra draws with its own renderer (ultra/view.ts). WebGL draws it as High when Ultra can't.
    if (this.lighting === 'Ultra' && !saver && !this.look_) this.loadUltra();
    const wanted = !this.look_ && (this.lighting === 'Ultra' || this.lighting === 'High') && !saver && !this.night;
    if (!wanted && !this.daylight && this.request) {
      this.request.abort();
      this.request = undefined;
    }
    if (wanted && this.daylightFile && !this.request) {
      void this.prepareDaylight().catch(e => {
        if (e.name !== 'AbortError') console.warn(e);
      });
    }
    const traced = wanted && !!this.daylight;
    if (this.appliedLevel === level && this.traced === traced) return;
    this.wading = undefined;
    const low = level === 'Low' || saver;
    if (low || (this.traced && !traced)) {
      this.contactShading?.rest();
      if (!traced) {
        for (const plane of this.waterPlanes) plane.reflection.dispose();
      }
    }
    this.traced = traced;
    // The lightweight composite also runs on Auto. Only traced daylight draws reflections.
    if (!low && !this.look_) this.contactShading ??= new ContactShading(this.night, !!this.world?.heavens, !!this.sea);
    this.appliedLevel = level;
    const skyNoise = this.polar || (!this.night && !low);
    seen.weatherMap.value = skyNoise ? (this.cloudShade ??= cloudNoise()) : null;
    this.shade();
    seen.breeze.value = low ? 0 : seen.weather.value.w ** 0.65;
    if (!low) this.fitShadowMap(level);
    this.clothe(low, traced);
    if (!this.night) {
      for (const m of this.cloudMeshes) m.visible = !low;
    }
    for (const m of this.vistaFar) m.visible = !low;
    for (const m of this.vistaTrees) m.visible = !low;
    if (!low && !this.night) {
      for (const m of this.land) m.visible = true;
      for (const m of this.vistaNear) m.visible = true;
      for (const m of this.vistaMid) m.visible = true;
      for (const m of this.waterMeshes) m.visible = true;
    }
    if (!this.night && this.scene.fog && !low) {
      const f = this.scene.fog as Fog;
      f.near = this.dayFogNear;
      f.far = this.dayFogFar;
    }
  }
  render(dt: number, showHands: boolean, width: number, height: number, coasterTime = 0, scoped = false, focus = 0) {
    if (this.lost || !this.world || !width || !height) return;
    const q = this.quality;
    const saver = saving();
    q.above = this.lighting === 'Ultra' ? 'Ultra' : undefined;
    this.tune();
    q.frame(
      dt,
      this.lighting === 'Ultra' ? 'High' : this.lighting,
      saver,
      Math.min(devicePixelRatio || 1, tuning.now.ratio ?? Infinity),
    );
    if (this.ratio !== q.ratio) {
      this.ratio = q.ratio;
      this.w = 0;
    }
    // Auto turns to Low once that can be drawn at once.
    const wait =
      !this.look_ &&
      q.level === 'Low' &&
      !saver &&
      !!this.appliedLevel &&
      this.appliedLevel !== 'Low' &&
      !(this.low?.w === this.world && this.low.ready);
    if (wait && this.low?.w !== this.world) void this.warmLow();
    const level = wait ? this.appliedLevel! : q.level;
    const low = level === 'Low' || saver;
    this.applyQuality(level, saver);
    this.greet(low);
    const postProcess = this.vision === EYES && this.traced;
    this.paint.wet.value = postProcess;
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    seen.glow.value = low ? 0 : seen.glow.value + (1 - seen.glow.value) * step;
    const high = level === 'High' && !this.night;
    seen.detail.value = high ? seen.detail.value + (1 - seen.detail.value) * step : 0;
    this.paint.elapsed.value += dt;
    this.paint.tidy();
    const calm = still();
    const polar = this.polar && this.vision === EYES;
    if (polar) {
      const phase = auroraAt(seen.aurora.value, coasterTime, calm || saver);
      const [ambient, direct] = LIT[this.postcard ? 'postcard' : this.watching ? 'watching' : 'night'];
      const fog = seen.air.value.set(this.postcard ? '#202c51' : '#131e36');
      illuminatePass(phase, this.sky, this.sun, fog, ambient, direct);
    }
    if (calm) {
      this.ripples.clear();
    } else {
      this.ripples.advance(dt);
      this.time.value = (this.time.value + dt) % 6400;
      if (!saver) seen.drift.value += dt;
    }
    const pos = this.cam.position;
    seen.eye.value.copy(pos);
    const smallMoverFar = low ? 28 : level === 'Medium' ? 55 : 95;
    for (const mv of this.moving) {
      if (mv.mesh && mv.x !== undefined) {
        const dx = mv.x - pos.x;
        const dy = mv.y! - pos.y;
        const dz = mv.z! - pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        mv.mesh.visible = (!mv.small || d2 <= (smallMoverFar + mv.r!) ** 2) && this.inView(mv.x, mv.y!, mv.z!, mv.r!);
        if (!mv.mesh.visible) continue;
      }
      mv.pose(seen.drift.value, coasterTime);
      if (this.flow && mv.floats && mv.mesh) {
        mv.mesh.position.y += this.flow.rise(mv.x!, mv.z!);
        mv.mesh.updateMatrix();
      }
    }
    this.wildlife.begin();
    this.smoke.begin();
    const lively = !low && !calm && !scoped && this.vision === EYES;
    this.neighbours?.draw(pos, seen.drift.value, lively, this.shades.rig);
    shapes.eye = pos;
    this.undergrowth?.update(pos, saver ? 0 : low ? 13 : level === 'Medium' ? 27 : 40);
    if (lively)
      this.outdoors?.draw(
        this.world,
        this.wildlife,
        this.smoke.rig,
        pos,
        seen.drift.value,
        this.night || !!this.world.heavens?.moon,
        this.hearScenery,
        seen.weather.value.w,
      );
    this.wildlife.end();
    this.smoke.end();
    if (width !== this.w || height !== this.h) {
      this.w = width;
      this.h = height;
      this.gl.setPixelRatio(this.ratio);
      this.gl.setSize(width, height, false);
      this.cam.aspect = this.nearCam.aspect = width / height;
      this.nearCam.fov = handFov(width < height);
      this.nearCam.updateProjectionMatrix();
    }
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) {
      this.lastFov = this.cam.fov;
      this.lastAspect = this.cam.aspect;
      this.cam.updateProjectionMatrix();
    }
    // On Low quality, smoothly adapt daytime fog & draw distance to how hard the device is struggling (extending when
    // scoped in).
    if (low && !this.night && this.scene.fog) {
      const f = this.scene.fog as Fog;
      const t = Math.max(0, Math.min(1, (this.ratio - 0.5) / 0.4));
      const scopeBoost = this.cam.fov < 45 ? 1.55 : 1;
      const far = Math.min(
        this.dayFogFar,
        (112 + 118 * t) * scopeBoost + (this.world.heavens ? 4 * Math.max(0, pos.y - 25) : 0),
      );
      const near = Math.min(this.dayFogNear, far * 0.36);
      f.near = near;
      f.far = far;
    }
    // Front-to-back ordering buckets for Early-Z rejection, plus fog/detail distance culling.
    const bakingShadow = this.sun.shadow.needsUpdate;
    const fogFar =
      this.night && this.vision === EYES
        ? (this.scene.fog as Fog).far + 2
        : low && !this.night && this.scene.fog
          ? (this.scene.fog as Fog).far + 2
          : Infinity;
    for (const m of this.land) {
      const dist = m.geometry.boundingBox!.distanceToPoint(pos);
      m.renderOrder = -20 + Math.min(19, Math.floor(dist / 20));
      if (!bakingShadow && fogFar < Infinity && this.fogCullSet.has(m)) m.visible = dist <= fogFar;
    }
    if (!bakingShadow) {
      if (this.night && this.vision === EYES) {
        for (const m of this.fogCull) m.visible = m.geometry.boundingBox!.distanceToPoint(pos) <= fogFar;
      } else if (low && !this.night) {
        const hideMid = this.ratio < 0.85 && this.cam.fov >= 45;
        for (const m of this.vistaNear) m.visible = m.geometry.boundingBox!.distanceToPoint(pos) <= fogFar;
        for (const m of this.vistaMid) m.visible = !hideMid && m.geometry.boundingBox!.distanceToPoint(pos) <= fogFar;
        for (const m of this.vistaFar) m.visible = false;
        for (const m of this.vistaTrees) m.visible = false;
        for (const m of this.waterMeshes) m.visible = m.geometry.boundingBox!.distanceToPoint(pos) <= fogFar;
      }
    }
    if (tuning.now.noWater) this.drain(true);
    // Detail meshes never cast shadows, so cull them even on the initial shadow-bake frame.
    const nearMax = Math.min(fogFar, low ? 0 : level === 'Medium' ? 35 : 55);
    for (const m of this.detailNear) {
      if (nearMax <= 0) {
        m.visible = false;
        continue;
      }
      const dist = m.geometry.boundingBox!.distanceToPoint(pos);
      m.visible = dist <= nearMax;
      if (m.visible) m.renderOrder = -20 + Math.min(19, Math.floor(dist / 20));
    }
    const midMax = Math.min(fogFar, low ? (this.ratio < 0.85 ? 0 : 28) : level === 'Medium' ? 75 : 120);
    for (const m of this.detailMid) {
      if (midMax <= 0) {
        m.visible = false;
        continue;
      }
      const dist = m.geometry.boundingBox!.distanceToPoint(pos);
      m.visible = dist <= midMax;
      if (m.visible) m.renderOrder = -20 + Math.min(19, Math.floor(dist / 20));
    }
    seen.grain.value = calm ? 0 : Math.floor(performance.now() / 50) % 97;
    this.dive(dt, width, height);
    const ultra = this.ultra;
    // Ultra has no water to look at from underneath, so WebGL draws that.
    if (
      ultra &&
      !this.look_ &&
      this.lighting === 'Ultra' &&
      !saver &&
      this.vision === EYES &&
      !ultra.failed &&
      !(this.sea && sea.mode.value !== ABOVE)
    ) {
      this.things.end();
      this.streaks.end();
      this.shades.end();
      this.ghosts.end();
      this.murk?.end();
      for (const m of this.distant) {
        m.position.copy(pos);
        m.updateMatrix();
      }
      this.paint.mesh.visible = !focus;
      if (!focus) this.paint.flush();
      const size = `${width}x${height}@${this.ratio}`;
      if (size !== this.ultraSize) {
        this.ultraSize = size;
        ultra.setSize(width, height, this.ratio);
      }
      if (showHands) this.handLight(dt, pos);
      this.hands.end();
      this.nearCam.rotation.copy(this.cam.rotation);
      const drawn = ultra.draw({
        scene: this.scene,
        cam: this.cam,
        near: this.near,
        nearCam: this.nearCam,
        hands: showHands,
        dt,
        calm,
        sky: this.sky,
        nearSun: this.nearSun,
        nearSky: this.nearSky,
        night: this.night,
        clear: this.bg,
        eye: pos,
        focus,
        veil: this.veil?.veil,
      });
      ultra.show(drawn);
      if (drawn) {
        if (!focus) this.paint.sent();
        return;
      }
    } else if (ultra) {
      ultra.show(false);
      if (ultra.lights.handBack()) this.gl.shadowMap.needsUpdate = true;
    }
    this.gl.info.reset();
    if (this.drawn) {
      this.drawThus(this.drawn, dt, level, low, calm, width, height, focus, showHands);
      return;
    }
    const composite = this.vision === EYES && !low && this.contactShading;
    if (!composite) this.gl.clear(true, true, false);
    this.things.end();
    this.streaks.end();
    this.shades.end();
    this.ghosts.end();
    this.murk?.end();
    for (const m of this.distant) {
      m.position.copy(pos);
      m.updateMatrix();
    }
    this.paint.mesh.visible = !focus;
    if (!focus) this.paint.flush();
    if (postProcess) {
      this.beams?.mute(true);
      try {
        let reflected = 0;
        for (const plane of this.waterPlanes) {
          if (reflected >= 2 || tuning.now.noWater) {
            plane.reflection.enabled.value = false;
            continue;
          }
          plane.reflection.draw(
            this.gl,
            this.scene,
            this.cam,
            this.frustum,
            this.world,
            plane,
            this.waterMeshes,
            this.reflectionSkip,
          );
          if (plane.reflection.enabled.value) reflected++;
        }
      } finally {
        this.beams?.mute(false);
      }
    }
    if (composite) composite.draw(this.gl, this.scene, this.cam, this.sun, focus);
    else this.gl.render(this.scene, this.cam);
    if (composite && this.veil && !this.air.away)
      this.veil.draw(this.gl, this.cam, composite.depths, level === 'High' ? level : 'Medium');
    this.surfaced();
    this.turnBlur.draw(this.gl);
    if (!focus) this.paint.sent();
    if (!showHands) return;
    this.handLight(dt, pos);
    this.nearCam.rotation.copy(this.cam.rotation);
    this.hands.end();
    // Map hands into [0, 0.05] depth instead of calling clearDepth(), avoiding a mid-frame TBDR tile flush while
    // beating all world geometry (> 6.3 cm).
    const ctx = this.gl.getContext();
    ctx.depthRange(0.0, 0.05);
    this.gl.render(this.near, this.nearCam);
    ctx.depthRange(0.0, 1.0);
  }
  /** A frame of a game with a look of its own. */
  private drawThus(
    drawn: Drawn,
    dt: number,
    level: Level,
    low: boolean,
    calm: boolean,
    width: number,
    height: number,
    focus: number,
    showHands: boolean,
  ) {
    const px = this.gl.domElement;
    shapes.level = low ? 'Low' : level;
    const hands = showHands
      ? () => {
          this.handLight(dt, this.cam.position);
          this.nearCam.rotation.copy(this.cam.rotation);
          const eye = shapes.eye;
          shapes.eye = { x: 0, y: 0, z: 0 };
          this.hands.end();
          shapes.eye = eye;
          const ctx = this.gl.getContext();
          if (this.cam.reversedDepth) ctx.depthRange(0.95, 1);
          else ctx.depthRange(0, 0.05);
          this.gl.render(this.near, this.nearCam);
          ctx.depthRange(0, 1);
        }
      : undefined;
    const f: StyleFrame = {
      dt,
      level,
      low,
      calm,
      hands,
      width: px.width || width,
      height: px.height || height,
      under: this.air.away,
      hidden: (x, y, z, r) => {
        this.testSphere.center.set(x, y, z);
        this.testSphere.radius = r;
        return !this.frustum.intersectsSphere(this.testSphere);
      },
    };
    this.things.end();
    this.streaks.end();
    this.shades.end();
    this.ghosts.end();
    this.murk?.end();
    this.paint.mesh.visible = !focus;
    if (!focus) this.paint.flush();
    drawn.frame(f);
    drawn.show(f);
    this.surfaced();
    this.turnBlur.draw(this.gl);
    if (!focus) this.paint.sent();
  }
  /** How far the camera sees on this map, in metres, unless an admin caps it. */
  private sight = 1600;
  private reach() {
    this.cam.far = Math.min(this.sight, tuning.now.far ?? Infinity);
    this.lastFov = 0;
  }
  /**
   * How the sun's and lamps' shadows are sampled: not at all on Low, or where an admin turned them off. Ultra keeps its
   * own.
   */
  private shade() {
    const level = this.appliedLevel;
    seen.shadowMode.value =
      tuning.now.noShadows || !level || level === 'Low' || saving() ? 0 : level === 'Medium' ? 1 : 2;
  }
  private drain(dry: boolean) {
    for (const m of this.waterMeshes) m.visible = !dry;
    if (this.farSea) this.farSea.mesh.visible = !dry;
  }
  /** Takes up the render switches an admin set for this player, when they change: see shared/client/probe.ts. */
  private tuned = 0;
  private tune() {
    if (this.tuned === tuning.version) return;
    this.tuned = tuning.version;
    this.reach();
    this.shade();
    this.drain(!!tuning.now.noWater);
  }
  /** A material for dry land, whose twin knows of the sea if there is one. */
  private twofold<T extends Material>(make: (sea: boolean) => T): T {
    const dry = make(false);
    if (this.sea) this.pair(dry, make(true));
    return dry;
  }
  private pair(dry: Material, wet: Material) {
    this.wetOf.set(dry, wet);
    this.dryOf.set(wet, dry);
  }
  /** Puts every part of the field in the one of the two it needs. Only when that changes. */
  private dress(wading: boolean) {
    if (!this.sea || this.wading === wading) return;
    this.wading = wading;
    const wear = (m: Mesh | Points, wet: boolean) => {
      const now = m.material as Material;
      const dry = this.dryOf.get(now) ?? now;
      m.material = wet ? (this.wetOf.get(dry) ?? dry) : dry;
    };
    for (const list of [this.land, this.detailNear, this.detailMid]) {
      for (const m of list) wear(m, wading || m.geometry.boundingBox!.min.y < this.sea.level - 0.02);
    }
    for (const list of [this.vistaNear, this.vistaMid, this.vistaFar, this.vistaTrees, this.distant]) {
      for (const m of list) wear(m, wading);
    }
  }
  /** Tells materials whether there is a sea to know about, before any of them is made or compiled. */
  private flood(w: World) {
    const level = seaLevel(w);
    const on = level !== undefined;
    if (sea.on !== on) {
      sea.on = on;
      for (const m of [
        this.waterFast,
        ...this.paint.materials,
        this.things.mesh.material,
        this.hands.mesh.material,
        this.wildlife.mesh.material,
        this.smoke.mesh.material,
        this.streaks.mesh.material,
        this.shades.mesh.material,
        this.wall.material,
      ])
        (m as Material).needsUpdate = true;
    }
    this.waterFast.side = on ? DoubleSide : FrontSide;
    this.sea = level === undefined ? undefined : new Sea(w, level);
    const { wall } = this;
    if (on || wall.material.vertexColors) {
      wall.geometry.dispose();
      wall.geometry = on ? curtain(level, -40, w.ceiling + 40) : new CylinderGeometry(1, 1, 1, 160, 1, true);
      wall.material.vertexColors = on;
      wall.material.needsUpdate = true;
    }
  }
  private readonly white = new Color();
  private readonly open = new Color();
  private readonly air = { colour: new Color(), near: 0, far: 0, seen: [] as boolean[], away: false };
  /**
   * Under water: how it is lit there, and what needn't be drawn. `surfaced` puts back all it changes, once the frame is
   * drawn.
   */
  private dive(dt: number, width: number, height: number) {
    const s = this.sea;
    const w = this.world;
    if (!s || !w) return;
    s.look(this.cam, this.time.value);
    s.lens(this.cam, this.gl.domElement.width || width, this.gl.domElement.height || height);
    // What a level white sheet out in the open sends back, of the sky and of the sun.
    const { sun, sky, air } = this;
    const u = sea.uniforms;
    const { x: cover, y: beam, z: fill } = seen.weather.value;
    const moon = !!w.heavens?.moon;
    this.white
      .copy(sun.color)
      .multiplyScalar((beam * sun.intensity * w.sun[1]) / Math.PI)
      .add(this.open.copy(sky.color).multiplyScalar((fill * sky.intensity) / Math.PI));
    // The sun glares down there, the moon only gleams, and neither comes through thick cloud.
    s.colour(
      seen.deep.value,
      seen.shallow.value,
      this.white,
      this.night ? 0 : Math.min(1, beam) * (moon ? 0.15 : 1) * Math.max(0, 1 - 4 * Math.max(0, cover)),
      this.night || moon,
    );
    // While a game moves the sea it may be over anything, and leaves all it has been over wet.
    const wading = sea.mode.value !== ABOVE || !!this.flow;
    const at = this.cam.position;
    this.dress(wading);
    // Looking out so low across the water that it is all sky, nobody sees past the fence to the bed there.
    if (this.bed)
      this.bed.visible =
        wading || Math.min(w.w / 2 - Math.abs(at.x), w.d / 2 - Math.abs(at.z)) < 30 + 6 * Math.max(0, at.y - s.level);
    const level = this.quality.level;
    this.underwater?.show(
      ((this.gl.domElement.height || height) / 2) * this.cam.projectionMatrix.elements[5],
      saving() || level === 'Low' ? 0.3 : level === 'Medium' ? 0.6 : 1,
    );
    if (sea.mode.value !== BELOW) {
      u.seaOpen.value = 1;
      return;
    }
    const { x, y, z } = this.cam.position;
    const glow = u.seaGlow.value;
    const down = Math.max(0, s.level - y);
    const fog = this.scene.fog as Fog;
    this.light(x, y, z, this.tmp);
    // Darker in a cave or a wreck, where little of the glow gets in. Whoever looks out of a dry room sees water that is
    // out in the open.
    u.seaOpen.value +=
      ((s.dry ? 1 : 0.3 + 0.7 * Math.min(1, this.tmp[3] * 1.4)) - u.seaOpen.value) * Math.min(1, dt * 3);
    air.away = true;
    air.seen.length = 0;
    for (const m of this.ashore) {
      air.seen.push(m.visible);
      m.visible = false;
    }
    // An idea of the water, for materials that know nothing of it.
    air.colour.copy(fog.color);
    air.near = fog.near;
    air.far = fog.far;
    fog.color.setRGB(
      glow.x * Math.exp(-down * 0.085),
      glow.y * Math.exp(-down * 0.034),
      glow.z * Math.exp(-down * 0.022),
    );
    fog.near = 4;
    fog.far = SEEN;
  }
  private surfaced() {
    const { air } = this;
    const fog = this.scene.fog as Fog;
    if (!air.away) return;
    air.away = false;
    this.ashore.forEach((m, i) => {
      m.visible = air.seen[i];
    });
    fog.color.copy(air.colour);
    fog.near = air.near;
    fog.far = air.far;
  }
  /** The light on your own hands: the sun when you stand in it. */
  private handLight(dt: number, pos: Vector3) {
    if (!this.world) return;
    this.sunshine += ((sunny(this.world, pos.x, pos.y, pos.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
    const own = this.night ? undefined : this.world.heavens;
    const [sky, sun] = own?.light ?? LIT[this.night ? 'night' : 'day'];
    const polar = this.polar && this.vision === EYES;
    if (this.polar) {
      this.nearSun.color.copy(this.sun.color);
      this.nearSky.color.copy(this.sky.color);
      this.nearSky.groundColor.copy(this.sky.groundColor);
    }
    this.nearSun.intensity = (polar ? this.sun.intensity : sun) * this.sunshine;
    this.nearSky.intensity = (polar ? this.sky.intensity : sky) + (this.torch ? 0.25 : 0);
  }
  /** Where Elimination's ring is now, or null for none. */
  ring(q: { x: number; z: number; r: number; closing: boolean } | null) {
    const m = this.wall;
    const w = this.world;
    m.visible = !!q && !!w && q.r > 0.05;
    if (!m.visible || !q || !w) return;
    // Faint while it holds still, so it doesn't colour the whole sky for most of the match.
    m.material.opacity = (q.closing ? 0.3 : 0.1) * (w.heavens?.moon ? 0.5 : 1);
    if (this.sea) {
      m.material.opacity *= FOOT;
      m.position.set(q.x, 0, q.z);
      m.scale.set(q.r, 1, q.r);
      return;
    }
    const lo = -12;
    const hi = w.ceiling + 40;
    m.position.set(q.x, (lo + hi) / 2, q.z);
    m.scale.set(q.r, hi - lo, q.r);
  }
  /** The time decorations go by, which stands still for anyone saving their battery or who asked for less motion. */
  get clock() {
    return seen.drift.value;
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
    return !this.canvasUltra();
  }
  stats() {
    if (this.ultra?.ready && this.canvasUltra())
      return { programs: 0, ...this.ultra.stats(), ratio: this.ratio, lighting: `Ultra (${this.ultra.backend})` };
    return {
      programs: this.gl.info.programs?.length ?? 0,
      calls: this.gl.info.render.calls,
      triangles: this.gl.info.render.triangles,
      geometries: this.gl.info.memory.geometries,
      textures: this.gl.info.memory.textures,
      ratio: this.ratio,
      lighting: this.quality.level,
    };
  }
  private canvasUltra() {
    return this.ultra?.canvas.style.display === 'block';
  }
  dispose() {
    this.gone = true;
    this.clearWorld();
    this.wall.geometry.dispose();
    (this.wall.material as Material).dispose();
    this.wildlife.dispose();
    this.smoke.dispose();
    this.turnBlur.dispose();
    this.streaks.dispose();
    for (const b of this.adopted) b.dispose();
    this.things.dispose();
    this.hands.dispose();
    this.shades.dispose();
    this.ghosts.dispose();
    this.paint.dispose();
    this.waterFast.dispose();
    this.sun.dispose();
    this.nearSun.dispose();
    this.ultra?.dispose();
    this.ultra = undefined;
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
