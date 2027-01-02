// The planes.
// The controls, the pilot and the scarf move where they are drawn. What each is doing is in stance.ts.
import {
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  type BufferGeometry,
  type PerspectiveCamera,
  type Scene,
  type Texture,
  type Vector2,
  type Vector3,
  type Vector4,
} from 'three';
import type { Pose } from '../ghost.ts';
import { plane } from './craft.ts';
import { livery } from './livery.ts';
import { Stance } from './stance.ts';
import { handOver } from '../line/colors.ts';
import type { Drawn } from '../flying/drawn.ts';
import { paintOf } from '../scene/look.ts';
import { live } from '../scene/many.ts';
import { painted, weather } from '../scene/paint.ts';
import { MOST, TEAM_COLORS, type Plane } from '../rules.ts';
import { still } from '../../../kit/canvas/motion.ts';

/**
 * Planes further off than this are drawn without what can't be seen from there. Through a longer lens it is further.
 */
const AWAY = 70;
const LENS = Math.tan(((57 / 2) * Math.PI) / 180);
/** Whoever is this near and behind is looked round at. */
const BEHIND = 62;
const NOBODY = -1;
/** `stick`, `pilot` and `wind` are from stance.ts, and each `joint` from model.ts. */
const HEAD = `attribute vec4 joint; uniform vec4 stick, pilot, wind;
mat3 rx(float a) { float s = sin(a), c = cos(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 ry(float a) { float s = sin(a), c = cos(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rz(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
// Where the middle of a scarf's end is, by how far along. It streams back, and each flap runs down it and grows.
vec3 streams(float s, float end, float len) {
  float a = wind.x - s * 6.2 + end * 1.9, b = wind.x * 1.31 - s * 9.5 + end * 4.1, free = s * s * (1.6 - .6 * s);
  return vec3((sin(a) * .2 + sin(b) * .08) * wind.y * s + wind.z * free + (end - .5) * .22 * s, \
(cos(a * .83 + 1.) * .13 + sin(b * 1.2) * .06) * wind.y * s - wind.w * free + .1 * s, s * len * (1. - .1 * wind.y * s));
}`;
const POSE = `
int part = int(joint.w + .001); mat3 turned = mat3(1.), sat = ry(pilot.y * .2) * rz(pilot.x); vec3 about = joint.xyz; \
const vec3 HIP = vec3(0., .36, .5);
if (part == 1) turned = rx(stick.x); else if (part == 2) turned = rx(-stick.x); \
else if (part == 3) turned = rx(stick.y); else if (part == 4) turned = ry(stick.z);
else if (part == 5) turned = sat; else if (part == 6) turned = sat * ry(pilot.y * .8) * rx(pilot.z); \
else if (part == 8) turned = sat * rz(pilot.w * -.14) * rx(pilot.w);
vec3 cloth = vec3(0.);
if (part == 7) {
  float s = (joint.w - 7.) / .98, twist = sin(wind.x * .6 - s * 4.5 + joint.x * 2.) * .9 * s + .5; \
vec3 a = streams(s, joint.x, joint.z), d = normalize(streams(s + .04, joint.x, joint.z) - a), \
edge = normalize(cross(d, vec3(sin(twist), cos(twist), 0.)));
  cloth = a + edge * joint.y * (.07 + .035 * s); objectNormal = normalize(cross(edge, d));
} else objectNormal = turned * objectNormal;`;
const PUT = `
if (part == 7) transformed = HIP + sat * (transformed - HIP) + cloth;
else if (part == 6 || part == 8) transformed = HIP + sat * (about - HIP) + turned * (transformed - about) * (part == \
8 ? 1. + pilot.w * .32 : 1.);
else if (part == 9) transformed += normal * max(0., length((modelViewMatrix * vec4(position, \
1.)).xyz) / projectionMatrix[1][1] * .0017 - .02);
else if (part > 0) transformed = about + turned * (transformed - about);
transformed.y += stick.w * transformed.x * transformed.x * .0494;`;

/** What planes that are painted alike share: how they look from near and from far, and what is painted on them. */
type Model = { near: BufferGeometry; far: BufferGeometry; livery: Texture };
type Craft = {
  model: Model;
  root: Group;
  body: Mesh;
  prop: Object3D;
  stance: Stance;
  /** Where it was last, and in which frame that was. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  stamp: number;
  /** From the camera, squared. */
  off: number;
};
/** Two blades, seen as a smear of each, their tips as a ring, and the sun in them where it would be. */
const blades = (time: { value: number }) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { time, toSun: weather.toSun },
    vertexShader: `varying vec2 p, sun; uniform vec3 toSun; void main() { p = position.xy; \
sun = (vec4(toSun, 0.) * instanceMatrix).xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 p, sun; uniform float time;
void main() {
  float r = length(p), f = fwidth(r); if (r > 1.) discard;
  float a = atan(p.y, p.x), blade = pow(abs(cos(a + time * 21.)), 7.) * .34 + pow(abs(cos(a - time * 9. + 1.)), \
16.) * .12, tip = smoothstep(.86, .9, r) * (1. - smoothstep(1. - f * 1.5, 1., r));
  float glint = pow(abs(dot(p / max(r, .01), normalize(sun))), 26.) * smoothstep(.12, .5, r) * (1. - smoothstep(.8, .96, r));
  vec3 c = mix(vec3(.55, .36, .26), vec3(1., .86, .5), tip * .85); c = mix(c, vec3(1., .97, .86), glint);
  gl_FragColor = vec4(c, smoothstep(.1, .25, r) * (.09 + blade * (.55 + .45 * r)) + tip * .34 + glint * .5);
}`,
  });

export class Hangar {
  private crafts = new Map<number, Craft>();
  private models = new Map<number, Model>();
  private scene: Scene;
  private stamp = 0;
  private props: InstancedMesh;
  private cam: Vector3 | null = null;
  private shadow?: Mesh<BufferGeometry, MeshBasicMaterial>;
  private racing = false;
  private away = AWAY;
  private near: Craft[] = [];
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, time: { value: number }) {
    this.scene = scene;
    const disc = new PlaneGeometry(2, 2);
    const smear = blades(time);
    this.props = new InstancedMesh(disc, smear, MOST);
    this.props.count = 0;
    this.props.frustumCulled = false;
    live(this.props.instanceMatrix);
    scene.add(this.props);
    this.trash.push(disc, smear, this.props);
  }
  begin(cam: PerspectiveCamera) {
    this.cam = cam.position;
    this.away = (AWAY * LENS) / Math.tan(((cam.fov / 2) * Math.PI) / 180);
    this.stamp++;
    for (const { root } of this.crafts.values()) root.visible = false;
    this.props.count = 0;
    if (this.shadow) this.shadow.visible = false;
  }
  /** The first flight should never have to compile a shader when a ghost comes into view. */
  private prepareGhost(model: Model) {
    const coat = new MeshBasicMaterial({ color: '#7efaff', transparent: true, depthWrite: false });
    this.shadow = new Mesh(model.far, coat);
    this.shadow.visible = false;
    this.scene.add(this.shadow);
    this.trash.push(coat);
  }
  /** What the first frame draws unseen. Only a race has a ghost, even if the lobby got one ready. */
  get hidden() {
    return this.racing && this.shadow ? [this.shadow] : [];
  }
  /** A replay is a drawing only. Keep it out of traffic, sounds, startled birds and the pilot count. */
  ghost(me: Drawn, at: Pose) {
    if (!this.shadow) return;
    const distance = Math.hypot(me.x - at.x, me.y - at.y, me.z - at.z);
    if (distance <= 3 || !this.cam || Math.hypot(this.cam.x - at.x, this.cam.y - at.y, this.cam.z - at.z) < 6) return;
    this.shadow.visible = true;
    this.shadow.material.opacity = Math.min(0.48, (distance - 3) * 0.065);
    this.shadow.position.set(at.x, at.y, at.z);
    this.shadow.rotation.set(at.pitch, at.yaw, at.bank, 'YXZ');
  }
  private model({ color, team }: Pick<Plane, 'color' | 'team'>): Model {
    const key = color + (team + 1) * 100;
    let model = this.models.get(key);
    if (!model) {
      const own = team < 0 ? undefined : TEAM_COLORS[team];
      const body = own ?? paintOf(color)[0];
      model = { near: plane(color, body), far: plane(color, body, true), livery: livery(color, own) };
      this.models.set(key, model);
      this.trash.push(...Object.values(model));
    }
    return model;
  }
  private make(id: number, model: Model): Craft {
    const stance = new Stance(id);
    const paint = painted({
      craft: true,
      vertexColors: true,
      side: DoubleSide,
      map: model.livery,
      head: HEAD,
      normal: POSE,
      vertex: PUT,
      uniforms: { stick: { value: stance.stick }, pilot: { value: stance.pilot }, wind: { value: stance.wind } },
    });
    const root = new Group();
    const body = new Mesh(model.near, paint);
    const prop = new Object3D();
    prop.scale.setScalar(1.3);
    prop.position.z = -2.62;
    root.rotation.order = 'YXZ';
    root.add(body, prop);
    this.scene.add(root);
    this.trash.push(paint);
    const craft = { model, root, body, prop, stance, x: 0, y: 0, z: 0, yaw: 0, stamp: 0, off: 0 };
    this.crafts.set(id, craft);
    stance.settle();
    return craft;
  }
  /** Puts one in the scene that nobody flies and nobody sees, for getting ready what planes are drawn with. */
  spare() {
    const model = this.model({ color: 0, team: -1 });
    this.make(NOBODY, model).root.visible = false;
    if (!this.shadow) this.prepareGhost(model);
    this.crafts.delete(NOBODY);
  }
  /** A plane that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.crafts, from, to);
  }
  /** Puts somebody's plane where it is, leaning, and them in it. */
  put(whose: Plane, at: Drawn, lean: number, fast: boolean, dt: number) {
    const { id, score, kinds } = whose;
    const { props } = this;
    const model = this.model(whose);
    if (whose.rally) {
      this.racing = true;
      if (!this.shadow) this.prepareGhost(model);
    }
    let craft = this.crafts.get(id);
    if (craft?.model !== model) {
      if (craft) this.scene.remove(craft.root);
      craft = this.make(id, model);
    }
    const fresh = craft.stamp !== this.stamp - 1;
    craft.stamp = this.stamp;
    craft.x = at.x;
    craft.y = at.y;
    craft.z = at.z;
    craft.yaw = at.yaw;
    craft.stance.update(at, { fast, n: kinds.length, score, chased: this.chased(id, at) }, dt, fresh);
    this.place(craft, at, lean, fast);
    craft.root.visible = true;
    craft.root.updateMatrixWorld();
    if (props.count >= MOST) return;
    props.setMatrixAt(props.count++, craft.prop.matrixWorld);
    props.instanceMatrix.needsUpdate = true;
  }
  /** Which side somebody is close behind a plane on: -1, 1, or 0 for nobody. */
  private chased(id: number, at: Drawn) {
    const sin = Math.sin(at.yaw);
    const cos = Math.cos(at.yaw);
    let near = BEHIND;
    let side = 0;
    for (const [other, { x, y, z, stamp }] of this.crafts) {
      if (other === id || stamp < this.stamp - 1) continue;
      const dx = x - at.x;
      const dz = z - at.z;
      const far = Math.hypot(dx, y - at.y, dz);
      if (far >= near || dx * sin + dz * cos <= far * 0.6) continue;
      near = far;
      side = dx * cos - dz * sin > 0 ? -1 : 1;
    }
    return side;
  }
  /** The air and the engine shake it a little, and only what is drawn: the camera and the pins know nothing of it. */
  private place({ model, root, body, prop, stance }: Craft, at: Drawn, lean: number, fast: boolean) {
    const { cam } = this;
    const { time } = stance;
    const rough = fast ? 1 : 0.45;
    const shake = still() ? 0 : rough;
    const far = cam && Math.hypot(at.x - cam.x, at.y - cam.y, at.z - cam.z) > this.away;
    body.geometry = far ? model.far : model.near;
    root.position.set(at.x, at.y, at.z);
    root.rotation.set(at.pitch, at.yaw, lean);
    body.position.set(
      Math.sin(time * 63) * 0.008 * shake,
      Math.sin(time * 2.3) * 0.045 * shake +
        Math.sin(time * 5.9 + 1) * 0.02 * shake +
        Math.sin(time * 77) * 0.01 * shake,
      0,
    );
    body.rotation.set(
      Math.sin(time * 3.1) * 0.005 * shake,
      0,
      (Math.sin(time * 1.7) * 0.6 + Math.sin(time * 4.3 + 2) * 0.4) * 0.016 * shake,
    );
    prop.position.y = body.position.y;
  }
  /** Where the ones in the air are, for whatever is startled by them. */
  aloft(to: Vector3[]) {
    to.length = 0;
    for (const { root } of this.crafts.values()) {
      if (root.visible) to.push(root.position);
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
    for (const craft of this.crafts.values()) {
      if (!craft.root.visible) continue;
      craft.off = cam ? cam.distanceToSquared(craft.root.position) : 0;
      near.push(craft);
    }
    near.sort((a, b) => a.off - b.off);
    gusts.forEach((gust, i) => {
      const craft = near[i];
      if (!craft) {
        gust.w = 0;
        return;
      }
      const { x, y, z } = craft.root.position;
      gust.set(x, y, z, 1);
      noses[i].set(-Math.sin(craft.yaw), -Math.cos(craft.yaw));
    });
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() {
    return [this.props];
  }
  dispose() {
    for (const each of this.trash) each.dispose();
  }
}
