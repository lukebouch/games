// What every glow Ultra draws shares.
import { output, vec4 } from 'three/tsl';
import { MRTNode, OutputStructNode, type NodeBuilder } from 'three/webgpu';

/**
 * Glows add light over what lies behind. They leave its motion alone, which TRAA reads from the velocity target. Drawn
 * without the pass's targets (into a mirror, say) they write their colour alone.
 */
class KeepMotion extends MRTNode {
  constructor() {
    super({ output, velocity: vec4(0) });
  }
  override setup(builder: NodeBuilder) {
    if (builder.renderer.getMRT() !== null) return super.setup(builder);
    this.members = [this.outputNodes.output];
    return OutputStructNode.prototype.setup.call(this, builder);
  }
}
export const keepMotion = () => new KeepMotion();
