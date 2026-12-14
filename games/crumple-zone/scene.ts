// The arena on screen: floor, walls, stands and crowd, lights and sky, hay bales, the crown, and The Crumble's falling edge.
// Drawn with three.js in the game's own world, Z up, so nothing is converted. The floor's shape comes from ground.ts, as the
// physics has it. Fetched with three.js the first time the game opens, so only the game's 3D files may import this.
import type { Arena, Pt, Theme } from './arenas.ts';
import type { Bale } from './rules.ts';
import { height, solids, surface } from './ground.ts';
import * as X from './textures.ts';
import { Display } from '../../kit/three/display.ts';
import { Quality } from '../../kit/three/quality.ts';
import { saving } from '../../kit/canvas/battery.ts';
import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DodecahedronGeometry, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RingGeometry, Scene, Shape, ShaderMaterial,
  SphereGeometry, SpotLight, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3, type Material, type WebGLRenderer, type Texture,
} from 'three';

/** How big a hay bale is drawn. Keep to the physics' size. */
export const BALE_R = 0.75, BALE_H = 1.2;
/** The Crumble: how deep the pit is, and how far out the quarry's walls stand and how high. */
const PIT_Z = -32, QUARRY_R = 60, QUARRY_TOP = 16;

type Look = {
  sky: [top: string, horizon: string, bottom: string]; sun: [x: number, y: number, z: number]; sunColor: string; sunGlow: number; clouds: number;
  key: string; keyI: number; hemi: [sky: string, ground: string, i: number]; fog: [string, number, number]; exposure: number;
  /** Floodlights: how strong each spot is (0 is off), and their colour. */
  flood: number; floodColor: string; env: number; smoke: string;
};
const LOOKS: Record<Theme, Look> = {
  day: { sky: ['#3f86d6', '#cfe4f2', '#8a9a7c'], sun: [-0.45, -0.35, 0.82], sunColor: '#fff4dc', sunGlow: 1, clouds: 0.35, key: '#fff1dc', keyI: 3.2, hemi: ['#bcd7f0', '#6b5440', 1.1], fog: ['#c9dbe6', 90, 320], exposure: 1, flood: 0, floodColor: '#fff', env: 0.9, smoke: '#ffffff' },
  dusk: { sky: ['#283766', '#ff9a5a', '#3a2a28'], sun: [0.85, 0.35, 0.12], sunColor: '#ffb070', sunGlow: 1.4, clouds: 0.45, key: '#ffb47a', keyI: 1.8, hemi: ['#8090c4', '#3d2a22', 0.75], fog: ['#b77a62', 70, 260], exposure: 1.05, flood: 1400, floodColor: '#ffe2b8', env: 0.7, smoke: '#d7b8a4' },
  night: { sky: ['#03050c', '#1a2238', '#0a0a10'], sun: [0.25, -0.3, 0.92], sunColor: '#9fb4ff', sunGlow: 0.2, clouds: 0.15, key: '#e4ecff', keyI: 0.9, hemi: ['#2a3550', '#120e0b', 0.4], fog: ['#0c111c', 55, 200], exposure: 1.15, flood: 6000, floodColor: '#f4f6ff', env: 0.45, smoke: '#9aa0b0' },
  quarry: { sky: ['#7d858e', '#cdc8be', '#5d564e'], sun: [0.3, 0.45, 0.85], sunColor: '#eee8dc', sunGlow: 0.25, clouds: 0.9, key: '#ece6da', keyI: 1.6, hemi: ['#bfc4c8', '#5a5048', 1.35], fog: ['#a7a196', 80, 320], exposure: 1, flood: 0, floodColor: '#fff', env: 0.8, smoke: '#c8c2b8' },
};

type Tex = { dirt: ReturnType<typeof X.dirt>; mud: ReturnType<typeof X.mud>; grass: ReturnType<typeof X.grass>; rock: ReturnType<typeof X.rock>; concrete: ReturnType<typeof X.concrete>; planks: ReturnType<typeof X.planks>; straw: Texture };
let made: Tex | null = null;
/** Painting textures takes a moment, so it happens once, the first time an arena is built. */
const textures = (): Tex => made ??= { dirt: X.dirt(), mud: X.mud(), grass: X.grass(), rock: X.rock(), concrete: X.concrete(), planks: X.planks(), straw: X.straw() };

/** How ragged the crumbling rim is, at an angle: a little either side of the true edge, the same on every screen. */
export const rim = (a: number) => 0.22 * Math.sin(3 * a + 1) + 0.16 * Math.sin(7 * a + 2) + 0.1 * Math.sin(13 * a + 0.5) + 0.06 * Math.sin(29 * a + 4);
const RIM_GLSL = 'float rimAt(float a) { return .22 * sin(3. * a + 1.) + .16 * sin(7. * a + 2.) + .1 * sin(13. * a + .5) + .06 * sin(29. * a + 4.); }';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const tmp = new Object3D();

/** The floor's material: dirt, mud, puddles, oil and grass, mixed by a map of the arena, with each layer tiling in the world. */
function floorMaterial(t: Tex, mask: Texture, min: [number, number], size: [number, number], edge: { value: number }, tint = 1) {
  const m = new MeshStandardMaterial({ color: new Color(tint, tint, tint), roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {
      uMask: { value: mask }, uMin: { value: min }, uSize: { value: size }, uEdge: edge,
      uDirt: { value: t.dirt.map }, uMud: { value: t.mud.map }, uGrass: { value: t.grass.map }, uDirtN: { value: t.dirt.normal }, uMudN: { value: t.mud.normal }, uGrassN: { value: t.grass.normal },
    });
    s.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = `varying vec3 vWp; varying vec3 vWn; uniform sampler2D uMask, uDirt, uMud, uGrass, uDirtN, uMudN, uGrassN; uniform vec2 uMin, uSize; uniform float uEdge;\n${RIM_GLSL}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        if (uEdge > 0. && length(vWp.xy) > uEdge + rimAt(atan(vWp.y, vWp.x))) discard;
        vec4 mk = texture2D(uMask, (vWp.xy - uMin) / uSize);
        vec2 w = vWp.xy;
        // Two scales of each, so no tiling shows from the stands.
        vec3 cDirt = texture2D(uDirt, w / 5.).rgb * mix(.82, 1.12, texture2D(uDirt, w / 37.).r);
        vec3 cMud = texture2D(uMud, w / 4.).rgb * mix(.8, 1.1, texture2D(uMud, w / 29. + .3).g);
        vec3 cGrass = texture2D(uGrass, w / 3.).rgb * mix(.85, 1.1, texture2D(uGrass, w / 23.).g);
        float wet = smoothstep(.12, .75, mk.r), pud = mk.b, oil = mk.g, gr = mk.a;
        vec3 col = mix(cDirt, cMud * mix(1., .78, wet), wet);
        col = mix(col, cMud * .5 + vec3(.01, .012, .014), pud);
        float gRough = mix(.94, .58, wet);
        gRough = mix(gRough, .2, pud);
        col = mix(col, cGrass, gr); gRough = mix(gRough, .9, gr);
        vec3 vdir = normalize(vViewPosition);
        float sheen = 1. - abs(dot(vdir, normalize(vNormal)));
        vec3 rainbow = .5 + .5 * cos(6.283 * (sheen * 2.2 + texture2D(uMud, w / 2.).r * 1.5 + vec3(0., .33, .67)));
        col = mix(col, vec3(.018, .016, .014) + rainbow * .03 * smoothstep(.2, .9, sheen), oil); gRough = mix(gRough, .08, oil);
        diffuseColor.rgb *= col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 tn = mix(texture2D(uDirtN, w / 5.).xyz, texture2D(uMudN, w / 4.).xyz, wet);
          tn = mix(tn, texture2D(uGrassN, w / 3.).xyz, gr) * 2. - 1.;
          tn.xy *= (1. - pud * .85) * (1. - oil);
          vec3 N = normalize(vWn), T = normalize(cross(vec3(0., 1., 0.), N)), B = cross(N, T);
          normal = normalize((viewMatrix * vec4(normalize(T * tn.x + B * tn.y + N * tn.z), 0.)).xyz);
        }`);
  };
  return m;
}

/** Whether a point is inside a closed loop of points. */
function within(pts: readonly Pt[], x: number, y: number) {
  let r = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r;
  }
  return r;
}

/** The map the floor is mixed by: R mud, G oil, B puddles, A grass. Four pixels a metre. */
function floorMask(a: Arena, min: [number, number], size: [number, number]) {
  const per = 4, w = Math.ceil(size[0] * per), h = Math.ceil(size[1] * per), bytes = new Uint8Array(w * h * 4), n = X.fbm(256, 91, 4, 4), loops = a.walls.filter(l => l.loop);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = min[0] + (i + 0.5) / per, y = min[1] + (j + 0.5) / per, k = (j * w + i) * 4, wob = n(i % 256, j % 256);
    const { mud, oil } = surface(a, x, y);
    // Mud is patchier than the physics' smooth blend, so it reads as ground, and pools where it is deepest.
    const m = Math.min(1, mud * (0.75 + wob * 0.5));
    let grass = 0;
    if (a.crumble) grass = 0;
    else if (loops.length && !loops.some(l => within(l.points, x, y))) grass = 1;
    for (const p of a.posts) if (p.kind === 'island' && Math.hypot(x - p.x, y - p.y) < p.r - 0.6) grass = 1;
    if (a.bowl && Math.hypot(x, y) > a.bowl.r + 1.5) grass = 1;
    bytes[k] = m * 255; bytes[k + 1] = Math.min(1, oil * 1.15) * 255;
    bytes[k + 2] = Math.max(0, Math.min(1, (m - 0.84) * 3 + (wob - 0.5) * 1.2)) * 255;
    bytes[k + 3] = grass * 255;
  }
  return X.data(bytes, w, h);
}

/** A jersey barrier, 3 m long along x, its face toward ±y, standing on z = 0. */
function barrierGeometry() {
  const s = new Shape(), p: [number, number][] = [[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.17, 0.32], [0.08, 0.81], [-0.08, 0.81], [-0.17, 0.32], [-0.3, 0.08]];
  s.moveTo(...p[0]); for (const pt of p.slice(1)) s.lineTo(...pt); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  g.applyMatrix4(new Matrix4().set(0, 0, 1, -1.5, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  // Extrude's own uvs are in metres already; the texture repeats every 2.
  const uv = g.getAttribute('uv') as BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  g.computeVertexNormals();
  return g;
}
/** A grandstand's stepped side, extruded `len` along x, rising away from the arena along +y. */
function standGeometry(len: number, rows: number) {
  const s = new Shape(), top = (k: number) => 1.2 + k * 0.5, D = 0.9;
  s.moveTo(0, 0); s.lineTo(0, top(0));
  for (let k = 0; k < rows; k++) { s.lineTo((k + 1) * D, top(k)); if (k < rows - 1) s.lineTo((k + 1) * D, top(k + 1)); }
  s.lineTo(rows * D, 0); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.applyMatrix4(new Matrix4().set(0, 0, 1, -len / 2, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  return g;
}

/** A roof for a grandstand, sloping up to the back. */
const STAND_ROWS = 6, ROW_D = 0.9, rowTop = (k: number) => 1.2 + k * 0.5;

export class World {
  readonly renderer: WebGLRenderer;
  private display: Display;
  private quality = new Quality();
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 16 / 9, 0.1, 700);
  private arena: Arena | null = null;
  private built = new Group();
  private trash: { dispose(): void }[] = [];
  private key = new DirectionalLight();
  private hemi = new HemisphereLight();
  private time = { value: 0 };
  private cheering = { value: 0 };
  private cheerTo = 0;
  private bales: InstancedMesh | null = null;
  private crown: Group;
  private crownRing: Mesh;
  private edge = { value: 0 };
  private cliff: { geo: BufferGeometry; at: number } | null = null;
  private chunks: { mesh: InstancedMesh; p: Float32Array; v: Float32Array; s: Float32Array; n: number; next: number } | null = null;
  private wheel: Group | null = null;
  private pmrem: PMREMGenerator;
  private envTarget: { dispose(): void } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const r = this.renderer = (this.display = new Display({ canvas, antialias: true })).gl;
    r.outputColorSpace = SRGBColorSpace; r.toneMapping = ACESFilmicToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
    this.camera.up.set(0, 0, 1);
    this.pmrem = new PMREMGenerator(r);
    const k = this.key;
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0005; k.shadow.normalBias = 0.04; k.shadow.radius = 2.5;
    this.scene.add(k, k.target, this.hemi);
    this.scene.add(this.built);
    // The crown, waiting on the ground for someone to take it.
    const gold = new MeshStandardMaterial({ color: '#ffc83a', metalness: 1, roughness: 0.22, emissive: '#5a3a00', emissiveIntensity: 0.6 });
    const crown = this.crown = new Group(), band = new Mesh(new CylinderGeometry(0.42, 0.36, 0.32, 24, 1, true), gold);
    band.rotation.x = Math.PI / 2; band.material.side = DoubleSide; crown.add(band);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, spike = new Mesh(new ConeGeometry(0.09, 0.32, 8), gold), gem = new Mesh(new SphereGeometry(0.06, 10, 8), new MeshStandardMaterial({ color: ['#e23a3a', '#3a8ae2', '#2ec46a'][i % 3], roughness: 0.1, emissive: ['#601010', '#102860', '#0e4a26'][i % 3] }));
      spike.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.3); spike.rotation.x = Math.PI / 2; gem.position.set(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.02);
      crown.add(spike, gem);
    }
    crown.scale.setScalar(1.6);
    this.crownRing = new Mesh(new RingGeometry(1.2, 1.9, 48), new MeshBasicMaterial({ color: '#ffc83a', transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false }));
    crown.visible = this.crownRing.visible = false;
    this.scene.add(crown, this.crownRing);
  }

  /** Anything that can be thrown away with the arena. */
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t; }
  private add(o: Object3D, shadow: 'cast' | 'receive' | 'both' | 'none' = 'both') {
    o.traverse(c => { if ((c as Mesh).isMesh) { c.castShadow = shadow === 'cast' || shadow === 'both'; c.receiveShadow = shadow === 'receive' || shadow === 'both'; } });
    this.built.add(o);
    return o;
  }

  setArena(a: Arena) {
    this.clearArena();
    this.arena = a;
    const t = textures(), look = LOOKS[a.theme];
    this.edge.value = a.crumble ? a.crumble.from : 0;
    this.lights(a, look);
    this.sky(look);
    this.floor(a, t);
    if (a.crumble) this.quarry(a, t);
    this.walls(a, t);
    this.posts(a, t);
    this.ramps(a, t);
    this.stands(a, look);
    this.surroundings(a, look);
    const bale = this.keep(new CylinderGeometry(BALE_R, BALE_R, BALE_H, 22, 1)); bale.rotateX(Math.PI / 2);
    const strawMat = this.keep(new MeshStandardMaterial({ map: t.straw, roughness: 0.95, color: '#e8d6a0' }));
    this.bales = new InstancedMesh(bale, strawMat, Math.max(1, a.bales.length + 8));
    this.bales.instanceMatrix.setUsage(DynamicDrawUsage); this.bales.count = 0; this.bales.frustumCulled = false;
    this.add(this.bales);
    this.scene.userData.smokeLight = new Color(look.smoke);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private clearArena() {
    for (const c of [...this.built.children]) this.built.remove(c);
    for (const t of this.trash) t.dispose();
    this.trash = []; this.bales = null; this.cliff = null; this.chunks = null; this.wheel = null;
    for (const s of this.scene.children.filter(c => c.userData.arena)) this.scene.remove(s);
  }

  private lights(a: Arena, look: Look) {
    const k = this.key, d = V(...look.sun).normalize(), span = Math.max(a.w, a.h) / 2 + 12;
    k.color.set(look.key); k.intensity = look.keyI;
    k.position.copy(d).multiplyScalar(120); k.target.position.set(0, 0, 0);
    Object.assign(k.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 20, far: 260 });
    k.shadow.camera.updateProjectionMatrix();
    this.hemi.color.set(look.hemi[0]); this.hemi.groundColor.set(look.hemi[1]); this.hemi.intensity = look.hemi[2];
    this.hemi.up.set(0, 0, 1); this.hemi.position.set(0, 0, 1);
    this.scene.fog = new Fog(look.fog[0], look.fog[1], look.fog[2]);
    this.scene.background = new Color(look.fog[0]);
    this.renderer.toneMappingExposure = look.exposure;
  }

  /** The sky dome, and the same sky as the light that shiny things reflect. */
  private sky(look: Look) {
    const mat = this.keep(new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new Color(look.sky[0]) }, hor: { value: new Color(look.sky[1]) }, bot: { value: new Color(look.sky[2]) }, sun: { value: V(...look.sun).normalize() }, sunC: { value: new Color(look.sunColor) }, glow: { value: look.sunGlow }, cloud: { value: look.clouds } },
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, bot, sun, sunC; uniform float glow, cloud;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p *= 2.03; a *= .5; } return s; }
        void main() {
          vec3 v = normalize(d); float e = v.z;
          vec3 c = e > 0. ? mix(hor, top, pow(e, .55)) : mix(hor, bot, pow(-e, .4));
          float s = max(dot(v, sun), 0.);
          c += sunC * (pow(s, 900.) * 6. + pow(s, 24.) * .35 + pow(s, 4.) * .12) * glow;
          if (e > 0.) {
            vec2 p = v.xy / (e + .15) * 1.6;
            float cl = smoothstep(.45 - cloud * .25, .85, fb(p)) * smoothstep(0., .25, e);
            vec3 cc = mix(hor * 1.05, vec3(1.), .35) * (.75 + .4 * pow(s, 3.) * glow);
            c = mix(c, cc, cl * (.4 + cloud * .5));
          }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    const dome = new Mesh(this.keep(new SphereGeometry(600, 48, 24)), mat);
    dome.renderOrder = -1; dome.frustumCulled = false;
    this.built.add(dome);
    // Reflections: the same sky, plus a few bright panels standing in for floodlights and sun.
    const env = new Scene(), sky = new Mesh(new SphereGeometry(50, 32, 16), mat.clone());
    (sky.material as ShaderMaterial).uniforms.glow.value = look.sunGlow * 0.3;
    env.add(sky);
    if (look.flood) for (let i = 0; i < 4; i++) { const p = new Mesh(new PlaneGeometry(8, 3), new MeshBasicMaterial({ color: new Color(look.floodColor).multiplyScalar(4), side: DoubleSide })); const ang = i * Math.PI / 2 + Math.PI / 4; p.position.set(Math.cos(ang) * 30, Math.sin(ang) * 30, 20); p.lookAt(0, 0, 0); env.add(p); }
    this.envTarget?.dispose();
    const target = this.pmrem.fromScene(env, 0.02);
    this.envTarget = target;
    this.scene.environment = target.texture; this.scene.environmentIntensity = look.env;
    env.traverse(o => { if ((o as Mesh).isMesh) { (o as Mesh).geometry.dispose(); ((o as Mesh).material as Material).dispose(); } });
  }

  private floor(a: Arena, t: Tex) {
    if (a.crumble) {
      // The plateau: a disc, cut off where the edge has got to.
      const R = a.crumble.from + 1, g = this.keep(new RingGeometry(0, R, 160, 48));
      const mask = this.keep(floorMask(a, [-R, -R], [2 * R, 2 * R]));
      const m = this.add(new Mesh(g, this.keep(floorMaterial(t, mask, [-R, -R], [2 * R, 2 * R], this.edge))), 'receive') as Mesh;
      m.receiveShadow = true;
      return;
    }
    const ex = a.w / 2 + 34, ey = a.h / 2 + 34, step = 0.75, nx = Math.ceil(2 * ex / step), ny = Math.ceil(2 * ey / step);
    const g = this.keep(new PlaneGeometry(2 * ex, 2 * ey, nx, ny)), pos = g.getAttribute('position') as BufferAttribute;
    // The floor follows the bowl; ramps are their own meshes standing on it.
    const flat = { ...a, ramps: [] };
    for (let i = 0; i < pos.count; i++) pos.setZ(i, height(flat, pos.getX(i), pos.getY(i), 0));
    g.computeVertexNormals();
    const mask = this.keep(floorMask(a, [-ex, -ey], [2 * ex, 2 * ey]));
    this.add(new Mesh(g, this.keep(floorMaterial(t, mask, [-ex, -ey], [2 * ex, 2 * ey], { value: 0 }))), 'receive');
  }

  /** The Crumble's pit: its floor far below, the quarry's walls round it, the land at the top, and the plateau's cliff. */
  private quarry(a: Arena, t: Tex) {
    const rockMat = this.keep(new MeshStandardMaterial({ map: t.rock.map, normalMap: t.rock.normal, roughness: 0.92, color: '#b8ada0' }));
    rockMat.map!.repeat.set(1, 1);
    const pitMat = this.keep(new MeshStandardMaterial({ map: t.rock.map, normalMap: t.rock.normal, roughness: 1, color: '#2e2a26' }));
    const pit = new Mesh(this.keep(new PlaneGeometry(QUARRY_R * 2.4, QUARRY_R * 2.4, 32, 32)), pitMat);
    const pp = pit.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, PIT_Z + Math.sin(pp.getX(i) * 0.21) * Math.cos(pp.getY(i) * 0.17) * 1.5);
    pit.geometry.computeVertexNormals();
    this.add(pit, 'receive');
    // The quarry wall: a rough cylinder facing in, terraced like a worked quarry.
    const A = 120, Z = 26, wall = new BufferGeometry(), wp: number[] = [], wu: number[] = [], wc: number[] = [], idx: number[] = [], n = X.fbm(128, 7, 4, 4);
    for (let j = 0; j <= Z; j++) for (let i = 0; i <= A; i++) {
      // Leaning back as it rises, rough, and darker the deeper it goes, where little light gets down.
      const ang = i / A * Math.PI * 2, f = j / Z, z = PIT_Z + f * (QUARRY_TOP - PIT_Z), wob = n((i * 4) % 128, (j * 5) % 128) - 0.5;
      const r = QUARRY_R + f * 10 + wob * 5 + Math.sin(ang * 5 + f * 3) * 1.5;
      const lit = 0.28 + 0.72 * Math.pow(f, 0.8);
      wp.push(Math.cos(ang) * r, Math.sin(ang) * r, z); wu.push(i / A * 18, f * 6); wc.push(lit, lit, lit);
    }
    for (let j = 0; j < Z; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i; idx.push(p, p + A + 1, p + 1, p + 1, p + A + 1, p + A + 2); }
    wall.setAttribute('position', new BufferAttribute(new Float32Array(wp), 3)); wall.setAttribute('uv', new BufferAttribute(new Float32Array(wu), 2)); wall.setAttribute('color', new BufferAttribute(new Float32Array(wc), 3)); wall.setIndex(idx); wall.computeVertexNormals();
    this.keep(wall);
    const wm = rockMat.clone(); wm.side = DoubleSide; wm.vertexColors = true; this.keep(wm);
    this.add(new Mesh(wall, wm), 'receive');
    const topRing = new Mesh(this.keep(new RingGeometry(QUARRY_R + 10 - 2.5, 260, 64, 4)), this.keep(new MeshStandardMaterial({ map: t.grass.map, color: '#a2a07a', roughness: 1 })));
    t.grass.map.repeat.set(1, 1);
    topRing.position.z = QUARRY_TOP;
    this.add(topRing, 'receive');
    // The plateau's own cliff, redrawn as its edge comes in.
    const C = 180, R = 9, cliff = new BufferGeometry(), cp = new Float32Array((C + 1) * (R + 1) * 3), cu = new Float32Array((C + 1) * (R + 1) * 2), ci: number[] = [];
    for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) { const k = j * (C + 1) + i; cu[k * 2] = i / C * 40; cu[k * 2 + 1] = j / R * 6; }
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const p = j * (C + 1) + i; ci.push(p, p + 1, p + C + 1, p + 1, p + C + 2, p + C + 1); }
    const cc = new Float32Array((C + 1) * (R + 1) * 3);
    for (let j = 0; j <= R; j++) { const lit = 1 - 0.7 * Math.pow(j / R, 0.7); for (let i = 0; i <= C; i++) cc.set([lit, lit * 0.97, lit * 0.94], (j * (C + 1) + i) * 3); }
    cliff.setAttribute('position', new BufferAttribute(cp, 3).setUsage(DynamicDrawUsage)); cliff.setAttribute('uv', new BufferAttribute(cu, 2)); cliff.setAttribute('color', new BufferAttribute(cc, 3)); cliff.setIndex(ci);
    this.keep(cliff);
    const cm = this.keep(new MeshStandardMaterial({ map: t.rock.map, normalMap: t.rock.normal, roughness: 0.95, color: '#b09f8a', vertexColors: true, side: DoubleSide }));
    this.add(new Mesh(cliff, cm), 'both').frustumCulled = false;
    this.cliff = { geo: cliff, at: -1 };
    this.shapeCliff(a.crumble!.from);
    // Bits of rim that break off and fall.
    const N = 260, rocks = new InstancedMesh(this.keep(new DodecahedronGeometry(1, 0)), this.keep(new MeshStandardMaterial({ map: t.rock.map, roughness: 0.95, color: '#a08c76', flatShading: true })), N);
    rocks.instanceMatrix.setUsage(DynamicDrawUsage); rocks.count = 0; rocks.frustumCulled = false;
    this.add(rocks, 'cast');
    this.chunks = { mesh: rocks, p: new Float32Array(N * 3), v: new Float32Array(N * 4), s: new Float32Array(N * 2), n: 0, next: 0 };
  }
  private shapeCliff(edge: number) {
    const c = this.cliff!, pos = c.geo.getAttribute('position') as BufferAttribute, C = 180, R = 9;
    for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
      const ang = i / C * Math.PI * 2, f = j / R, jag = Math.sin(ang * 23 + j * 1.7) * 0.25 + Math.sin(ang * 61 + j * 3.1) * 0.15;
      // Straight down at first, then slumping outward toward the bottom.
      const r = edge + rim(ang) + (j ? jag : 0) + f * f * 7, z = -f * (0 - PIT_Z) - (j ? 0 : 0.02);
      pos.setXYZ(j * (C + 1) + i, Math.cos(ang) * r, Math.sin(ang) * r, z);
    }
    pos.needsUpdate = true; c.geo.computeVertexNormals(); c.geo.computeBoundingSphere();
    c.at = edge;
  }

  private walls(a: Arena, t: Tex) {
    const { segs } = solids(a);
    // Fences are drawn as barriers too: no arena has one yet.
    const conc = segs.filter(s => s.kind !== 'tyres'), tyres = segs.filter(s => s.kind === 'tyres');
    const islands = a.posts.filter(p => p.kind === 'island');
    // Concrete: barriers along each piece of wall, standing just behind it, and round islands' kerbs.
    type Piece = { x: number; y: number; yaw: number; len: number };
    const pieces: Piece[] = [];
    const lay = (ax: number, ay: number, bx: number, by: number, ox: number, oy: number) => {
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 3)), yaw = Math.atan2(by - ay, bx - ax);
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; pieces.push({ x: ax + (bx - ax) * f + ox, y: ay + (by - ay) * f + oy, yaw, len: L / n - 0.05 }); }
    };
    for (const s of conc) lay(s.ax, s.ay, s.bx, s.by, -s.nx * 0.3, -s.ny * 0.3);
    for (const p of islands) { const n = Math.round(p.r * 2 * Math.PI / 3); for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, r = p.r - 0.3; lay(p.x + Math.cos(a0) * r, p.y + Math.sin(a0) * r, p.x + Math.cos(a1) * r, p.y + Math.sin(a1) * r, 0, 0); } }
    if (pieces.length) {
      const mat = this.keep(new MeshStandardMaterial({ map: t.concrete.map, normalMap: t.concrete.normal, roughness: 0.85 }));
      const m = new InstancedMesh(this.keep(barrierGeometry()), mat, pieces.length), c = new Color();
      const paints = a.theme === 'night' ? ['#e9e6de', '#d23a2a'] : a.theme === 'day' ? ['#f0ede4', '#2f6fd0', '#f0ede4', '#e0b020'] : ['#d8d4ca', '#c88a2a'];
      pieces.forEach((p, i) => {
        tmp.position.set(p.x, p.y, height({ ...a, ramps: [] }, p.x, p.y, 0)); tmp.rotation.set(0, 0, p.yaw); tmp.scale.set(p.len / 3, 1, 1); tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, c.set(paints[i % paints.length]).multiplyScalar(0.85 + ((i * 37) % 10) / 60));
      });
      this.add(m);
    }
    // Tyres: stacks three high, two deep, bolted together.
    const stacks: { x: number; y: number; n: number; paint: number }[] = [];
    for (const s of tyres) {
      const n = Math.max(1, Math.round(s.len / 0.66));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, x = s.ax + (s.bx - s.ax) * f, y = s.ay + (s.by - s.ay) * f;
        stacks.push({ x: x - s.nx * 0.34, y: y - s.ny * 0.34, n: 3, paint: (stacks.length % 9 === 0 ? 1 : 0) });
        stacks.push({ x: x - s.nx * 0.98, y: y - s.ny * 0.98, n: 2, paint: 0 });
      }
    }
    this.tyreStacks(a, stacks);
  }
  private tyreStacks(a: Arena, stacks: { x: number; y: number; n: number; paint: number }[]) {
    const total = stacks.reduce((s, k) => s + k.n, 0);
    if (!total) return;
    const geo = this.keep(new TorusGeometry(0.31, 0.15, 7, 14)), mat = this.keep(new MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, metalness: 0 }));
    const m = new InstancedMesh(geo, mat, total), c = new Color(), paints = ['#f2f0ea', '#f2c230', '#e2402b', '#3fa7e0'];
    let i = 0;
    const flat = { ...a, ramps: [] };
    for (const s of stacks) for (let k = 0; k < s.n; k++) {
      const wob = Math.sin(i * 12.9898) * 0.05;
      tmp.position.set(s.x + wob, s.y - wob, height(flat, s.x, s.y, 0) + 0.15 + k * 0.29); tmp.rotation.set(wob * 0.6, -wob * 0.5, i); tmp.scale.setScalar(1); tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      m.setColorAt(i, s.paint && k === s.n - 1 ? c.set(paints[(i >> 3) % paints.length]) : c.setRGB(0.035, 0.035, 0.038));
      i++;
    }
    this.add(m);
  }

  private posts(a: Arena, t: Tex) {
    const stacks: { x: number; y: number; n: number; paint: number }[] = [];
    for (const p of a.posts) {
      if (p.kind === 'tyres') {
        stacks.push({ x: p.x, y: p.y, n: 4, paint: 1 });
        const ring = Math.max(0, Math.floor((p.r - 0.32) * 2 * Math.PI / 0.64));
        for (let i = 0; i < ring; i++) { const ang = i / ring * Math.PI * 2; stacks.push({ x: p.x + Math.cos(ang) * (p.r - 0.32), y: p.y + Math.sin(ang) * (p.r - 0.32), n: 3, paint: i % 2 }); }
      } else if (p.kind === 'pole') {
        const pole = new Mesh(this.keep(new CylinderGeometry(p.r * 0.6, p.r, 6, 12)), this.keep(new MeshStandardMaterial({ color: '#8a8f96', metalness: 0.8, roughness: 0.4 })));
        pole.rotation.x = Math.PI / 2; pole.position.set(p.x, p.y, 3);
        this.add(pole);
      } else {
        // An island: grass, a mound, a sign and a light. Its kerb is the ring of barriers laid with the walls.
        const mound = new Mesh(this.keep(new SphereGeometry(p.r - 0.7, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2)), this.keep(new MeshStandardMaterial({ map: t.grass.map, color: '#8fa878', roughness: 0.95 })));
        mound.rotation.x = Math.PI / 2; mound.scale.set(1, 0.12, 1); mound.position.set(p.x, p.y, 0);
        this.add(mound, 'receive');
        const board = new Mesh(this.keep(new PlaneGeometry(7, 1.6)), this.keep(new MeshStandardMaterial({ map: this.keep(X.sign('CRUMPLE ZONE', '#1b1b1f', '#f2c230')), roughness: 0.6, side: DoubleSide })));
        board.rotation.set(Math.PI / 2, 0, p.x > 0 ? 0.3 : -0.3); board.position.set(p.x, p.y, 1.9);
        this.add(board);
        const legs = new Mesh(this.keep(new BoxGeometry(6.4, 0.14, 1.1)), this.keep(new MeshStandardMaterial({ color: '#30302e', roughness: 0.7 })));
        legs.position.set(p.x, p.y, 0.55); legs.rotation.z = board.rotation.z; legs.scale.set(1, 1, 1);
        this.add(legs);
      }
    }
    this.tyreStacks(a, stacks);
  }

  private ramps(a: Arena, t: Tex) {
    for (const r of a.ramps) {
      // Top, two sides and the drop at the high end, in the ramp's own frame: u along, v across.
      const L = r.len, W = r.wide / 2, H = r.high, g = new BufferGeometry();
      const p = [
        // top
        -L / 2, -W, 0, L / 2, -W, H, L / 2, W, H, -L / 2, -W, 0, L / 2, W, H, -L / 2, W, 0,
        // right side
        -L / 2, -W, 0, L / 2, -W, 0, L / 2, -W, H,
        // left side
        -L / 2, W, 0, L / 2, W, H, L / 2, W, 0,
        // back
        L / 2, -W, 0, L / 2, W, 0, L / 2, W, H, L / 2, -W, 0, L / 2, W, H, L / 2, -W, H,
      ];
      const uv = [0, 0, L / 2, 0, L / 2, W, 0, 0, L / 2, W, 0, W, 0, 0, L / 2, 0, L / 2, H, 0, 0, L / 2, H, L / 2, 0, 0, 0, W, 0, W, H, 0, 0, W, H, 0, H].map(v => v / 1.2);
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      g.computeVertexNormals();
      const top = this.keep(new MeshStandardMaterial({ map: t.planks.map, normalMap: t.planks.normal, roughness: 0.85 }));
      const steel = this.keep(new MeshStandardMaterial({ color: '#5d6168', metalness: 0.7, roughness: 0.55 }));
      g.addGroup(0, 6, 0); g.addGroup(6, 12, 1);
      const m = new Mesh(this.keep(g), [top, steel]);
      m.position.set(r.x, r.y, 0.01); m.rotation.z = r.a;
      this.add(m);
      // Hazard stripes on the lip.
      const stripe = document.createElement('canvas'); stripe.width = 128; stripe.height = 16;
      const sg = stripe.getContext('2d')!; sg.fillStyle = '#f2c230'; sg.fillRect(0, 0, 128, 16); sg.fillStyle = '#1b1b1f';
      for (let x = -16; x < 140; x += 16) { sg.beginPath(); sg.moveTo(x, 16); sg.lineTo(x + 8, 16); sg.lineTo(x + 16, 0); sg.lineTo(x + 8, 0); sg.fill(); }
      const st = this.keep(new CanvasTexture(stripe)); st.colorSpace = SRGBColorSpace;
      const lip = new Mesh(this.keep(new BoxGeometry(0.12, r.wide, 0.14)), this.keep(new MeshStandardMaterial({ map: st, roughness: 0.6 })));
      lip.position.set(L / 2 - 0.06, 0, H + 0.02); m.add(lip);
    }
  }

  /** Grandstands with a crowd in them, a banner along each, and floodlight towers. */
  private stands(a: Arena, look: Look) {
    type Stand = { x: number; y: number; z: number; yaw: number; len: number };
    const list: Stand[] = [];
    const put = (x: number, y: number, len: number, z = 0) => { const out = Math.atan2(y, x); list.push({ x, y, z, yaw: out - Math.PI / 2, len }); };
    const towers: [number, number, number][] = [];
    if (a.crumble) {
      for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + 0.5, r = QUARRY_R + 14; put(Math.cos(ang) * r, Math.sin(ang) * r, 22, QUARRY_TOP); }
    } else if (a.w === a.h) {
      const R = a.w / 2 + 3;
      for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2; put(Math.cos(ang) * R, Math.sin(ang) * R, 26); }
      for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + Math.PI / 4; towers.push([Math.cos(ang) * (R + 2), Math.sin(ang) * (R + 2), 0]); }
    } else {
      const sy = a.h / 2 + 1.5, sx = a.w / 2 + 1.5, half = a.w / 2 - 5;
      for (const s of [-1, 1]) { put(-a.w / 4, s * sy, half - 1); put(a.w / 4, s * sy, half - 1); put(s * sx, 0, a.h - 14); }
      for (const sx2 of [-1, 1]) for (const sy2 of [-1, 1]) towers.push([sx2 * (sx + 1), sy2 * (sy + 1), 0]);
    }
    // Put a stand in the arena's own frame of reference: along x, rising away along +y.
    const standMat = this.keep(new MeshStandardMaterial({ color: '#8a8580', roughness: 0.8, metalness: 0.1 }));
    const roofMat = this.keep(new MeshStandardMaterial({ color: a.theme === 'day' ? '#c84a3a' : '#5d636b', roughness: 0.55, metalness: 0.4, side: DoubleSide }));
    const postMat = this.keep(new MeshStandardMaterial({ color: '#4a4d52', roughness: 0.5, metalness: 0.7 }));
    const words = ['CRUMPLE ZONE', 'MUD & METAL', 'DERBY NIGHT', 'LAST ONE RUNNING', 'SMASH IT', 'COUNTY DERBY'];
    const people: Matrix4[] = [];
    const flat = { ...a, ramps: [] };
    list.forEach((s, si) => {
      const g = new Group();
      g.position.set(s.x, s.y, s.z || height(flat, s.x, s.y, 0)); g.rotation.z = s.yaw;
      g.add(new Mesh(this.keep(standGeometry(s.len, STAND_ROWS)), standMat));
      const back = STAND_ROWS * ROW_D, roofZ = rowTop(STAND_ROWS - 1) + 3;
      const roof = new Mesh(this.keep(new BoxGeometry(s.len + 1, back + 1.6, 0.12)), roofMat);
      roof.position.set(0, back / 2 - 0.4, roofZ); roof.rotation.x = -0.1; g.add(roof);
      for (const px of [-s.len / 2, 0, s.len / 2]) for (const py of [0.2, back - 0.2]) {
        const zb = py < 1 ? rowTop(0) : 0, post = new Mesh(this.keep(new CylinderGeometry(0.09, 0.09, roofZ - zb, 8)), postMat);
        post.rotation.x = Math.PI / 2; post.position.set(px, py, (roofZ + zb) / 2); g.add(post);
      }
      const banner = new Mesh(this.keep(new PlaneGeometry(s.len * 0.92, 0.95)), this.keep(new MeshStandardMaterial({ map: this.keep(X.sign(words[si % words.length], ['#d23a2a', '#1b1b1f', '#f2c230', '#2f6fd0'][si % 4], si % 4 === 2 ? '#1b1b1f' : '#f6f2e8')), roughness: 0.7 })));
      banner.rotation.x = Math.PI / 2; banner.position.set(0, -0.02, 0.6); g.add(banner);
      if (a.theme === 'day') g.add(this.bunting(s.len, back));
      this.add(g);
      g.updateMatrixWorld(true);
      for (let k = 0; k < STAND_ROWS; k++) for (let x = -s.len / 2 + 0.4; x < s.len / 2 - 0.3; x += 0.62) {
        const h = Math.sin(x * 91.7 + k * 37.1 + si * 11.3) * 0.5 + 0.5;
        if (h < 0.22) continue;
        tmp.position.set(x + (h - 0.5) * 0.2, k * ROW_D + 0.45, rowTop(k)); tmp.rotation.set(0, 0, (h - 0.5) * 0.5); tmp.scale.setScalar(0.92 + h * 0.16); tmp.updateMatrix();
        people.push(new Matrix4().multiplyMatrices(g.matrixWorld, tmp.matrix));
      }
    });
    this.crowd(people);
    for (const [x, y] of towers) this.tower(a, look, x, y);
  }
  /** Flags on a line along a stand's roof. */
  private bunting(len: number, back: number) {
    const n = Math.floor(len / 0.55), p = new Float32Array(n * 9), c = new Float32Array(n * 9), cols = ['#e2402b', '#f2c230', '#3fa7e0', '#f6f2e8', '#2f9e5a'].map(s => new Color(s));
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * 0.55, sag = Math.cos(((i % 8) / 8 - 0.5) * Math.PI) * 0.25, z = rowTop(STAND_ROWS - 1) + 2.7 - 0.25, y = -0.75;
      p.set([x - 0.22, y, z - sag, x + 0.22, y, z - sag, x, y, z - sag - 0.42], i * 9);
      const col = cols[i % cols.length]; for (let k = 0; k < 3; k++) c.set([col.r, col.g, col.b], i * 9 + k * 3);
    }
    void back;
    const g = this.keep(new BufferGeometry()); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals();
    const mat = this.keep(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
    const time = this.time;
    mat.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = step(.5, float(gl_VertexID % 3) - 1.);\ntransformed.y += hang * sin(uTime * 5. + position.x * 1.7) * .14;'); };
    return new Mesh(g, mat);
  }
  /** Everyone watching: a body and a head each, bobbing, and jumping when something big happens. */
  private crowd(at: Matrix4[]) {
    if (!at.length) return;
    const uniforms = { uTime: this.time, uCheer: this.cheering };
    const bob = (head: boolean) => (s: { uniforms: Record<string, unknown>; vertexShader: string }) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = 'uniform float uTime, uCheer;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float id = float(gl_InstanceID), ph = fract(sin(id * 12.9898) * 43758.5453), keen = step(.35, ph);
        float jump = abs(sin(uTime * (5. + ph * 4.) + ph * 6.283)) * uCheer * keen * .45;
        transformed.z += abs(sin(uTime * (1.3 + ph * 2.) + ph * 20.)) * .03 + jump;
        ${head ? 'transformed.x += sin(uTime * 2. + ph * 9.) * .03;' : ''}`);
    };
    const bodyGeo = this.keep(new CylinderGeometry(0.2, 0.15, 0.72, 7)); bodyGeo.rotateX(Math.PI / 2); bodyGeo.scale(1, 0.7, 1); bodyGeo.translate(0, 0, 0.36);
    const headGeo = this.keep(new SphereGeometry(0.13, 10, 8)); headGeo.translate(0, 0, 0.86);
    const bodyMat = this.keep(new MeshLambertMaterial()), headMat = this.keep(new MeshLambertMaterial());
    bodyMat.onBeforeCompile = bob(false); headMat.onBeforeCompile = bob(true);
    const bodies = new InstancedMesh(bodyGeo, bodyMat, at.length), heads = new InstancedMesh(headGeo, headMat, at.length), c = new Color();
    const shirts = ['#c0392b', '#2c3e50', '#e2b04a', '#3b6ea5', '#f4f1ea', '#5a7d3a', '#7d3c98', '#d35400', '#1b1b1f', '#95a5a6'], skins = ['#f1c7a5', '#d9a27a', '#a8714c', '#6e4a32', '#e8b896'];
    at.forEach((m, i) => { bodies.setMatrixAt(i, m); heads.setMatrixAt(i, m); bodies.setColorAt(i, c.set(shirts[(i * 7 + (i >> 3)) % shirts.length])); heads.setColorAt(i, c.set(skins[(i * 13) % skins.length])); });
    this.add(bodies, 'cast'); this.add(heads, 'none');
  }
  /** A floodlight tower: a mast, a bank of lamps, and when lit, their glare and a pool of light on the floor. */
  private tower(a: Arena, look: Look, x: number, y: number) {
    const H = 17, g = new Group(), metal = this.keep(new MeshStandardMaterial({ color: '#6c7178', metalness: 0.8, roughness: 0.45 }));
    const mast = new Mesh(this.keep(new CylinderGeometry(0.18, 0.32, H, 10)), metal); mast.rotation.x = Math.PI / 2; mast.position.z = H / 2; g.add(mast);
    const head = new Group(); head.position.z = H; g.add(head);
    head.rotation.set(0, 0.35, Math.atan2(-y, -x), 'ZYX');
    const frame = new Mesh(this.keep(new BoxGeometry(0.3, 3.4, 1.8)), metal); head.add(frame);
    const lit = look.flood > 0, lampMat = this.keep(new MeshStandardMaterial({ color: '#222', emissive: lit ? look.floodColor : '#000', emissiveIntensity: lit ? 6 : 0, roughness: 0.3 }));
    const lamp = this.keep(new CylinderGeometry(0.3, 0.3, 0.2, 14));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const l = new Mesh(lamp, lampMat); l.rotation.z = Math.PI / 2; l.position.set(0.2, -1.2 + i * 0.8, -0.45 + j * 0.9); head.add(l); }
    if (lit) {
      const glare = new Sprite(this.keep(new SpriteMaterial({ map: this.glowTex(), color: look.floodColor, blending: AdditiveBlending, depthWrite: false, fog: false, opacity: look.flood > 2000 ? 0.9 : 0.6 })));
      glare.scale.set(9, 9, 1); glare.position.set(0.6, 0, 0); head.add(glare);
      const spot = new SpotLight(look.floodColor, look.flood, 0, 0.62, 0.65, 2);
      spot.position.set(x, y, H); spot.target.position.set(x * 0.15, y * 0.15, 0);
      spot.userData.arena = true; spot.target.userData.arena = true;
      this.scene.add(spot, spot.target);
    }
    g.position.set(x, y, height({ ...a, ramps: [] }, x, y, 0));
    this.add(g, 'cast');
  }
  private glow: Texture | null = null;
  private glowTex() {
    if (this.glow) return this.glow;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.12, 'rgba(255,255,255,0.65)'); r.addColorStop(0.4, 'rgba(255,255,255,0.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    return this.glow = t;
  }

  /** Trees round about, and a ferris wheel at the fair. */
  private surroundings(a: Arena, look: Look) {
    const flat = { ...a, ramps: [] };
    if (!a.crumble) {
      const n = 170, trunk = new InstancedMesh(this.keep(new CylinderGeometry(0.15, 0.25, 2.4, 6)), this.keep(new MeshStandardMaterial({ color: '#4a3626', roughness: 1 })), n);
      const crown = new InstancedMesh(this.keep(new ConeGeometry(2.2, 6.5, 8)), this.keep(new MeshStandardMaterial({ color: a.theme === 'dusk' ? '#3a4a2c' : '#3e5c32', roughness: 1 })), n);
      const c = new Color();
      const ex = a.w / 2 + 22, ey = a.h / 2 + 22;
      for (let i = 0; i < n; i++) {
        const ang = i / n * Math.PI * 2 + Math.sin(i * 7.7) * 0.03, j = Math.sin(i * 43.1) * 0.5 + 0.5, r = 1 + j * 0.5;
        const x = Math.cos(ang) * ex * r * 1.05, y = Math.sin(ang) * ey * r * 1.05 + (a.w !== a.h ? Math.sign(Math.sin(ang)) * 8 : 0), s = 0.8 + j * 0.7, z = height(flat, x, y, 0);
        tmp.position.set(x, y, z + 1.2 * s); tmp.rotation.set(Math.PI / 2, 0, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); trunk.setMatrixAt(i, tmp.matrix);
        tmp.position.set(x, y, z + (2.4 + 3) * s); tmp.updateMatrix(); crown.setMatrixAt(i, tmp.matrix);
        crown.setColorAt(i, c.setHSL(0.27 + j * 0.06, 0.35, 0.3 + j * 0.12));
      }
      this.add(trunk, 'cast'); this.add(crown, 'cast');
    }
    if (a.theme === 'day') {
      const w = this.wheel = new Group(), R = 15, steel = this.keep(new MeshStandardMaterial({ color: '#e8e4dc', metalness: 0.6, roughness: 0.4 }));
      const rimG = this.keep(new TorusGeometry(R, 0.25, 8, 64)), spoke = this.keep(new CylinderGeometry(0.08, 0.08, R, 4));
      const wheel = new Group();
      for (const off of [-1, 1]) { const r = new Mesh(rimG, steel); r.position.y = off; r.rotation.x = Math.PI / 2; wheel.add(r); }
      const cabs = ['#e2402b', '#f2c230', '#3fa7e0', '#8ed04b', '#b06be0', '#ff8ab5'];
      for (let i = 0; i < 16; i++) {
        const ang = i / 16 * Math.PI * 2, sp = new Mesh(spoke, steel); sp.position.set(Math.cos(ang) * R / 2, 0, Math.sin(ang) * R / 2); sp.rotation.y = -ang + Math.PI / 2; wheel.add(sp);
        const cab = new Mesh(this.keep(new BoxGeometry(1.4, 1.4, 1.5)), this.keep(new MeshStandardMaterial({ color: cabs[i % cabs.length], roughness: 0.5 })));
        cab.position.set(Math.cos(ang) * R, 0, Math.sin(ang) * R - 1); cab.userData.cab = true; wheel.add(cab);
      }
      wheel.position.z = R + 3; w.add(wheel);
      for (const s of [-1, 1]) { const leg = new Mesh(this.keep(new CylinderGeometry(0.3, 0.4, R + 5, 8)), steel); leg.position.set(s * 4, 0, (R + 3) / 2); leg.rotation.y = s * 0.25; w.add(leg); }
      w.position.set(a.w / 2 + 40, a.h / 2 + 52, 0); w.rotation.z = Math.atan2(-(a.h / 2 + 52), -(a.w / 2 + 40)) + Math.PI / 2;
      this.add(w, 'none');
    }
    void look;
  }

  /** A big hit: the crowd jumps for a few seconds. `n` 0 to 1. */
  cheer(n: number) { this.cheerTo = Math.min(1, Math.max(this.cheerTo, n)); }

  update(o: { edge: number; bales: Bale[]; now: number; dt: number; crown: { x: number; y: number; z: number } | null }) {
    const a = this.arena;
    this.time.value = o.now;
    this.cheering.value += (this.cheerTo - this.cheering.value) * Math.min(1, o.dt * 6);
    this.cheerTo = Math.max(0, this.cheerTo - o.dt * 0.35);
    if (!a) return;
    if (this.bales) {
      const n = Math.min(o.bales.length, this.bales.instanceMatrix.count);
      for (let i = 0; i < n; i++) {
        const b = o.bales[i], tilt = Math.min(0.12, Math.hypot(b.vx, b.vy) * 0.02);
        tmp.position.set(b.x, b.y, height(a, b.x, b.y, o.edge || this.edge.value) + BALE_H / 2);
        tmp.rotation.set(-b.vy * tilt * 0.2, b.vx * tilt * 0.2, b.h); tmp.scale.setScalar(1); tmp.updateMatrix();
        this.bales.setMatrixAt(i, tmp.matrix);
      }
      this.bales.count = n; this.bales.instanceMatrix.needsUpdate = true;
    }
    if (o.crown) {
      this.crown.visible = this.crownRing.visible = true;
      this.crown.position.set(o.crown.x, o.crown.y, o.crown.z + 1.1 + Math.sin(o.now * 2.2) * 0.15);
      this.crown.rotation.set(0, 0, o.now * 1.3);
      this.crownRing.position.set(o.crown.x, o.crown.y, o.crown.z + 0.04);
      (this.crownRing.material as MeshBasicMaterial).opacity = 0.35 + 0.2 * Math.sin(o.now * 4);
    } else this.crown.visible = this.crownRing.visible = false;
    if (this.wheel) {
      const w = this.wheel.children[0];
      w.rotation.y = o.now * 0.08;
      for (const c of w.children) if (c.userData.cab) c.rotation.y = -w.rotation.y;
    }
    if (a.crumble) this.crumbling(o.edge > 0 ? o.edge : a.crumble.from, o.dt);
  }
  /** The edge comes in: the cliff follows, and pieces of rim fall into the pit. */
  private crumbling(edge: number, dt: number) {
    const ch = this.chunks!, was = this.cliff!.at;
    if (Math.abs(edge - was) > 0.015) {
      // How much rim just went: a few pieces for every metre round and every few centimetres in.
      const lost = Math.max(0, was - edge), count = Math.min(40, Math.round(lost * edge * 2 * Math.PI * 0.6 + (Math.sin(edge * 91) > 0.6 ? 1 : 0)));
      for (let k = 0; k < count; k++) {
        const i = ch.next; ch.next = (ch.next + 1) % (ch.p.length / 3); ch.n = Math.min(ch.n + 1, ch.p.length / 3);
        const ang = Math.random() * Math.PI * 2, r = edge + rim(ang) + 0.3;
        ch.p.set([Math.cos(ang) * r, Math.sin(ang) * r, -0.3], i * 3);
        ch.v.set([Math.cos(ang) * (0.5 + Math.random()), Math.sin(ang) * (0.5 + Math.random()), Math.random() * 0.6, (Math.random() - 0.5) * 6], i * 4);
        ch.s.set([0.25 + Math.random() * 0.6, Math.random() * 6], i * 2);
      }
      this.shapeCliff(edge);
      this.edge.value = edge;
    }
    let shown = 0;
    for (let i = 0; i < ch.n; i++) {
      const p = i * 3, v = i * 4;
      if (ch.p[p + 2] < PIT_Z - 2) continue;
      ch.v[v + 2] -= 18 * dt;
      ch.p[p] += ch.v[v] * dt; ch.p[p + 1] += ch.v[v + 1] * dt; ch.p[p + 2] += ch.v[v + 2] * dt;
      ch.s[i * 2 + 1] += ch.v[v + 3] * dt;
      const sc = ch.s[i * 2];
      tmp.position.set(ch.p[p], ch.p[p + 1], ch.p[p + 2]); tmp.rotation.set(ch.s[i * 2 + 1], ch.s[i * 2 + 1] * 0.7, 0); tmp.scale.set(sc, sc * 0.8, sc * 0.7); tmp.updateMatrix();
      ch.mesh.setMatrixAt(shown++, tmp.matrix);
    }
    ch.mesh.count = shown; ch.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Sizes the drawing to the canvas, as sharp as this device keeps up with. False while the canvas has no size. */
  fit(dt: number, w: number, h: number) {
    if (!w || !h) return false;
    this.quality.frame(dt, 'Auto', saving(), devicePixelRatio || 1);
    this.display.fit(w, h, this.quality.ratio, this.camera);
    return true;
  }
  render() { if (!this.display.lost) this.renderer.render(this.scene, this.camera); }
  dispose() {
    this.clearArena();
    this.envTarget?.dispose(); this.pmrem.dispose(); this.glow?.dispose();
    this.scene.traverse(o => { if ((o as Mesh).isMesh) { (o as Mesh).geometry.dispose(); const m = (o as Mesh).material; (Array.isArray(m) ? m : [m]).forEach(x => x.dispose()); } });
    this.display.dispose();
  }
}
