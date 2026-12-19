// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import { AdditiveBlending, BufferAttribute, BufferGeometry, BoxGeometry, Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, Fog, Frustum, HemisphereLight, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, type Object3D, PCFShadowMap, PerspectiveCamera, Points, PointsMaterial, RGBAFormat, SRGBColorSpace, Scene, Sphere, Vector2, WebGLRenderer, type Material, type ShaderMaterial } from 'three';
import { decoNear, rgb, lightAt, sunny, type GroundTex, type Scene as Shot } from './bake.ts';
import { countryOf, freight, type Country } from './land.ts';
import { handFov } from './models.ts';
import { TEAM_COLORS } from './rules.ts';
import { seedOf, splash, vary } from './splat.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Boxes } from '../../kit/three/boxes.ts';
import { isLarge, type Box, type World } from './world.ts';
import { report } from '../../shared/client/report.ts';
import { animate, meteors, nightShow, Outdoors } from './scenery.ts';
import { lighting } from './lighting.ts';
import { Quality, type Level } from '../../kit/three/quality.ts';
import { Ripples, waterPatches } from './water.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { patches, shape, type DayBake } from './patches.ts';
import { contact, dayLowMat, dayStaticMat, EYES, type GroundUniforms, halos, lit, nightLowMat, nightStaticMat, SCOPE, seen, skyDome, THERMAL, type Vision, water } from './shading.ts';
import { type Beam, Beams } from './beams.ts';
import { fieldParts } from './daylight.ts';
import { daylightUrl, loadDaylight } from './ultra.ts';
import { Reflection, type WaterPlane } from './reflection.ts';
import { streakMaterial, TurnBlur } from './motion-blur.ts';
import { ContactShading } from './contact-shading.ts';
import { Surfaces } from './surfaces.ts';
import { markerFinish } from './marker-finish.ts';
import { DRY, Paintwork } from './paintwork.ts';

const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = { day: [1.95, 3.7], night: [0.036, 0.07], scope: [1.1, 0.7], watching: [0.3, 0.35] } as const;

/** Yields long enough for the browser to paint, without stalling in a background tab. */
export const nextPaint = () => new Promise<void>(resolve => {
  let done = false;
  const finish = () => { if (!done) { done = true; resolve(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(finish);
  setTimeout(finish, 32);
});

type Mover = {
  mesh?: Mesh;
  pose: (time: number, coasterTime: number) => void;
  x?: number; y?: number; z?: number; r?: number;
  /** Small local prop (cow tail, swinging sign, door) that can be distance-culled when far away. */
  small?: boolean;
  /** Large arena mover inside the sun shadow frustum that casts a dynamic shadow on Ultra. */
  cast?: boolean;
};

export class Field {
  readonly cam = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  /** Everything that moves. */
  readonly things: Boxes;
  readonly streaks = new Boxes(220, streakMaterial());
  readonly turnBlur = new TurnBlur();
  /** Your own hands and marker, drawn over the rest. */
  readonly hands: Boxes;
  readonly shades: Boxes;
  /** Heat seen through leaves with the binoculars, drawn over whatever is in front. */
  readonly ghosts: Boxes;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private near = new Scene();
  private nearCam = new PerspectiveCamera(62, 16 / 9, 0.02, 10);
  private nearSun = new DirectionalLight();
  private nearSky = new HemisphereLight();
  private sun = new DirectionalLight();
  private sky = new HemisphereLight();
  private paint = new Paintwork();
  private time = { value: 0 };
  readonly ripples = new Ripples();
  private bg = new Color();
  private contactShading?: ContactShading;
  private waterPlanes: (WaterPlane & { reflection: Reflection; material: Material })[] = [];
  private reflectionSkip: Object3D[] = [];
  private groundUniforms?: GroundUniforms;
  private daylight?: Awaited<ReturnType<typeof loadDaylight>>;
  private daylightFile?: string;
  private request?: AbortController;
  private traced = false;
  private surfaces?: Surfaces;
  private waterFast = water(this.time, this.ripples, this.bg, true);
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
  private outdoors?: Outdoors;
  private wildlife = new Boxes(256, lit(new MeshLambertMaterial()));
  private smoke = new Boxes(64, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false })));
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
  private lastFov = 0; private lastAspect = 0;
  private dayFogNear = 110; private dayFogFar = 1050;
  private shadowR = 100;
  private appliedLevel: Level | null = null;
  /** Elimination's ring, as a wall from deep underground to high in the sky, scaled to its size each frame. */
  private wall = new Mesh(new CylinderGeometry(1, 1, 1, 160, 1, true), new MeshBasicMaterial({ color: '#ff3d7f', transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, fog: false }));
  /** Nothing of these is warm. */
  private heavens: (Mesh | Points)[] = [];
  private world: World | null = null;
  private deco: (x: number, z: number) => Box[] = () => [];
  lighting = lighting.get();
  private quality = new Quality();
  private ratio = 1;
  private w = 0; private h = 0;
  lost = false;

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    this.gl.autoClear = false; this.gl.info.autoReset = false;
    const gpu = (() => { try { const g = this.gl.getContext(); return String(g.getParameter(g.RENDERER)).slice(0, 80); } catch { return ''; } })();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; report('error', 'paintball webgl', 'WebGL context lost', { detail: { gpu } }); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.sunlight(); });
    const s = this.sun;
    s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0002; s.shadow.radius = 0.6;
    const size = this.gl.capabilities.maxTextureSize;
    if (size < 2048) s.shadow.mapSize.set(size, size);
    this.scene.add(s, s.target, this.sky, this.paint.mesh);
    // Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260 drops, 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen of the one and a dozen and a half of the other.
    this.things = new Boxes(5000, lit(new MeshLambertMaterial())); this.things.mesh.receiveShadow = true;
    // Up to 56, midway through a reload.
    this.hands = new Boxes(120, markerFinish(lit(new MeshLambertMaterial())));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(3000, new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false })); this.ghosts.shade = '#fff'; this.ghosts.mesh.renderOrder = 3;
    this.wildlife.mesh.receiveShadow = true;
    this.scene.add(this.wildlife.mesh, this.smoke.mesh, this.things.mesh, this.streaks.mesh, this.shades.mesh, this.ghosts.mesh);
    this.wall.visible = false; this.wall.renderOrder = 2; this.scene.add(this.wall);
    this.near.add(this.nearSun, this.nearSky, this.hands.mesh);
    this.cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }
  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    const setup = this.beginWorld(w, b, night, watching);
    const parts = fieldParts(w, b, setup.dayWorld);
    this.mountLand(parts.solid, parts.near, parts.mid, b, night, setup.shows, setup.gStep);
    this.vista(b.vista, setup.r, night, setup.dayWorld);
    this.finishWorld(w, b, night, setup.shows);
  }
  /** Builds the field in small slices and compiles shaders off the main thread so the loading screen stays smooth. */
  async loadWorld(w: World, b: Shot, night = false, watching = false, onProgress?: (p: number) => void, signal?: AbortSignal) {
    const check = () => !!signal?.aborted || this.lost;
    const setup = this.beginWorld(w, b, night, watching);
    const solidStep = Math.max(36, Math.ceil(Math.max(w.w, w.d) / 7));
    const solid = patches(b, solidStep, false, setup.dayWorld);
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.2);
    await nextPaint();
    if (check()) { this.clearWorld(); return; }

    const near = b.detailNear ? patches(b.detailNear, 36, false, setup.dayWorld) : [];
    const mid = b.detailMid ? patches(b.detailMid, 40, false, setup.dayWorld) : [];
    this.mountLand(solid, near, mid, b, night, setup.shows, setup.gStep);
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.4);
    await nextPaint();
    if (check()) { this.clearWorld(); return; }

    await this.vistaAsync(b.vista, setup.r, night, setup.dayWorld, signal);
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.6);
    await nextPaint();
    if (check()) { this.clearWorld(); return; }

    this.finishWorld(w, b, night, setup.shows);
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.75);
    await nextPaint();
    if (check()) { this.clearWorld(); return; }

    // Apply the initial quality tier (and Ultra surfaces/post-processing) before compiling shaders once.
    const saver = saving();
    const setting = this.lighting === 'Ultra' ? 'High' : this.lighting;
    const level: Level = saver ? 'Low' : setting === 'Auto' ? this.quality.start : setting;
    this.applyQuality(level, saver);
    const postProcess = this.vision === EYES && (!!this.surfaces || this.traced);
    if (postProcess) this.contactShading ??= new ContactShading(this.surfaces?.weather, this.surfaces?.lamps);
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.84);
    await nextPaint();
    if (check()) { this.clearWorld(); return; }

    await this.warmShaders();
    if (check()) { this.clearWorld(); return; }
    onProgress?.(0.96);
    await nextPaint();
  }
  private beginWorld(w: World, b: Shot, night: boolean, watching: boolean) {
    this.clearWorld();
    this.world = w; this.deco = decoNear(w);
    this.daylightFile = night ? undefined : daylightUrl(w);
    this.outdoors = new Outdoors(w, b.wheels);
    const p = w.palette;
    const span = Math.max(w.w, w.d);
    const gStep = Math.max(64, Math.ceil(span / 4));
    const shows = night ? w.boxes.filter(box => box.emit === 'show') : [];
    const dayWorld: DayBake | undefined = night ? undefined : (() => {
      const cSun = new Color(p.sun).multiplyScalar(LIT.day[1]);
      const cSky = new Color(p.hemiSky).multiplyScalar(LIT.day[0]);
      const cGnd = new Color(p.hemiGround).multiplyScalar(LIT.day[0]);
      return { sun: w.sun, sunCol: [cSun.r, cSun.g, cSun.b], hemiSky: [cSky.r, cSky.g, cSky.b], hemiGround: [cGnd.r, cGnd.g, cGnd.b], bounce: true, shadows: true };
    })();
    const stuff = night
      ? nightStaticMat({ shadows: true, doubleShadow: true, highLights: shows.length > 0 })
      : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true });
    this.matMain = stuff;
    this.matMainLow = night ? nightLowMat({ highLights: shows.length > 0 }) : dayLowMat({ hasDir: true });
    seen.drift.value = seen.glow.value = seen.detail.value = 0;
    seen.breeze.value = 1;
    seen.sunColour.value.set(p.sun);
    seen.sun.value.set(...w.sun); this.nearSun.position.copy(seen.sun.value);
    seen.deep.value.set(p.deep); seen.shallow.value.set(p.shallow);
    const mist = night ? 0 : w.backdrop.land?.mist ?? 0;
    seen.mist.value = mist; seen.day.value = !night;
    this.bg.set(night ? NIGHT.sky : p.sky); this.gl.setClearColor(this.bg);
    this.dayFogNear = w.backdrop.land ? 110 - mist * 24 : 60;
    this.dayFogFar = w.backdrop.land ? 1050 - mist * 260 : 190;
    this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : new Fog(p.fog, this.dayFogNear, this.dayFogFar);
    this.sun.color.set(p.sun); this.sky.color.set(p.hemiSky); this.sky.groundColor.set(p.hemiGround);
    this.nearSun.color.set(p.sun); this.nearSky.color.set(p.hemiSky); this.nearSky.groundColor.set(p.hemiGround);
    // More open sky on the north side. Even two faces out of the sun read separately.
    for (const sky of [this.sky, this.nearSky]) sky.position.set(0, 1, night ? 0 : -0.55);
    this.night = night; this.watching = watching;
    if (night) { for (const s of [this.sun, this.nearSun]) s.color.set(NIGHT.moon); for (const s of [this.sky, this.nearSky]) { s.color.set(NIGHT.high); s.groundColor.set(NIGHT.low); } this.beams = new Beams(this.gl, this.scene); }
    seen.lamps.value = night ? 0.2 : 1;
    this.look(EYES);
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12, c = this.sun.shadow.camera;
    this.shadowR = r;
    this.fitShadowMap(this.quality.level);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2 * r + 80; c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
    this.country = countryOf(w);
    return { gStep, shows, dayWorld, r };
  }
  private mountLand(solid: BufferGeometry[], near: BufferGeometry[], mid: BufferGeometry[], b: Shot, night: boolean, shows: Box[], gStep: number) {
    const stuff = this.matMain!;
    // Every map is split into compact frustum-culled patches sized to balance culling and low draw-call count.
    this.landSolid = solid.map(g => new Mesh(g, stuff));
    this.land = [...this.landSolid];
    if (b.ground && b.ground.mesh.idx.length) {
      const gt = this.groundUniforms = this.makeGround(b.ground);
      const gMat = night
        ? nightStaticMat({ shadows: true, doubleShadow: true, ground: gt })
        : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true, ground: gt });
      this.matGround = gMat;
      this.matGroundLow = night ? nightLowMat({ ground: gt }) : dayLowMat({ ground: gt });
      for (const g of patches(b.ground.mesh, gStep, true)) {
        const m = new Mesh(g, gMat);
        this.landGround.push(m);
        this.land.push(m);
      }
    }
    const groundSet = new Set(this.landGround);
    for (const m of this.land) {
      // Flat ground never blocks eye-height night spotlights; skip it from night shadow passes.
      m.castShadow = !night || !groundSet.has(m);
      m.receiveShadow = true; m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix();
      this.scene.add(m);
      if (!shows.length || m.geometry.boundingBox!.max.y <= 8) { this.fogCull.push(m); this.fogCullSet.add(m); }
    }
    // Small decorative trim/props live in separate non-shadow-casting distance-culled patches.
    if (b.detailNear && b.detailNear.idx.length) {
      this.detailNear = near.map(g => new Mesh(g, stuff));
      for (const m of this.detailNear) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    }
    if (b.detailMid && b.detailMid.idx.length) {
      this.detailMid = mid.map(g => new Mesh(g, stuff));
      for (const m of this.detailMid) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    }
  }
  private finishWorld(w: World, b: Shot, night: boolean, shows: Box[]) {
    const p = w.palette;
    const mist = night ? 0 : w.backdrop.land?.mist ?? 0;
    for (const q of w.bases) {
      const m = new Mesh(new BoxGeometry(q.x1 - q.x0, q.y1 - q.y0 - 0.04, q.z1 - q.z0), new MeshBasicMaterial({ color: TEAM_COLORS[q.side], transparent: true, opacity: night ? 0.05 : 0.2, side: DoubleSide, depthWrite: false }));
      m.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); m.renderOrder = 2; this.extras.push(m);
    }
    for (const { y, patches: waterP } of waterPatches(w)) {
      const reflection = new Reflection(), material = water(this.time, this.ripples, this.bg, false, reflection);
      const meshes = waterP.map(g => {
        const m = new Mesh(g, material);
        m.receiveShadow = true; m.renderOrder = 1;
        return m;
      });
      this.waterPlanes.push({ y, meshes, reflection, material });
      this.waterMeshes.push(...meshes); this.extras.push(...meshes);
    }
    const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
    if (!w.backdrop.land || night) for (const q of w.backdrop.clouds) for (const [cw, dx, dy] of [[13, 0, 0], [7, 1, 2.6]]) {
      const m = new Mesh(new BoxGeometry(cw * q.k, 2.6 * q.k, 4), white), a = Math.atan2(q.x, q.z);
      m.rotation.y = a; m.position.set(q.x + dx * q.k * Math.cos(a), q.y + dy * q.k, q.z - dx * q.k * Math.sin(a)); m.renderOrder = 2; this.extras.push(m);
      if (night) this.heavens.push(m); else this.cloudMeshes.push(m);
    }
    for (const box of shows) {
      const show = nightShow(box);
      this.extras.push(show.sparks, show.cone);
      this.moving.push({ pose: t => show.pose(t, t > 0 && this.vision === EYES) });
    }
    const wheelSet = new Set(b.wheels);
    const moving = [...b.wheels, ...b.vista.moving];
    if (moving.length) {
      const material = lit(new MeshLambertMaterial({ vertexColors: true }));
      const rides = shows.length ? lit(new MeshLambertMaterial({ vertexColors: true, fog: false })) : material;
      for (const part of moving) {
        const way = part.motion;
        const inArena = wheelSet.has(part);
        // By night a train beyond the fence is a ghost of itself, seen through the dark and gone at either end.
        const ghost = night && way.kind === 'freight' ? new MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false }) : null;
        const g = shape(part);
        const m = new Mesh(g, ghost ?? ('lit' in way && way.lit ? rides : material));
        m.receiveShadow = true;
        const pose = animate(m, way);
        g.computeBoundingSphere();
        const rad = g.boundingSphere?.radius ?? 2;
        if (ghost && way.kind === 'freight') {
          this.heavens.push(m);
          this.moving.push({ mesh: m, pose: t => { pose(t); ghost.opacity = 0.5 * Math.min(1, (way.l / 2 + 70 - Math.abs(freight(t, way.l).at)) / 50); } });
        } else if (way.kind === 'train' && way.track.coaster) {
          this.moving.push({ mesh: m, pose: (_, time) => pose(time), cast: inArena });
        } else if (way.kind === 'rock' || way.kind === 'wheel' || way.kind === 'sails' || way.kind === 'boat' || way.kind === 'carousel') {
          const small = way.kind === 'rock' && rad < 3.5;
          this.moving.push({ mesh: m, pose, x: way.x, y: way.y, z: way.z, r: rad + (way.kind === 'carousel' ? 1 : 0.5), small, cast: inArena && !small });
        } else {
          this.moving.push({ mesh: m, pose, cast: inArena });
        }
        this.extras.push(m);
      }
    }
    const horizon = new Color(night ? '#192648' : p.fog);
    this.distant.push(skyDome(night ? NIGHT.sky : p.sky, horizon, night, p.disc));
    if (night) {
      this.distant.push(this.stars());
      for (const box of w.boxes) if (box.emit === 'meteors') { const sky = meteors(box); this.distant.push(sky.mesh); this.moving.push({ pose: sky.pose }); }
    } else if (w.backdrop.land) {
      const hi = this.clouds(horizon, 0, 34); hi.renderOrder = 2; this.extras.push(hi); this.cloudMeshes.push(hi);
      // A thinner, translucent layer between the mountain slopes.
      if (mist) { const lo = this.clouds(horizon, 34, Math.round(18 * mist)); lo.renderOrder = 2; this.extras.push(lo); this.cloudMeshes.push(lo); }
    }
    this.heavens.push(...this.distant);
    this.extras.push(...this.distant);
    if (w.lamps.length) this.extras.push(halos(w, night));
    for (const m of this.extras) { m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    this.reflectionSkip = [this.things.mesh, this.streaks.mesh, this.ghosts.mesh, this.shades.mesh, this.wall, this.paint.mesh, this.wildlife.mesh, this.smoke.mesh, ...this.detailNear, ...this.detailMid, ...this.vistaTrees, ...(this.beams?.reflectionSkip ?? [])];
    this.appliedLevel = null;
    this.sunlight();
    this.clearPaint();
  }
  private async warmShaders() {
    if (this.lost) return;
    const tasks: Promise<unknown>[] = [
      this.gl.compileAsync(this.scene, this.cam),
      this.gl.compileAsync(this.near, this.nearCam),
      this.turnBlur.compileAsync(this.gl),
    ];
    if (this.contactShading) tasks.push(this.contactShading.compileAsync(this.gl));
    if (this.surfaces?.shadows) tasks.push(this.surfaces.shadows.compileAsync(this.gl, this.sun));
    await Promise.all(tasks);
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
    this.sun.shadow.normalBias = Math.max(0.04, 2.4 * this.shadowR / this.sun.shadow.mapSize.x);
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
      map: { value: tex }, lightMap: { value: lTex }, bounceMap: { value: bTex },
      halfSize: { value: new Vector2(g.w / 2, g.d / 2) }, size: { value: new Vector2(g.w, g.d) },
    };
  }
  /** What lies beyond the fence. Only the inner ring (within 48 m of the fence) receives map shadows; distant rings skip shadow math altogether. */
  private vista(v: Shot['vista'], shadowR: number, night: boolean, dayWorld?: DayBake) {
    const it = this.vistaSteps(v, shadowR, night, dayWorld);
    while (!it.next().done) { /* sync */ }
  }
  private async vistaAsync(v: Shot['vista'], shadowR: number, night: boolean, dayWorld?: DayBake, signal?: AbortSignal) {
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
    const nearMat: Material = night ? nightStaticMat({ shadows: true }) : dayStaticMat({ bounce: false, shadows: true });
    const farMat: Material = night ? nightStaticMat({ shadows: false }) : dayStaticMat({ bounce: false, shadows: false });
    const nearLow: Material | null = night ? nightLowMat({}) : dayLowMat({ hasDir: true });
    const farLow: Material | null = night ? nightLowMat({}) : dayLowMat({ hasDir: false });
    let usedNear = false, usedFar = false;
    const midEnd = v.mid ?? v.parts.length;
    for (let i = 0; i < v.parts.length; i++) {
      const isNear = v.near !== undefined ? i < v.near : undefined;
      const g = shape(v.parts[i], isNear === true ? dayNear : isNear === false ? dayFar : dayNear);
      const box = g.boundingBox!;
      const inShadow = isNear !== undefined ? isNear : box.min.x <= shadowR && box.max.x >= -shadowR && box.min.z <= shadowR && box.max.z >= -shadowR;
      if (inShadow) usedNear = true; else usedFar = true;
      const m = new Mesh(g, inShadow ? nearMat : farMat);
      m.receiveShadow = inShadow; m.renderOrder = 1;
      this.extras.push(m); this.fogCull.push(m);
      if (inShadow) this.vistaNear.push(m);
      else if (i < midEnd) this.vistaMid.push(m);
      else this.vistaFar.push(m);
      yield;
    }
    if (v.trees) for (const part of v.trees) {
      const g = shape(part, dayFar);
      const m = new Mesh(g, farMat);
      usedFar = true;
      m.receiveShadow = false; m.renderOrder = 1;
      this.extras.push(m); this.fogCull.push(m); this.vistaTrees.push(m);
      yield;
    }
    if (usedNear) { this.matVistaNear = nearMat; this.matVistaNearLow = nearLow; } else { nearMat.dispose(); nearLow?.dispose(); }
    if (usedFar) { this.matVistaFar = farMat; this.matVistaFarLow = farLow; } else { farMat.dispose(); farLow?.dispose(); }
    if (v.water) {
      const n = v.water.pos.length / 3, g = new BufferGeometry(), nor = new Int8Array(n * 4), light = new Uint8Array(n * 4);
      g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('channel', new BufferAttribute(new Uint8Array(n * 4), 4));
      for (let i = 0; i < n; i++) nor[i * 4 + 1] = 127, light[i * 4 + 3] = 255;
      g.setAttribute('position', new BufferAttribute(v.water.pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('light', new BufferAttribute(light, 4, true)); g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(v.water.idx) : v.water.idx, 1));
      // Distant vista ocean/lake has no ripples or shadows, so always use the lightweight water shader.
      const m = new Mesh(g, this.waterFast); m.renderOrder = 1;
      this.extras.push(m);
    }
  }
  private clouds(haze: Color, start: number, count: number) {
    const low = start > 0, q = new Color(), white = new Color('#ffffff');
    const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, pos: number[] = [], col: number[] = [], idx: number[] = [];
    const face = (pts: number[][], s: number, t: number) => { const n = pos.length / 3; for (const v of pts) { pos.push(...v); q.copy(haze).lerp(white, s).multiplyScalar(t).toArray(col, col.length); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (let i = start; i < start + count; i++) {
      const turn = i * 2.39996, r = low ? 310 + rnd(i) * 180 : 420 + rnd(i) * 700;
      const x = Math.cos(turn) * r, z = Math.sin(turn) * r, y = low ? 44 + rnd(i + 50) * 50 : 150 + rnd(i + 50) * 150;
      const k = 1 + rnd(i + 99) * 1.4, height = low ? k * 0.42 : k, s = low ? 0.52 : 0.9 - (r - 420) / 700 * 0.55;
      for (const [w, h, d, dx, dy, dz] of [[52, 9, 30, 0, 0, 0], [30, 9, 22, 8, 9, 2], [26, 7, 20, -22, 3, 8], [14, 6, 12, 4, 18, 0], [24, 6, 18, 28, 2, -6]]) {
        const x0 = x + (dx - w / 2) * k, x1 = x0 + w * k, y0 = y + dy * height, y1 = y0 + h * height, z0 = z + (dz - d / 2) * k, z1 = z0 + d * k;
        face([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], s, 1); face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], s, 0.88);
        face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], s, 0.98); face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], s, 0.92);
        face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], s, 0.94); face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], s, 1);
      }
    }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); cg.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); cg.setIndex(idx);
    const m = new Mesh(cg, new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: low, depthWrite: !low, opacity: low ? 0.46 : 1 }));
    // Slowly turn the cloud banks at different speeds so the horizon never runs out.
    this.moving.push({ pose: t => { m.rotation.y = t * (low ? 0.0011 : 0.0018); m.updateMatrix(); } });
    return m;
  }
  /** Goes with the camera, so the sky is never any nearer. */
  private distant: (Mesh | Points)[] = [];
  private country: Country | null = null;
  /** The sun's shadows are drawn once. */
  private sunlight() { this.sun.shadow.needsUpdate = true; this.gl.shadowMap.needsUpdate = true; }
  private night = false; private watching = false; private vision: Vision = EYES;
  /** Stars, at the same places every night. */
  private stars() {
    const at: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996, y = 0.06 + (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 0.92, r = Math.sqrt(1 - y * y);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Leave a gap for the moon.
      if (x * seen.sun.value.x + y * seen.sun.value.y + z * seen.sun.value.z < 1 - 0.003 * (this.world?.palette.disc ?? 1) ** 2) at.push(x * 1400, y * 1400, z * 1400);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    return new Points(g, new PointsMaterial({ color: '#8f9bb8', size: 2, sizeAttenuation: false, fog: false }));
  }
  /** Changes what it is looked at with. By day it is always bare eyes. */
  look(v: Vision) {
    this.vision = v = this.night ? v : EYES;
    seen.vision.value = v;
    const [sky, sun] = LIT[!this.night ? 'day' : v === SCOPE ? 'scope' : this.watching ? 'watching' : 'night'];
    this.sky.intensity = sky; this.sun.intensity = sun;
    if (this.night) {
      this.bg.set(v === SCOPE ? '#03240c' : v === THERMAL ? '#07090b' : NIGHT.sky);
      this.gl.setClearColor(this.bg);
      (this.scene.fog as Fog).color.set(v === SCOPE ? '#1c2c22' : NIGHT.sky);
    }
    // Bare eyes see little further than a bright light reaches. The scope and the binoculars see through the dark, and whoever is watching sees more.
    if (this.night) { const f = this.scene.fog as Fog, short = v === EYES && !this.watching; f.near = short ? 12 : 25; f.far = short ? 65 : 130; }
    for (const m of this.heavens) m.visible = v === EYES || v === SCOPE && m instanceof Points;
    if (!this.night || v !== EYES) for (const m of this.fogCull) m.visible = true;
  }
  /** Updates the camera frustum once per frame so dynamic entities and spotlights can cull against it. */
  updateFrustum(width: number, height: number) {
    if (width && height) this.cam.aspect = width / height;
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) {
      this.lastFov = this.cam.fov; this.lastAspect = this.cam.aspect;
      this.cam.updateProjectionMatrix();
    }
    this.cam.updateMatrixWorld();
    this.projScreen.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
  }
  /** Whether a bounding sphere is inside the camera view and visible through night fog. */
  inView(x: number, y: number, z: number, r: number): boolean {
    if (this.night && this.vision === EYES) {
      const far = (this.scene.fog as Fog).far + r, dx = x - this.cam.position.x, dy = y - this.cam.position.y, dz = z - this.cam.position.z;
      if (dx * dx + dy * dy + dz * dz > far * far) return false;
    }
    this.testSphere.center.set(x, y, z); this.testSphere.radius = r;
    return this.frustum.intersectsSphere(this.testSphere);
  }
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
    this.request?.abort(); this.request = undefined;
    this.traced = seen.ultra.value = this.paint.wet.value = false;
    seen.weatherMap.value = null;
    this.surfaces?.dispose(); this.surfaces = undefined;
    this.contactShading?.dispose(); this.contactShading = undefined;
    this.beams?.dispose(this.scene); this.beams = null; this.heavens = []; this.fogCull = []; this.fogCullSet.clear();
    seen.castSpots.value = 0; seen.ownSpot.value = 0;
    const mats = new Set<Material>();
    for (const plane of this.waterPlanes) { plane.reflection.dispose(); mats.add(plane.material); }
    this.waterPlanes = [];
    this.reflectionSkip = [];
    for (const m of [...this.land, ...this.detailNear, ...this.detailMid, ...this.extras]) {
      this.scene.remove(m); m.geometry.dispose();
      if (m.material !== this.waterFast && m.material !== this.daylight?.solid && m.material !== this.daylight?.floor) mats.add(m.material as Material);
    }
    for (const mat of [this.matMain, this.matMainLow, this.matGround, this.matGroundLow, this.matVistaNear, this.matVistaNearLow, this.matVistaFar, this.matVistaFarLow]) {
      if (mat) mats.add(mat);
    }
    for (const mat of mats) mat.dispose();
    this.daylight?.dispose(); this.daylight = undefined; this.groundUniforms = undefined;
    for (const t of this.groundTex) t.dispose();
    this.groundTex = [];
    this.outdoors = undefined; this.moving = []; this.land = []; this.landSolid = []; this.landGround = []; this.detailNear = []; this.detailMid = [];
    this.waterMeshes = []; this.vistaNear = []; this.vistaMid = []; this.vistaFar = []; this.vistaTrees = []; this.cloudMeshes = [];
    this.matMain = this.matMainLow = this.matGround = this.matGroundLow = null;
    this.matVistaNear = this.matVistaNearLow = this.matVistaFar = this.matVistaFarLow = null;
    this.extras = []; this.distant = []; this.country = null;
    this.appliedLevel = null;
  }
  clearPaint() { this.paint.clear(); this.ripples.count.value = 0; }
  /** Gold motes off a bell just found. Not for anyone who asked for less motion, or while saving power: the scenery stands still then. */
  sparkle(bell: Box) { if (!still() && !saving()) this.outdoors?.sparkle(bell, seen.drift.value); }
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
    const born = fresh && !still() ? this.paint.elapsed.value : -DRY;
    // Flecks all share seed 0, so tell them apart by where they land.
    const col = vary(rgb(c), fleck ? Math.round(at[0] * 100) * 7919 + Math.round(at[1] * 100) * 104729 + Math.round(at[2] * 100) : seedOf(seed));
    this.paint.add(tiles, at, n, seed, drips, fleck, col, this.tmp, born);
  }
  /** Light where something is, for drawing it. */
  light(x: number, y: number, z: number, out: Float32Array) { if (!this.world) return; lightAt(this.world, x, y, z, out); for (let i = 0; i < 3; i++) out[i] *= 0.5; }
  private sunshine = 1;
  /** Play starts with the local lighting. The offline picture renderer can wait for the bake. */
  async prepareDaylight() {
    const w = this.world, gt = this.groundUniforms;
    if (!w || !gt || this.night || this.request) return;
    const url = this.daylightFile;
    if (!url) return;
    const request = this.request = new AbortController();
    const data = await loadDaylight(url, w, [...this.landSolid, ...this.detailNear, ...this.detailMid], gt, request.signal);
    if (request.signal.aborted) { data.dispose(); return; }
    // Pre-compile the traced shaders asynchronously before swapping them onto the live field.
    if (this.surfaces) {
      this.surfaces.apply(data.solid, [...this.landSolid, ...this.detailNear, ...this.detailMid]);
      this.surfaces.apply(data.floor, this.landGround);
    }
    if (!this.lost && this.landSolid.length) {
      const probes: Promise<unknown>[] = [this.gl.compileAsync(new Mesh(this.landSolid[0].geometry, data.solid), this.cam, this.scene)];
      if (this.landGround.length) probes.push(this.gl.compileAsync(new Mesh(this.landGround[0].geometry, data.floor), this.cam, this.scene));
      await Promise.all(probes);
    }
    if (request.signal.aborted) data.dispose();
    else this.daylight = data;
  }
  private applyQuality(level: Level, saver: boolean) {
    const ultra = this.lighting === 'Ultra' && !saver;
    const wanted = (ultra || this.lighting === 'High') && !saver && !this.night;
    if (!wanted && !this.daylight && this.request) { this.request.abort(); this.request = undefined; }
    if (wanted && this.daylightFile && !this.request) {
      void this.prepareDaylight().catch(e => { if (e.name !== 'AbortError') console.warn(e); });
    }
    const traced = wanted && !!this.daylight;
    if (this.appliedLevel === level && this.traced === traced && !!this.surfaces === ultra) return;
    if (!!this.surfaces !== ultra || this.traced && !traced) {
      this.contactShading?.dispose(); this.contactShading = undefined;
      if (!traced && !ultra) for (const plane of this.waterPlanes) plane.reflection.dispose();
    }
    this.traced = traced;
    if (ultra && this.world && !this.surfaces) {
      const casters = this.moving.flatMap(m => m.cast && m.mesh && !this.heavens.includes(m.mesh) ? [m.mesh] : []);
      this.surfaces = new Surfaces(this.world, this.scene, this.night, seen.drift, this.sun, casters);
    } else if (!ultra && this.surfaces) {
      this.surfaces.dispose(); this.surfaces = undefined;
    }
    seen.weatherMap.value = this.surfaces?.weather.uniforms.weatherMap.value ?? null;
    this.appliedLevel = level;
    const low = level === 'Low' || saver;
    seen.shadowMode.value = low ? 0 : level === 'Medium' ? 1 : ultra ? 3 : 2;
    seen.breeze.value = low ? 0 : 1;
    if (!low) this.fitShadowMap(level);
    const mMain = traced ? this.daylight!.solid : low && this.matMainLow ? this.matMainLow : this.matMain;
    if (mMain) {
      this.surfaces?.apply(mMain, [...this.landSolid, ...this.detailNear, ...this.detailMid]);
      for (const m of this.landSolid) { m.material = mMain; m.receiveShadow = !low; }
      for (const m of this.detailNear) { m.material = mMain; m.receiveShadow = !low; }
      for (const m of this.detailMid) { m.material = mMain; m.receiveShadow = !low; }
    }
    const mGround = traced ? this.daylight!.floor : low && this.matGroundLow ? this.matGroundLow : this.matGround;
    if (mGround) {
      this.surfaces?.apply(mGround, this.landGround);
      for (const m of this.landGround) { m.material = mGround; m.receiveShadow = !low; }
    }
    const mVN = low && this.matVistaNearLow ? this.matVistaNearLow : this.matVistaNear;
    if (mVN) for (const m of this.vistaNear) { m.material = mVN; m.receiveShadow = !low; }
    const mVF = low && this.matVistaFarLow ? this.matVistaFarLow : this.matVistaFar;
    if (mVF) for (const m of this.vistaMid) m.material = mVF;
    if (!this.night) for (const m of this.cloudMeshes) m.visible = !low && !ultra;
    for (const { material, meshes } of this.waterPlanes) for (const m of meshes) {
      m.material = low ? this.waterFast : material; m.receiveShadow = !low;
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
      f.near = this.dayFogNear; f.far = this.dayFogFar;
    }
  }
  render(dt: number, showHands: boolean, width: number, height: number, coasterTime = 0) {
    if (this.lost || !this.world || !width || !height) return;
    const q = this.quality, saver = saving();
    q.above = this.lighting === 'Ultra' ? 'Ultra' : undefined;
    q.frame(dt, this.lighting === 'Ultra' ? 'High' : this.lighting, saver, devicePixelRatio || 1);
    if (this.ratio !== q.ratio) { this.ratio = q.ratio; this.w = 0; }
    const level = q.level, low = level === 'Low' || saver;
    this.applyQuality(level, saver);
    const postProcess = this.vision === EYES && (!!this.surfaces || this.traced);
    seen.ultra.value = !!this.surfaces && postProcess;
    this.paint.wet.value = postProcess;
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    seen.glow.value = low ? 0 : seen.glow.value + (1 - seen.glow.value) * step;
    const high = level === 'High' && !this.night;
    seen.detail.value = high ? seen.detail.value + (1 - seen.detail.value) * step : 0;
    this.paint.elapsed.value += dt;
    this.paint.tidy();
    const calm = still();
    this.surfaces?.weather.show(postProcess, calm);
    if (calm) this.ripples.count.value = 0;
    else {
      this.ripples.advance(dt);
      this.time.value = (this.time.value + dt) % 6400;
      if (!saver) seen.drift.value += dt;
    }
    const pos = this.cam.position;
    seen.eye.value.copy(pos);
    const smallMoverFar = low ? 28 : level === 'Medium' ? 55 : 95;
    for (const mv of this.moving) {
      if (mv.mesh && mv.x !== undefined) {
        const dx = mv.x - pos.x, dy = mv.y! - pos.y, dz = mv.z! - pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        mv.mesh.visible = (!mv.small || d2 <= smallMoverFar * smallMoverFar) && this.inView(mv.x, mv.y!, mv.z!, mv.r!);
        // Offscreen props only need posing if they cast dynamic moving shadows.
        if (!mv.mesh.visible && !(mv.cast && this.surfaces?.shadows)) continue;
      }
      mv.pose(seen.drift.value, coasterTime);
    }
    this.wildlife.begin(); this.smoke.begin();
    if (!low && !calm && this.vision === EYES) this.outdoors?.draw(this.world, this.wildlife, this.smoke.rig, pos, seen.drift.value, this.night);
    this.wildlife.end(); this.smoke.end();
    if (width !== this.w || height !== this.h) { this.w = width; this.h = height; this.gl.setPixelRatio(this.ratio); this.gl.setSize(width, height, false); this.cam.aspect = this.nearCam.aspect = width / height; this.nearCam.fov = handFov(width < height); this.nearCam.updateProjectionMatrix(); }
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) { this.lastFov = this.cam.fov; this.lastAspect = this.cam.aspect; this.cam.updateProjectionMatrix(); }
    // On Low quality, smoothly adapt daytime fog & draw distance to how hard the device is struggling (extending when scoped in).
    if (low && !this.night && this.scene.fog) {
      const f = this.scene.fog as Fog;
      const t = Math.max(0, Math.min(1, (this.ratio - 0.5) / 0.4));
      const scopeBoost = this.cam.fov < 45 ? 1.55 : 1;
      const far = Math.min(this.dayFogFar, (112 + 118 * t) * scopeBoost);
      const near = Math.min(this.dayFogNear, far * 0.36);
      f.near = near; f.far = far;
    }
    // Front-to-back ordering buckets for Early-Z rejection, plus fog/detail distance culling.
    const bakingShadow = this.sun.shadow.needsUpdate;
    const fogFar = this.night && this.vision === EYES ? (this.scene.fog as Fog).far + 2
      : low && !this.night && this.scene.fog ? (this.scene.fog as Fog).far + 2 : Infinity;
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
    // Detail meshes never cast shadows, so cull them even on the initial shadow-bake frame.
    const nearMax = Math.min(fogFar, low ? 0 : level === 'Medium' ? 35 : 55);
    for (const m of this.detailNear) {
      if (nearMax <= 0) { m.visible = false; continue; }
      const dist = m.geometry.boundingBox!.distanceToPoint(pos);
      m.visible = dist <= nearMax;
      if (m.visible) m.renderOrder = -20 + Math.min(19, Math.floor(dist / 20));
    }
    const midMax = Math.min(fogFar, low ? (this.ratio < 0.85 ? 0 : 28) : level === 'Medium' ? 75 : 120);
    for (const m of this.detailMid) {
      if (midMax <= 0) { m.visible = false; continue; }
      const dist = m.geometry.boundingBox!.distanceToPoint(pos);
      m.visible = dist <= midMax;
      if (m.visible) m.renderOrder = -20 + Math.min(19, Math.floor(dist / 20));
    }
    seen.grain.value = calm ? 0 : Math.floor(performance.now() / 50) % 97;
    this.gl.info.reset();
    if (!postProcess) this.gl.clear(true, true, false);
    this.things.end(); this.streaks.end(); this.shades.end(); this.ghosts.end();
    for (const m of this.distant) { m.position.copy(pos); m.updateMatrix(); }
    this.paint.flush();
    const rain = this.surfaces?.rain;
    if (this.vision !== THERMAL) this.surfaces?.shadows?.draw(this.gl, this.sun);
    if (rain) {
      rain.streaks.visible = false;
      rain.uniforms.puddles.value = null;
      rain.mirror.enabled.value = false;
    }
    if (postProcess) {
      this.beams?.mute(true);
      try {
        if (rain) {
          rain.mirror.drawPlane(this.gl, this.scene, this.cam, 0, this.waterMeshes, this.reflectionSkip, 512);
          rain.uniforms.puddles.value = rain.mirror.map.value;
        }
        let reflected = 0;
        for (const plane of this.waterPlanes) {
          if (reflected >= 2) { plane.reflection.enabled.value = false; continue; }
          plane.reflection.draw(this.gl, this.scene, this.cam, this.frustum, this.world, plane, this.waterMeshes, this.reflectionSkip);
          if (plane.reflection.enabled.value) reflected++;
        }
      } finally {
        this.beams?.mute(false);
      }
      if (rain) rain.streaks.visible = !calm;
      (this.contactShading ??= new ContactShading(this.surfaces?.weather, this.surfaces?.lamps)).draw(this.gl, this.scene, this.cam, this.sun);
    } else this.gl.render(this.scene, this.cam);
    this.turnBlur.draw(this.gl);
    this.paint.sent();
    if (!showHands) return;
    this.sunshine += ((sunny(this.world, pos.x, pos.y, pos.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
    const [sky, sun] = LIT[this.night ? 'night' : 'day'];
    this.nearSun.intensity = sun * this.sunshine; this.nearSky.intensity = sky + (this.torch ? 0.25 : 0);
    this.nearCam.rotation.copy(this.cam.rotation);
    this.hands.end();
    // Map hands into [0, 0.05] depth instead of calling clearDepth(), avoiding a mid-frame TBDR tile flush while beating all world geometry (> 6.3 cm).
    const ctx = this.gl.getContext();
    ctx.depthRange(0.0, 0.05);
    this.gl.render(this.near, this.nearCam);
    ctx.depthRange(0.0, 1.0);
  }
  /** Where Elimination's ring is now, or null for none. */
  ring(q: { x: number; z: number; r: number; closing: boolean } | null) {
    const m = this.wall, w = this.world;
    m.visible = !!q && !!w && q.r > 0.05;
    if (!m.visible || !q || !w) return;
    // Faint while it holds still, so it doesn't colour the whole sky for most of the match.
    (m.material as MeshBasicMaterial).opacity = q.closing ? 0.3 : 0.1;
    const lo = -12, hi = w.ceiling + 40;
    m.position.set(q.x, (lo + hi) / 2, q.z); m.scale.set(q.r, hi - lo, q.r);
  }
  /** For the map pictures (maps/picture.ts), which push the fog back. The game never uses it. */
  /** The time decorations go by, which stands still for anyone saving their battery or who asked for less motion. */
  get clock() { return seen.drift.value; }
  get stage() { return this.scene; }
  stats() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, geometries: this.gl.info.memory.geometries, textures: this.gl.info.memory.textures, ratio: this.ratio, lighting: this.surfaces ? 'Ultra' : this.quality.level }; }
  dispose() {
    this.clearWorld();
    this.wall.geometry.dispose(); (this.wall.material as Material).dispose();
    this.wildlife.dispose(); this.smoke.dispose();
    this.turnBlur.dispose(); this.streaks.dispose();
    this.things.dispose(); this.hands.dispose(); this.shades.dispose(); this.ghosts.dispose(); this.paint.dispose(); this.waterFast.dispose();
    this.sun.dispose(); this.nearSun.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
}
