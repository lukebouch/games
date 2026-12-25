// Everything that hangs, falls or is fired: laundry, the ropes it is on, and clothespins. Filled again every frame.
// Cloth is bent where it is drawn. What is worked out here is only which way each piece swings, how hard it flaps, and
// how far into a flap it is.
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Mesh,
  Object3D,
  type Material,
  type Scene,
  type Vector3,
} from 'three';
import * as C from '../scene/look.ts';
import * as land from '../land.ts';
import { CRUISE } from '../physics.ts';
import { painted, weather } from '../scene/paint.ts';
import { knot, pin, swatch } from '../plane/craft.ts';
import { ACROSS_, LAUNDRY, nth, TALL } from './cloth.ts';
import { handOver } from './colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Loose } from '../rules.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';

/**
 * The most laundry nearby and further off, lengths of rope, knots and fired pins. Pieces further off than AWAY are
 * drawn with fewer corners.
 */
const NEAR = 160;
const FAR = 700;
const ROPES = 640;
const KNOTS = 24;
const PINS = 40;
const AWAY = 42;
/**
 * How far from facing whoever looks a piece may hang, along the line as it would, before it turns to them: for other
 * people's, and for your own, which you see from its end.
 */
const FACING = 0.72;
const FACING_OWN = 0.22;
/** Pixels to a unit in the picture of seams and trim, and how much of it each kind has. */
const FINE = 196;
const CELL = [ACROSS_ * 2, TALL + 0.1] as const;
const WIDE = 5;
const HIGH = Math.ceil(LAUNDRY.length / WIDE);
export type Cloth = {
  kind: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  size: number;
  /** Which color it is, among other things. */ seed: number;
  blow?: number;
  roll?: number;
  pitch?: number;
  /** Whether it is pinned up by its top edge, there, and trails `blow` to its side, or loose about its middle. */ held?: boolean;
};

/** What is sewn on: red is shade, green is trim, and there is cloth where it is blue. */
function sewn() {
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d')!;
  cv.width = Math.round(CELL[0] * FINE) * WIDE;
  cv.height = Math.round(CELL[1] * FINE) * HIGH;
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  g.lineJoin = g.lineCap = 'round';
  LAUNDRY.forEach(({ sheets, marks }, k) => {
    g.setTransform(
      cv.width / WIDE / CELL[0],
      0,
      0,
      cv.height / HIGH / CELL[1],
      (cv.width / WIDE) * ((k % WIDE) + 0.5),
      (cv.height / HIGH) * (Math.floor(k / WIDE) + 0.05 / CELL[1]),
    );
    const trace = (pts: readonly (readonly number[])[]) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    };
    g.globalCompositeOperation = 'lighter';
    for (const s of sheets) {
      trace([...s.left, ...[...s.right].reverse()]);
      g.closePath();
      g.fillStyle = g.strokeStyle = '#00f';
      g.lineWidth = 0.02;
      g.fill();
      g.stroke();
    }
    for (const how of ['trim', 'seam', 'hole'] as const) {
      for (const m of marks) {
        if (m.how === how) {
          trace(m.pts);
          g.globalCompositeOperation = how === 'hole' ? 'multiply' : 'lighter';
          g.fillStyle = g.strokeStyle = how === 'hole' ? '#ff0' : how === 'trim' ? '#0f0' : '#b00';
          if (m.wide) {
            g.lineWidth = m.wide;
            g.stroke();
          } else {
            g.closePath();
            g.fill();
          }
        }
      }
    }
  });
  const t = new CanvasTexture(cv);
  t.anisotropy = 8;
  return t;
}
const HEAD = `attribute vec4 wave, dye, way; attribute vec2 cut; attribute float peg; uniform vec3 toSun;
varying vec4 vDye; varying vec3 vPiece; varying float vPeg, vSunny, vFold;`;
/**
 * `wave` is how far into a flap, how hard, and which way it swings. `way` is its kind, whether it is loose, a number of
 * its own, and how far down its middle is. `cut` is how wide it is to a side, and where its pins are.
 */
const BEND = `
float s = -position.y * way.w * 2., x = position.x * cut.x, free = way.y, swing = length(wave.zw);
vec2 to = swing > 1e-4 ? wave.zw / swing : vec2(0., 1.);
float a = swing * (.62 + .38 * min(s, 1.3)), ph = s * 3.4 - wave.x + way.z, r1 = ph + x * 1.6, r2 = ph * 1.9 - x * 3.4 + 1.7, r3 = x * 8.5 + way.z * 3.;
vec3 down = vec3(to.x * sin(a), -cos(a), to.y * sin(a)), out3 = normalize(vec3(0., to.y * sin(a), cos(a)));
// Held at the top, it only flaps further down. Loose, all of it does, and it cups the air.
float much = wave.y * mix(smoothstep(-.15, 1.35, s), .7, free), pleat = .018 * (1. - .4 * s) * (1. - free), cup = free * .34 * sin(wave.x * .31 + way.z), mid = s - way.w;
float lift = (sin(r1) * .15 + sin(r2) * .055) * much + cos(r3) * pleat + cup * (x * x * 1.3 + mid * mid);
float dDown = (cos(r1) * .51 + cos(r2) * .355) * much + cup * 2. * mid, dAcross = (cos(r1) * .24 - cos(r2) * .187) * much - sin(r3) * 8.5 * pleat + cup * 2.6 * x;
// Lit as if its folds were deeper than they are, or a painting would lose them.
if (peg == 0.) objectNormal = normalize(out3 - 1.6 * (down * dDown + vec3(dAcross, 0., 0.)));
vSunny = dot(normalize(mat3(instanceMatrix) * objectNormal), toSun); vFold = clamp(dDown * .55 + dAcross * .9, -1., 1.);`;
const PLACE = `
vDye = dye; vPiece = vec3(x, s, way.x); vPeg = abs(peg);
if (peg != 0.) transformed = (transformed + vec3(peg * cut.y, 0., 0.)) * (1. - free);
else { transformed = vec3(x, 0., 0.) + down * s + out3 * lift + vec3(sin(r1 * .9 + x) * .045, cos(r1 + x * 2.2) * .05, 0.) * much * min(s, 1.4); transformed.y += free * way.w - (1. - free) * .018 * max(0., 1. - x * x * 6.) * max(0., 1. - s * 2.); }`;
/** The patterns. They fade to their own average where they would be finer than a pixel. */
const PRINTS = `varying vec4 vDye; varying vec3 vPiece; varying float vPeg, vSunny, vFold; uniform sampler2D sewn;
float edge(float d, float f) { return 1. - smoothstep(-f, f, d); }
float stripe(float x, float w) { float f = fwidth(x) * .7; return mix(edge(abs(fract(x) - .5) - w * .5, f), w, smoothstep(.25, .7, f)); }
/** Rows of something, each half a step along from the last. */
vec3 rows(vec2 p) { float f = max(fwidth(p.x), fwidth(p.y)) * .7; return vec3(fract(p.x + .5 * mod(floor(p.y), 2.)) - .5, fract(p.y) - .5, f); }
float printed(int n, vec2 p) {
  if (n == 1) return stripe(p.y * 5.2, .5);
  if (n == 2) return stripe(p.x * 6.5 + .5, .42);
  if (n == 4) return .5 * (stripe(p.x * 4.6 + .25, .5) + stripe(p.y * 4.6, .5));
  if (n == 9) return stripe(p.y * 2.1 + .1, .5);
  if (n == 6) {
    float x = abs(fract(p.x * 4.4) - .5) * 2., f = max(fwidth(p.y), .002), y = p.y, d = min(min(abs(y - .24 - x * .07) - .017, abs(y - .62 + x * .07) - .017), min(x * .1 + abs(y - .43) - .075, (1. - x) * .1 + abs(y - .43) - .028));
    vec3 q = rows(p * vec2(6.6, 9.)); float dots = y > .72 ? edge(max(abs(q.x) - .13, abs(q.y) - .2), q.z) * (1. - smoothstep(.2, .6, q.z)) : 0.;
    return max(edge(d, f), dots);
  }
  if (n == 0) return 0.;
  if (n == 10) { vec2 q = vec2(abs(p.x), p.y); float d = min(length((q - vec2(.2, .46)) * vec2(1.35, 1.)) - .13, length((q - vec2(0., .82)) * vec2(1.25, 1.)) - .1); return edge(d, max(fwidth(p.y), .002) * .7); }
  float big = n == 5 ? 3.3 : n == 3 ? 4.4 : 3.2; vec3 q = rows(p * big); float d, mean = .2;
  if (n == 3) d = length(q.xy) - .23;
  else if (n == 5) { vec2 h = vec2(abs(q.x), q.y - .03); d = min((h.x + abs(h.y) - .25) * .707, length(h - vec2(.125, -.125)) - .177); mean = .22; }
  else { float r = length(q.xy), t = atan(q.x, -q.y) * 5.; d = n == 7 ? r - .19 - .09 * cos(t) : max(r - .21 - .1 * cos(t), .075 - r); }
  return mix(edge(d, q.z), mean, smoothstep(.2, .6, q.z));
}`;
const DYE = `
if (vPeg > .5) diffuseColor.rgb = vec3(.66, .37, .13);
else {
  vec4 m = texture2D(sewn, vec2((mod(vPiece.z + .5, ${WIDE}.) - .5 + vPiece.x / ${CELL[0].toFixed(2)} + .5) / ${WIDE}., 1. - (floor((vPiece.z + .5) / ${WIDE}.) + (vPiece.y + .05) / ${CELL[1].toFixed(2)}) / ${HIGH}.));
  if (m.b < .5) discard;
  diffuseColor.rgb = mix(diffuseColor.rgb, vDye.rgb, max(m.g, printed(int(vDye.w + .5), vPiece.xy) * (1. - m.g))) * (1. - .62 * m.r) * (1. + .48 * vFold);
  // The low sun comes through thin cloth.
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, .7, .36) * max(0., gl_FrontFacing ? -vSunny : vSunny);
}`;

type Batch = {
  mesh: InstancedMesh;
  most: number;
  n: number;
  mat: Float32Array;
  tint: Float32Array;
  wave: Float32Array;
  dye: Float32Array;
  way: Float32Array;
  cut: Float32Array;
  all: InstancedBufferAttribute[];
};
/**
 * How each piece on a line hangs: which way it faces, how far it swings to the east and south and how fast that
 * changes, how far into a flap it is, how long it has been there, and which side it shows.
 */
const YAW = 0;
const EAST = 1;
const SOUTH = 2;
const VE = 3;
const VS = 4;
const PHASE = 5;
const AGE = 6;
const SIDE = 7;
const STIR = 8;
const EACH = 9;
type Line = {
  s: Float32Array;
  n: number;
  phase: number;
  stamp: number;
  /** How long ago some of it came off. */ cut: number;
};
/** Which color piece `i` of someone's line is, by any number, or less than 0 while it is still on its way there. */
export type Worn = (id: number, i: number, kind: number) => number;
/** How long a rope goes on cracking after it is cut, and into how many parts it bends. */
const CRACK = 0.55;
const BENDS = 9;
const shown = (age: number) => {
  const u = clamp(age / 0.28, 0, 1);
  return 0.35 + 0.65 * u * (2 - u) + Math.sin(u * Math.PI) * 0.12;
};

export class Washing {
  private near: Batch;
  private far: Batch;
  private ropes: {
    mesh: Mesh;
    geo: InstancedBufferGeometry;
    a: InstancedBufferAttribute;
    b: InstancedBufferAttribute;
    mid: InstancedBufferAttribute;
    n: number;
  };
  private pins: InstancedMesh;
  private pinN = 0;
  private knots: InstancedMesh;
  private knotN = 0;
  private trash: { dispose(): void }[] = [];
  private d = new Object3D();
  private cam = { x: 0, y: 0, z: 0 };
  private lines = new Map<number, Line>();
  private pegs = new Float32Array(land.strung().length * land.PEGS * EACH);
  private pegAt = new Float32Array(land.strung().length * land.PEGS).fill(-9);
  private fallen = new Map<number, { kind: number; way: number; stamp: number }>();
  private stamp = 0;
  /** Planes that stir the air this frame: where each is and how it moves. */
  private movers = new Float32Array(16 * 6);
  private moverN = 0;
  private counts = new Uint8Array(land.KINDS);
  /** Every way to dye each kind: a color, the pattern's color, and the pattern. */
  private dyes = LAUNDRY.map(g =>
    g.ways.map(([print, base, other]) => {
      const a = new Color(base);
      const b = new Color(other);
      return [a.r, a.g, a.b, b.r, b.g, b.b, print];
    }),
  );
  private mids = LAUNDRY.map(g => Math.max(...g.sheets.map(s => s.left.at(-1)![1])) / 2 + 0.005);
  private wide = LAUNDRY.map(
    g => Math.max(...g.sheets.flatMap(s => [...s.left, ...s.right].map(p => Math.abs(p[0])))) + 0.01,
  );
  /** `mat` is what planes are painted with. */
  constructor(scene: Scene, mat: Material) {
    const map = sewn();
    const cloth = painted({
      craft: true,
      side: DoubleSide,
      uniforms: { sewn: { value: map }, toSun: weather.toSun },
      head: HEAD,
      normal: BEND,
      vertex: PLACE,
      pixel: PRINTS,
      tint: DYE,
    });
    const batch = (g: BufferGeometry, most: number): Batch => {
      const mesh = new InstancedMesh(g, cloth, most);
      const more = (name: string, size = 4) => {
        const a = new InstancedBufferAttribute(new Float32Array(most * size), size);
        g.setAttribute(name, a);
        return a;
      };
      const wave = more('wave');
      const dye = more('dye');
      const way = more('way');
      const cut = more('cut', 2);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      this.trash.push(g, mesh);
      const all = [mesh.instanceMatrix, mesh.instanceColor, wave, dye, way, cut];
      for (const a of all) a.setUsage(DynamicDrawUsage);
      return {
        mesh,
        most,
        n: 0,
        mat: mesh.instanceMatrix.array as Float32Array,
        tint: mesh.instanceColor.array as Float32Array,
        wave: wave.array as Float32Array,
        dye: dye.array as Float32Array,
        way: way.array as Float32Array,
        cut: cut.array as Float32Array,
        all,
      };
    };
    this.near = batch(swatch(10, 11, true), NEAR);
    this.far = batch(swatch(5, 6, false), FAR);
    // A length of rope is a bend between two places, three-sided.
    const geo = new InstancedBufferGeometry();
    const pos: number[] = [];
    const idx: number[] = [];
    const LONG = 6;
    const more = (name: string, size: number) => {
      const a = new InstancedBufferAttribute(new Float32Array(ROPES * size), size).setUsage(
        DynamicDrawUsage,
      ) as InstancedBufferAttribute;
      geo.setAttribute(name, a);
      return a;
    };
    for (let i = 0; i <= LONG; i++) {
      for (let k = 0; k < 3; k++) pos.push(Math.cos(k * 2.0944), Math.sin(k * 2.0944), i / LONG);
    }
    for (let i = 0; i < LONG; i++) {
      for (let k = 0; k < 3; k++) {
        const a = i * 3 + k;
        const b = i * 3 + ((k + 1) % 3);
        idx.push(a, b, a + 3, b, b + 3, a + 3);
      }
    }
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(pos), 3));
    geo.setIndex(idx);
    geo.instanceCount = 0;
    const rope = painted({
      craft: true,
      color: C.ROPE,
      side: DoubleSide,
      head: 'attribute vec4 from4, to4; attribute vec3 mid; varying float vInk;',
      pixel: 'varying float vInk;',
      tint: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .03, .06), smoothstep(.55, .85, vInk));',
      normal:
        'float t = position.z; vec3 way3 = normalize(mix(mid - from4.xyz, to4.xyz - mid, t) + 1e-5), side = normalize(cross(way3, vec3(.02, 1., .03))); objectNormal = side * position.x + cross(side, way3) * position.y;',
      // Never thinner than a line of ink, or it would come and go from one pixel to the next. From where it would be,
      // it is one: too thin for a color and an outline both.
      vertex:
        'transformed = mix(mix(from4.xyz, mid, t), mix(mid, to4.xyz, t), t); float r4 = mix(from4.w, to4.w, t), ink4 = length((viewMatrix * vec4(transformed, 1.)).xyz) / projectionMatrix[1][1] * .0024; vInk = ink4 / r4; transformed += objectNormal * max(r4, ink4);',
    });
    this.ropes = { geo, a: more('from4', 4), b: more('to4', 4), mid: more('mid', 3), n: 0, mesh: new Mesh(geo, rope) };
    this.ropes.mesh.frustumCulled = false;
    scene.add(this.ropes.mesh);
    const few = (g: BufferGeometry, most: number) => {
      const m = new InstancedMesh(g, mat, most);
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      scene.add(m);
      this.trash.push(g, m);
      return m;
    };
    this.pins = few(pin(), PINS);
    this.knots = few(knot(), KNOTS);
    this.trash.push(map, cloth, geo, rope);
  }
  begin(cam: Vector3) {
    this.near.n = this.far.n = this.ropes.n = this.pinN = this.knotN = this.moverN = 0;
    this.stamp++;
    this.cam.x = cam.x;
    this.cam.y = cam.y;
    this.cam.z = cam.z;
    for (const { a, b } of land.strung()) this.bend(a[0], a[1], a[2], b[0], b[1], b[2], 1.4, 0.075, 0.075);
  }
  /**
   * One piece. It swings `sx` to its own right and `sz` toward its face, flaps as hard as `flap`, and is `free` when
   * nothing holds it.
   */
  private piece(
    kind: number,
    way: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    size: number,
    phase: number,
    flap: number,
    sx: number,
    sz: number,
    free: number,
    seed: number,
  ) {
    const k = kind % LAUNDRY.length;
    const c = this.cam;
    const b =
      this.near.n < NEAR && (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 < AWAY * AWAY ? this.near : this.far;
    if (b.n >= b.most) return;
    const n = b.n++;
    const { d } = this;
    const dyes = this.dyes[k];
    const dye = dyes[nth(way, dyes.length)];
    const i = n * 4;
    d.position.set(x, y, z);
    d.rotation.set(pitch, yaw, roll, 'YXZ');
    d.scale.setScalar(size);
    d.updateMatrix();
    d.matrix.toArray(b.mat, n * 16);
    b.tint[n * 3] = dye[0];
    b.tint[n * 3 + 1] = dye[1];
    b.tint[n * 3 + 2] = dye[2];
    b.dye[i] = dye[3];
    b.dye[i + 1] = dye[4];
    b.dye[i + 2] = dye[5];
    b.dye[i + 3] = dye[6];
    b.wave[i] = phase;
    b.wave[i + 1] = flap;
    b.wave[i + 2] = sx;
    b.wave[i + 3] = sz;
    b.way[i] = k;
    b.way[i + 1] = free;
    b.way[i + 2] = seed % 7;
    b.way[i + 3] = this.mids[k];
    b.cut[n * 2] = this.wide[k];
    b.cut[n * 2 + 1] = LAUNDRY[k].pins;
  }
  /** A piece on its own. */
  laundry(c: Cloth) {
    this.piece(
      c.kind,
      c.seed,
      c.x,
      c.y,
      c.z,
      c.yaw,
      c.pitch ?? 0,
      c.roll ?? 0,
      c.size,
      c.yaw * 2 + c.seed,
      0.9,
      c.held ? (c.blow ?? 0) * 0.5 : 0,
      0,
      c.held ? 0 : 1,
      c.seed,
    );
  }

  /** A line that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.lines, from, to);
  }
  /**
   * The line behind a plane, from the hook under its tail to the knot at its end. Your own is let shrink away between
   * the two distances in `hide`, where it nears the camera.
   */
  trail(
    id: number,
    p: Drawn,
    kinds: string,
    hide: readonly [number, number] | null,
    fast: boolean,
    dt: number,
    worn?: Worn,
  ) {
    let l = this.lines.get(id);
    if (!l) this.lines.set(id, (l = { s: new Float32Array(32 * EACH), n: 0, phase: id, stamp: 0, cut: CRACK }));
    const { cam, counts } = this;
    const { s } = l;
    const h = p.hang;
    const n = Math.min(kinds.length, 32);
    const calm = still() ? 0.3 : 1;
    const step = Math.min(dt, 0.04);
    const air = clamp(p.v / CRUISE, 0, 1.7);
    // Away for a moment, or somewhere new: nothing is left of how it hung.
    if (l.stamp !== this.stamp - 1) {
      l.n = 0;
      l.cut = CRACK;
    }
    if (n < l.n) l.cut = 0;
    l.cut += dt;
    l.stamp = this.stamp;
    l.n = Math.min(l.n, n);
    l.phase += step * calm * (4 + 3.6 * air * air);
    const sn = Math.sin(p.yaw);
    const cs = Math.cos(p.yaw);
    const cp = Math.cos(p.pitch);
    const whip = (0.06 + 0.045 * air * air) * calm;
    if (this.moverN < 16)
      this.movers.set([p.x, p.y, p.z, -sn * cp * p.v, Math.sin(p.pitch) * p.v, -cs * cp * p.v], this.moverN++ * 6);
    // The end of the rope so far.
    let x = p.x + sn * cp * 3.86;
    let y = p.y - Math.sin(p.pitch) * 3.86 - 0.1;
    let z = p.z + cs * cp * 3.86;
    let k = 1;
    let tx = -sn * cp;
    let ty = Math.sin(p.pitch);
    let tz = -cs * cp;
    counts.fill(0);
    for (let i = 0; i < n; i++) {
      const o = 3 + i * 3;
      const e = i * EACH;
      const kind = +kinds[i];
      const seed = worn ? worn(id, i, kind) : counts[kind]++;
      const wave = Math.sin(l.phase - i * 0.9) * whip;
      const hx = h[o] + cs * wave * 1.4;
      const hy = h[o + 1] + Math.sin(l.phase * 0.83 - i * 0.7 + 1) * whip * 1.4;
      const hz = h[o + 2] - sn * wave * 1.4;
      k = hide ? clamp((Math.hypot(hx - cam.x, hy - cam.y, hz - cam.z) - hide[0]) / (hide[1] - hide[0]), 0, 1) : 1;
      // Which way the line runs here, toward the plane, and how it bends.
      const a = i ? o - 3 : 0;
      const b = i < n - 1 ? o + 3 : o;
      const ax = h[a] - h[b];
      const ay = h[a + 1] - h[b + 1];
      const az = h[a + 2] - h[b + 2];
      const al = Math.hypot(ax, ay, az) || 1;
      const bx = i ? tx - ax / al : 0;
      const bz = i ? tz - az / al : 0;
      if (al > 0.01) {
        tx = ax / al;
        ty = ay / al;
        tz = az / al;
      }
      const along = Math.atan2(-tz, tx);
      const look = Math.atan2(cam.x - hx, cam.z - hz);
      const fresh = i >= l.n;
      if (fresh) {
        s.fill(0, e, e + EACH);
        s[e + PHASE] = i * 1.3 + id;
        s[e + SIDE] = Math.abs(angle(look - along)) > Math.PI / 2 ? -1 : 1;
        s[e + YAW] = along;
      }
      // It lies along the line, but turns enough to show its face to whoever is looking, never its edge. Whichever side
      // is nearer will do.
      let off = angle(look - along - (s[e + SIDE] < 0 ? Math.PI : 0));
      if (Math.abs(off) > 1.75) {
        s[e + SIDE] *= -1;
        off = angle(off + Math.PI);
      }
      const room = hide ? FACING_OWN : FACING;
      const turn = Math.abs(off) > room ? Math.sign(off) * (Math.abs(off) - room) : 0;
      const yaw = (s[e + YAW] = angle(
        s[e + YAW] +
          angle(along + turn + Math.sin(l.phase * 0.31 + i * 1.7) * 0.07 * calm - s[e + YAW]) *
            (fresh ? 1 : 1 - Math.exp(-step * 9)),
      ));
      // Blown back by the air and thrown out in turns, on a spring, so it overshoots and settles.
      const heavy = 1 + ((i * 7 + kind) % 5) * 0.09;
      let we = -tx * 0.62 * air * air - bx * 7 * air;
      let ws = -tz * 0.62 * air * air - bz * 7 * air;
      const wl = Math.hypot(we, ws);
      const soft = 1 / Math.sqrt(1 + (wl / 1.05) ** 2);
      we *= soft;
      ws *= soft;
      if (fresh) {
        s[e + EAST] = we * 0.4;
        s[e + SOUTH] = ws * 0.4;
      }
      s[e + VE] += (((we - s[e + EAST]) * 46) / heavy - s[e + VE] * 4.6) * step;
      s[e + VS] += (((ws - s[e + SOUTH]) * 46) / heavy - s[e + VS] * 4.6) * step;
      s[e + EAST] = clamp(s[e + EAST] + s[e + VE] * step, -1.3, 1.3);
      s[e + SOUTH] = clamp(s[e + SOUTH] + s[e + VS] * step, -1.3, 1.3);
      s[e + PHASE] += step * calm * (3 + 5.5 * air * air + (fast ? 3 : 0));
      s[e + AGE] = seed < 0 ? 1 : s[e + AGE] + dt;
      const flap = (0.35 + 0.5 * air * air) * (calm < 1 ? 0.5 : 1);
      const size = 1.5 * k * shown(s[e + AGE]);
      const c = Math.cos(yaw);
      const q = Math.sin(yaw);
      const up = Math.asin(clamp(ty, -1, 1)) * Math.cos(angle(yaw - along));
      const hold = LAUNDRY[kind].pins * size;
      const w = hold * Math.cos(up);
      const v = hold * Math.sin(up);
      if (k > 0.02) {
        if (seed >= 0)
          this.piece(
            kind,
            seed,
            hx,
            hy,
            hz,
            yaw,
            0,
            up,
            size,
            s[e + PHASE],
            flap,
            (s[e + EAST] * c - s[e + SOUTH] * q) * (hide ? 0.4 : 1),
            s[e + EAST] * q + s[e + SOUTH] * c,
            0,
            i * 5 + kind,
          );
        const r = 0.03 + 0.022 * k;
        this.bend(x, y, z, hx + c * w, hy + v, hz - q * w, i ? 0.17 : 0.3, r, r);
        this.bend(hx + c * w, hy + v, hz - q * w, hx - c * w, hy - v, hz + q * w, 0.012, r, r);
      }
      x = hx - c * w;
      y = hy - v;
      z = hz + q * w;
    }
    l.n = n;
    if (k <= 0.02) return;
    // What is left over, a knot so nothing slips off, and two loose ends. Just cut, it is longer, and cracks like a
    // whip.
    const u = l.cut / CRACK;
    const r = 0.028 + 0.022 * k;
    const side = Math.sin(l.phase * 1.1) * whip * 2;
    let ex = x;
    let ey = y;
    let ez = z;
    if (u < 1) {
      for (let i = 1; i <= BENDS; i++) {
        const g = i / BENDS;
        const long = (1.2 + 6 * (1 - u) ** 0.7) * g;
        const lash = Math.sin(g * 5.5 - l.cut * 27) * 1.9 * g * (1 - u) * calm;
        const X = x - tx * long + cs * lash * 0.4;
        const Y = y - ty * long + lash - 0.22 * g;
        const Z = z - tz * long - sn * lash * 0.4;
        if (hide && Math.hypot(X - cam.x, Y - cam.y, Z - cam.z) < hide[0]) return;
        this.bend(ex, ey, ez, X, Y, Z, 0, r, r);
        ex = X;
        ey = Y;
        ez = Z;
      }
    } else {
      const long = n ? 1.1 : 1.5;
      ex = x - tx * long + cs * side;
      ey = y - ty * long - 0.22 + Math.cos(l.phase * 0.9) * whip * 2;
      ez = z - tz * long - sn * side;
      this.bend(x, y, z, ex, ey, ez, 0.12, r, r);
    }
    this.knot(ex, ey, ez, p.yaw + side, 1.1 * k);
    for (const q of [-1, 1]) {
      const f = Math.sin(l.phase * 1.7 + q) * 0.12;
      this.bend(
        ex,
        ey,
        ez,
        ex - tx * 0.5 + cs * (q * 0.13 + f),
        ey - ty * 0.5 - 0.1 + f * q,
        ez - tz * 0.5 - sn * (q * 0.13 + f),
        -0.05 * q,
        r * 0.9,
        r * 0.35,
      );
    }
  }
  /** What hangs on the island, by its number there. The breeze stirs it, and a plane going by whips it up. */
  peg(i: number, now: number, dt: number) {
    const line = land.strung()[Math.floor(i / land.PEGS)];
    const g = line.pegs[i % land.PEGS];
    const e = i * EACH;
    const s = this.pegs;
    const calm = still() ? 0.3 : 1;
    const step = Math.min(dt, 0.04);
    const m = this.movers;
    // Hung out again: it drops into place.
    if (now - this.pegAt[i] > 1) {
      s.fill(0, e, e + EACH);
      s[e + PHASE] = i * 2.1;
      s[e + AGE] = this.pegAt[i] < 0 ? 1 : 0;
    }
    this.pegAt[i] = now;
    const gust = 0.5 + 0.35 * Math.sin(now * 0.7 - g.x * 0.021 - g.z * 0.013) + 0.15 * Math.sin(now * 1.9 - g.x * 0.05);
    let we = 0.34 * gust;
    let ws = 0.2 * gust;
    let stir = 0;
    for (let k = 0; k < this.moverN * 6; k += 6) {
      const d = Math.hypot(m[k] - g.x, m[k + 1] - g.y, m[k + 2] - g.z);
      if (d < 26) {
        const f = (1 - d / 26) ** 2;
        stir += f;
        we += m[k + 3] * f * 0.075;
        ws += m[k + 5] * f * 0.075;
      }
    }
    s[e + STIR] = Math.max(s[e + STIR] - step * 0.55, Math.min(1.5, stir * 2));
    s[e + VE] += ((we - s[e + EAST]) * 26 - s[e + VE] * 2.6) * step * calm;
    s[e + VS] += ((ws - s[e + SOUTH]) * 26 - s[e + VS] * 2.6) * step * calm;
    s[e + EAST] = clamp(s[e + EAST] + s[e + VE] * step * calm, -1.45, 1.45);
    s[e + SOUTH] = clamp(s[e + SOUTH] + s[e + VS] * step * calm, -1.45, 1.45);
    s[e + PHASE] += step * calm * (2.6 + gust * 1.6 + s[e + STIR] * 6);
    s[e + AGE] += dt;
    const c = Math.cos(line.yaw);
    const q = Math.sin(line.yaw);
    const at = (((i % land.PEGS) - (land.PEGS - 1) / 2) / (land.PEGS - 1)) * 1.6;
    this.piece(
      g.kind,
      i,
      g.x,
      g.y - 0.05,
      g.z,
      line.yaw,
      0,
      Math.atan((2.8 * at) / 24),
      2.7 * shown(s[e + AGE]),
      s[e + PHASE],
      (0.4 + 0.3 * gust + s[e + STIR] * 0.5) * (calm < 1 ? 0.6 : 1),
      s[e + EAST] * c - s[e + SOUTH] * q,
      s[e + EAST] * q + s[e + SOUTH] * c,
      0,
      i,
    );
  }
  /**
   * Something cut loose, where it is and so long after: thrown over once or twice, then sailing from side to side on
   * the air until it is down.
   */
  drop(l: Loose, a: { x: number; y: number; z: number; down: boolean; age: number }, seed = -1) {
    const t = a.age;
    const calm = still() ? 0.35 : 1;
    const f = this.fallen;
    let mine = f.get(l.id);
    // Dyed as those cut from the front of a line are, so that most keep their color as they come loose.
    if (!mine) {
      let way = 0;
      if (seed < 0) {
        for (const o of f.values()) {
          if (o.kind === l.kind) way++;
        }
      }
      f.set(l.id, (mine = { kind: l.kind, way: seed < 0 ? way : seed, stamp: 0 }));
    }
    mine.stamp = this.stamp;
    const look = Math.atan2(this.cam.x - a.x, this.cam.z - a.z);
    const over = 6.283 * Math.exp(-2.1 * t) * (l.id % 2 ? 1 : -1) * calm;
    const lie = a.down ? -0.85 : 0;
    const fresh = Math.exp(-t * 7);
    const up = t < 1.4 ? Math.sin((t / 1.4) * Math.PI) * (2.4 + (l.id % 3) * 1.1) * calm : 0;
    this.piece(
      l.kind,
      mine.way,
      a.x,
      a.y + 0.5 - fresh * 1.2 + up,
      a.z,
      look + (Math.sin(t * 1.1 + l.id) * 0.6 + over * 0.3) * calm,
      lie + (a.down ? 0.1 : 0.5) * Math.sin(t * 1.6 + l.id * 2) * calm + over,
      (a.down ? 0.1 : -0.7) * Math.cos(t * 1.9 + l.id) * calm,
      2 - fresh * 0.5,
      t * 7 * calm + l.id * 2,
      a.down ? 0.45 : 0.9,
      0,
      0,
      1,
      l.id,
    );
  }

  /** A straight length of rope. */
  rope(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r = 0.05) {
    this.bend(ax, ay, az, bx, by, bz, 0, r, r);
  }
  /** One that sags by `slack` in the middle, and is `r` thick at one end and `q` at the other. */
  private bend(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    slack: number,
    r: number,
    q: number,
  ) {
    const o = this.ropes;
    const n = o.n;
    if (n >= ROPES) return;
    o.n++;
    o.a.setXYZW(n, ax, ay, az, r);
    o.b.setXYZW(n, bx, by, bz, q);
    o.mid.setXYZ(n, (ax + bx) / 2, (ay + by) / 2 - slack * 2, (az + bz) / 2);
  }
  private knot(x: number, y: number, z: number, yaw: number, size: number) {
    if (this.knotN >= KNOTS) return;
    const { d } = this;
    d.position.set(x, y, z);
    d.rotation.set(0, yaw, 0);
    d.scale.setScalar(size);
    d.updateMatrix();
    this.knots.setMatrixAt(this.knotN++, d.matrix);
  }
  clothespin(x: number, y: number, z: number, yaw: number, pitch: number, spin: number) {
    if (this.pinN >= PINS) return;
    const { d } = this;
    d.position.set(x, y, z);
    d.rotation.set(pitch, yaw, spin, 'XYZ');
    d.scale.setScalar(1.5);
    d.updateMatrix();
    this.pins.setMatrixAt(this.pinN++, d.matrix);
  }
  /** Once everything is in, before it is drawn. */
  end() {
    const send = (a: InstancedBufferAttribute, n: number) => {
      if (!n) return;
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    };
    for (const b of [this.near, this.far]) {
      b.mesh.count = b.n;
      for (const a of b.all) send(a, b.n);
    }
    this.pins.count = this.pinN;
    send(this.pins.instanceMatrix, this.pinN);
    this.knots.count = this.knotN;
    send(this.knots.instanceMatrix, this.knotN);
    const { a, b, mid, n, geo } = this.ropes;
    geo.instanceCount = n;
    send(a, n);
    send(b, n);
    send(mid, n);
    for (const [id, m] of this.fallen) {
      if (m.stamp < this.stamp) this.fallen.delete(id);
    }
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() {
    return [this.near.mesh, this.far.mesh, this.pins, this.knots];
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
