// The buildings there is one of, or that stand by the water: boathouses with their jetties, the church and the lighthouse.
import {
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
} from 'three';
import type { Quay } from '../land.ts';
import type { Parts } from '../plane/parts.ts';
import { DARK, BACK, FRONT, House, SLATE, STONE, TIMBER, TRIM, flat, out, sideOf, type Building } from './house.ts';

const RED = '#c8402f';
const GOLD = '#e8b64a';
/** Half over the water, for boats, with its doors toward it. */
export function boathouse(): Building {
  const house = new House();
  house.shell({ wide: 4.4, long: 6.4, eave: 3.1, ridge: 5.4, roof: SLATE, over: 0.45 });
  house.box(2.7, 2.5, 0.1, DARK, { y: 2.4, z: -3.2 });
  for (const s of [-1, 1]) house.box(1.4, 2.5, 0.1, TIMBER, { x: s * 1.85, y: 2.35, z: -3.75, ry: s * 0.95 });
  house.sash(0, 4.2, -3.2, FRONT, 0.6, 0.6);
  for (const x of [-2.2, 2.2]) house.sash(x, 2.5, 0.4, sideOf(x), 0.8, 0.8);
  // The slip the boats come up, and a wheel on the wall.
  for (const x of [-0.7, 0.7]) house.box(0.22, 0.22, 9, TIMBER, { x, y: -0.68, z: -7.2, rx: -0.42 });
  return house.finished();
}
/** Boards on posts, `far` out from the shore toward -z, with crates and barrels at the end. */
export function jetty(p: Parts, far: number) {
  p.box(2.2, 0.2, far + 5, '#a77d55', { y: 1.25, z: -far / 2 + 2.5 });
  p.box(5.6, 0.2, 2.2, '#a77d55', { y: 1.24, z: -far + 0.2 });
  for (let z = 0; z > -far; z -= 3.4) {
    for (const x of [-1.05, 1.05]) p.cyl(0.17, 0.2, 5, TIMBER, { x, y: -0.6, z: z - 1.2 }, 6);
  }
  for (const x of [-2.6, 2.6]) {
    for (const z of [-far - 0.7, -far + 1.1]) p.cyl(0.17, 0.2, 5.4, TIMBER, { x, y: -0.5, z }, 6);
  }
  p.box(0.8, 0.7, 0.8, '#c79a62', { x: 1.9, y: 1.7, z: -far + 0.5, ry: 0.3 });
  p.box(0.7, 0.6, 0.7, '#b98a52', { x: 2.1, y: 2.3, z: -far + 0.4, ry: 0.7 });
  p.cyl(0.36, 0.36, 0.9, '#8a5a3c', { x: -1.9, y: 1.8, z: -far + 0.8 }, 8);
  p.cyl(0.36, 0.36, 0.9, '#6f8f93', { x: -2.1, y: 1.8, z: -far - 0.2 }, 8);
}
/** Where the jetty of a quay is: beside its boathouse, a little further out. */
export const jettyAt = ({ x, z, yaw }: Quay) => {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return new Matrix4().makeRotationY(yaw + Math.PI).setPosition(x + s * 2 + c * 4.2, 0, z + c * 2 - s * 4.2);
};
/** White boards, a slate roof and a spire at the front with a weathercock. */
export function church(): Building {
  const house = new House();
  house.shell({ wide: 6.2, long: 9, eave: 5.4, ridge: 9.8, roof: SLATE, walls: TRIM, low: -4 });
  for (const x of [-3.1, 3.1]) {
    for (const z of [-2.6, 0, 2.6]) house.sash(x, 3.7, z, sideOf(x), 0.9, 2.2);
  }
  // The tower, in three steps, each with its own skirt of roof.
  const z = -5.6;
  house.box(3.3, 5.5, 3.3, STONE, { y: -1.4, z });
  house.box(3, 9.8, 3, TRIM, { y: 6.1, z });
  house.box(3.5, 0.3, 3.5, SLATE, { y: 11, z });
  house.box(2.5, 2.7, 2.5, TRIM, { y: 12.4, z });
  house.box(3, 0.3, 3, SLATE, { y: 13.8, z });
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) house.box(0.28, 9.8, 0.28, TRIM, { x: s * 1.5, y: 6.1, z: z + q * 1.5 });
  }
  house.add(new CylinderGeometry(0.02, 1.95, 7.4, 4), SLATE, { y: 17.6, z, ry: Math.PI / 4 });
  house.ball(0.24, GOLD, { y: 21.4, z }, 1);
  house.box(0.07, 1.1, 0.07, GOLD, { y: 21.9, z });
  house.box(0.9, 0.34, 0.07, GOLD, { x: 0.12, y: 22.3, z, ry: 0.6 });
  for (const [x, dz, r] of [
    [0, -1.25, FRONT],
    [1.25, 0, Math.PI / 2],
    [-1.25, 0, -Math.PI / 2],
    [0, 1.25, BACK],
  ] as const) {
    house.add(flat(1, 1.4), DARK, { ...out(x, z + dz, r, 0.03), y: 12.4, ry: r });
  }
  house.sash(0, 7.4, z - 1.5, FRONT, 0.9, 1.7);
  house.door(0, z - 1.5, FRONT, '#8a4a34', 1.5);
  return house.finished();
}
/** White with two red bands. The lamp is apart, as it turns. */
export function lighthouse(): Building {
  const house = new House();
  const radius = (y: number) => 2.05 - y * 0.058;
  house.cyl(2.7, 3, 5, STONE, { y: -0.9 }, 18);
  for (const [a, b, color] of [
    [1.4, 4.4, TRIM],
    [4.4, 7, RED],
    [7, 9.8, TRIM],
    [9.8, 12.2, RED],
    [12.2, 13.4, TRIM],
  ] as const)
    house.cyl(radius(b), radius(a), b - a, color, { y: (a + b) / 2 }, 20);
  house.cyl(1.9, 1.6, 0.35, DARK, { y: 13.5 }, 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    house.box(0.07, 0.9, 0.07, DARK, { x: Math.cos(a) * 1.75, y: 14.1, z: Math.sin(a) * 1.75 });
  }
  house.add(
    new LatheGeometry(
      [
        [1.72, 0],
        [1.8, 0],
        [1.8, 0.09],
        [1.72, 0.09],
        [1.72, 0],
      ].map(([x, y]) => new Vector2(x, y)),
      20,
    ),
    DARK,
    { y: 14.5 },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    house.box(0.09, 1.9, 0.09, DARK, { x: Math.cos(a) * 0.98, y: 14.6, z: Math.sin(a) * 0.98 });
  }
  house.add(new SphereGeometry(1.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), RED, { y: 15.5, sy: 1.1 });
  house.ball(0.2, DARK, { y: 16.95 }, 1);
  house.box(0.06, 0.9, 0.06, DARK, { y: 17.3 });
  for (const [y, a] of [
    [3.6, Math.PI],
    [8.4, Math.PI * 0.8],
    [11, Math.PI * 1.1],
  ] as const)
    house.sash(Math.sin(a) * (radius(y) - 0.02), y, Math.cos(a) * (radius(y) - 0.02), a, 0.6, 0.9);
  house.door(0, 2, BACK, RED);
  return house.finished();
}

/**
 * The lighthouse's lamp as it swings round to face whoever is looking: a star, bigger the straighter it looks at them,
 * and never too small to see.
 */
export function flash(time: { value: number }) {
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
