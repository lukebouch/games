// What flies off things: smoke that curls away, soap bubbles that pop, and small bits of whatever was hit. It keeps its
// own time, so whoever makes some can forget about them.
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
  type Material,
  type Scene,
} from 'three';
import { painted } from './paint.ts';
import { Parts, V, pin } from '../plane/craft.ts';
import { rng } from '../land.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';

type Speck = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  t: number;
  life: number;
  c: Color;
  kind: number;
  seed: number;
  /** Pops on its own at the end of its life. */ pops: boolean;
};
/** A fixed number of them, used over and over, so that nothing is made while the match is on. */
class Pool {
  readonly all: Speck[];
  n = 0;
  constructor(most: number) {
    this.all = Array.from({ length: most }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 0,
      t: 0,
      life: 0,
      c: new Color(),
      kind: 0,
      seed: 0,
      pops: false,
    }));
  }
  /** Another, unless there are as many as there can be. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, life: number, c: string) {
    if (this.n >= this.all.length) return null;
    const s = this.all[this.n++];
    s.x = x;
    s.y = y;
    s.z = z;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.r = r;
    s.t = 0;
    s.life = life;
    s.c.copy(tint(c));
    s.kind = 0;
    s.seed = Math.random() * 6.28;
    s.pops = false;
    return s;
  }
  drop(i: number) {
    const { all } = this;
    const s = all[i];
    all[i] = all[--this.n];
    all[this.n] = s;
  }
}
const tints = new Map<string, Color>();
/** A color, made once. */
export function tint(c: string) {
  let t = tints.get(c);
  if (!t) tints.set(c, (t = new Color(c)));
  return t;
}

/** A heap of balls as one lumpy skin, for smoke. */
function lump() {
  const r = rng(12);
  const balls = Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4;
    const y = 1 - (i + 0.5) / 4.5;
    const q = Math.sqrt(1 - y * y);
    const d = 0.46 + r() * 0.12;
    return { c: new Vector3(Math.cos(a) * q * d, y * d, Math.sin(a) * q * d), r: 0.42 + r() * 0.16 };
  });
  const g = new IcosahedronGeometry(1, 4);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const d = new Vector3();
  const at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    let far = 0;
    let of = balls[0];
    for (const b of balls) {
      const k = d.dot(b.c);
      const q = b.r * b.r - b.c.lengthSq() + k * k;
      if (q > 0 && k + Math.sqrt(q) > far) {
        far = k + Math.sqrt(q);
        of = b;
      }
    }
    at.copy(d).multiplyScalar(far);
    p.setXYZ(i, at.x, at.y, at.z);
    at.sub(of.c).normalize();
    n.setXYZ(i, at.x, at.y, at.z);
  }
  g.deleteAttribute('uv');
  return g;
}

/**
 * What small bits there are, by number, and how each falls: how hard it drops, how much the air holds it, how it sways
 * and how fast it turns.
 */
export const PEG = 0;
export const FEATHER = 1;
export const LEAF = 2;
export const THREAD = 3;
export const DROP = 4;
export const SPLINTER = 5;
const FALLS = [
  { g: 26, drag: 0.5, sway: 0, spin: 13 },
  { g: 5, drag: 2.6, sway: 3.2, spin: 1.6 },
  { g: 7, drag: 1.9, sway: 2.6, spin: 5 },
  { g: 7, drag: 2.2, sway: 1.4, spin: 5 },
  { g: 24, drag: 0.4, sway: 0, spin: 0 },
  { g: 24, drag: 0.6, sway: 0, spin: 10 },
];
/** Many shapes in one, each corner with the number of its own. */
export function several(all: BufferGeometry[]) {
  const n = all.reduce((k, g) => k + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const which = new Float32Array(n);
  const idx: number[] = [];
  let at = 0;
  all.forEach((g, k) => {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, at * 3);
    nor.set(g.attributes.normal.array, at * 3);
    col.set(g.attributes.color.array, at * 3);
    which.fill(k, at, at + c);
    for (const i of g.index!.array) idx.push(at + i);
    at += c;
    g.dispose();
  });
  const g = new BufferGeometry();
  for (const [k, a, s] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['color', col, 3],
    ['which', which, 1],
  ] as const)
    g.setAttribute(k, new BufferAttribute(a, s));
  g.setIndex(idx);
  return g;
}
/** All of them as one shape, of which each only shows its own, so that they are drawn together. */
function bits() {
  const all: BufferGeometry[] = [];
  const part = (f: (p: Parts) => void) => {
    const p = new Parts();
    f(p);
    all.push(p.build());
  };
  const leaf = (w: number, l: number, bend: number, n = 5) => {
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const half = w * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94)) ** 0.8;
      const y = bend * (u - 0.5) ** 2 * 4;
      for (const s of [-1, 0, 1]) {
        pos.push(s * half, y + Math.abs(s) * half * 0.35, (u - 0.5) * l);
        nor.push(-s * 0.3, 1, 0);
      }
      if (i < n) {
        for (const s of [0, 1]) {
          const a = i * 3 + s;
          idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setIndex(idx);
    return g;
  };
  all.push(pin());
  part(p => {
    p.add(leaf(0.26, 1.5, 0.3, 7), '#ffffff');
    p.box(0.04, 0.05, 0.6, '#d8c8b0', { z: 0.85, y: 0.32, rx: 0.4 });
  });
  part(p => p.add(leaf(0.3, 0.9, 0.12), '#ffffff'));
  part(p =>
    p.tube(
      [V(-0.9, 0, 0), V(-0.45, 0.3, 0.1), V(0, 0, 0.25), V(0.4, -0.25, 0), V(0.9, 0.1, -0.2)],
      0.045,
      '#ffffff',
      8,
      3,
    ),
  );
  part(p => p.ball(0.17, '#ffffff', { sy: 2.6 }, 0));
  part(p => p.box(0.24, 0.1, 1.2, '#ffffff'));
  return several(all);
}
/** Shows each of `several` only its own, by its `kind`. */
export const ONLY = {
  head: 'attribute float which; attribute float kind;',
  vertex: 'if (abs(which - kind) > .5) transformed = vec3(0.);',
};

/**
 * Its rim, its sheen and the light in it, all drawn, so it has its own ink. It is as sharp as the planes where it
 * covers what is behind it.
 */
const BUBBLE = `varying vec2 p; varying vec4 vHow; varying vec3 vTone; uniform float time;
void main() {
  float seed = vHow.x, pop = vHow.y, a = atan(p.y, p.x), r = length(p), px = fwidth(r), t = time * vHow.w + seed;
  float R = 1. + vHow.z * (sin(a * 2. + t * 3.1) + .7 * sin(a * 3. - t * 2.3 + seed)) + pop * .4, d = r / R, w = max(.05, 2.4 * px);
  if (d > 1. + 2.5 * px) discard;
  float th = d * d * 1.5 + .3 * sin(a + t * .9) + .22 * sin(p.x * 3.7 + t * 1.3 + 1.5 * sin(p.y * 3. - t)) + seed; vec3 sheen = .5 + .5 * cos(6.283 * (th + vec3(0., .36, .68)));
  vec3 c = mix(vec3(1., .97, .92), mix(sheen, vTone, .35), .55); float k = (.05 + .42 * pow(min(d, 1.), 5.) + .1 * smoothstep(.35, .9, sheen.g) * d) * (1. - smoothstep(0., .25, pop));
  float rim = smoothstep(1. - w - px, 1. - w, d); rim *= pop > 0. ? smoothstep(-px * 9., px * 9., cos(a * 11. + seed) + 1. - pop * 2.2) : 1.; c = mix(c, mix(vec3(1., .98, .94), mix(sheen, vTone, .5), .4), rim); k = mix(k, .95, rim);
  float ink = smoothstep(1. - px, 1. + px * .5, d) * step(.001, rim); c = mix(c, vec3(.26, .15, .3), ink); k *= 1. - smoothstep(1. + px, 1. + px * 2.4, d);
  float turn = abs(a - 2.25) / .62, lit = smoothstep(.13 * (1. - turn * turn) + px, .13 * (1. - turn * turn) - px, abs(r - .7) * 1.6) * step(turn, 1.) + smoothstep(.075 + px, .075 - px, distance(p, vec2(.46, -.52)));
  lit *= 1. - step(.001, pop); c = mix(c, vec3(1.), lit); k = max(k, lit * .95);
  gl_FragColor = vec4(c, k);
}`;

const PUFFS = 110;
const BUBBLES = 190;
const BITS = 150;
/**
 * Nothing is ever drawn across the view: it is gone by the first of these from the camera, and whole from the second.
 */
const LENS = [7, 15] as const;
export class Puffs {
  private smoke = new Pool(PUFFS);
  private soap = new Pool(BUBBLES);
  private scraps = new Pool(BITS);
  private lumps: InstancedMesh;
  private gone: InstancedBufferAttribute;
  private rims: Mesh;
  private bits: InstancedMesh;
  private kinds: InstancedBufferAttribute;
  private at: InstancedBufferAttribute;
  private how: InstancedBufferAttribute;
  private tone: InstancedBufferAttribute;
  private round: InstancedBufferGeometry;
  private extra = 0;
  private d = new Object3D();
  private c = new Color();
  constructor(scene: Scene, time: { value: number }) {
    const live = <T extends BufferAttribute>(a: T) => {
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    const many = (g: BufferGeometry, m: Material, n: number) => {
      const i = new InstancedMesh(g, m, n);
      i.setColorAt(0, new Color());
      i.count = 0;
      i.frustumCulled = false;
      live(i.instanceMatrix);
      live(i.instanceColor!);
      scene.add(i);
      return i;
    };
    // Smoke is eaten away from one side, until only a curl of it is left.
    this.lumps = many(
      lump(),
      painted({
        craft: true,
        side: DoubleSide,
        head: 'attribute vec2 gone; varying vec3 vP; varying vec2 vGone;',
        vertex: 'vP = position; vGone = gone;',
        pixel: 'varying vec3 vP; varying vec2 vGone;',
        tint: 'if (vGone.x > 0. && distance(vP, vec3(.5, .62, .6) * (2.05 - vGone.x * 1.3)) < .82 + vGone.x * 1.16 + .09 * sin(vP.x * 9. + vGone.y) * sin(vP.y * 8. - vGone.y) * sin(vP.z * 9.)) discard; if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.72, .62, .78);',
      }),
      PUFFS,
    );
    this.gone = live(new InstancedBufferAttribute(new Float32Array(PUFFS * 2), 2));
    this.lumps.geometry.setAttribute('gone', this.gone);
    this.bits = many(bits(), painted({ craft: true, vertexColors: true, side: DoubleSide, ...ONLY }), BITS);
    this.kinds = live(new InstancedBufferAttribute(new Float32Array(BITS), 1));
    this.bits.geometry.setAttribute('kind', this.kinds);
    const g = (this.round = new InstancedBufferGeometry());
    const q = new PlaneGeometry(3.1, 3.1);
    g.setAttribute('position', q.attributes.position);
    g.setIndex(q.index);
    g.instanceCount = 0;
    this.at = live(new InstancedBufferAttribute(new Float32Array(BUBBLES * 4), 4));
    this.how = live(new InstancedBufferAttribute(new Float32Array(BUBBLES * 4), 4));
    this.tone = live(new InstancedBufferAttribute(new Float32Array(BUBBLES * 3), 3));
    g.setAttribute('at', this.at);
    g.setAttribute('how', this.how);
    g.setAttribute('tone', this.tone);
    this.rims = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
        uniforms: { time },
        // In front of whatever is in it, but no bigger for that.
        vertexShader:
          'attribute vec4 at, how; attribute vec3 tone; varying vec2 p; varying vec4 vHow; varying vec3 vTone; void main() { p = position.xy; vHow = how; vTone = tone; vec4 v = viewMatrix * vec4(at.xyz, 1.), n = v; n.xyz -= normalize(v.xyz) * min(at.w, -v.z * .6); v.xy += position.xy * at.w; gl_Position = projectionMatrix * v; n = projectionMatrix * n; gl_Position.z = n.z / n.w * gl_Position.w; }',
        fragmentShader: BUBBLE,
      }),
    );
    this.rims.frustumCulled = false;
    this.rims.renderOrder = 3;
    scene.add(this.rims);
  }
  /** Fewer for whoever has asked for less motion. */
  some(n: number) {
    return still() ? Math.ceil(n / 4) : n;
  }
  /** One puff of smoke, `r` across at its biggest. */
  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, life: number, c: string) {
    this.smoke.add(x, y, z, vx, vy, vz, r, life, c);
  }
  bubble(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, life: number, c = '#ffffff') {
    const s = this.soap.add(x, y, z, vx, vy, vz, r, life, c);
    if (s) s.pops = true;
  }
  bit(
    kind: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    life: number,
    c = '#ffffff',
  ) {
    const s = this.scraps.add(x, y, z, vx, vy, vz, r, life, c);
    if (s) s.kind = kind;
  }
  /**
   * A bubble that is only there for this frame, held round something. `pop` is how far gone it is, 0 to 1. Call after
   * `update`'s last frame and before the next.
   */
  held(x: number, y: number, z: number, r: number, seed: number, pop: number, c: string, wobble = 0.018) {
    const i = this.extra;
    if (i >= 16) return;
    this.extra++;
    this.at.setXYZW(i, x, y, z, r);
    this.how.setXYZW(i, seed, pop, wobble, still() ? 0.25 : 1);
    this.shown(i, tint(c));
  }
  private shown(i: number, c: Color) {
    const { r, g, b } = this.c.copyLinearToSRGB(c);
    this.tone.setXYZ(i, r, g, b);
  }
  update(dt: number, cam: Vector3) {
    const { d, smoke, soap, scraps, lumps, bits } = this;
    const near = (s: Speck, r: number) =>
      clamp((Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) - r - LENS[0]) / (LENS[1] - LENS[0]), 0, 1);
    let n = 0;
    for (let i = smoke.n - 1; i >= 0; i--) {
      const s = smoke.all[i];
      if ((s.t += dt) >= s.life) {
        smoke.drop(i);
        continue;
      }
      const hold = Math.exp(-3.2 * dt);
      s.vx *= hold;
      s.vy = s.vy * hold + 2.2 * dt;
      s.vz *= hold;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const u = s.t / s.life;
      const k = near(s, s.r * 0.5);
      if (k <= 0) continue;
      // Out fast, then slower, then only what is left of it.
      const size =
        s.r * (0.3 + 0.7 * (1 - (1 - Math.min(1, u * 2.2)) ** 3)) * (1 - (0.35 * Math.max(0, u - 0.6)) / 0.4) * k;
      d.position.set(s.x, s.y, s.z);
      d.rotation.set(s.seed, s.seed * 2.3 + s.t * 1.1, s.t * 0.7 * Math.sign(s.seed - 3.1));
      d.scale.setScalar(size);
      d.updateMatrix();
      lumps.setMatrixAt(n, d.matrix);
      lumps.setColorAt(n, s.c);
      this.gone.setXY(n++, clamp((u - 0.32) / 0.68, 0, 1), s.seed);
    }
    lumps.count = n;
    lumps.instanceMatrix.needsUpdate = lumps.instanceColor!.needsUpdate = this.gone.needsUpdate = true;
    n = 0;
    for (let i = scraps.n - 1; i >= 0; i--) {
      const s = scraps.all[i];
      const f = FALLS[s.kind];
      if ((s.t += dt) >= s.life) {
        scraps.drop(i);
        continue;
      }
      const hold = Math.exp(-f.drag * dt);
      s.vx *= hold;
      s.vz *= hold;
      s.vy = s.vy * hold - f.g * dt;
      s.x += (s.vx + Math.sin(s.t * 3.1 + s.seed) * f.sway) * dt;
      s.y += s.vy * dt;
      s.z += (s.vz + Math.cos(s.t * 2.7 + s.seed * 2) * f.sway) * dt;
      const k = near(s, 0) * Math.min(1, (s.life - s.t) * 4, s.t * 20);
      if (k <= 0) continue;
      const a = s.seed + f.spin * s.t;
      d.position.set(s.x, s.y, s.z);
      if (s.kind === DROP) d.rotation.set(Math.atan2(Math.hypot(s.vx, s.vz), s.vy), Math.atan2(s.vx, s.vz), 0, 'YXZ');
      else d.rotation.set(a, s.seed * 3 + a * 0.4, f.sway ? Math.sin(s.t * 3 + s.seed) * 0.9 : a * 0.7, 'XYZ');
      d.scale.setScalar(s.r * k);
      d.updateMatrix();
      bits.setMatrixAt(n, d.matrix);
      bits.setColorAt(n, s.c);
      this.kinds.setX(n++, s.kind);
    }
    bits.count = n;
    bits.instanceMatrix.needsUpdate = bits.instanceColor!.needsUpdate = this.kinds.needsUpdate = true;
    n = this.extra;
    for (let i = soap.n - 1; i >= 0; i--) {
      const s = soap.all[i];
      if ((s.t += dt) >= s.life + 0.16) {
        soap.drop(i);
        continue;
      }
      const hold = Math.exp(-1.5 * dt);
      s.vx *= hold;
      s.vy = s.vy * hold + 1.6 * dt;
      s.vz *= hold;
      s.x += (s.vx + Math.sin(s.t * 2.3 + s.seed) * 0.8) * dt;
      s.y += s.vy * dt;
      s.z += (s.vz + Math.cos(s.t * 1.9 + s.seed) * 0.8) * dt;
      const k = near(s, s.r);
      if (k <= 0 || n >= BUBBLES) continue;
      const born = Math.min(1, s.t * 6);
      this.at.setXYZW(n, s.x, s.y, s.z, s.r * k * born * (1 + 0.25 * Math.sin(born * Math.PI)));
      this.how.setXYZW(n, s.seed, clamp((s.t - s.life) / 0.16, 0, 1), 0.045, 1);
      this.shown(n++, s.c);
    }
    this.round.instanceCount = Math.max(1, n);
    this.extra = 0;
    this.rims.visible = n > 0;
    this.at.needsUpdate = this.how.needsUpdate = this.tone.needsUpdate = true;
  }
  /** Everything with a count, and everything hidden while there is none, for drawing one of each beforehand. */
  get counted() {
    return [this.lumps, this.bits];
  }
  get hidden() {
    return [this.rims];
  }
  dispose() {
    for (const m of [this.lumps, this.bits, this.rims]) {
      m.geometry.dispose();
      (m.material as Material).dispose();
    }
    this.lumps.dispose();
    this.bits.dispose();
  }
}
