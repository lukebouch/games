// What stands over one stretch of water, upside down: all there is drawn again, small and seldom, for the water to print in broad slices (water.ts).
import { Matrix4, type Material, type Mesh, type Object3D, PerspectiveCamera, Plane, type Texture, Vector3, Vector4 } from 'three';
import { ABOVE, sea } from '../../../engine/sea.ts';
import { reverse } from '../../../engine/shading.ts';
import { sees, type World } from '../../../engine/world.ts';
import { sheetOf } from './finish.ts';
import type { Ctx, Frame } from './layer.ts';

/** How far off water still shows anything, in metres, how many frames go by before it is looked for again, and a wider view than the eye's, as slices reach past the edge of it. */
export const SHOWS = 330;
const LOOKS = 14, WIDER = 0.9;
/** Rays across and down the picture that say which water most of it is. */
const ACROSS = 7, DOWN = 5;

/** Levels that lie wide and still enough to show anything, with where they are. */
function stills(w: World) {
  const all = new Map<number, World['water'][number][]>();
  for (const q of w.water) if (!q.flow) { const l = all.get(q.y); if (l) l.push(q); else all.set(q.y, [q]); }
  return [...all].filter(([, l]) => l.reduce((n, q) => n + (q.x1 - q.x0) * (q.z1 - q.z0), 0) > 40);
}

export class Mirror {
  private readonly cam = new PerspectiveCamera();
  private readonly target: ReturnType<typeof sheetOf>;
  private readonly plane = new Plane(); private readonly clip = new Vector4(); private readonly corner = new Vector4(); private readonly ahead = new Vector3();
  private readonly levels: ReturnType<typeof stills>; private readonly hidden: Object3D[] = [];
  private tick = 0; private level: number | null = null; private readonly was = new Matrix4();
  readonly u = { mirror: { value: null as Texture | null }, mirrorView: { value: new Matrix4() }, /** Of the water that shows it, or far below everything for none. */ mirrorLevel: { value: -1e9 } };
  private readonly c: Ctx;
  /** Set while the sea is on the move: only what lies inland shows anything then. */
  moved = false;
  constructor(c: Ctx) { this.c = c; const reversed = c.gl.capabilities.reversedDepthBuffer; reverse(this.cam, reversed); this.target = sheetOf(1, 1, 0, reversed); this.u.mirror.value = this.target.texture; this.levels = stills(c.w); }
  /** Which level most of what is in sight belongs to. */
  private look() {
    const { cam, w } = this.c, e = cam.position, votes = this.levels.map(() => 0), at = this.ahead;
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      at.set((i + 0.5) / ACROSS * 2 - 1, 0.35 - (j + 0.5) / DOWN * 1.3, 0.5).unproject(cam).sub(e).normalize();
      if (at.y > -0.004) continue;
      let best = -1, near = SHOWS;
      this.levels.forEach(([y, l], n) => {
        if (this.moved && l[0].deep) return;
        const t = (e.y - y) / -at.y, x = e.x + at.x * t, z = e.z + at.z * t;
        if (t > 0.2 && t < near && (l.some(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1) || l[0].deep && (Math.abs(x) > w.w / 2 || Math.abs(z) > w.d / 2))) { near = t; best = n; }
      });
      if (best >= 0 && sees(w, e.x, e.y, e.z, e.x + at.x * (near - 0.3), e.y + at.y * (near - 0.3), e.z + at.z * (near - 0.3))) votes[best]++;
    }
    let top = -1;
    votes.forEach((n, i) => { if (n + (this.levels[i][0] === this.level ? 2 : 0) > (top < 0 ? 0 : votes[top] + (this.levels[top][0] === this.level ? 2 : 0)) && n) top = i; });
    return top < 0 ? null : this.levels[top][0];
  }
  /** Before the frame. `water` is left out of it, and so is what is small, or can be seen through. */
  draw(f: Frame, water: readonly Object3D[]) {
    const { cam } = this.c, n = this.tick++;
    if (f.low || f.under) { this.off(); return; }
    if (n % LOOKS === 0 || this.level === null && n % 4 === 0) {
      const l = this.look(), changed = l !== this.level;
      this.level = l;
      if (l === null) { this.off(); return; }
      if (changed) { this.render(f, l, water); return; }
    }
    if (this.level === null || cam.position.y <= this.level + 0.05) { this.off(); return; }
    // Every other frame while they look about, and every fourth while they stand still, or on Medium.
    const still = this.was.equals(cam.matrixWorld);
    if (n % (still || f.level !== 'High' ? 4 : 2) === 0) this.render(f, this.level, water);
  }
  private off() { this.u.mirrorLevel.value = -1e9; this.level = null; }
  private render(f: Frame, y: number, water: readonly Object3D[]) {
    const { gl, scene, cam: eye } = this.c, { cam, ahead, plane, clip, corner } = this;
    if (eye.position.y <= y + 0.05) return;
    this.was.copy(eye.matrixWorld);
    cam.position.copy(eye.position); cam.position.y = 2 * y - eye.position.y;
    eye.getWorldDirection(ahead); ahead.y *= -1;
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion); cam.up.y *= -1;
    cam.lookAt(ahead.add(cam.position)); cam.updateMatrixWorld();
    cam.projectionMatrix.copy(eye.projectionMatrix);
    const e = cam.projectionMatrix.elements;
    e[0] *= WIDER; e[5] *= WIDER; e[8] = -e[8];
    // The near side of the view is bent to lie along the water, so that nothing under it is in the picture.
    plane.normal.set(0, 1, 0); plane.constant = -y; plane.applyMatrix4(cam.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // The far side is at 1, or at 0 where depths are reversed, and the near side at -1 or 1.
    corner.set(Math.sign(clip.x), Math.sign(clip.y), cam.reversedDepth ? 0 : 1, 1).applyMatrix4(cam.projectionMatrixInverse);
    if (clip.dot(corner) <= 0.001) return;
    clip.multiplyScalar((cam.reversedDepth ? -1 : 2) / clip.dot(corner));
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + (cam.reversedDepth ? -1 : 1); e[14] = clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.u.mirrorView.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const k = Math.min(f.level === 'High' ? 0.5 : 0.35, (f.level === 'High' ? 960 : 560) / f.width);
    this.target.setSize(Math.max(1, Math.round(f.width * k)), Math.max(1, Math.round(f.height * k)));
    const { ashore, things } = this.c, people = f.level === 'High' ? things.mesh : null;
    for (const m of scene.children) {
      if (!m.visible) continue;
      const mat = (m as Mesh).material as Material | undefined;
      if (!mat || m === people || !water.includes(m) && !m.userData.small && (m.castShadow && !mat.transparent || ashore.includes(m))) continue;
      m.visible = false; this.hidden.push(m);
    }
    const mode = sea.mode.value, was = gl.getRenderTarget();
    sea.mode.value = ABOVE;
    gl.setRenderTarget(this.target); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(was);
    sea.mode.value = mode;
    for (const m of this.hidden) m.visible = true;
    this.hidden.length = 0;
    this.u.mirrorLevel.value = y;
  }
  dispose() { this.target.dispose(); }
}
