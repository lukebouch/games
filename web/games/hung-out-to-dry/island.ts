// The land, its trees and the sea round it, worked out once and kept for rematches.
import { Box3, BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, InstancedMesh, LinearFilter, Mesh, Object3D, PlaneGeometry, RedFormat, ShaderMaterial, Sphere, Vector3, type Material, type Scene } from 'three';
import * as C from './look.ts';
import * as L from './land.ts';
import { CLOUDS, HEAVEN, TONE, painted, weather } from './paint.ts';
import { V } from './craft.ts';

/** The land is drawn in squares of so many cells, coarser further off. */
const PER = 50, SQUARES = L.CELLS / PER, FINE = 430;
export type Built = { land: { geo: BufferGeometry; fine: BufferAttribute; rough: BufferAttribute; mid: Vector3 }[]; trees: Float32Array[]; heights: DataTexture; shade: DataTexture };
let built: Built | null = null;

/** Where the land keeps the sun off itself, softly, by walking from each place toward it. */
function* shadow(): Generator<number, DataTexture> {
  const M = L.CELLS, d = new Uint8Array(M * M), l = Math.hypot(...C.SUN), [sx, sy, sz] = C.SUN.map(n => n / l), rise = sy / Math.hypot(sx, sz), fx = sx / Math.hypot(sx, sz), fz = sz / Math.hypot(sx, sz);
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) {
      const x = ((i + 0.5) / M - 0.5) * L.SIZE, z = ((j + 0.5) / M - 0.5) * L.SIZE, y = Math.max(0, L.ground(x, z)) + 0.6;
      let light = 1;
      for (let t = 5; t < 620 && light > 0; t *= 1.11) { const up = y + t * rise; if (up > 345) break; light = Math.min(light, 0.5 + (up - L.ground(x + fx * t, z + fz * t)) / (t * 0.09 + 2.5)); }
      d[j * M + i] = Math.max(0, Math.min(1, light)) * 255;
    }
    if (j % 16 === 0) yield 0.75 + 0.15 * j / M;
  }
  const tex = new DataTexture(d, M, M, RedFormat);
  tex.minFilter = tex.magFilter = LinearFilter; tex.needsUpdate = true;
  return tex;
}
/** Works out the ground, its light and where the trees are, a little at a time. Says how far it has got. Kept for rematches. */
export function* build(): Generator<number, Built> {
  if (built) return built;
  const land: Built['land'] = [], n = PER + 1;
  for (let sj = 0; sj < SQUARES; sj++) for (let si = 0; si < SQUARES; si++) {
    const pos: number[] = [], nor = new Int8Array(n * n * 4);
    let top = -99, low = 999;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = si * PER + i, b = sj * PER + j, y = L.corner(a, b), e = (p: number) => Math.max(0, Math.min(L.CELLS, p));
      top = Math.max(top, y); low = Math.min(low, y);
      const nx = L.corner(e(a - 1), b) - L.corner(e(a + 1), b), nz = L.corner(a, e(b - 1)) - L.corner(a, e(b + 1)), l = Math.hypot(nx, 2 * L.STEP, nz);
      pos.push(a * L.STEP - L.HALF, y, b * L.STEP - L.HALF); nor.set([nx / l * 127, 2 * L.STEP / l * 127, nz / l * 127, 0], (j * n + i) * 4);
    }
    yield (sj * SQUARES + si) / SQUARES / SQUARES * 0.7;
    if (top < -1.5) continue;
    // A skirt round the edge hides where a fine square meets a coarse one.
    const rim: number[] = [];
    for (let i = 0; i < PER; i++) rim.push(i);
    for (let j = 0; j < PER; j++) rim.push(j * n + PER);
    for (let i = PER; i > 0; i--) rim.push(PER * n + i);
    for (let j = PER; j > 0; j--) rim.push(j * n);
    const N = n * n, all = new Float32Array((N + rim.length) * 3), facing = new Int8Array((N + rim.length) * 4);
    all.set(pos); facing.set(nor);
    rim.forEach((r, i) => { all.set([pos[r * 3], pos[r * 3 + 1] - 9, pos[r * 3 + 2]], (N + i) * 3); facing.set(nor.subarray(r * 4, r * 4 + 4), (N + i) * 4); });
    const faces = (s: number) => {
      const f: number[] = [], y = (k: number) => pos[k * 3 + 1];
      for (let j = 0; j < PER; j += s) for (let i = 0; i < PER; i += s) {
        // Folded along whichever way is flatter, so slopes across the squares have no teeth.
        const a = j * n + i, b = a + s, c = a + s * n, d = c + s;
        if (Math.abs(y(a) - y(d)) < Math.abs(y(b) - y(c))) f.push(a, c, d, a, d, b); else f.push(a, c, b, b, c, d);
      }
      for (let i = 0; i < rim.length; i += s) { const j = (i + s) % rim.length; f.push(rim[i], rim[j], N + i, rim[j], N + j, N + i); }
      return new BufferAttribute(new Uint16Array(f), 1);
    };
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(all, 3)); geo.setAttribute('normal', new BufferAttribute(facing, 4, true));
    geo.boundingBox = new Box3(V(pos[0], low - 9, pos[2]), V(pos[(N - 1) * 3], top, pos[(N - 1) * 3 + 2])); geo.boundingSphere = geo.boundingBox.getBoundingSphere(new Sphere());
    land.push({ geo, fine: faces(1), rough: faces(2), mid: geo.boundingSphere.center });
  }
  const shade = yield* shadow();
  const r = L.rng(31), trees: number[][] = Array.from({ length: 64 }, () => []), homes = L.houses();
  let count = 0;
  for (let i = 0; i < 70000 && count < 11000; i++) {
    const x = (r() - 0.5) * 1100, z = 450 - r() * 950, y = L.ground(x, z), a = r(), b = r(), c = r();
    if (i % 8000 === 0) yield 0.9 + 0.07 * i / 70000;
    if (y < 4 || y > 95 || Math.abs(L.ground(x + 2, z) - y) + Math.abs(L.ground(x, z + 2) - y) > 4.5 || L.lumps(x * 0.02, (z - 560) * 0.02) < 0.44 || homes.some(h => Math.abs(h.x - x) < 5 && Math.abs(h.z - z) < 5)) continue;
    trees[Math.floor((z + L.HALF) / L.SIZE * 8) * 8 + Math.floor((x + L.HALF) / L.SIZE * 8)].push(x, y, z, 0.6 + a * 0.8, b * 6, 0.75 + c * 0.4, count++ % 3);
  }
  const M = 400, d = new Uint16Array(M * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) d[j * M + i] = DataUtils.toHalfFloat(L.ground(((i + 0.5) / M - 0.5) * L.SIZE, ((j + 0.5) / M - 0.5) * L.SIZE));
  const heights = new DataTexture(d, M, M, RedFormat, HalfFloatType);
  heights.minFilter = heights.magFilter = LinearFilter; heights.needsUpdate = true;
  yield 0.97;
  return (built = { land, trees: trees.map(t => new Float32Array(t)), heights, shade });
}
/** Sand by the water, then grass, rock where it is steep, and snow on high ledges. */
const GROUND = `float wide = texture2D(noise, vAt.xz * .0063).r - .48, q = wide * .75 + (texture2D(noise, vAt.zx * .021).r - .48) * .4, ny = normalize(vUp).y;
vec3 k = mix(land[1], land[2], smoothstep(-.2, .2, q)); vec3 rock = land[3] * (.78 + .46 * texture2D(noise, vec2((vAt.x + vAt.z * 1.3) * .011, vAt.y * .0035)).r); k = mix(k, rock, smoothstep(.8, .62, ny + q * .15)); k = mix(k, land[4], smoothstep(105., 135., vAt.y + q * 60.) * smoothstep(.42, .62, ny));
k = mix(land[0], k, smoothstep(1.2, 2., vAt.y - q * 3.)); diffuseColor.rgb = k * (1. + q * .35 + (texture2D(noise, vAt.xz * .075).r - .48) * .3);`;
/** A pine: cones without bottoms, drawn as one. */
function pine(sides: number, layers: number[][]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const [w, h, y] of layers) for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2, n = pos.length / 3, l = Math.hypot(h, w), f = (t: number) => [Math.cos(t) * h / l, w / l, Math.sin(t) * h / l];
    pos.push(Math.cos(a) * w, y - h / 2, Math.sin(a) * w, 0, y + h / 2, 0, Math.cos(b) * w, y - h / 2, Math.sin(b) * w); nor.push(...f(a), ...f((a + b) / 2), ...f(b)); idx.push(n, n + 1, n + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx);
  return g;
}
/** All of it in a scene. */
export class Island {
  private land: { mesh: Mesh; of: Built['land'][number] }[] = [];
  /** By the square they stand in. */
  readonly woods: { near: InstancedMesh; far: InstancedMesh; x: number; z: number }[] = [];
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, b: Built, noise: DataTexture, time: { value: number }) {
    const { trash } = this;
    const shade = { value: b.shade };
    const mat = painted({ shade, uniforms: { noise: { value: noise }, land: { value: C.LAND.map(c => new Color(c)) } }, head: 'varying vec3 vUp;', normal: 'vUp = normal;', pixel: 'varying vec3 vUp; uniform sampler2D noise; uniform vec3 land[5];', tint: GROUND });
    trash.push(mat);
    for (const of of b.land) {
      const g = new BufferGeometry();
      for (const k of ['position', 'normal'] as const) g.setAttribute(k, of.geo.attributes[k]);
      g.boundingSphere = of.geo.boundingSphere; g.setIndex(of.rough);
      const m = new Mesh(g, mat); m.receiveShadow = true; this.land.push({ mesh: m, of }); scene.add(m); trash.push(g);
    }
    const near = pine(8, [[1.5, 4, 2.2], [1.15, 3.4, 4], [0.75, 2.8, 5.8]]), far = pine(5, [[1.5, 4.6, 2.4], [1, 4.2, 5.2]]), leaf = painted({ shade }), d = new Object3D(), c = new Color();
    trash.push(near, far, leaf);
    for (const t of b.trees) if (t.length) {
      const n = t.length / 7, a = new InstancedMesh(near, leaf, n), f = new InstancedMesh(far, leaf, n);
      for (let i = 0; i < n; i++) {
        const [x, y, z, k, turn, light, tint] = t.subarray(i * 7, i * 7 + 7);
        d.position.set(x, y, z); d.rotation.y = turn; d.scale.setScalar(k); d.updateMatrix(); a.setMatrixAt(i, d.matrix); a.setColorAt(i, c.set(C.TREES[tint]).multiplyScalar(light));
      }
      f.instanceMatrix = a.instanceMatrix; f.instanceColor = a.instanceColor;
      a.computeBoundingSphere(); f.boundingSphere = a.boundingSphere;
      a.receiveShadow = f.receiveShadow = f.castShadow = true;
      scene.add(a, f); this.woods.push({ near: a, far: f, x: a.boundingSphere!.center.x, z: a.boundingSphere!.center.z }); trash.push(a, f);
    }
    const water = new Mesh(new PlaneGeometry(9000, 9000), new ShaderMaterial({
      uniforms: { ...weather, hm: { value: b.heights }, noise: { value: noise }, time, sun: { value: V(...C.SUN).normalize() }, sc: { value: new Color(C.LIGHT.sun) }, deep: { value: new Color(C.WATER.deep) }, shal: { value: new Color(C.WATER.shallow) }, haze: { value: new Color(C.LIGHT.haze) }, rose: { value: new Color(C.LIGHT.rose) }, top: { value: new Color(C.LIGHT.top) }, foam: { value: new Color(C.WATER.foam) } },
      vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `${TONE}${CLOUDS}${HEAVEN}
varying vec3 w; uniform sampler2D hm, noise; uniform vec3 sun, sc, deep, shal, haze, rose, top, foam; uniform float time;
float lumps(vec2 p) { return texture2D(noise, p).r * .6 + texture2D(noise, mat2(.8, .6, -.6, .8) * p * 1.73 + .31).r * .4; }
void main() {
  float d = distance(w, cameraPosition); vec2 u = w.xz / ${L.SIZE.toFixed(1)} + .5; vec2 e = abs(u - .5);
  float h = max(e.x, e.y) > .495 ? ${L.DEEP.toFixed(1)} : texture2D(hm, u).r, k = 1. / (1. + d * .004);
  vec2 q = w.xz * .02 + time * vec2(.004, .006); float s = .0125, a = lumps(q), bx = lumps(q + vec2(s, 0.)), bz = lumps(q + vec2(0., s));
  vec3 n = normalize(vec3((a - bx) * 2.4 * k, 1., (a - bz) * 2.4 * k)), v = normalize(cameraPosition - w); float fr = .1 + .73 * pow(1. - max(dot(n, v), 0.), 5.);
  float cl = clouded(w); vec3 c = mix(deep, shal, smoothstep(-20., -1., h) * .85) * (1. - .22 * cl); c += sc * 1.2 * (1. - .85 * cl) * pow(max(dot(reflect(-v, n), sun), 0.), 130.);
  float f = smoothstep(-3.2, -.3, h + (lumps(w.xz * .015 + time * .006) - .5) * 5. + sin(time * .8) * .25); c = mix(c, foam, f * .75);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + .16; c = mix(toned(c), heaven(r), fr); c = mix(c, toned(haze), min(1., aerial(d) + valleyMist(w, d)));
  c = mix(c, toned(mix(rose, top, .38)), smoothstep(300., 1500., d) * .8); gl_FragColor = vec4(mix(c, heaven(vec3(-v.x, 0., -v.z)), max(smoothstep(.1, .012, v.y) * smoothstep(400., 1500., d), smoothstep(2000., 4300., d))), 1.);
}` }));
    water.rotation.x = -Math.PI / 2; scene.add(water); trash.push(water.geometry, water.material as Material);
  }
  /** Finer nearer the camera. The frame that draws the shadows has every tree in it. */
  update(p: Vector3, shadows: boolean) {
    for (const { mesh, of } of this.land) { const fine = Math.hypot(of.mid.x - p.x, of.mid.z - p.z) < FINE, want = fine && !shadows ? of.fine : of.rough; if (mesh.geometry.index !== want) mesh.geometry.setIndex(want); }
    for (const w of this.woods) { const close = !shadows && Math.hypot(w.x - p.x, w.z - p.z) < 260; w.near.visible = close; w.far.visible = !close; }
  }
  dispose() { for (const t of this.trash) t.dispose(); }
}
