// A pass drawn small before the finished frame samples it (post.ts): the air, the veil and the glow.
import { int, passTexture, vec2 } from 'three/tsl';
import {
  HalfFloatType,
  Node,
  NodeMaterial,
  NodeUpdateType,
  QuadMesh,
  RenderTarget,
  RendererUtils,
  Vector2,
  type NodeFrame,
  type Renderer,
  type TextureNode,
} from 'three/webgpu';

type V2 = Node<'vec2'>;
type V4 = Node<'vec4'>;

/** At most half the frame's size, and about 448 pixels across. */
export const reduced = (width: number) => Math.min(0.5, 448 / width);
/** A texture's size in texels. */
export const dimsOf = (t: TextureNode) => vec2(t.size(int(0)) as never) as V2;

const quad = new QuadMesh(new NodeMaterial());
const size = new Vector2();
let state: ReturnType<typeof RendererUtils.resetRendererState> | undefined;

/**
 * A pass drawn into a smaller target. Its material is made when `make` can make it, and again when `stale` says what it
 * reads has changed (a new map, a new shadow map); until then it is clear.
 */
export class Stage extends Node {
  private target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  private material?: NodeMaterial;
  readonly texture: TextureNode;
  private make: () => V4 | null;
  private scale: (width: number) => number;
  private stale: () => boolean;
  constructor(make: () => V4 | null, scale: (width: number) => number, stale: () => boolean = () => false) {
    super('vec4');
    this.make = make;
    this.scale = scale;
    this.stale = stale;
    this.updateBeforeType = NodeUpdateType.FRAME;
    this.texture = passTexture(this as never, this.target.texture) as unknown as TextureNode;
  }
  setup() {
    return this.texture;
  }
  override updateBefore(frame: NodeFrame): undefined {
    const renderer = frame.renderer as Renderer;
    renderer.getDrawingBufferSize(size);
    const k = this.scale(size.width);
    this.target.setSize(Math.max(1, Math.round(size.width * k)), Math.max(1, Math.round(size.height * k)));
    if (!this.material || this.stale()) {
      this.material?.dispose();
      this.material = undefined;
      const node = this.make();
      if (node) {
        this.material = new NodeMaterial();
        this.material.fragmentNode = node;
      }
    }
    state = RendererUtils.resetRendererState(renderer, state as never);
    renderer.setRenderTarget(this.target);
    if (this.material) {
      quad.material = this.material;
      quad.render(renderer);
    } else {
      renderer.setClearColor(0, 0);
      renderer.clear();
    }
    RendererUtils.restoreRendererState(renderer, state);
  }
  dispose() {
    this.target.dispose();
    this.material?.dispose();
    super.dispose();
  }
}
