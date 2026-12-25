// The planes.
// The controls, the pilot and the scarf move where they are drawn. What each is doing is worked out here from how the
// plane flies, so it looks the same for everybody's.
import {
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  ShaderMaterial,
  Vector4,
  type Vector2,
  type BufferGeometry,
  type Material,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type Vector3,
} from 'three';
import { disc, plane } from './craft.ts';
import { handOver } from '../line/colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import { livery } from './livery.ts';
import { paintOf } from '../scene/look.ts';
import { painted, weather } from '../scene/paint.ts';
import * as physics from '../physics.ts';
import { MOST, TEAM_COLORS, type Plane } from '../rules.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';

/**
 * Planes further off than this are drawn without what can't be seen from there. Through a longer lens it is further.
 */
const AWAY = 70;
const LENS = Math.tan(((57 / 2) * Math.PI) / 180);
/**
 * `stick` is the ailerons, elevator, rudder and how far the wings bend. `pilot` is how they lean, turn their head, nod
 * and hold up an arm. `wind` is how far the scarf is into a flap, how hard, and which way it is thrown.
 */
const HEAD = `attribute vec4 joint; uniform vec4 stick, pilot, wind;
mat3 rx(float a) { float s = sin(a), c = cos(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 ry(float a) { float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rz(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
// Where the middle of a scarf's end is, by how far along. It streams back, and each flap runs down it and grows.
vec3 streams(float s, float end, float len) {
  float a = wind.x - s * 6.2 + end * 1.9, b = wind.x * 1.31 - s * 9.5 + end * 4.1, free = s * s * (1.6 - .6 * s);
  return vec3((sin(a) * .2 + sin(b) * .08) * wind.y * s + wind.z * free + (end - .5) * .22 * s, (cos(a * .83 + 1.) * .13 + sin(b * 1.2) * .06) * wind.y * s - wind.w * free + .1 * s, s * len * (1. - .1 * wind.y * s));
}`;
const POSE = `
int part = int(joint.w + .001); mat3 turned = mat3(1.), sat = ry(pilot.y * .2) * rz(pilot.x); vec3 about = joint.xyz; const vec3 HIP = vec3(0., .36, .5);
if (part == 1) turned = rx(stick.x); else if (part == 2) turned = rx(-stick.x); else if (part == 3) turned = rx(stick.y); else if (part == 4) turned = ry(stick.z);
else if (part == 5) turned = sat; else if (part == 6) turned = sat * ry(pilot.y * .8) * rx(pilot.z); else if (part == 8) turned = sat * rz(pilot.w * -.14) * rx(pilot.w);
vec3 cloth = vec3(0.);
if (part == 7) {
  float s = (joint.w - 7.) / .98, twist = sin(wind.x * .6 - s * 4.5 + joint.x * 2.) * .9 * s + .5; vec3 a = streams(s, joint.x, joint.z), d = normalize(streams(s + .04, joint.x, joint.z) - a), edge = normalize(cross(d, vec3(sin(twist), cos(twist), 0.)));
  cloth = a + edge * joint.y * (.07 + .035 * s); objectNormal = normalize(cross(edge, d));
} else objectNormal = turned * objectNormal;`;
const PUT = `
if (part == 7) transformed = HIP + sat * (transformed - HIP) + cloth;
else if (part == 6 || part == 8) transformed = HIP + sat * (about - HIP) + turned * (transformed - about) * (part == 8 ? 1. + pilot.w * .32 : 1.);
else if (part == 9) transformed += normal * max(0., length((modelViewMatrix * vec4(position, 1.)).xyz) / projectionMatrix[1][1] * .0017 - .02);
else if (part > 0) transformed = about + turned * (transformed - about);
transformed.y += stick.w * transformed.x * transformed.x * .0494;`;
type Pose = { stick: Vector4; pilot: Vector4; wind: Vector4 };
type Craft = {
  root: Group;
  body: Mesh;
  prop: Object3D;
  mat: Material;
  bodies: readonly [BufferGeometry, BufferGeometry];
  color: number;
  pose: Pose;
  x: number;
  y: number;
  z: number;
  yaw: number;
  stamp: number;
  w: number;
  pitch: number;
  dw: number;
  dp: number;
  glance: number;
  look: number;
  side: number;
  t: number;
  score: number;
  n: number;
  joy: number;
  /** From the camera, squared. */ off: number;
};
export class Hangar {
  private crafts = new Map<number, Craft>();
  private bodies = new Map<number, readonly [near: BufferGeometry, far: BufferGeometry]>();
  private paints = new Map<number, Texture>();
  private scene: Scene;
  private stamp = 0;
  private props: InstancedMesh;
  private cam: Vector3 | null = null;
  private away = AWAY;
  private near: Craft[] = [];
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, time: { value: number }) {
    this.scene = scene;
    // Two blades, seen as a smear of each, their tips as a ring, and the sun in them where it would be.
    const blades = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { time, toSun: weather.toSun },
      vertexShader:
        'varying vec2 p, sun; uniform vec3 toSun; void main() { p = position.xy; sun = (vec4(toSun, 0.) * instanceMatrix).xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p, sun; uniform float time;
void main() {
  float r = length(p), f = fwidth(r); if (r > 1.) discard;
  float a = atan(p.y, p.x), blade = pow(abs(cos(a + time * 21.)), 7.) * .34 + pow(abs(cos(a - time * 9. + 1.)), 16.) * .12, tip = smoothstep(.86, .9, r) * (1. - smoothstep(1. - f * 1.5, 1., r));
  float glint = pow(abs(dot(p / max(r, .01), normalize(sun))), 26.) * smoothstep(.12, .5, r) * (1. - smoothstep(.8, .96, r));
  vec3 c = mix(vec3(.55, .36, .26), vec3(1., .86, .5), tip * .85); c = mix(c, vec3(1., .97, .86), glint);
  gl_FragColor = vec4(c, smoothstep(.1, .25, r) * (.09 + blade * (.55 + .45 * r)) + tip * .34 + glint * .5);
}`,
    });
    const g = disc();
    const props = (this.props = new InstancedMesh(g, blades, MOST));
    props.count = 0;
    props.frustumCulled = false;
    props.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(props);
    this.trash.push(g, blades, props);
  }
  begin(cam: PerspectiveCamera) {
    this.cam = cam.position;
    this.away = (AWAY * LENS) / Math.tan(((cam.fov / 2) * Math.PI) / 180);
    this.stamp++;
    for (const c of this.crafts.values()) c.root.visible = false;
    this.props.count = 0;
  }
  private make(id: number, color: number, team: number, key: number): Craft {
    const own = team < 0 ? undefined : TEAM_COLORS[team];
    let g = this.bodies.get(key);
    let map = this.paints.get(key);
    if (!g || !map) {
      const c = own ?? paintOf(color)[0];
      this.bodies.set(key, (g = [plane(color, c), plane(color, c, true)]));
      this.paints.set(key, (map = livery(color, own)));
      this.trash.push(...g, map);
    }
    const pose = { stick: new Vector4(), pilot: new Vector4(), wind: new Vector4() };
    const mat = painted({
      craft: true,
      vertexColors: true,
      side: DoubleSide,
      map,
      head: HEAD,
      normal: POSE,
      vertex: PUT,
      uniforms: { stick: { value: pose.stick }, pilot: { value: pose.pilot }, wind: { value: pose.wind } },
    });
    const c: Craft = {
      root: new Group(),
      body: new Mesh(g[0], mat),
      bodies: g,
      prop: new Object3D(),
      mat,
      color: key,
      pose,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      stamp: 0,
      w: 0,
      pitch: 0,
      dw: 0,
      dp: 0,
      glance: 4 + Math.random() * 6,
      look: 0,
      side: 1,
      t: (id * 7) % 50,
      score: 0,
      n: 0,
      joy: 0,
      off: 0,
    };
    c.prop.scale.setScalar(1.3);
    c.prop.position.z = -2.62;
    c.root.rotation.order = 'YXZ';
    c.root.add(c.body, c.prop);
    this.scene.add(c.root);
    this.crafts.set(id, c);
    this.trash.push(mat);
    return c;
  }
  /** A plane that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.crafts, from, to);
  }
  /** Puts somebody's plane where it is, leaning, and them in it. */
  put({ id, color, team, score, kinds }: Plane, d: Drawn, lean: number, fast: boolean, dt: number) {
    let c = this.crafts.get(id);
    const key = color + (team + 1) * 100;
    if (!c || c.color !== key) {
      if (c) this.scene.remove(c.root);
      c = this.make(id, color, team, key);
    }
    this.pose(c, id, d, fast, kinds.length, score, dt);
    this.place(c, d, lean, fast);
    c.root.visible = true;
    c.root.updateMatrixWorld();
    if (this.props.count < MOST) {
      this.props.setMatrixAt(this.props.count++, c.prop.matrixWorld);
      this.props.instanceMatrix.needsUpdate = true;
    }
  }
  /** The air and the engine shake it a little, and only what is drawn: the camera and the pins know nothing of it. */
  private place(c: Craft, d: Drawn, lean: number, fast: boolean) {
    const k = still() ? 0 : fast ? 1 : 0.45;
    const t = c.t;
    c.body.geometry =
      c.bodies[this.cam && Math.hypot(d.x - this.cam.x, d.y - this.cam.y, d.z - this.cam.z) > this.away ? 1 : 0];
    c.root.position.set(d.x, d.y, d.z);
    c.root.rotation.set(d.pitch, d.yaw, lean);
    c.body.position.set(
      Math.sin(t * 63) * 0.008 * k,
      Math.sin(t * 2.3) * 0.045 * k + Math.sin(t * 5.9 + 1) * 0.02 * k + Math.sin(t * 77) * 0.01 * k,
      0,
    );
    c.body.rotation.set(
      Math.sin(t * 3.1) * 0.005 * k,
      0,
      (Math.sin(t * 1.7) * 0.6 + Math.sin(t * 4.3 + 2) * 0.4) * 0.016 * k,
    );
    c.prop.position.y = c.body.position.y;
  }
  private pose(c: Craft, id: number, d: Drawn, fast: boolean, n: number, score: number, dt: number) {
    const { stick, pilot, wind } = c.pose;
    const calm = still();
    const fresh = c.stamp !== this.stamp - 1;
    c.stamp = this.stamp;
    c.x = d.x;
    c.y = d.y;
    c.z = d.z;
    c.yaw = d.yaw;
    if (fresh) {
      c.w = d.w;
      c.pitch = d.pitch;
      c.dw = c.dp = 0;
    }
    c.t = (c.t + dt) % 600;
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 14);
      c.dw += (clamp((d.w - c.w) / dt, -9, 9) - c.dw) * k;
      c.dp += (clamp((d.pitch - c.pitch) / dt, -3, 3) - c.dp) * k;
    }
    c.w = d.w;
    c.pitch = d.pitch;
    // How the stick must be held for it to fly as it does.
    const over = physics.rolling(d) ? d.side : 0;
    const x = clamp(over * 1.2 - (d.w + c.dw / physics.TURN_IN) / physics.TURN, -1.2, 1.2);
    const y = clamp((d.pitch + c.dp / physics.PITCH_IN) / physics.PITCH, -1, 1);
    const k = fresh ? 1 : 1 - Math.exp(-dt * 16);
    const turn = d.w / physics.TURN;
    stick.x += (x * 0.46 - stick.x) * k;
    stick.y += (-y * 0.5 - stick.y) * k;
    stick.z += (clamp(x, -1, 1) * 0.42 - stick.z) * k;
    stick.w +=
      (0.03 +
        0.13 * Math.abs(turn) +
        clamp(c.dp * 0.09, -0.08, 0.12) +
        (calm ? 0 : Math.sin(c.t * 11) * (fast ? 0.012 : 0.004)) -
        stick.w) *
      (1 - Math.exp(-dt * 9));
    // They look where they are going, over a shoulder at whoever is close behind, and now and then at their washing.
    const s = Math.sin(d.yaw);
    const q = Math.cos(d.yaw);
    let near = 62;
    let chased = 0;
    for (const [other, o] of this.crafts) {
      if (other !== id && o.stamp >= this.stamp - 1) {
        const dx = o.x - d.x;
        const dy = o.y - d.y;
        const dz = o.z - d.z;
        const far = Math.hypot(dx, dy, dz);
        if (far < near && dx * s + dz * q > far * 0.6) {
          near = far;
          chased = dx * q - dz * s > 0 ? -1 : 1;
        }
      }
    }
    // A fist in the air for a delivery, and a look back at once if some of it is suddenly gone.
    if (!fresh && score > c.score) c.joy = 1.7;
    else if (!fresh && n < c.n && !c.look) {
      c.glance = 0;
    }
    c.score = score;
    c.n = n;
    c.joy = Math.max(0, c.joy - dt);
    pilot.w += ((c.joy > 0.35 ? 2 + (calm ? 0 : Math.sin(c.joy * 15) * 0.35) : 0) - pilot.w) * (1 - Math.exp(-dt * 13));
    c.glance -= dt;
    if (c.glance < 0) {
      if (c.look) {
        c.look = 0;
        c.glance = chased ? 1.1 + Math.random() * 1.2 : 5 + Math.random() * 8;
      } else {
        c.side = chased || (n ? -1 : Math.random() < 0.5 ? -1 : 1);
        c.look = chased || n ? 1 : 0.5;
        c.glance = 0.8 + Math.random() * 0.7;
      }
    } else if (chased && !c.look && c.glance > 2.4) c.glance = 0.15;
    const busy = Math.abs(turn) > 0.7 || over ? 0 : c.look;
    const to = lerp(turn * 0.75, c.side * 2.45, c.joy ? 0 : busy);
    const h = fresh ? 1 : 1 - Math.exp(-dt * 8);
    pilot.x += (turn * 0.24 - pilot.x) * (1 - Math.exp(-dt * 7));
    pilot.y += (to - pilot.y) * h;
    pilot.z += (clamp(y * 0.3 + (fast ? -0.16 : 0), -0.4, 0.4) * (1 - busy) - pilot.z) * h;
    // The scarf streams in the wind, and is thrown out in turns.
    const air = clamp(d.v / physics.CRUISE, 0.3, 1.7);
    const slow = calm ? 0.3 : 1;
    wind.x = (wind.x + dt * slow * (7 + 6.5 * air * air)) % 628.32;
    wind.y += ((0.55 + 0.55 * air) * (calm ? 0.45 : 1) - wind.y) * h;
    wind.z += (turn * -0.55 - over * 0.5 - wind.z) * (1 - Math.exp(-dt * 5));
    wind.w += (clamp(0.45 - 0.3 * air + d.pitch * 0.4, -0.2, 0.5) - wind.w) * (1 - Math.exp(-dt * 4));
  }
  /** Where the ones in the air are, for whatever is startled by them. */
  aloft(to: Vector3[]) {
    to.length = 0;
    for (const c of this.crafts.values()) {
      if (c.root.visible) to.push(c.root.position);
    }
    return to;
  }
  /**
   * The ones nearest the camera: where they are, whose air blows things about, and which way they point, whose shadows
   * are painted.
   */
  nearest(gusts: Vector4[], noses: Vector2[]) {
    const { near, cam } = this;
    near.length = 0;
    for (const c of this.crafts.values()) {
      if (c.root.visible) {
        c.off = cam ? cam.distanceToSquared(c.root.position) : 0;
        near.push(c);
      }
    }
    near.sort((a, b) => a.off - b.off);
    gusts.forEach((g, i) => {
      const c = near[i];
      if (!c) {
        g.w = 0;
        return;
      }
      const { x, y, z } = c.root.position;
      g.set(x, y, z, 1);
      noses[i].set(-Math.sin(c.yaw), -Math.cos(c.yaw));
    });
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() {
    return [this.props];
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
