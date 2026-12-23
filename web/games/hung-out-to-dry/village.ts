// What people have put on the island: houses, the bridge, and poles for the washing.
import { Matrix4, Mesh, PlaneGeometry, ShaderMaterial, type DataTexture, type Material, type Scene, type Texture, type Vector3 } from 'three';
import * as C from './look.ts';
import * as L from './land.ts';
import { painted } from './paint.ts';
import { Parts, V } from './craft.ts';
import { Creatures } from './creatures.ts';
import { Fleet } from './fleet.ts';
import { FIELDS, inField } from './grounds.ts';
import { FLUES, boathouse, church, field, homes, jetty, lighthouse, row, type Building } from './homes.ts';
import { Smoke } from './smoke.ts';

/** All that stands still, by which bank it is on and how far up the fjord, and the glass in it with a light on behind. */
function village() {
  const kinds = homes(), hut = boathouse(), nave = church(), tower = lighthouse(), r = L.rng(17), lit = new Parts(), dark = new Parts();
  const lots: Parameters<typeof row>[0][] = [[], [], [], []], trash = [...kinds, hut, nave, tower].map(b => b.geo);
  const put = (b: Building, x: number, y: number, z: number, yaw: number, walls?: string, on = 0.6) => {
    const at = new Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    lots[(x > L.fjord(z) ? 1 : 0) + (z > 200 ? 2 : 0)].push({ geo: b.geo, at, walls });
    for (const [px, py, pz, turn, w, h] of b.panes) { const g = new PlaneGeometry(w, h); if (r() < on) lit.add(g, '#ffffff', { x: px, y: py, z: pz, ry: turn }, at); else dark.add(g, '#4a4468', { x: px, y: py, z: pz, ry: turn }, at); }
  };
  for (const h of L.houses()) put(kinds[homeOf(h)], h.x, h.y, h.z, h.yaw, C.HOUSES[h.kind % 4]);
  // Their fronts are toward -z, and the way out to sea is the other way about.
  for (const q of L.quays()) {
    put(hut, q.x, q.y, q.z, q.yaw + Math.PI, C.HOUSES[q.z % 2 < 1 ? 0 : 2], 0.4);
    const p = new Parts(), s = Math.sin(q.yaw), c = Math.cos(q.yaw); jetty(p, q.far); const g = p.build(); trash.push(g);
    lots[(q.x > L.fjord(q.z) ? 1 : 0) + (q.z > 200 ? 2 : 0)].push({ geo: g, at: new Matrix4().makeRotationY(q.yaw + Math.PI).setPosition(q.x + s * 2 + c * 4.2, 0, q.z + c * 2 - s * 4.2) });
  }
  put(nave, L.CHURCH.x, L.CHURCH.y, L.CHURCH.z, L.CHURCH.yaw + Math.PI, undefined, 1); put(tower, L.LIGHT.x, L.LIGHT.y, L.LIGHT.z, 2.6, undefined, 1);
  lit.cyl(0.62, 0.62, 1.5, '#ffffff', { x: L.LIGHT.x, y: L.LIGHT.y + 14.6, z: L.LIGHT.z }, 12);
  for (const f of FIELDS) { const p = new Parts(); field(p, f.crop, f.long, f.wide, (u, v) => { const [x, z] = inField(f, u, v); return V(x, L.ground(x, z), z); }); const geo = p.build(); trash.push(geo); lots[f.z > 200 ? 3 : 1].push({ geo, at: new Matrix4() }); }
  for (const geo of [dark.build(), works()]) { trash.push(geo); lots[0].push({ geo, at: new Matrix4() }); }
  const all = lots.map(row);
  for (const g of trash) g.dispose();
  return { all, lit: lit.build() };
}
/** Which of its kinds a house is. Barns are up the hill, and merchants by the water. */
export const homeOf = (h: L.House) => (h.y > 16 && h.kind % 3 === 0 ? 3 : h.y < 9 && h.kind % 3 === 1 ? 1 : [0, 2, 4, 0, 2][h.kind % 5]);
function works() {
  const p = new Parts(), B = L.BRIDGE, red = C.BRIDGE, at = (t: number) => t * t / (B.tower * B.tower) * 28 + 43;
  for (const b of L.beams) p.box(b.w, b.h, b.d, b.w === 5 ? '#8d7f86' : red, { x: b.x, y: b.y, z: b.z });
  for (const s of [-1, 1]) {
    // A cap on each tower, a cornice on each pier, and rails all the way over.
    p.box(2.6, 0.5, 7.6, red, { x: B.x + s * B.tower, y: 73.2, z: B.z }); p.box(5.8, 0.6, 7.8, '#a3949a', { x: B.x + s * (B.reach - 3), y: 38.9, z: B.z });
    p.box(B.reach * 2, 0.14, 0.14, red, { x: B.x, y: B.deck + 1.9, z: B.z + s * 2.9 });
  }
  for (let x = -B.reach; x <= B.reach; x += 5) for (const s of [-1, 1]) p.box(0.12, 1.2, 0.12, red, { x: B.x + x, y: B.deck + 1.3, z: B.z + s * 2.9 });
  for (const q of [-2.6, 2.6]) {
    const A: Vector3[] = [];
    for (let t = -B.tower; t <= B.tower; t += 8) A.push(V(B.x + t, at(t), B.z + q));
    p.tube(A, 0.35, red, 26, 5);
    for (const d of [-1, 1]) p.pole(V(B.x + d * B.tower, B.top, B.z + q), V(B.x + d * 112, B.deck + 1, B.z + q), 0.3, red);
  }
  for (let t = -48; t <= 48; t += 6) for (const q of [-2.6, 2.6]) p.box(0.25, at(t) - 40, 0.25, red, { x: B.x + t, y: (at(t) + 40) / 2, z: B.z + q });
  // Poles for the washing. One hung between the bridge's towers has none of its own.
  for (const s of L.strung()) {
    const a = V(...s.a), b = V(...s.b), pts: Vector3[] = [];
    if (s.a[1] - s.foot[0] > 14.5 || s.foot[0] < s.a[1] - 20) for (const [e, y] of [[a, s.foot[0]], [b, s.foot[1]]] as const) {
      p.pole(V(e.x, y - 1, e.z), V(e.x, e.y + 1.2, e.z), 0.42, '#8a5a3c', 6); p.ball(0.6, '#e2533f', { x: e.x, y: e.y + 1.4, z: e.z }, 1);
      // At sea it stands on a raft, held up by barrels.
      if (y <= 0) { p.box(4.6, 0.3, 4.6, '#a77d55', { x: e.x, y: 0.75, z: e.z }); for (const q of [-1.7, 1.7]) p.cyl(0.55, 0.55, 5, q > 0 ? C.HOUSES[0] : C.HOUSES[2], { x: e.x + q, y: 0.25, z: e.z, rx: Math.PI / 2 }, 10); for (const q of [-1, 1]) p.pole(V(e.x + q * 1.9, 0.9, e.z), V(e.x, 6, e.z), 0.12, '#8a5a3c'); }
    }
    for (let k = -1; k <= 1.01; k += 0.2) pts.push(V((a.x + b.x) / 2 + (b.x - a.x) / 2 * k, a.y - 1.4 * (1 - k * k), (a.z + b.z) / 2 + (b.z - a.z) / 2 * k));
    p.tube(pts, 0.12, C.ROPE, 12, 4);
  }
  return p.build();
}
/** The lighthouse's lamp as it swings round to face whoever is looking: a star, bigger the straighter it looks at them, and never too small to see. */
function flash(time: { value: number }) {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthWrite: false, uniforms: { time },
    vertexShader: `uniform float time; varying vec2 p; varying float on; void main() {
  p = position.xy; vec3 to = cameraPosition - modelMatrix[3].xyz; float a = atan(to.x, to.z) - time * .8, far = length(to); on = pow(abs(cos(a)), 30.);
  vec4 at = viewMatrix * vec4(modelMatrix[3].xyz + to / far * 2.6, 1.); at.xy += p * on * max(4.5, far * .05); gl_Position = projectionMatrix * at; }`,
    fragmentShader: 'varying vec2 p; varying float on; void main() { vec2 q = abs(p); float r = length(p), star = max(r * 2.6, (q.x + q.y) * .55 + sqrt(q.x * q.y) * 3.4); if (star > 1. && r > .3) discard; gl_FragColor = vec4(mix(vec3(1., .97, .84), vec3(1., .78, .4), smoothstep(.12, .75, r)), .7); }',
  }));
  m.renderOrder = 1; m.frustumCulled = false;
  return m;
}
export class Village {
  private trash: { dispose(): void }[] = []; private fleet: Fleet; private smoke: Smoke; private creatures: Creatures;
  /** What stays where it is, and so may be out of sight at first. */
  readonly still: Mesh[] = [];
  /** `shade` is where the land keeps the sun off, from island.ts. */
  constructor(scene: Scene, shade: DataTexture, time: { value: number }, noise: Texture) {
    this.fleet = new Fleet(scene, shade, time, { value: noise }); this.creatures = new Creatures(scene);
    // About one house in five has a fire going.
    this.smoke = new Smoke(scene, L.houses().flatMap((h, i) => { const f = FLUES[homeOf(h)], s = Math.sin(h.yaw), c = Math.cos(h.yaw); return f && i % 5 === 1 ? [[h.x + f[0] * c + f[2] * s, h.y + f[1], h.z - f[0] * s + f[2] * c] as const] : []; }), shade, time, { value: noise });
    const lamp = flash(time); lamp.position.set(L.LIGHT.x, L.LIGHT.y + 14.7, L.LIGHT.z); scene.add(lamp); this.trash.push(lamp.geometry, lamp.material as Material);
    const { all, lit } = village(), glow = new Mesh(lit, painted({ color: '#d98a3c', emissive: '#ff7d1e', emissiveIntensity: 1.5 }));
    scene.add(glow); this.still.push(glow); this.trash.push(lit, glow.material as Material);
    for (const g of all) { const m = new Mesh(g, painted({ vertexColors: true, shade: { value: shade } })); m.castShadow = m.receiveShadow = true; scene.add(m); this.still.push(m); this.trash.push(g, m.material as Material); }
  }
  /** Every frame. `time` stops for nobody, and goes slower for whoever has asked for less motion. */
  update(time: number, dt: number, _cam: Vector3, planes: readonly Vector3[]) { this.fleet.update(time, dt, planes); this.creatures.update(time, dt, planes, this.fleet.lead); }
  dispose() { for (const t of [this.fleet, this.smoke, this.creatures]) t.dispose(); for (const t of this.trash) t.dispose(); }
}
