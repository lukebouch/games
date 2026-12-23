// The hoop everything is delivered through, and the outline of where it goes next.
import { CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial, TorusGeometry, type Material, type Scene } from 'three';
import * as L from './land.ts';
import { painted } from './paint.ts';
import { Parts } from './craft.ts';
import { still } from '../../kit/canvas/motion.ts';

/** A wicker hoop, as the rim of a laundry basket, woven. The next one is only its outline. */
function make(real: boolean, scene: Scene, mat: Material, trash: { dispose(): void }[]) {
  const group = new Group(), R = L.HOOP - 1.5;
  const rim = new Mesh(new TorusGeometry(R, real ? 1.1 : 0.5, 8, 56), painted({ craft: true, color: real ? '#d9a04e' : '#fff0d2', transparent: !real, opacity: real ? 1 : 0.55 }));
  if (real) {
    // The weave.
    const p = new Parts();
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; p.add(new TorusGeometry(1.25, 0.34, 4, 8), i % 5 ? '#b97a34' : '#e2533f', { x: Math.cos(a) * R, y: Math.sin(a) * R, rx: Math.PI / 2, ry: 0, rz: 0 }); }
    const weave = new Mesh(p.build(), mat); group.add(weave); trash.push(weave.geometry);
    // A beam of light, to be seen from anywhere.
    const beam = new Mesh(new CylinderGeometry(3.4, 3.4, 420, 20, 1, true), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, vertexShader: 'varying float y; varying vec3 n, v; void main() { y = position.y / 420.; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float y; varying vec3 n, v; void main() { gl_FragColor = vec4(1., .9, .5, .5 * pow(abs(dot(normalize(n), normalize(v))), 1.5) * smoothstep(.5, .0, y) * smoothstep(60., 260., length(v))); }' }));
    beam.position.y = 210 + R + 2; group.add(beam); trash.push(beam.geometry, beam.material as Material);
  }
  group.add(rim); group.visible = false; scene.add(group);
  trash.push(rim.geometry, rim.material as Material);
  return group;
}
export class Hoops {
  private trash: { dispose(): void }[] = [];
  readonly groups: Group[];
  /** `mat` is what planes are painted with. */
  constructor(scene: Scene, mat: Material) { this.groups = [make(true, scene, mat, this.trash), make(false, scene, mat, this.trash)]; }
  /** 0 is where to deliver, and 1 where that will be next. Nowhere hides it. */
  put(i: 0 | 1, at: L.Spot | null, now: number) { const group = this.groups[i]; group.visible = !!at; if (at) { group.position.set(at.x, at.y + (still() ? 0 : Math.sin(now * 0.9) * 0.6), at.z); group.rotation.y = at.yaw; } }
  dispose() { for (const t of this.trash) t.dispose(); }
}
