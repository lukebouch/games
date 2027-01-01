// The mirrors in Ultra's water: the field from under it, drawn by Ultra's own renderer (reflection.ts draws the WebGL
// ones).
import { mrt, output, uniform } from 'three/tsl';
import {
  Frustum,
  HalfFloatType,
  Matrix4,
  Node,
  NodeUpdateType,
  PerspectiveCamera,
  Plane,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  WebGPUCoordinateSystem,
  type InstancedMesh,
  type Material,
  type Mesh,
  type NodeFrame,
  type Object3D,
  type Renderer,
  type Scene,
} from 'three/webgpu';
import { visibleWater, type Reflection } from '../reflection.ts';
import { kept, type Place } from './context.ts';
import { state } from './uniforms.ts';

/** How many waterlines are mirrored in a frame. */
const AT_ONCE = 2;
/** The eye has to be this far over the water for a mirror, in metres. */
const CLEAR_OF = 0.05;

const flag = () => uniform(0);

/** One waterline's mirror, drawn by Ultra's renderer at a third of the screen. */
type Mirror = {
  material: Material;
  reflection?: Reflection;
  /** A game moves this water, so its mesh can't tell where it is, and it is mirrored whenever it is there. */
  moved: boolean;
  y: number;
  meshes: Mesh[];
  searched: boolean;
  /** Mirrored this frame. */
  wanted: boolean;
  enabled: ReturnType<typeof flag>;
  projection: Matrix4;
  target: RenderTarget;
  camera: PerspectiveCamera;
};
type Mirrors = { list: Mirror[]; water: Mesh[]; skip: Object3D[]; place: Place };

const colourOnly = mrt({ output });
/** MRT finds its outputs by the target's texture names. */
function mirrorTarget() {
  const t = new RenderTarget(1, 1, { type: HalfFloatType });
  t.texture.name = 'output';
  return t;
}
const _frustum = new Frustum();
const _m = new Matrix4();
const _size = new Vector2();
const _forward = new Vector3();
const _plane = new Plane();
const _clip = new Vector4();
const _q = new Vector4();
const _eye = new Vector3();

/** The map's mirrors: which waterlines show, and what the mirror leaves out. */
function mirrorsOf(place: Place) {
  return kept(place, 'water', () => {
    const all: Mirrors = { list: [], water: [], skip: [], place };
    place.frame.push(f => {
      if (all.list.some(m => !m.searched)) findWater(all, f.scene);
      leaveOut(all, f.scene);
      choose(all, f.cam);
    });
    // compileAsync also calls updateBefore between frames, when the scene has its WebGL materials back.
    // Only draw reflections while the field is dressed for the frame that requested them.
    place.after.push(() => {
      for (const m of all.list) m.wanted = false;
    });
    place.dispose.push(() => {
      for (const m of all.list) m.target.dispose();
      all.list.length = 0;
    });
    return all;
  });
}

/** A mirror for the water drawn with `material`, and the node that draws it and says whether it was drawn. */
export function mirrorIn(
  place: Place,
  material: Material,
  water: { reflection: Reflection; moved: boolean; y: number },
) {
  const all = mirrorsOf(place);
  const mirror: Mirror = {
    ...water,
    material,
    meshes: [],
    searched: false,
    wanted: false,
    enabled: flag(),
    projection: new Matrix4(),
    target: mirrorTarget(),
    camera: new PerspectiveCamera(),
  };
  all.list.push(mirror);
  material.addEventListener('dispose', () => {
    mirror.target.dispose();
    all.list = all.list.filter(m => m !== mirror);
  });
  return { mirror, drawn: new MirrorNode(mirror, all) };
}

/** Finds the meshes of each waterline, before Ultra dresses the field, and how high it lies. */
function findWater(all: Mirrors, scene: Scene) {
  for (const m of all.list) {
    m.searched = true;
    m.meshes.length = 0;
  }
  all.water.length = 0;
  scene.traverse(o => {
    const mesh = o as Mesh;
    const m = all.list.find(m => m.material === mesh.material);
    // Water without a mirror of its own is left out of the others' all the same, if it could stand in the way.
    if (!m) {
      if ((mesh.material as Material | undefined)?.userData?.ultra?.moved) all.water.push(mesh);
      return;
    }
    m.meshes.push(mesh);
    all.water.push(mesh);
    const p = mesh.geometry.getAttribute('position');
    if (p?.count && !m.moved) m.y = p.getY(0);
  });
}

/** The field gives the mirror what it leaves out (reflection.ts `skip`). Until it does, leave out what moves. */
function leaveOut(all: Mirrors, scene: Scene) {
  const given = all.list.find(m => m.reflection?.skip.length)?.reflection?.skip;
  all.skip =
    given ??
    scene.children.filter(
      o =>
        (o as InstancedMesh).isInstancedMesh ||
        ((o as Mesh).material && ((o as Mesh).material as Material).userData?.ultra?.kind === 'paint'),
    );
}

/** Picks the waterlines in view that are mirrored this frame. */
function choose(all: Mirrors, cam: PerspectiveCamera) {
  cam.updateMatrixWorld();
  _frustum.setFromProjectionMatrix(
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    cam.coordinateSystem,
  );
  let shown = 0;
  for (const m of all.list) {
    m.wanted = shown < AT_ONCE && inView(m, cam, all.place);
    if (m.wanted) shown++;
    else m.enabled.value = 0;
  }
}

function inView(m: Mirror, cam: PerspectiveCamera, place: Place) {
  if (!m.meshes.length || !m.meshes[0].layers.test(cam.layers)) return false;
  if (m.moved) return m.meshes.some(q => q.visible) && cam.position.y > m.y + CLEAR_OF;
  const mesh = m.meshes[0];
  m.y = mesh.geometry.getAttribute('position').getY(0) + mesh.position.y;
  return visibleWater(place.w, cam, _frustum, m);
}

/**
 * Has `compile` get ready what the map's mirrors show, once they have been looked for: the first water to come into
 * view would stop the game otherwise. All of them draw alike, so one will do for the rest.
 */
export function warmMirror(place: Place, renderer: Renderer, compile: (cam: PerspectiveCamera) => Promise<unknown>) {
  const all = place.keep.get('water') as Mirrors | undefined;
  const m = all?.list.find(m => m.meshes.length);
  if (!all || !m) return undefined;
  for (const group of [all.water, all.skip, place.objects]) {
    for (const o of group) o.visible = false;
  }
  renderer.setMRT(colourOnly);
  renderer.setRenderTarget(m.target);
  return compile(m.camera);
}

/** Puts the mirror's camera under the water, looking up as `eye` looks down, and clips away the bed. */
function aim(m: Mirror, eye: PerspectiveCamera, renderer: Renderer) {
  const cam = m.camera;
  cam.coordinateSystem = eye.coordinateSystem;
  cam.position.copy(eye.position);
  cam.position.y = 2 * m.y - eye.position.y;
  eye.getWorldDirection(_forward);
  _forward.y *= -1;
  cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
  cam.up.y *= -1;
  cam.lookAt(_forward.add(cam.position));
  cam.near = eye.near;
  cam.far = eye.far;
  cam.updateMatrixWorld();
  const p = cam.projectionMatrix.copy(eye.projectionMatrix);
  const e = p.elements;
  // Reflecting both the look and up vectors reverses camera-right, so mirror the lens shift too.
  e[8] = -e[8];
  // Oblique near plane on the water, so the bed stays out (Lengyel, as three's ReflectorNode).
  _plane.normal.set(0, 1, 0);
  _plane.constant = -m.y;
  _plane.applyMatrix4(cam.matrixWorldInverse);
  const c = _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
  _q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  c.multiplyScalar(1 / c.dot(_q));
  e[2] = c.x;
  e[6] = c.y;
  e[10] = renderer.coordinateSystem === WebGPUCoordinateSystem ? c.z : c.z + 1;
  e[14] = c.w;
  cam.projectionMatrixInverse.copy(p).invert();
  m.projection.multiplyMatrices(p, cam.matrixWorldInverse);
}

/** Hides everything in `groups` that shows, and gives what it hid. */
function hide(groups: Object3D[][]) {
  const hidden: Object3D[] = [];
  for (const group of groups) {
    for (const o of group) {
      if (!o.visible) continue;
      o.visible = false;
      hidden.push(o);
    }
  }
  return hidden;
}

/**
 * Draws a waterline's mirror the first time its water is drawn in a frame, with the field already dressed in Ultra's
 * materials. Its value is 1 while the mirror holds this frame's image.
 */
class MirrorNode extends Node {
  private mirror: Mirror;
  private all: Mirrors;
  constructor(mirror: Mirror, all: Mirrors) {
    super('float');
    this.mirror = mirror;
    this.all = all;
    this.updateBeforeType = NodeUpdateType.FRAME;
  }
  override setup() {
    return this.mirror.enabled;
  }
  override updateBefore(frame: NodeFrame): undefined {
    const m = this.mirror;
    const renderer = frame.renderer as Renderer | null;
    const scene = frame.scene as Scene | null;
    const eye = frame.camera as PerspectiveCamera | null;
    if (!renderer || !scene || !eye) return;
    m.enabled.value = 0;
    if (!m.wanted || eye.position.y <= m.y + CLEAR_OF) return;
    aim(m, eye, renderer);
    renderer.getDrawingBufferSize(_size);
    const scale = Math.min(0.35, 512 / Math.max(1, _size.x));
    m.target.setSize(Math.max(1, Math.round(_size.x * scale)), Math.max(1, Math.round(_size.y * scale)));
    this.draw(renderer, scene);
  }
  private draw(renderer: Renderer, scene: Scene) {
    const m = this.mirror;
    const { water, skip, place } = this.all;
    const hidden = hide([water, skip, place.objects]);
    const mirroring = state.mirroring;
    const target = renderer.getRenderTarget();
    const outputs = renderer.getMRT();
    const autoClear = renderer.autoClear;
    // The lit materials find the eye from here (field.ts `shadeLit`).
    _eye.copy(state.eye);
    state.eye.copy(m.camera.position);
    try {
      // Only colour: one target, and nothing for TRAA's motion.
      renderer.setMRT(colourOnly);
      renderer.setRenderTarget(m.target);
      renderer.autoClear = true;
      state.mirroring = 1;
      renderer.render(scene, m.camera);
      m.enabled.value = 1;
    } finally {
      state.mirroring = mirroring;
      state.eye.copy(_eye);
      renderer.setMRT(outputs);
      renderer.setRenderTarget(target);
      renderer.autoClear = autoClear;
      for (const o of hidden) o.visible = true;
    }
  }
}
