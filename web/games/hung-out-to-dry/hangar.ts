// The planes.
import { DoubleSide, Group, Mesh, ShaderMaterial, type BufferGeometry, type Material, type Scene } from 'three';
import { disc, plane } from './craft.ts';
import { TEAM_COLORS } from './rules.ts';

type Craft = { root: Group; body: Mesh; prop: Mesh; color: number };
export class Hangar {
  private crafts = new Map<number, Craft>(); private bodies = new Map<number, BufferGeometry>();
  private discGeo = disc(); private propMat: ShaderMaterial; private scene: Scene; private mat: Material;
  private trash: { dispose(): void }[] = [];
  /** `mat` is what they are painted with. */
  constructor(scene: Scene, mat: Material, time: { value: number }) {
    this.scene = scene; this.mat = mat;
    const flap = { time };
    this.propMat = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: flap, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; uniform float time; void main() { float r = length(p); if (r > 1.) discard; float a = atan(p.y, p.x) + time * 23.; gl_FragColor = vec4(.93, .87, .8, .12 + .34 * smoothstep(.82, 1., abs(cos(a))) + .25 * smoothstep(.93, .98, r)); }' });
    this.trash.push(this.propMat, this.discGeo);
  }
  begin() { for (const c of this.crafts.values()) c.root.visible = false; }
  put(id: number, color: number, team: number, x: number, y: number, z: number, yaw: number, pitch: number, lean: number) {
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
  }
  dispose() { for (const t of this.trash) t.dispose(); }
}
