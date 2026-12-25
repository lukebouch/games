// What people have put on the island: houses, the bridge, and poles for the washing.
import {
  CylinderGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type DataTexture,
  type Material,
  type Scene,
  type Texture,
  type Vector3,
} from 'three';
import * as look from './look.ts';
import * as land from '../land.ts';
import { painted } from './paint.ts';
import { Parts, V } from '../plane/parts.ts';
import { Creatures } from './creatures.ts';
import { Fleet } from './fleet.ts';
import { FIELDS, inField } from './grounds.ts';
import { FLUES, boathouse, church, field, homes, jetty, lighthouse, row, type Building } from './homes.ts';
import { Smoke } from './smoke.ts';

/**
 * All that stands still, by which bank it is on and how far up the fjord, and the glass in it with a light on behind.
 */
function village() {
  const kinds = homes();
  const hut = boathouse();
  const nave = church();
  const tower = lighthouse();
  const r = land.rng(17);
  const lit = new Parts();
  const dark = new Parts();
  const lots: Parameters<typeof row>[0][] = [[], [], [], []];
  const trash = [...kinds, hut, nave, tower].map(b => b.geo);
  const put = (b: Building, x: number, y: number, z: number, yaw: number, walls?: string, on = 0.6) => {
    const at = new Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    lots[(x > land.fjord(z) ? 1 : 0) + (z > 200 ? 2 : 0)].push({ geo: b.geo, at, walls });
    for (const [px, py, pz, turn, w, h] of b.panes) {
      const g = new PlaneGeometry(w, h);
      if (r() < on) lit.add(g, '#ffffff', { x: px, y: py, z: pz, ry: turn }, at);
      else dark.add(g, '#4a4468', { x: px, y: py, z: pz, ry: turn }, at);
    }
  };
  for (const h of land.houses()) put(kinds[homeOf(h)], h.x, h.y, h.z, h.yaw, look.HOUSES[h.kind % 4]);
  // Their fronts are toward -z, and the way out to sea is the other way about.
  for (const q of land.quays()) {
    put(hut, q.x, q.y, q.z, q.yaw + Math.PI, look.HOUSES[q.z % 2 < 1 ? 0 : 2], 0.4);
    const p = new Parts();
    const s = Math.sin(q.yaw);
    const c = Math.cos(q.yaw);
    jetty(p, q.far);
    const g = p.build();
    trash.push(g);
    lots[(q.x > land.fjord(q.z) ? 1 : 0) + (q.z > 200 ? 2 : 0)].push({
      geo: g,
      at: new Matrix4().makeRotationY(q.yaw + Math.PI).setPosition(q.x + s * 2 + c * 4.2, 0, q.z + c * 2 - s * 4.2),
    });
  }
  put(nave, land.CHURCH.x, land.CHURCH.y, land.CHURCH.z, land.CHURCH.yaw + Math.PI, undefined, 1);
  put(tower, land.LIGHT.x, land.LIGHT.y, land.LIGHT.z, 2.6, undefined, 1);
  lit.cyl(0.62, 0.62, 1.5, '#ffffff', { x: land.LIGHT.x, y: land.LIGHT.y + 14.6, z: land.LIGHT.z }, 12);
  for (const f of FIELDS) {
    const p = new Parts();
    field(p, f.crop, f.long, f.wide, (u, v) => {
      const [x, z] = inField(f, u, v);
      return V(x, land.ground(x, z), z);
    });
    const geo = p.build();
    trash.push(geo);
    lots[f.z > 200 ? 3 : 1].push({ geo, at: new Matrix4() });
  }
  for (const geo of [dark.build(), works()]) {
    trash.push(geo);
    lots[0].push({ geo, at: new Matrix4() });
  }
  const all = lots.map(row);
  for (const g of trash) g.dispose();
  return { all, lit: lit.build() };
}
/** Which of its kinds a house is. Barns are up the hill, and merchants by the water. */
const homeOf = (h: land.House) =>
  h.y > 16 && h.kind % 3 === 0 ? 3 : h.y < 9 && h.kind % 3 === 1 ? 1 : [0, 2, 4, 0, 2][h.kind % 5];
/** The bridge, but for what is thin, and the rafts some of the washing stands on. */
function works() {
  const p = new Parts();
  const B = land.BRIDGE;
  const red = look.BRIDGE;
  for (const b of land.steel) p.box(b.w, b.h, b.d, b.w === 5 ? '#8d7f86' : red, { x: b.x, y: b.y, z: b.z });
  // Plates between the ribs of each tower and along the deck, a shade deeper than the steel round them, and a road of
  // planks.
  const deep = '#a83a30';
  const plate = (w: number, h: number, at: { x: number; y: number; z: number; ry?: number }) =>
    p.add(new PlaneGeometry(w, h), deep, at);
  for (const s of [-1, 1]) {
    for (const q of [-2.6, 2.6]) {
      for (let y = 1; y < 72; y += 7.2) {
        if (Math.abs(y + 3 - B.deck) > 4) {
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            for (const o of [-0.42, 0.42])
              plate(0.5, 5.6, {
                x: B.x + s * B.tower + Math.sin(a) * 1.02 + Math.cos(a) * o,
                y: y + 3,
                z: B.z + q + Math.cos(a) * 1.02 - Math.sin(a) * o,
                ry: a,
              });
          }
        }
      }
    }
  }
  for (let x = -B.reach + 2.5; x < B.reach; x += 5) {
    for (const s of [0, 1])
      plate(4.2, 0.85, { x: B.x + x, y: B.deck, z: B.z + (s ? 3.02 : -3.02), ry: s ? 0 : Math.PI });
  }
  p.box(B.reach * 2, 0.06, 5.2, '#7b5f5e', { x: B.x, y: B.deck + 0.82, z: B.z });
  for (const s of [-1, 1]) {
    // A cap on each tower and a cornice on each pier.
    p.box(2.6, 0.5, 7.6, red, { x: B.x + s * B.tower, y: 73.2, z: B.z });
    p.box(5.8, 0.6, 7.8, '#a3949a', { x: B.x + s * (B.reach - 3), y: 38.9, z: B.z });
  }
  // Stairs up to it, to and fro behind each pier.
  for (const s of land.stairs)
    flights(s, (y0, y1, z, lane) => {
      p.box(1.25, 0.22, Math.hypot(FLIGHT * 2, y1 - y0) + 0.3, '#c39468', {
        x: s.x + lane,
        y: (y0 + y1) / 2,
        z: B.z,
        rx: Math.atan2(y0 - y1, z * 2),
      });
      // The last leads out onto a floor beside the road.
      const last = y1 > B.deck;
      p.box(2.8, 0.25, last ? 3.8 : 1.3, '#a77d55', {
        x: s.x,
        y: y1,
        z: B.z + (last ? Math.sign(z) * 1.85 : z + Math.sign(z) * 0.6),
      });
    });
  // At sea a pole stands on a raft, held up by barrels.
  for (const s of land.strung()) {
    if (poled(s)) {
      for (const [e, y] of [
        [s.a, s.foot[0]],
        [s.b, s.foot[1]],
      ] as const) {
        if (y <= 0) {
          p.box(4.6, 0.3, 4.6, '#a77d55', { x: e[0], y: 0.75, z: e[2] });
          for (const q of [-1.7, 1.7])
            p.cyl(
              0.55,
              0.55,
              5,
              q > 0 ? look.HOUSES[0] : look.HOUSES[2],
              { x: e[0] + q, y: 0.25, z: e[2], rx: Math.PI / 2 },
              10,
            );
        }
      }
    }
  }
  return p.build();
}
/** Half as long as a flight of the bridge's stairs is on the ground. */
const FLIGHT = 2.5;
/**
 * Each flight from the ground up: from how high to how high, which side it ends on, and which of the two lanes it is
 * in.
 */
function flights(s: (typeof land.stairs)[0], each: (y0: number, y1: number, z: number, lane: number) => void) {
  const top = land.BRIDGE.deck + 0.7;
  const n = Math.round((top - s.foot) / 3.3);
  const up = (top - s.foot) / n;
  for (let i = 0; i < n; i++)
    each(s.foot + i * up, s.foot + (i + 1) * up, i % 2 ? -FLIGHT : FLIGHT, i % 2 ? 0.68 : -0.68);
}
/** One hung between the bridge's towers has no poles of its own. */
const poled = (s: land.Strung) => s.a[1] - s.foot[0] > 14.5 || s.foot[0] < s.a[1] - 20;
/**
 * Everything long and thin that stands still: the bridge's cables and rails, and poles for the washing. The lines
 * themselves are in washing.ts.
 */
function slender() {
  const p = new Parts();
  const B = land.BRIDGE;
  const red = look.BRIDGE;
  const at = (t: number) => ((t * t) / (B.tower * B.tower)) * 28 + 43;
  for (const q of [-2.6, 2.6]) {
    const A: Vector3[] = [];
    for (let t = -B.tower; t <= B.tower; t += 8) A.push(V(B.x + t, at(t), B.z + q));
    p.tube(A, 0.35, red, 26, 5);
    for (const d of [-1, 1])
      p.pole(V(B.x + d * B.tower, B.top, B.z + q), V(B.x + d * 112, B.deck + 1, B.z + q), 0.3, red, 5, true);
    for (let t = -48; t <= 48; t += 6) p.pole(V(B.x + t, 40, B.z + q), V(B.x + t, at(t), B.z + q), 0.14, red, 4, true);
  }
  for (const q of [-2.9, 2.9]) {
    p.pole(V(B.x - B.reach, B.deck + 1.9, B.z + q), V(B.x + B.reach, B.deck + 1.9, B.z + q), 0.11, red, 4, true);
    for (let x = -B.reach; x <= B.reach; x += 5)
      p.pole(V(B.x + x, B.deck + 0.7, B.z + q), V(B.x + x, B.deck + 1.9, B.z + q), 0.09, red, 3, true);
  }
  for (const s of land.stairs) {
    for (const u of [-1.4, 1.4]) {
      for (const q of [-3.8, 3.8])
        p.pole(V(s.x + u, s.foot - 1, B.z + q), V(s.x + u, B.deck + 1.9, B.z + q), 0.13, red, 4, true);
    }
    for (const q of [-3.8, 3.8])
      p.pole(V(s.x - 1.4, B.deck + 1.9, B.z + q), V(s.x + 1.4, B.deck + 1.9, B.z + q), 0.11, red, 4, true);
    p.pole(
      V(s.x + s.side * 1.4, B.deck + 1.9, B.z - 3.8),
      V(s.x + s.side * 1.4, B.deck + 1.9, B.z + 3.8),
      0.11,
      red,
      4,
      true,
    );
    flights(s, (y0, y1, z) =>
      p.pole(V(s.x + s.side * 1.4, y0 + 1.1, B.z - z), V(s.x + s.side * 1.4, y1 + 1.1, B.z + z), 0.1, red, 4, true),
    );
  }
  for (const s of land.strung()) {
    if (poled(s)) {
      for (const [e, y] of [
        [V(...s.a), s.foot[0]],
        [V(...s.b), s.foot[1]],
      ] as const) {
        mast(p, e, y);
        if (y <= 0) {
          for (const q of [-1, 1]) p.pole(V(e.x + q * 1.9, 0.9, e.z), V(e.x, 6, e.z), 0.12, '#8a5a3c', 4, true);
        }
      }
    }
  }
  return p.build();
}
/**
 * A pole for washing, from the ground at `y` to where the line is tied at `e`: thinner toward its top, which is painted
 * in rings, with the line lashed round it.
 */
function mast(p: Parts, e: Vector3, y: number) {
  const wood = '#8a5a3c';
  const r = (h: number) => 0.4 - (0.17 * (h - y)) / (e.y - y);
  const ring = (a: number, b: number, color: string, out = 0) =>
    p.add(new CylinderGeometry(r(b) + out, r(a) + out, b - a, 7, 1, true), color, { x: e.x, y: (a + b) / 2, z: e.z });
  const top = e.y + 1.3;
  let at = top;
  for (const [long, color] of [
    [0.8, look.HOUSES[0]],
    [0.55, look.ROPE],
    [0.55, ROPED],
    [0.55, look.ROPE],
    [1.1, look.HOUSES[0]],
    [0.7, look.ROPE],
  ] as const) {
    ring(at - long, at, color, color === ROPED ? 0.09 : 0.012);
    at -= long;
  }
  ring(y - 1, at, wood);
  // Two old lashings, where it has been mended.
  for (const f of [0.3, 0.62]) {
    const h = y + (at - y) * f;
    ring(h, h + 0.45, ROPED, 0.05);
  }
  p.ball(0.42, look.HOUSES[0], { x: e.x, y: top + 0.3, z: e.z }, 1);
}
const ROPED = '#c9a878';
/**
 * The lighthouse's lamp as it swings round to face whoever is looking: a star, bigger the straighter it looks at them,
 * and never too small to see.
 */
function flash(time: { value: number }) {
  const m = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthWrite: false,
      uniforms: { time },
      vertexShader: `uniform float time; varying vec2 p; varying float on; void main() {
  p = position.xy; vec3 to = cameraPosition - modelMatrix[3].xyz; float a = atan(to.x, to.z) - time * .8, far = length(to); on = pow(abs(cos(a)), 30.);
  vec4 at = viewMatrix * vec4(modelMatrix[3].xyz + to / far * 2.6, 1.); at.xy += p * on * max(4.5, far * .05); gl_Position = projectionMatrix * at; }`,
      fragmentShader:
        'varying vec2 p; varying float on; void main() { vec2 q = abs(p); float r = length(p), star = max(r * 2.6, (q.x + q.y) * .55 + sqrt(q.x * q.y) * 3.4); if (star > 1. && r > .3) discard; gl_FragColor = vec4(mix(vec3(1., .97, .84), vec3(1., .78, .4), smoothstep(.12, .75, r)), .7); }',
    }),
  );
  m.renderOrder = 1;
  m.frustumCulled = false;
  return m;
}
export class Village {
  private trash: { dispose(): void }[] = [];
  private fleet: Fleet;
  private smoke: Smoke;
  private creatures: Creatures;
  /** What stays where it is, and so may be out of sight at first. */
  readonly still: Mesh[] = [];
  /** `shade` is where the land keeps the sun off, from island.ts. */
  constructor(scene: Scene, shade: DataTexture, time: { value: number }, noise: Texture) {
    this.fleet = new Fleet(scene, shade, time, { value: noise });
    this.creatures = new Creatures(scene);
    // About one house in five has a fire going.
    this.smoke = new Smoke(
      scene,
      land.houses().flatMap(h => {
        const f = FLUES[homeOf(h)];
        const s = Math.sin(h.yaw);
        const c = Math.cos(h.yaw);
        return f && h.kind % 5 === 1
          ? [[h.x + f[0] * c + f[2] * s, h.y + f[1], h.z - f[0] * s + f[2] * c] as const]
          : [];
      }),
      shade,
      time,
      { value: noise },
    );
    const lamp = flash(time);
    lamp.position.set(land.LIGHT.x, land.LIGHT.y + 14.7, land.LIGHT.z);
    scene.add(lamp);
    this.trash.push(lamp.geometry, lamp.material as Material);
    const { all, lit } = village();
    const glow = new Mesh(lit, painted({ color: '#d98a3c', emissive: '#ff7d1e', emissiveIntensity: 1.5 }));
    scene.add(glow);
    this.still.push(glow);
    this.trash.push(lit, glow.material as Material);
    // From afar they are kept as wide as a line of ink, or they would break up into dashes that crawl.
    const thin = slender();
    const slim = new Mesh(
      thin,
      painted({
        vertexColors: true,
        shade: { value: shade },
        vertex:
          'transformed += objectNormal * max(0., distance(position, cameraPosition) / projectionMatrix[1][1] * .0021 - .26);',
      }),
    );
    slim.castShadow = slim.receiveShadow = true;
    scene.add(slim);
    this.still.push(slim);
    this.trash.push(thin, slim.material as Material);
    for (const g of all) {
      const m = new Mesh(g, painted({ vertexColors: true, shade: { value: shade } }));
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      this.still.push(m);
      this.trash.push(g, m.material as Material);
    }
  }
  /** Every frame. `time` stops for nobody, and goes slower for whoever has asked for less motion. */
  update(time: number, dt: number, planes: readonly Vector3[]) {
    this.fleet.update(time, dt, planes);
    this.creatures.update(time, dt, planes, this.fleet.lead);
  }
  dispose() {
    for (const t of [this.fleet, this.smoke, this.creatures]) t.dispose();
    for (const t of this.trash) t.dispose();
  }
}
