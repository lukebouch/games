// Light in the air, all of it in flat sheets: round lamps after dark and on the ground under them, from the lighthouse, and slanting down between the trees early and late.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, type Object3D, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { hash } from '../../paintball/kit.ts';
import { seen } from '../../paintball/shading.ts';
import { cast, groundAt, type Lamp, type World } from '../../paintball/world.ts';
import { DAYS } from '../skies/days.ts';
import { parsed } from './families.ts';
import type { Make } from './layer.ts';
import { INK, LAMPS, press, uniforms } from './press.ts';
import { plantsOf } from './growth-parts.ts';
import { dayOf, sheetsOf } from './today.ts';

/** How far off lamps have light round them, how wide that is, and how wide it is on the ground, in metres. */
const SEEN = 260, HALO = 3.4, POOL = 3.75;
/** What the lamp of a lighthouse is painted, on pieces that don't say they sweep. No other light as big as that is. */
const LENS = '#fff0b0';
/** How far the lighthouse throws its light. */
const THROW = 62;
/** How many beams there may be between the trees all over the island, how long each is, and how far off they show. */
const BEAMS = 260, LONG = 60, BEAMING = 95;
const END = 'gl_FragColor = vec4(asLight(gl_FragColor.rgb), gl_FragColor.a);\n#include <colorspace_fragment>';

/** The floor under a lamp and how far round it is level, or null where its light falls on nothing. */
function under(w: World, l: Lamp) {
  const down = (x: number, z: number) => { const h = cast(w, x, l.y - 0.35, z, 0, -1, 0, 9); return h ? l.y - 0.35 - h.dist : -Infinity; };
  // A little to one side of the post it stands on, whichever is lowest.
  let y = Infinity;
  for (const [x, z] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) y = Math.min(y, down(l.x + x, l.z + z));
  if (!Number.isFinite(y) || y < 0.02) return null;
  for (const r of [POOL, 2.8, 2]) if ([0, 1, 2, 3, 4, 5, 6, 7].every(i => { const a = i * Math.PI / 4, at = down(l.x + Math.cos(a) * r * 0.92, l.z + Math.sin(a) * r * 0.92); return at > y - 0.3; })) return { y, r };
  return null;
}

/** Whether a lamp hangs in a cave, a mine or a tunnel: in ground that has been dug from under a hill. */
function buried({ terrain: { w, d, h, lie } }: World, l: Lamp) { const c = Math.floor(l.z + d / 2) * w + Math.floor(l.x + w / 2); return !!lie && lie[c] - h[c] > 2.2 && l.y < lie[c]; }
/** How far each of those lights things, and from how far off, in metres. */
const REACH = 5.2, NEAR = 48;

export const lamps: Make = ({ scene, w, drift, ashore, cam }) => {
  const under_ = w.lamps.filter(l => buried(w, l)).map(l => ({ l, ink: new Color().fromArray(parsed(l.halo ?? '#ffd27a')), d: 0 }));
  const day = dayOf(w), { from } = sheetsOf(day), dark = !!from.night || DAYS[day]?.hour === 'dusk', made: Object3D[] = [], undo: (() => void)[] = [], m = new Matrix4();
  const share = { ...uniforms(), vision: seen.vision, drift, sun: seen.sun };
  const put = (g: BufferGeometry, vertexShader: string, fragmentShader: string, n: number, order: number) => {
    const mat = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: share, vertexShader, fragmentShader }), mesh = n ? new InstancedMesh(g, mat, n) : new Mesh(g, mat);
    mesh.renderOrder = order; mesh.frustumCulled = false; made.push(mesh); undo.push(() => { g.dispose(); mat.dispose(); (mesh as InstancedMesh).dispose?.(); });
    return mesh as InstancedMesh;
  };
  const build = function* () {
    if (dark && w.lamps.length) {
      const c = new Color(), warm = new Float32Array(w.lamps.length * 3), floors = w.lamps.map(l => [l, under(w, l)] as const).filter(f => f[1]);
      w.lamps.forEach((l, i) => c.fromArray(parsed(l.halo ?? '#ffd27a')).toArray(warm, i * 3));
      yield 0.4;
      const g = new PlaneGeometry(2, 2); g.setAttribute('warm', new InstancedBufferAttribute(warm, 3));
      const halo = put(g, `attribute vec3 warm; varying vec2 u; varying vec3 c; uniform float vision;
void main() {
  u = position.xy; c = warm; vec4 p = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float far = -p.z;
  // Smaller close to, where it would fill the picture, and gone before it could pop out of sight.
  p.xy += u * ${(HALO / 2).toFixed(2)} * smoothstep(.6, 5., far) * (1. - smoothstep(${SEEN * 0.8}., ${SEEN}., far)); p.z += .4;
  gl_Position = vision > .5 ? vec4(0., 0., 2., 1.) : projectionMatrix * p;
}`, `varying vec2 u; varying vec3 c; ${INK}
void main() {
  float r = length(u), a = fwidth(r), k = .14 * (1. - smoothstep(-a, a, r - .97 + a)) + .22 * (1. - smoothstep(-a, a, r - .56)) + .55 * (1. - smoothstep(-a, a, r - .18));
  if (k < .004) discard;
  gl_FragColor = vec4(mix(c, vec3(1., .97, .86), 1. - smoothstep(-a, a, r - .18)), k); ${END}
}`, w.lamps.length, 5);
      // Where a lamp lights from is often a little way off the lantern itself.
      const lit = w.boxes.filter(b => b.glow && b.x1 - b.x0 < 1 && b.y1 - b.y0 < 1 && b.z1 - b.z0 < 1);
      w.lamps.forEach((l, i) => {
        let near = 1.2, x = l.x, y = l.y, z = l.z;
        for (const b of lit) { const bx = (b.x0 + b.x1) / 2, by = (b.y0 + b.y1) / 2, bz = (b.z0 + b.z1) / 2, d = Math.hypot(bx - l.x, by - l.y, bz - l.z); if (d < near) { near = d; x = bx; y = by; z = bz; } }
        halo.setMatrixAt(i, m.makeTranslation(x, y, z));
      });
      if (floors.length) {
        const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), tint = new Float32Array(floors.length * 3); floors.forEach(([l], i) => c.fromArray(parsed(l.halo ?? '#ffc072')).toArray(tint, i * 3)); flat.setAttribute('warm', new InstancedBufferAttribute(tint, 3));
        const pool = put(flat, `attribute vec3 warm; varying vec2 u; varying vec3 c; uniform float vision;
void main() { u = position.xz; c = warm; gl_Position = vision > .5 ? vec4(0., 0., 2., 1.) : projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`, `varying vec2 u; varying vec3 c; ${INK}
void main() { float r = length(u), a = fwidth(r); gl_FragColor = vec4(c, .2 * (1. - smoothstep(-a, a, r - .95)) + .24 * (1. - smoothstep(-a, a, r - .6))); if (gl_FragColor.a < .004) discard; ${END} }`, floors.length, 4), mat = pool.material as ShaderMaterial;
        mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
        floors.forEach(([l, f], i) => pool.setMatrixAt(i, m.makeScale(f!.r, 1, f!.r).setPosition(l.x, f!.y + 0.04, l.z)));
      }
    }
    yield 0.7;
    for (const b of w.boxes) if (b.emit === 'sweep' || dark && b.glow && b.c === LENS && b.x1 - b.x0 > 1.5 && b.z1 - b.z0 > 1.5) {
      // Both ways from the lens, in one sheet over another, turned to the eye about the way they go.
      const g = new BufferGeometry(), pos: number[] = [];
      for (const way of [1, -1]) for (const wide of [1, 0.45]) pos.push(0, -wide, way, 1, -wide, way, 1, wide, way, 0, -wide, way, 1, wide, way, 0, wide, way);
      g.setAttribute('position', new Float32BufferAttribute(pos, 3));
      const beam = put(g, `uniform float drift, vision; uniform vec4 inkAir;
void main() {
  vec3 lamp = modelMatrix[3].xyz, axis = normalize(vec3(cos(drift * .54), .03, sin(drift * .54))) * position.z, side = normalize(cross(axis, cameraPosition - lamp));
  gl_Position = vision > .5 ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(lamp + axis * (.8 + position.x * ${THROW}.) + side * position.y * (.45 + 5. * position.x), 1.);
}`, `uniform vec4 inkAir; ${INK}
void main() { gl_FragColor = vec4(1., .9, .62, ${dark ? '.26' : '.13'}); ${END} }`, 0, 5);
      beam.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    }
    if (from.beams || sheetsOf(day).to?.beams) {
      const trees = plantsOf(w).filter(p => p.high > 6), step = Math.max(1, trees.length / BEAMS), at: Vector3[] = [];
      for (let i = 0; i < trees.length; i += step) { const n = Math.floor(i), p = trees[n], x = p.x + (hash(n, 1, 811) - 0.5) * 9, z = p.z + (hash(n, 2, 811) - 0.5) * 9; at.push(new Vector3(x, groundAt(w, x, z), z)); }
      const g = new PlaneGeometry(1, 1), beams = at.length ? put(g, `varying vec2 u; varying float k; uniform float vision; uniform vec3 sun; uniform vec4 inkAir;
void main() {
  // They lie along the sunlight, and face the eye as nearly as they can.
  vec3 foot = instanceMatrix[3].xyz, dir = normalize(sun), across = normalize(cross(dir, cameraPosition - foot)); float far = distance(foot, cameraPosition), wide = instanceMatrix[0][0];
  u = uv; k = inkAir.y * smoothstep(6., 13., far) * (1. - smoothstep(${BEAMING * 0.7}, ${BEAMING}., far));
  vec3 p = foot + dir * (uv.y * ${LONG}. - 1.) + across * position.x * wide * (1. + .5 * (1. - uv.y));
  gl_Position = vision > .5 || k <= .01 ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
}`, `varying vec2 u; varying float k; uniform vec3 inkHot; ${INK}
void main() { float a = fwidth(u.x); gl_FragColor = vec4(inkHot, .17 * k * smoothstep(0., a, u.x) * smoothstep(1., 1. - a, u.x)); ${END} }`, at.length, 6) : null;
      at.forEach((p, i) => beams!.setMatrixAt(i, m.makeScale(1 + 2.6 * hash(i, 3, 811), 1, 1).setPosition(p)));
    }
    for (const o of made) { scene.add(o); ashore.push(o); }
    yield 1;
  };
  /** The nearest of those under ground light what is round them. */
  const frame = () => {
    const eye = cam.position, near = under_.filter(q => (q.d = Math.hypot(q.l.x - eye.x, q.l.y - eye.y, q.l.z - eye.z)) < NEAR).sort((a, b) => a.d - b.d).slice(0, LAMPS);
    press.inkLampsOn.value = near.length;
    near.forEach(({ l, ink, d }, i) => { press.inkLamps.value[i].set(l.x, l.y, l.z, REACH * Math.min(1, (NEAR - d) / 8)); press.inkLampInks.value[i].copy(ink); });
  };
  return { build, frame, dispose() { press.inkLampsOn.value = 0; for (const o of made) scene.remove(o); for (const f of undo) f(); } };
};
