// Gets the graphics card's programs ready without holding up the page, before anything that needs them is drawn.
import {
  type InstancedMesh,
  type Material,
  type Mesh,
  Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';

type Program = { program?: unknown; isReady(): boolean };

/** What the renderer is asked of a material, all of which it keeps to itself. */
const programOf = (gl: WebGLRenderer, m: Material) =>
  (gl.properties.get(m) as { currentProgram?: Program }).currentProgram;

const materialOf = (o: Object3D) => {
  const { material } = o as Mesh;
  return material && !Array.isArray(material) ? material : undefined;
};

/** Things of one sort are drawn by the same program. */
function sortOf(o: Object3D, m: Material) {
  const many = o as InstancedMesh;
  const colour = (o as Mesh).geometry.getAttribute('color')?.itemSize;
  return `${m.uuid} ${o.type} ${!!many.isInstancedMesh} ${!!many.instanceColor} ${colour}`;
}

export class Programs {
  /** Gets ready what is drawn off screen, which takes programs of its own: runs `start` with that being drawn to. */
  private readonly offscreen: (start: () => void) => void;
  private readonly gl: WebGLRenderer;
  private readonly scene: Scene;
  private readonly cam: PerspectiveCamera;
  /** The context is lost, and nothing will ever be ready. */
  private readonly lost: () => boolean;
  /** What has been in the field while it was got ready, and the last of it when last looked at. */
  private met = new WeakSet<Object3D>();
  private newest?: Object3D;
  /** All of the world's are ready. */
  private warm = false;

  constructor(o: {
    gl: WebGLRenderer;
    scene: Scene;
    cam: PerspectiveCamera;
    lost: () => boolean;
    offscreen: (start: () => void) => void;
  }) {
    this.gl = o.gl;
    this.scene = o.scene;
    this.cam = o.cam;
    this.lost = o.lost;
    this.offscreen = o.offscreen;
  }

  /** Something new in the field is worth looking for from now on. */
  ready() {
    this.warm = true;
  }

  /** Another world is coming. */
  forget() {
    this.warm = false;
  }

  /** All there is in the field was got ready. */
  meet() {
    for (const o of this.scene.children) this.met.add(o);
  }

  /**
   * Compiles what is needed to draw these without holding up the page, for whatever is being drawn to now. Most meshes
   * share a material, so only one of each sort is looked at.
   */
  async compile(objects: readonly Object3D[]) {
    const root = new Object3D();
    const sorts = new Set<string>();
    for (const parent of objects) {
      parent.traverse(o => {
        const m = materialOf(o);
        if (!m) return;
        const sort = sortOf(o, m);
        if (sorts.has(sort)) return;
        sorts.add(sort);
        // Not `add`, which would take it out of the field.
        root.children.push(o);
      });
    }
    // Drawing changes which program a material has at hand, so it is these that are waited for, not the materials.
    const programs = [...this.gl.compile(root, this.cam, this.scene)].flatMap(m => programOf(this.gl, m) ?? []);
    while (!this.lost() && programs.some(p => p.program && !p.isReady())) {
      await new Promise(done => setTimeout(done, 10));
    }
  }

  compileField() {
    return this.compile(this.scene.children);
  }

  /** What has come into the field since it was last looked at and has no program yet. */
  private cold() {
    const all = this.scene.children;
    const last = all[all.length - 1];
    if (!this.warm || last === this.newest) return [];
    this.newest = last;
    const fresh = all.filter(o => !this.met.has(o));
    for (const o of fresh) this.met.add(o);
    const cold: Object3D[] = [];
    for (const parent of fresh) {
      parent.traverse(o => {
        const m = materialOf(o);
        if (m && !programOf(this.gl, m)) cold.push(o);
      });
    }
    return cold;
  }

  /**
   * Whatever comes into the field during a match, such as a twister's dust, is left out for the moment it takes to get
   * ready rather than stopping everything. `low` is drawn straight to the canvas. `both` gets it ready for the other way
   * too, once it is shown.
   */
  greet(low: boolean, both: () => boolean) {
    const cold = this.cold();
    if (!cold.length) return;
    const masks = cold.map(o => o.layers.mask);
    const compile = async (straight: boolean) => {
      let done: Promise<void> | undefined;
      if (straight) done = this.compile(cold);
      else {
        this.offscreen(() => {
          done = this.compile(cold);
        });
      }
      await done;
    };
    for (const o of cold) o.layers.mask = 0;
    void compile(low)
      .catch(() => {})
      .then(() => {
        cold.forEach((o, i) => {
          o.layers.mask = masks[i];
        });
        if (both() && !this.lost()) return compile(!low);
      })
      .catch(() => {});
  }
}
