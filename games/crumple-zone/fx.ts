// Everything a crash throws about: sparks, dust, glass, paint, mud, smoke, steam and fire, tyre marks, and parts that come
// off and stay lying where they land. All pooled, so nothing is made while playing but debris. Only on screen: none of it
// is in the physics.
import * as X from './textures.ts';
import {
  AdditiveBlending, BoxGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh,
  MeshStandardMaterial, NormalBlending, Object3D, PlaneGeometry, PointLight, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type Camera, type Scene,
  type Texture, Box3,
} from 'three';

type Floor = (x: number, y: number) => number;
const G = 9.8, WIND_X = 0.5, WIND_Y = 0.25;
/** Sprites in the atlas. */
const PUFF = 0, FLAME = 1, SPARK = 2, GLINT = 3;

/** Billboards, each a sprite of the atlas, run on the CPU and drawn in one call. */
class Sprites {
  readonly mesh: Mesh;
  private n = 0;
  private readonly max: number;
  // What each is doing.
  private p: Float32Array; private v: Float32Array; private age: Float32Array; private life: Float32Array;
  private s0: Float32Array; private s1: Float32Array; private rot: Float32Array; private spin: Float32Array;
  private col: Float32Array; private frame: Float32Array; private drag: Float32Array; private lift: Float32Array; private stretch: Float32Array; private bounce: Uint8Array;
  // What is drawn.
  private aPos: InstancedBufferAttribute; private aVel: InstancedBufferAttribute; private aSize: InstancedBufferAttribute; private aRot: InstancedBufferAttribute;
  private aCol: InstancedBufferAttribute; private aFrame: InstancedBufferAttribute; private aStretch: InstancedBufferAttribute;
  private geo: InstancedBufferGeometry;
  readonly light: { value: Color };

  constructor(max: number, atlas: Texture, additive: boolean) {
    this.max = max;
    const f = (k = 1) => new Float32Array(max * k);
    this.p = f(3); this.v = f(3); this.age = f(); this.life = f(); this.s0 = f(); this.s1 = f(); this.rot = f(); this.spin = f(); this.col = f(4); this.frame = f(); this.drag = f(); this.lift = f(); this.stretch = f(); this.bounce = new Uint8Array(max);
    const quad = new PlaneGeometry(1, 1), geo = this.geo = new InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute('position', quad.getAttribute('position')); geo.setAttribute('uv', quad.getAttribute('uv'));
    const attr = (name: string, k: number) => { const a = new InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(DynamicDrawUsage) as InstancedBufferAttribute; geo.setAttribute(name, a); return a; };
    this.aPos = attr('iPos', 3); this.aVel = attr('iVel', 3); this.aSize = attr('iSize', 1); this.aRot = attr('iRot', 1); this.aCol = attr('iCol', 4); this.aFrame = attr('iFrame', 1); this.aStretch = attr('iStretch', 1);
    geo.instanceCount = 0;
    this.light = { value: new Color(1, 1, 1) };
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? AdditiveBlending : NormalBlending, fog: !additive,
      uniforms: UniformsUtils.merge([UniformsLib.fog, { map: { value: atlas }, light: { value: new Color(1, 1, 1) } }]),
      vertexShader: `attribute vec3 iPos, iVel; attribute float iSize, iRot, iFrame, iStretch; attribute vec4 iCol;
        varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_vertex>
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.);
          vec2 q = position.xy;
          if (iStretch > 0.) {
            vec2 d = (modelViewMatrix * vec4(iVel, 0.)).xy; float l = length(d);
            vec2 dir = l > 1e-4 ? d / l : vec2(1., 0.), perp = vec2(-dir.y, dir.x);
            mvPosition.xy += dir * (q.x * (iSize + l * iStretch) - l * iStretch * .5) + perp * q.y * iSize;
          } else { float c = cos(iRot), s = sin(iRot); mvPosition.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iSize; }
          gl_Position = projectionMatrix * mvPosition;
          vUv = (uv + vec2(mod(iFrame, 2.), 1. - floor(iFrame / 2.))) * .5; vCol = iCol;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 light; varying vec2 vUv; varying vec4 vCol;
        #include <fog_pars_fragment>
        void main() {
          vec4 t = texture2D(map, vUv);
          ${additive ? 'gl_FragColor = vec4(t.rgb * vCol.rgb * t.a * vCol.a, 1.);' : 'gl_FragColor = vec4(t.rgb * vCol.rgb * light, t.a * vCol.a);'}
          #include <fog_fragment>
        }`,
    });
    this.light = mat.uniforms.light as { value: Color };
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2;
  }
  /** One more, if there is room: the oldest go first when there isn't. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a: number, frame: number, drag: number, lift: number, stretch = 0, bounce = false) {
    let i = this.n;
    if (i >= this.max) { i = Math.floor(Math.random() * this.max); } else this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.rot[i] = Math.random() * 6.283; this.spin[i] = (Math.random() - 0.5) * 1.4;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
    this.frame[i] = frame; this.drag[i] = drag; this.lift[i] = lift; this.stretch[i] = stretch; this.bounce[i] = bounce ? 1 : 0;
  }
  private kill(i: number) {
    const j = --this.n;
    if (i === j) return;
    const c = (a: Float32Array | Uint8Array, k: number) => { for (let q = 0; q < k; q++) a[i * k + q] = a[j * k + q]; };
    c(this.p, 3); c(this.v, 3); c(this.age, 1); c(this.life, 1); c(this.s0, 1); c(this.s1, 1); c(this.rot, 1); c(this.spin, 1); c(this.col, 4); c(this.frame, 1); c(this.drag, 1); c(this.lift, 1); c(this.stretch, 1); c(this.bounce, 1);
  }
  step(dt: number, floor: Floor) {
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.kill(i--); continue; }
      const k = i * 3, d = Math.max(0, 1 - this.drag[i] * dt), smoke = this.lift[i] > 0;
      this.v[k] = this.v[k] * d + (smoke ? WIND_X * this.drag[i] * dt : 0); this.v[k + 1] = this.v[k + 1] * d + (smoke ? WIND_Y * this.drag[i] * dt : 0);
      this.v[k + 2] = this.v[k + 2] * d + this.lift[i] * dt;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      this.rot[i] += this.spin[i] * dt;
      if (this.bounce[i]) {
        const f = floor(this.p[k], this.p[k + 1]);
        if (this.p[k + 2] < f) { this.p[k + 2] = f; if (this.v[k + 2] < 0) { this.v[k + 2] *= -0.3; this.v[k] *= 0.55; this.v[k + 1] *= 0.55; } }
      }
    }
    const P = this.aPos.array as Float32Array, Vv = this.aVel.array as Float32Array, S = this.aSize.array as Float32Array, R = this.aRot.array as Float32Array, C = this.aCol.array as Float32Array, F = this.aFrame.array as Float32Array, T = this.aStretch.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      const t = this.age[i] / this.life[i], fr = this.frame[i];
      P[i * 3] = this.p[i * 3]; P[i * 3 + 1] = this.p[i * 3 + 1]; P[i * 3 + 2] = this.p[i * 3 + 2];
      Vv[i * 3] = this.v[i * 3]; Vv[i * 3 + 1] = this.v[i * 3 + 1]; Vv[i * 3 + 2] = this.v[i * 3 + 2];
      S[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      R[i] = this.rot[i]; F[i] = fr; T[i] = this.stretch[i];
      // Puffs swell in and thin out; sparks and flames burn out, cooling to red.
      const fade = fr === PUFF ? Math.min(1, t * 7) * (1 - t) * (1 - t) : (1 - t);
      const cool = fr === SPARK || fr === FLAME ? 1 - t * 0.7 : 1;
      C[i * 4] = this.col[i * 4]; C[i * 4 + 1] = this.col[i * 4 + 1] * cool; C[i * 4 + 2] = this.col[i * 4 + 2] * cool * cool; C[i * 4 + 3] = this.col[i * 4 + 3] * fade;
    }
    this.geo.instanceCount = this.n;
    for (const a of [this.aPos, this.aVel, this.aSize, this.aRot, this.aCol, this.aFrame, this.aStretch]) { a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); }
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
  dispose() { this.geo.dispose(); (this.mesh.material as ShaderMaterial).dispose(); }
}

/** Little solid pieces: glass cubes, paint flakes, bits of trim, clods of mud. They bounce, then lie still. */
class Bits {
  readonly mesh: InstancedMesh;
  private n = 0; private next = 0;
  private readonly max: number;
  private p: Float32Array; private v: Float32Array; private r: Float32Array; private w: Float32Array; private s: Float32Array; private still: Uint8Array; private age: Float32Array;
  /** Seconds before they sink away, or 0 to stay for the match. */
  private readonly fades: number;
  private tmp = new Object3D(); private c = new Color();
  constructor(max: number, mat: MeshStandardMaterial, fades = 0) {
    this.max = max; this.fades = fades;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.r = new Float32Array(max * 3); this.w = new Float32Array(max * 3); this.s = new Float32Array(max * 3); this.still = new Uint8Array(max); this.age = new Float32Array(max);
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), mat, max);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.c.set(1, 1, 1));
    this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }
  /** `sz` should be the thinnest, as that is what they lie on. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, sx: number, sy: number, sz: number, color: Color) {
    const i = this.next; this.next = (this.next + 1) % this.max; this.n = Math.min(this.n + 1, this.max);
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.s.set([sx, sy, sz], i * 3);
    this.r.set([Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3], i * 3);
    this.w.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30], i * 3);
    this.still[i] = 0; this.age[i] = 0;
    this.mesh.setColorAt(i, color); this.mesh.instanceColor!.needsUpdate = true;
  }
  step(dt: number, floor: Floor) {
    const t = this.tmp;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      this.age[i] += dt;
      let sink = 1;
      if (this.fades) { const left = this.fades - this.age[i]; if (left < 0) { sink = 0; } else if (left < 2) sink = left / 2; }
      if (!this.still[i]) {
        this.v[k + 2] -= G * dt;
        this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
        this.r[k] += this.w[k] * dt; this.r[k + 1] += this.w[k + 1] * dt; this.r[k + 2] += this.w[k + 2] * dt;
        const f = floor(this.p[k], this.p[k + 1]) + this.s[k + 2] / 2;
        if (this.p[k + 2] < f) {
          this.p[k + 2] = f;
          if (this.v[k + 2] < -1.2) { this.v[k + 2] *= -0.28; this.v[k] *= 0.5; this.v[k + 1] *= 0.5; this.w[k] *= 0.5; this.w[k + 1] *= 0.5; }
          else { this.still[i] = 1; this.r[k] = Math.round(this.r[k] / Math.PI) * Math.PI; this.r[k + 1] = Math.round(this.r[k + 1] / Math.PI) * Math.PI; }
        }
      }
      t.position.set(this.p[k], this.p[k + 1], this.p[k + 2] - (1 - sink) * this.s[k + 2]);
      t.rotation.set(this.r[k], this.r[k + 1], this.r[k + 2]); t.scale.set(this.s[k] * sink, this.s[k + 1] * sink, this.s[k + 2] * Math.max(sink, 0.001)); t.updateMatrix();
      this.mesh.setMatrixAt(i, t.matrix);
    }
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.n = 0; this.next = 0; this.mesh.count = 0; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); this.mesh.dispose(); }
}

/** Marks lying on the floor that fade over `fade` seconds. Each is a short strip, laid one after another. */
class Marks {
  readonly mesh: InstancedMesh;
  private next = 0; private n = 0;
  private readonly max: number;
  private born: InstancedBufferAttribute;
  private time = { value: 0 };
  private tmp = new Object3D(); private q = new Quaternion(); private up = new Vector3(0, 0, 1); private nrm = new Vector3();
  private last: Float32Array;
  constructor(max: number, color: string, opacity: number, fade: number, rough: number, tread: Texture) {
    this.max = max;
    const g = new PlaneGeometry(1, 1);
    this.born = new InstancedBufferAttribute(new Float32Array(max * 2).fill(-1e6), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute('iBorn', this.born);
    const mat = new MeshStandardMaterial({ color, map: tread, transparent: true, opacity, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const time = this.time;
    mat.onBeforeCompile = s => {
      s.uniforms.uTime = time;
      s.vertexShader = 'attribute vec2 iBorn; uniform float uTime; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvFade = clamp(1. - (uTime - iBorn.x) / ${fade.toFixed(1)}, 0., 1.) * iBorn.y;`);
      s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;');
    };
    this.mesh = new InstancedMesh(g, mat, max);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    this.last = new Float32Array(32 * 3).fill(-1e6);
  }
  add(x: number, y: number, h: number, wide: number, long: number, n: number, now: number, floor: Floor) {
    // Not one on top of the last few, so the same wheel lays a line and not a heap.
    for (let k = 0; k < 32; k++) if (now - this.last[k * 3 + 2] < 0.3 && Math.hypot(x - this.last[k * 3], y - this.last[k * 3 + 1]) < long * 0.6) return;
    const i = this.next; this.next = (this.next + 1) % this.max; this.n = Math.min(this.n + 1, this.max);
    this.last.copyWithin(3, 0, 31 * 3); this.last[0] = x; this.last[1] = y; this.last[2] = now;
    const e = 0.3, z = floor(x, y), t = this.tmp;
    this.nrm.set(-(floor(x + e, y) - z) / e, -(floor(x, y + e) - z) / e, 1).normalize();
    this.q.setFromUnitVectors(this.up, this.nrm);
    t.position.set(x, y, z + 0.025); t.quaternion.copy(this.q); t.rotateZ(h - Math.PI / 2); t.scale.set(wide, long, 1); t.updateMatrix();
    this.mesh.setMatrixAt(i, t.matrix); this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
    this.born.setXY(i, now, Math.min(1, n)); this.born.needsUpdate = true;
  }
  step(now: number) { this.time.value = now; }
  clear() { this.n = 0; this.next = 0; this.mesh.count = 0; this.last.fill(-1e6); }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshStandardMaterial).dispose(); this.mesh.dispose(); }
}

/** Takes a piece of a car out, freeing the geometry that is its own (wheels share theirs between cars). */
const drop = (o: Object3D) => { o.traverse(m => { if ((m as Mesh).isMesh && m.userData.own) (m as Mesh).geometry.dispose(); }); o.removeFromParent(); };
type Debris = { o: Object3D; v: Vector3; w: Vector3; half: Vector3; still: boolean; settle: number };
type Burner = { smoke: number; steam: number; fire: number; ember: number };

export class Fx {
  private scene: Scene;
  private soft: Sprites; private hot: Sprites;
  private glassBits: Bits; private flakes: Bits; private clods: Bits;
  private rubber: Marks; private ruts: Marks;
  private debrisList: Debris[] = [];
  private burners = new Map<number, Burner>();
  private fires: PointLight[] = [];
  private burning: { x: number; y: number; z: number; n: number }[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, n: 0 }));
  private burnN = 0;
  private floorAt: Floor = () => 0;
  private now = 0;
  private atlas: Texture; private treadTex: Texture;
  private c = new Color(); private box = new Box3(); private q = new Quaternion(); private v3 = new Vector3(); private v4 = new Vector3();

  constructor(scene: Scene) {
    this.scene = scene;
    this.atlas = X.sprites(); this.treadTex = X.tread();
    this.soft = new Sprites(5000, this.atlas, false); this.hot = new Sprites(3500, this.atlas, true);
    this.glassBits = new Bits(1600, new MeshStandardMaterial({ color: '#d8efe9', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.8, envMapIntensity: 2.5 }));
    this.flakes = new Bits(900, new MeshStandardMaterial({ roughness: 0.45, metalness: 0.35 }));
    this.clods = new Bits(700, new MeshStandardMaterial({ roughness: 0.75, metalness: 0 }), 9);
    this.rubber = new Marks(6000, '#121110', 0.6, 50, 0.9, this.treadTex);
    this.ruts = new Marks(4000, '#21150c', 0.75, 80, 0.6, this.treadTex);
    scene.add(this.rubber.mesh, this.ruts.mesh, this.glassBits.mesh, this.flakes.mesh, this.clods.mesh, this.soft.mesh, this.hot.mesh);
    for (let i = 0; i < 4; i++) { const p = new PointLight('#ff8a3a', 0, 16, 2); this.fires.push(p); scene.add(p); }
  }

  floor(height: Floor) { this.floorAt = height; }

  sparks(x: number, y: number, z: number, n: number, dx?: number, dy?: number) {
    const count = Math.round(8 + Math.min(2, n) * 45), aim = dx !== undefined && dy !== undefined && (dx || dy);
    const base = aim ? Math.atan2(dy!, dx!) : 0;
    for (let i = 0; i < count; i++) {
      const a = aim ? base + (Math.random() - 0.5) * 1.6 : Math.random() * 6.283, sp = 3 + Math.random() * (6 + n * 8), up = Math.random() * 0.7;
      const hot = Math.random();
      this.hot.add(x, y, z, Math.cos(a) * sp, Math.sin(a) * sp, up * sp * 0.8 + 1, 0.25 + Math.random() * 0.5, 0.035 + Math.random() * 0.03, 0.02, 1, 0.75 + hot * 0.25, 0.4 + hot * 0.45, 1, SPARK, 1.2, -G, 0.035, true);
    }
    this.hot.add(x, y, z, 0, 0, 0, 0.09, 0.6 + n * 1.2, 1.4 + n * 2, 1, 0.85, 0.6, 1, GLINT, 0, 0);
  }

  crash(x: number, y: number, z: number, n: number) {
    n = Math.min(2, n);
    const dust = Math.round(4 + n * 14);
    for (let i = 0; i < dust; i++) {
      const a = Math.random() * 6.283, sp = 0.8 + Math.random() * (1.5 + n * 3), g = 0.42 + Math.random() * 0.12;
      this.soft.add(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, Math.max(0.2, z - 0.2), Math.cos(a) * sp, Math.sin(a) * sp, 0.4 + Math.random() * 1.2, 1.4 + Math.random() * 1.6, 0.5 + n * 0.3, 2.2 + n * 2.2, g * 1.05, g * 0.92, g * 0.8, 0.45, PUFF, 1.6, 0.25);
    }
    this.hot.add(x, y, z, 0, 0, 0, 0.08, 0.8 + n, 2 + n * 2.5, 1, 0.92, 0.75, 0.9, GLINT, 0, 0);
    const paints = ['#c0392b', '#2471a3', '#d4ac0d', '#7d3c98', '#1e8449', '#f0ede4', '#ca6f1e', '#2e2e2e'];
    for (let i = 0; i < Math.round(n * 22); i++) {
      const a = Math.random() * 6.283, sp = 1.5 + Math.random() * 5, s = 0.04 + Math.random() * 0.07;
      this.flakes.add(x, y, z, Math.cos(a) * sp, Math.sin(a) * sp, 1 + Math.random() * 4, s, s * (0.6 + Math.random() * 0.6), 0.006, this.c.set(paints[Math.floor(Math.random() * paints.length)]).multiplyScalar(0.7 + Math.random() * 0.3));
    }
    for (let i = 0; i < Math.round(n * 7); i++) {
      const a = Math.random() * 6.283, sp = 1 + Math.random() * 4, chrome = Math.random() < 0.4;
      this.flakes.add(x, y, z, Math.cos(a) * sp, Math.sin(a) * sp, 1.5 + Math.random() * 3, 0.08 + Math.random() * 0.2, 0.03 + Math.random() * 0.05, 0.02, chrome ? this.c.set('#d0d4d8') : this.c.setRGB(0.04, 0.04, 0.045));
    }
    if (n > 0.3) this.sparks(x, y, z, n * 0.6);
  }

  glass(x: number, y: number, z: number, n: number) {
    const count = Math.round(25 + Math.min(2, n) * 70);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, sp = 0.5 + Math.random() * (2 + n * 3), s = 0.015 + Math.random() * 0.02;
      this.glassBits.add(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z, Math.cos(a) * sp, Math.sin(a) * sp, Math.random() * 3, s, s * (0.8 + Math.random() * 0.3), s * 0.7, this.c.setRGB(1, 1, 1));
    }
    for (let i = 0; i < 6 + n * 8; i++) {
      const a = Math.random() * 6.283, sp = 0.5 + Math.random() * 3;
      this.hot.add(x, y, z, Math.cos(a) * sp, Math.sin(a) * sp, 1 + Math.random() * 2, 0.35 + Math.random() * 0.3, 0.18, 0.05, 0.85, 0.95, 1, 0.9, GLINT, 0.5, -G * 0.8, 0, true);
    }
  }

  mud(x: number, y: number, z: number, vx: number, vy: number, n: number) {
    n = Math.min(2, n);
    for (let i = 0; i < Math.round(3 + n * 10); i++) {
      const j = 0.35, sp = 0.3 + Math.random() * 0.7, g = 0.14 + Math.random() * 0.08;
      this.soft.add(x, y, z, vx * sp + (Math.random() - 0.5) * 2 * j * 4, vy * sp + (Math.random() - 0.5) * 2 * j * 4, 1 + Math.random() * 3 * (0.5 + n), 0.45 + Math.random() * 0.35, 0.08 + Math.random() * 0.06, 0.18, g * 1.25, g * 0.9, g * 0.65, 0.95, PUFF, 0.4, -G, 0, true);
    }
    for (let i = 0; i < Math.round(n * 1.5 * Math.random()); i++) {
      const s = 0.03 + Math.random() * 0.05, g = 0.07 + Math.random() * 0.05;
      this.clods.add(x, y, z, vx * 0.5 + (Math.random() - 0.5) * 2, vy * 0.5 + (Math.random() - 0.5) * 2, 1 + Math.random() * 3, s, s * 0.9, s * 0.6, this.c.setRGB(g * 1.5, g, g * 0.6));
    }
  }

  skid(x: number, y: number, h: number, n: number, onMud: boolean) {
    if (onMud) this.ruts.add(x, y, h, 0.32, 0.5, Math.min(1, 0.4 + n), this.now, this.floorAt);
    else this.rubber.add(x, y, h, 0.22, 0.45, Math.min(1, n), this.now, this.floorAt);
  }

  debris(o: Object3D, x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    // Its size in its own frame, to know how far down it reaches as it turns.
    const keepQ = o.quaternion.clone(), keepP = o.position.clone();
    o.quaternion.identity(); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
    this.box.setFromObject(o);
    const half = this.box.getSize(new Vector3()).multiplyScalar(0.5);
    o.quaternion.copy(keepQ); o.position.copy(keepP);
    o.position.set(x, y, z);
    o.traverse(c => { if ((c as Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    this.scene.add(o);
    const spin = 3 + Math.hypot(vx, vy, vz) * 0.6;
    this.debrisList.push({ o, v: new Vector3(vx, vy, vz), w: new Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin), half, still: false, settle: 0 });
    if (this.debrisList.length > 140) drop(this.debrisList.shift()!.o);
  }

  smoke(id: number, x: number, y: number, z: number, engine: number, radiator: number, wrecked: boolean, vx: number, vy: number, dt: number) {
    let b = this.burners.get(id);
    if (!b) this.burners.set(id, b = { smoke: 0, steam: 0, fire: 0, ember: 0 });
    const ivx = vx * 0.5, ivy = vy * 0.5;
    if (engine < 0.6 || wrecked) {
      const black = wrecked ? 1 : Math.max(0, Math.min(1, (0.35 - engine) / 0.25));
      b.smoke += dt * (5 + (0.6 - Math.min(0.6, engine)) * 30 + black * 18);
      while (b.smoke >= 1) {
        b.smoke--;
        const g = 0.55 - black * 0.48 + Math.random() * 0.06;
        this.soft.add(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, z + 0.1, ivx + (Math.random() - 0.5) * 0.6, ivy + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.8, 1.8 + black * 2.2 + Math.random(), 0.35 + black * 0.3, 1.6 + black * 2.6, g, g, g * 1.02, 0.28 + black * 0.42, PUFF, 1.1, 1.1 + black * 0.6);
      }
    }
    if (radiator < 0.35) {
      b.steam += dt * (8 + (0.35 - radiator) * 60);
      while (b.steam >= 1) {
        b.steam--;
        this.soft.add(x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.7, z, ivx + (Math.random() - 0.5) * 1.2, ivy + (Math.random() - 0.5) * 1.2, 1.5 + Math.random() * 1.5, 1 + Math.random() * 0.7, 0.3, 1.8, 0.95, 0.96, 0.98, 0.45, PUFF, 1.8, 1.6);
      }
    }
    if (engine < 0.15 || wrecked) {
      const heat = wrecked ? 1 : Math.min(1, (0.15 - engine) / 0.1 + 0.35);
      b.fire += dt * (18 + heat * 30);
      while (b.fire >= 1) {
        b.fire--;
        this.hot.add(x + (Math.random() - 0.5) * 0.9, y + (Math.random() - 0.5) * 0.9, z + Math.random() * 0.2, ivx * 0.6, ivy * 0.6, 1 + Math.random() * 1.5, 0.35 + Math.random() * 0.45, 0.55 + heat * 0.75, 0.2, 1, 0.55 + Math.random() * 0.2, 0.2, 0.85, FLAME, 1.5, 3.2);
      }
      b.ember += dt * 4 * heat;
      while (b.ember >= 1) { b.ember--; this.hot.add(x, y, z + 0.4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 2 + Math.random() * 3, 1 + Math.random(), 0.05, 0.02, 1, 0.6, 0.2, 1, SPARK, 0.8, -2, 0.02); }
      if (this.burnN < 4) { const f = this.burning[this.burnN++]; f.x = x; f.y = y; f.z = z; f.n = heat; }
      else { let lo = 0; for (let i = 1; i < 4; i++) if (this.burning[i].n < this.burning[lo].n) lo = i; if (this.burning[lo].n < heat) Object.assign(this.burning[lo], { x, y, z, n: heat }); }
    }
  }

  step(dt: number, camera: Camera) {
    void camera;
    this.now += dt;
    const light = this.scene.userData.smokeLight as Color | undefined;
    if (light) this.soft.light.value.copy(light);
    this.soft.step(dt, this.floorAt); this.hot.step(dt, this.floorAt);
    this.glassBits.step(dt, this.floorAt); this.flakes.step(dt, this.floorAt); this.clods.step(dt, this.floorAt);
    this.rubber.step(this.now); this.ruts.step(this.now);
    this.fires.forEach((p, i) => {
      if (i >= this.burnN) { p.intensity = 0; return; }
      const f = this.burning[i];
      p.position.set(f.x, f.y, f.z + 1);
      p.intensity = 45 * f.n * (0.7 + 0.3 * Math.sin(this.now * 23 + i * 3) * Math.sin(this.now * 7.3 + i));
    });
    this.burnN = 0;
    for (const d of this.debrisList) if (!d.still) this.tumble(d, dt);
  }
  /** A part flying, bouncing and coming to rest flat on whichever side is nearest down. */
  private tumble(d: Debris, dt: number) {
    const o = d.o, v = d.v, w = d.w;
    v.z -= G * dt;
    o.position.addScaledVector(v, dt);
    const wl = w.length();
    if (wl > 1e-4) { this.q.setFromAxisAngle(this.v3.copy(w).divideScalar(wl), wl * dt); o.quaternion.premultiply(this.q); }
    o.updateMatrix();
    const e = o.matrix.elements, reach = Math.abs(e[2]) * d.half.x + Math.abs(e[6]) * d.half.y + Math.abs(e[10]) * d.half.z, f = this.floorAt(o.position.x, o.position.y);
    if (o.position.z - reach < f) {
      o.position.z = f + reach;
      if (v.z < -1.5) { v.z *= -0.3; v.x *= 0.65; v.y *= 0.65; w.multiplyScalar(0.6); w.x += (Math.random() - 0.5) * 3; w.y += (Math.random() - 0.5) * 3; }
      else {
        v.z = 0; v.x *= Math.max(0, 1 - 4 * dt); v.y *= Math.max(0, 1 - 4 * dt); w.multiplyScalar(Math.max(0, 1 - 6 * dt));
        // Tip toward lying flat on whichever face is most nearly down.
        const axes = [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]], halves = [d.half.x, d.half.y, d.half.z];
        let best = 0, score = -1;
        axes.forEach((a, i) => { const s = Math.abs(a[2]) * (1.5 - halves[i] / Math.max(d.half.x, d.half.y, d.half.z)); if (s > score) { score = s; best = i; } });
        const ax = axes[best];
        this.v3.set(ax[0], ax[1], ax[2]).normalize();
        this.v4.set(0, 0, Math.sign(ax[2]) || 1);
        this.q.setFromUnitVectors(this.v3, this.v4);
        const target = this.q.multiply(o.quaternion);
        o.quaternion.slerp(target, Math.min(1, dt * 5));
        d.settle += dt;
        if (d.settle > 0.8 && Math.hypot(v.x, v.y) < 0.2) { d.still = true; o.updateMatrix(); const e2 = o.matrix.elements; o.position.z = f + Math.abs(e2[2]) * d.half.x + Math.abs(e2[6]) * d.half.y + Math.abs(e2[10]) * d.half.z; }
      }
    }
  }

  clear() {
    this.soft.clear(); this.hot.clear(); this.glassBits.clear(); this.flakes.clear(); this.clods.clear(); this.rubber.clear(); this.ruts.clear();
    for (const d of this.debrisList) drop(d.o);
    this.debrisList = []; this.burners.clear(); this.burnN = 0;
    for (const p of this.fires) p.intensity = 0;
  }
  dispose() {
    this.clear();
    for (const s of [this.soft, this.hot, this.glassBits, this.flakes, this.clods, this.rubber, this.ruts]) { this.scene.remove(s.mesh); s.dispose(); }
    for (const p of this.fires) this.scene.remove(p);
    this.atlas.dispose(); this.treadTex.dispose();
  }
}
