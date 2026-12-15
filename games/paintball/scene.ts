// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import { AdditiveBlending, BufferAttribute, BufferGeometry, BoxGeometry, Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, Fog, Frustum, HemisphereLight, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PCFShadowMap, PerspectiveCamera, Points, PointsMaterial, RGBAFormat, SRGBColorSpace, Scene, Sphere, Vector2, WebGLRenderer, type Material } from 'three';
import { decoNear, rgb, lightAt, sunny, type GroundTex, type Scene as Shot } from './bake.ts';
import { countryOf, freight, type Country } from './land.ts';
import { TEAM_COLORS } from './rules.ts';
import { seedOf, splash, vary } from './splat.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Boxes } from '../../kit/three/boxes.ts';
import { isLarge, type Box, type World } from './world.ts';
import { report } from '../../shared/client/report.ts';
import { animate, meteors, nightShow, Outdoors } from './scenery.ts';
import { lighting } from './lighting.ts';
import { Quality } from '../../kit/three/quality.ts';
import { pool, Ripples } from './water.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { patches, shape } from './patches.ts';
import { contact, dayStaticMat, EYES, type GroundUniforms, halos, lit, nightStaticMat, SCOPE, seen, skyDome, THERMAL, type Vision, water } from './shading.ts';
import { type Beam, Beams } from './beams.ts';
import { Paintwork } from './paintwork.ts';

const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = { day: [1.95, 3.7], night: [0.036, 0.07], scope: [1.1, 0.7], watching: [0.3, 0.35] } as const;

export class Field {
  readonly cam = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  /** Everything that moves. */
  readonly things: Boxes;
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
  private water = water(this.time, this.ripples, this.bg);
  private land: Mesh[] = [];
  private outdoors?: Outdoors;
  private wildlife = new Boxes(256, lit(new MeshLambertMaterial()));
  private smoke = new Boxes(64, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false })));
  private moving: ((time: number, coasterTime: number) => void)[] = [];
  private extras: (Mesh | Points)[] = [];
  /** Static opaque meshes that can be distance-culled when completely hidden in night fog. */
  private fogCull: Mesh[] = [];
  private groundTex: DataTexture[] = [];
  private beams: Beams | null = null;
  private frustum = new Frustum();
  private projScreen = new Matrix4();
  private testSphere = new Sphere();
  private lastFov = 0; private lastAspect = 0;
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
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    this.gl.autoClear = false; this.gl.info.autoReset = false;
    const gpu = (() => { try { const g = this.gl.getContext(); return String(g.getParameter(g.RENDERER)).slice(0, 80); } catch { return ''; } })();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; report('error', 'paintball webgl', 'WebGL context lost', { detail: { gpu } }); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.sunlight(); });
    const s = this.sun;
    s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -0.0002; s.shadow.radius = 0.6;
    const size = this.gl.capabilities.maxTextureSize;
    if (size < 4096) s.shadow.mapSize.set(size, size);
    this.scene.add(s, s.target, this.sky, this.paint.mesh);
    // Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260 drops, 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen of the one and a dozen and a half of the other.
    this.things = new Boxes(5000, lit(new MeshLambertMaterial())); this.things.mesh.receiveShadow = true;
    // Up to 56, midway through a reload.
    this.hands = new Boxes(120, lit(new MeshLambertMaterial()));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(3000, new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false })); this.ghosts.shade = '#fff'; this.ghosts.mesh.renderOrder = 3;
    this.wildlife.mesh.receiveShadow = true;
    this.scene.add(this.wildlife.mesh, this.smoke.mesh, this.things.mesh, this.shades.mesh, this.ghosts.mesh);
    this.wall.visible = false; this.wall.renderOrder = 2; this.scene.add(this.wall);
    this.near.add(this.nearSun, this.nearSky, this.hands.mesh);
    this.cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }
  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    this.clearWorld();
    this.world = w; this.deco = decoNear(w);
    this.outdoors = new Outdoors(w, b.wheels);
    const span = Math.max(w.w, w.d);
    const step = Math.max(48, Math.ceil(span / 5));
    const gStep = Math.max(80, Math.ceil(span / 3));
    const shows = night ? w.boxes.filter(box => box.emit === 'show') : [];
    const stuff: Material = night
      ? nightStaticMat({ shadows: true, doubleShadow: true, highLights: shows.length > 0 })
      : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true });
    // Every map is split into compact frustum-culled patches sized to balance culling and low draw-call count.
    this.land = patches(b, step).map(p => new Mesh(p, stuff));
    if (b.ground && b.ground.mesh.idx.length) {
      const gt = this.makeGround(b.ground);
      const gMat: Material = night
        ? nightStaticMat({ shadows: true, doubleShadow: true, ground: gt })
        : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true, ground: gt });
      for (const p of patches(b.ground.mesh, gStep, true)) this.land.push(new Mesh(p, gMat));
    }
    for (const m of this.land) {
      m.castShadow = m.receiveShadow = true; m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix();
      this.scene.add(m);
      if (!shows.length || m.geometry.boundingBox!.max.y <= 8) this.fogCull.push(m);
    }
    const p = w.palette;
    seen.drift.value = seen.glow.value = seen.detail.value = 0;
    seen.sunColour.value.set(p.sun);
    seen.sun.value.set(...w.sun); this.nearSun.position.copy(seen.sun.value);
    seen.deep.value.set(p.deep); seen.shallow.value.set(p.shallow);
    const mist = night ? 0 : w.backdrop.land?.mist ?? 0;
    seen.mist.value = mist; seen.day.value = !night;
    this.bg.set(night ? NIGHT.sky : p.sky); this.gl.setClearColor(this.bg);
    this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : w.backdrop.land ? new Fog(p.fog, 110 - mist * 24, 1050 - mist * 260) : new Fog(p.fog, 60, 190);
    this.sun.color.set(p.sun); this.sky.color.set(p.hemiSky); this.sky.groundColor.set(p.hemiGround);
    this.nearSun.color.set(p.sun); this.nearSky.color.set(p.hemiSky); this.nearSky.groundColor.set(p.hemiGround);
    // More open sky on the north side. Even two faces out of the sun read separately.
    for (const sky of [this.sky, this.nearSky]) sky.position.set(0, 1, night ? 0 : -0.55);
    this.night = night; this.watching = watching;
    if (night) { for (const s of [this.sun, this.nearSun]) s.color.set(NIGHT.moon); for (const s of [this.sky, this.nearSky]) { s.color.set(NIGHT.high); s.groundColor.set(NIGHT.low); } this.beams = new Beams(this.gl, this.scene); }
    seen.lamps.value = night ? 0.2 : 1;
    this.look(EYES);
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12, c = this.sun.shadow.camera;
    // Small maps keep sharper texels per metre at 2048 than large maps at 4096 while using a quarter the shadow VRAM and fitting L2 cache.
    const wantShadow = Math.min(this.gl.capabilities.maxTextureSize, isLarge(w) ? 4096 : 2048);
    if (this.sun.shadow.mapSize.x !== wantShadow) {
      this.sun.shadow.mapSize.set(wantShadow, wantShadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    // A shadow texel covers more ground on a big map. Offset by enough to avoid stripes on sunlit faces.
    this.sun.shadow.normalBias = Math.max(0.04, 2.4 * r / this.sun.shadow.mapSize.x);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2 * r + 80; c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
    for (const q of w.bases) {
      const m = new Mesh(new BoxGeometry(q.x1 - q.x0, q.y1 - q.y0 - 0.04, q.z1 - q.z0), new MeshBasicMaterial({ color: TEAM_COLORS[q.side], transparent: true, opacity: night ? 0.05 : 0.2, side: DoubleSide, depthWrite: false }));
      m.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); m.renderOrder = 2; this.extras.push(m);
    }
    if (w.water.length) { const m = new Mesh(pool(w), this.water); m.receiveShadow = true; m.renderOrder = 1; this.extras.push(m); }
    const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
    if (!w.backdrop.land || night) for (const q of w.backdrop.clouds) for (const [cw, dx, dy] of [[13, 0, 0], [7, 1, 2.6]]) {
      const m = new Mesh(new BoxGeometry(cw * q.k, 2.6 * q.k, 4), white), a = Math.atan2(q.x, q.z);
      m.rotation.y = a; m.position.set(q.x + dx * q.k * Math.cos(a), q.y + dy * q.k, q.z - dx * q.k * Math.sin(a)); m.renderOrder = 2; this.extras.push(m); this.heavens.push(m);
    }
    this.country = countryOf(w);
    this.vista(b.vista, r, night);
    for (const box of shows) {
      const show = nightShow(box);
      this.extras.push(show.sparks, show.cone);
      this.moving.push(t => show.pose(t, t > 0 && this.vision === EYES));
    }
    const moving = [...b.wheels, ...b.vista.moving];
    if (moving.length) {
      const material = lit(new MeshLambertMaterial({ vertexColors: true }));
      const rides = shows.length ? lit(new MeshLambertMaterial({ vertexColors: true, fog: false })) : material;
      for (const part of moving) {
        const way = part.motion;
        // By night a train beyond the fence is a ghost of itself, seen through the dark and gone at either end.
        const ghost = night && way.kind === 'freight' ? new MeshBasicMaterial({ color: '#8fdcff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false }) : null;
        const m = new Mesh(shape(part), ghost ?? ('lit' in way && way.lit ? rides : material));
        m.receiveShadow = true;
        const pose = animate(m, way);
        if (ghost && way.kind === 'freight') { this.heavens.push(m); this.moving.push(t => { pose(t); ghost.opacity = 0.5 * Math.min(1, (way.l / 2 + 70 - Math.abs(freight(t, way.l).at)) / 50); }); }
        else if (way.kind === 'train' && way.track.coaster) this.moving.push((_, time) => pose(time));
        else this.moving.push(pose);
        this.extras.push(m);
      }
    }
    const horizon = new Color(night ? '#192648' : p.fog);
    this.distant.push(skyDome(night ? NIGHT.sky : p.sky, horizon, night, p.disc));
    if (night) {
      this.distant.push(this.stars());
      for (const box of w.boxes) if (box.emit === 'meteors') { const sky = meteors(box); this.distant.push(sky.mesh); this.moving.push(sky.pose); }
    } else if (w.backdrop.land) {
      const hi = this.clouds(horizon, 0, 34); hi.renderOrder = 2; this.extras.push(hi);
      // A thinner, translucent layer between the mountain slopes.
      if (mist) { const lo = this.clouds(horizon, 34, Math.round(18 * mist)); lo.renderOrder = 2; this.extras.push(lo); }
    }
    this.heavens.push(...this.distant);
    this.extras.push(...this.distant);
    if (w.lamps.length) this.extras.push(halos(w, night));
    for (const m of this.extras) { m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    this.sunlight();
    this.clearPaint();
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
  private vista(v: Shot['vista'], shadowR: number, night: boolean) {
    const nearMat: Material = night ? nightStaticMat({ shadows: true }) : dayStaticMat({ bounce: false, shadows: true });
    const farMat: Material = night ? nightStaticMat({ shadows: false }) : dayStaticMat({ bounce: false, shadows: false });
    let usedNear = false, usedFar = false;
    for (let i = 0; i < v.parts.length; i++) {
      const g = shape(v.parts[i]), box = g.boundingBox!;
      const inShadow = v.near !== undefined ? i < v.near : box.min.x <= shadowR && box.max.x >= -shadowR && box.min.z <= shadowR && box.max.z >= -shadowR;
      if (inShadow) usedNear = true; else usedFar = true;
      const m = new Mesh(g, inShadow ? nearMat : farMat);
      m.receiveShadow = inShadow; m.renderOrder = 1;
      this.extras.push(m); this.fogCull.push(m);
    }
    if (!usedNear) nearMat.dispose();
    if (!usedFar) farMat.dispose();
    if (v.water) {
      const n = v.water.pos.length / 3, g = new BufferGeometry(), nor = new Int8Array(n * 4), light = new Uint8Array(n * 4);
      g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('channel', new BufferAttribute(new Uint8Array(n * 4), 4));
      for (let i = 0; i < n; i++) nor[i * 4 + 1] = 127, light[i * 4 + 3] = 255;
      g.setAttribute('position', new BufferAttribute(v.water.pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('light', new BufferAttribute(light, 4, true)); g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(v.water.idx) : v.water.idx, 1));
      const m = new Mesh(g, this.water); m.renderOrder = 1;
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
    this.moving.push(t => { m.rotation.y = t * (low ? 0.0011 : 0.0018); m.updateMatrix(); });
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
      this.beams.show(this.world, all, this.cam.position, this.vision, this.frustum, maxDist);
    }
    this.torch = all.some(b => b.mine);
  }
  private torch = false;
  private clearWorld() {
    this.beams?.dispose(this.scene); this.beams = null; this.heavens = []; this.fogCull = [];
    seen.castSpots.value = 0; seen.ownSpot.value = 0;
    const mats = new Set<Material>();
    for (const m of [...this.land, ...this.extras]) { this.scene.remove(m); m.geometry.dispose(); if (m.material !== this.water) mats.add(m.material as Material); }
    for (const mat of mats) mat.dispose();
    for (const t of this.groundTex) t.dispose();
    this.groundTex = [];
    this.outdoors = undefined; this.moving = []; this.land = []; this.extras = []; this.distant = []; this.country = null;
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
    const born = fresh && !still() ? this.paint.elapsed.value : -5;
    // Flecks all share seed 0, so tell them apart by where they land.
    const col = vary(rgb(c), fleck ? Math.round(at[0] * 100) * 7919 + Math.round(at[1] * 100) * 104729 + Math.round(at[2] * 100) : seedOf(seed));
    this.paint.add(tiles, at, n, seed, drips, fleck, col, this.tmp, born);
  }
  /** Light where something is, for drawing it. */
  light(x: number, y: number, z: number, out: Float32Array) { if (!this.world) return; lightAt(this.world, x, y, z, out); for (let i = 0; i < 3; i++) out[i] *= 0.5; }
  private sunshine = 1;
  render(dt: number, showHands: boolean, width: number, height: number, coasterTime = 0) {
    if (this.lost || !this.world || !width || !height) return;
    const q = this.quality, saver = saving();
    q.frame(dt, this.lighting, saver, devicePixelRatio || 1);
    if (this.ratio !== q.ratio) { this.ratio = q.ratio; this.w = 0; }
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    seen.glow.value = saver ? 0 : seen.glow.value + ((q.level === 'Low' ? 0 : 1) - seen.glow.value) * step;
    const high = q.level === 'High' && !this.night;
    seen.detail.value = high ? seen.detail.value + (1 - seen.detail.value) * step : 0;
    this.paint.elapsed.value += dt;
    this.paint.tidy();
    const calm = still();
    if (calm) this.ripples.count.value = 0;
    else {
      this.ripples.advance(dt);
      this.time.value = (this.time.value + dt) % 6400;
      if (!saver) seen.drift.value += dt;
    }
    for (const move of this.moving) move(seen.drift.value, coasterTime);
    this.wildlife.begin(); this.smoke.begin();
    if (!saver && !calm && this.vision === EYES) this.outdoors?.draw(this.world, this.wildlife, this.smoke.rig, this.cam.position, seen.drift.value, this.night);
    this.wildlife.end(); this.smoke.end();
    if (width !== this.w || height !== this.h) { this.w = width; this.h = height; this.gl.setPixelRatio(this.ratio); this.gl.setSize(width, height, false); this.cam.aspect = this.nearCam.aspect = width / height; this.nearCam.fov = width < height ? 74 : 62; this.nearCam.updateProjectionMatrix(); }
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) { this.lastFov = this.cam.fov; this.lastAspect = this.cam.aspect; this.cam.updateProjectionMatrix(); }
    // In bare-eyes night mode, fog blends everything past fog.far to the exact sky clear colour. Skip meshes beyond it once the sun shadow map is baked.
    if (this.night && this.vision === EYES && !this.sun.shadow.needsUpdate) {
      const far = (this.scene.fog as Fog).far + 2, pos = this.cam.position;
      for (const m of this.fogCull) m.visible = m.geometry.boundingBox!.distanceToPoint(pos) <= far;
    }
    seen.grain.value = calm ? 0 : Math.floor(performance.now() / 50) % 97;
    this.gl.info.reset(); this.gl.clear(true, true, false);
    this.things.end(); this.shades.end(); this.ghosts.end();
    for (const m of this.distant) { m.position.copy(this.cam.position); m.updateMatrix(); }
    this.paint.flush();
    this.gl.render(this.scene, this.cam);
    this.paint.sent();
    if (!showHands) return;
    const p = this.cam.position;
    this.sunshine += ((sunny(this.world, p.x, p.y, p.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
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
  stats() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, geometries: this.gl.info.memory.geometries, textures: this.gl.info.memory.textures, ratio: this.ratio, lighting: this.quality.level }; }
  dispose() {
    this.clearWorld();
    this.wall.geometry.dispose(); (this.wall.material as Material).dispose();
    this.wildlife.dispose(); this.smoke.dispose();
    this.things.dispose(); this.hands.dispose(); this.shades.dispose(); this.ghosts.dispose(); this.paint.dispose(); this.water.dispose();
    this.sun.dispose(); this.nearSun.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
}
