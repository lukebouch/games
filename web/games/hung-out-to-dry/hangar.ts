// The planes, and the bubble round each that can't be cut yet.
import { DoubleSide, Group, Mesh, ShaderMaterial, SphereGeometry, type BufferGeometry, type Material, type Scene, type Vector3 } from 'three';
import { disc, plane } from './craft.ts';
import { TEAM_COLORS } from './rules.ts';

type Craft = { root: Group; body: Mesh; prop: Mesh; color: number };
export class Hangar {
  private crafts = new Map<number, Craft>(); private bodies = new Map<number, BufferGeometry>();
  private discGeo = disc(); private propMat: ShaderMaterial; private scene: Scene; private mat: Material;
  /** Only ever a pattern for the ones that are shown. */
  readonly shield: Mesh; private shields: Mesh[] = [];
  private trash: { dispose(): void }[] = [];
  /** `mat` is what they are painted with. */
  constructor(scene: Scene, mat: Material, time: { value: number }) {
    this.scene = scene; this.mat = mat;
    const flap = { time };
    this.propMat = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: flap, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; uniform float time; void main() { float r = length(p); if (r > 1.) discard; float a = atan(p.y, p.x) + time * 23.; gl_FragColor = vec4(.93, .87, .8, .12 + .34 * smoothstep(.82, 1., abs(cos(a))) + .25 * smoothstep(.93, .98, r)); }' });
    this.shield = new Mesh(new SphereGeometry(4.9, 24, 14), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: flap, vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; uniform float time; void main() { float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(1., .92, .72, (.02 + .5 * pow(f, 3.5)) * (.75 + .25 * sin(time * 9.))); }' }));
    this.trash.push(this.propMat, this.shield.geometry, this.shield.material as Material, this.discGeo);
  }
  begin() { for (const c of this.crafts.values()) c.root.visible = false; for (const s of this.shields) s.visible = false; }
  put(id: number, color: number, team: number, x: number, y: number, z: number, yaw: number, pitch: number, lean: number, safe: boolean) {
    let c = this.crafts.get(id);
    const key = color + (team + 1) * 10;
    if (!c || c.color !== key) {
      if (c) this.scene.remove(c.root);
      let g = this.bodies.get(key);
      if (!g) { this.bodies.set(key, g = plane(color, team < 0 ? undefined : TEAM_COLORS[team])); this.trash.push(g); }
      c = { root: new Group(), body: new Mesh(g, this.mat), prop: new Mesh(this.discGeo, this.propMat), color: key };
      c.prop.scale.setScalar(1.25); c.prop.position.z = -2.5; c.root.rotation.order = 'YXZ'; c.root.add(c.body, c.prop); this.scene.add(c.root); this.crafts.set(id, c);
    }
    c.root.visible = true; c.root.position.set(x, y, z); c.root.rotation.set(pitch, yaw, lean);
    if (!safe) return;
    let s = this.shields.find(s => !s.visible);
    if (!s) { s = new Mesh(this.shield.geometry, this.shield.material); this.shields.push(s); this.scene.add(s); }
    s.visible = true; s.position.set(x, y, z);
  }
  /** Where the ones in the air are, for whatever is startled by them. */
  aloft(to: Vector3[]) { to.length = 0; for (const c of this.crafts.values()) if (c.root.visible) to.push(c.root.position); return to; }
  dispose() { for (const t of this.trash) t.dispose(); }
}
